import type {
  ConsultationSummaryRecord,
  MedicalRecordCategory,
  MedicationEventRecord,
  MedicationEventStatus,
  MedicationScheduleRecord,
  MedicationTimePeriod,
  PatientRecordItem,
  PlannedMedicationOccurrence,
  PrescriptionItemRecord,
  PrescriptionRecord,
  RefillStatus,
} from '../types/database.ts';
import { kathmanduLocalToIso, parseTimeToMinutes } from './kathmanduTime.ts';
import { sanitizePlainText } from './validation.ts';

export const ALLOWED_MEDICAL_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_MEDICAL_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

export const MEDICAL_RECORD_CATEGORIES: readonly MedicalRecordCategory[] = [
  'history',
  'allergy',
  'prescription',
  'lab_report',
  'test_result',
  'document',
  'consultation_summary',
  'previous_visit',
  'follow_up',
] as const;

export function validateMedicalFile(file: {
  name: string;
  type: string;
  size: number;
}): { valid: boolean; error?: string } {
  const mime = (file.type || '').toLowerCase();
  if (!ALLOWED_MEDICAL_MIME_TYPES.includes(mime as (typeof ALLOWED_MEDICAL_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: 'Only PDF, JPEG, PNG, or WebP medical documents are permitted.',
    };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Selected file appears to be empty.' };
  }
  if (file.size > MAX_MEDICAL_FILE_BYTES) {
    return { valid: false, error: 'Medical document must be 15 MB or smaller.' };
  }
  return { valid: true };
}

export interface PrescriptionItemDraft {
  medicine_name: string;
  doctor_instructions: string;
  frequency_label: string;
  duration_days?: number | null;
  start_date: string;
  end_date?: string | null;
  time_of_day_slots: MedicationTimePeriod[];
  custom_times: string[];
  refill_notes?: string;
}

/**
 * Validates doctor-entered prescription fields. Does NOT infer dosage or frequency.
 */
export function validatePrescriptionDraft(items: readonly PrescriptionItemDraft[]): string | null {
  if (!items || items.length === 0) {
    return 'Add at least one medicine issued by the doctor.';
  }
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const idx = i + 1;
    if (!item.medicine_name.trim()) {
      return `Item ${idx}: Medicine name is required.`;
    }
    if (!item.doctor_instructions.trim()) {
      return `Item ${idx}: Doctor-entered instructions are required (never inferred).`;
    }
    if (!item.frequency_label.trim()) {
      return `Item ${idx}: Doctor-entered frequency is required.`;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(item.start_date)) {
      return `Item ${idx}: Valid start date (YYYY-MM-DD) is required.`;
    }
    if (item.end_date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(item.end_date)) {
        return `Item ${idx}: End date must be YYYY-MM-DD.`;
      }
      if (item.end_date < item.start_date) {
        return `Item ${idx}: End date cannot be before start date.`;
      }
    }
    if (
      item.duration_days !== undefined &&
      item.duration_days !== null &&
      (!Number.isInteger(item.duration_days) || item.duration_days < 1 || item.duration_days > 3650)
    ) {
      return `Item ${idx}: Duration days must be a positive whole number.`;
    }
    for (const ct of item.custom_times) {
      if (parseTimeToMinutes(ct) === null) {
        return `Item ${idx}: Custom reminder time "${ct}" must be HH:MM (24-hour).`;
      }
    }
    if (item.time_of_day_slots.length === 0 && item.custom_times.length === 0) {
      return `Item ${idx}: Choose at least one reminder period (Morning/Afternoon/Evening) or a custom time.`;
    }
  }
  return null;
}

/**
 * Patients and AI must never modify doctor-issued prescription contents.
 */
export function canModifyClinicalPrescription(
  actorRole: 'patient' | 'doctor' | 'admin' | 'ai'
): boolean {
  return actorRole === 'doctor' || actorRole === 'admin';
}

export function buildMedicationOccurrenceDedupeKey(
  scheduleId: string,
  dateKey: string,
  scheduledTime: string
): string {
  return `med:${scheduleId}:${dateKey}:${scheduledTime}`;
}

export function computeOccurrenceStatus(params: {
  scheduledForIso: string;
  existingEvent: MedicationEventRecord | null | undefined;
  now?: Date;
  dueWindowMinutes?: number;
  expireAfterMinutes?: number;
}): MedicationEventStatus {
  const {
    scheduledForIso,
    existingEvent,
    now = new Date(),
    dueWindowMinutes = 15,
    expireAfterMinutes = 180,
  } = params;

  if (existingEvent) {
    if (
      existingEvent.status === 'taken' ||
      existingEvent.status === 'skipped' ||
      existingEvent.status === 'expired'
    ) {
      return existingEvent.status;
    }
    if (existingEvent.status === 'snoozed') {
      if (existingEvent.snoozed_until && Date.parse(existingEvent.snoozed_until) <= now.getTime()) {
        return 'due';
      }
      return 'snoozed';
    }
  }

  const schedMs = Date.parse(scheduledForIso);
  const nowMs = now.getTime();
  const diffMin = (nowMs - schedMs) / 60000;

  if (diffMin < -dueWindowMinutes) return 'upcoming';
  if (diffMin <= expireAfterMinutes) return 'due';
  return 'expired';
}

/**
 * Plans daily medication reminder occurrences strictly from active doctor-issued schedules
 * in Asia/Kathmandu (UTC+05:45), preventing duplicates via deterministic dedupeKey.
 */
export function buildPlannedOccurrencesForDate(params: {
  dateKey: string;
  schedules: readonly MedicationScheduleRecord[];
  itemsById: ReadonlyMap<string, PrescriptionItemRecord>;
  eventsByDedupeKey: ReadonlyMap<string, MedicationEventRecord>;
  now?: Date;
}): PlannedMedicationOccurrence[] {
  const { dateKey, schedules, itemsById, eventsByDedupeKey, now = new Date() } = params;
  const seen = new Set<string>();
  const out: PlannedMedicationOccurrence[] = [];

  for (const sched of schedules) {
    if (!sched.is_active) continue;
    if (dateKey < sched.start_date) continue;
    if (sched.end_date && dateKey > sched.end_date) continue;

    const item = itemsById.get(sched.prescription_item_id);
    if (!item) continue;

    const dedupeKey = buildMedicationOccurrenceDedupeKey(sched.id, dateKey, sched.scheduled_time);
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    let scheduledForIso: string;
    try {
      scheduledForIso = kathmanduLocalToIso(dateKey, sched.scheduled_time);
    } catch {
      continue;
    }

    const existingEvent = eventsByDedupeKey.get(dedupeKey) ?? null;
    const status = computeOccurrenceStatus({ scheduledForIso, existingEvent, now });

    out.push({
      dedupeKey,
      scheduleId: sched.id,
      prescriptionId: sched.prescription_id,
      prescriptionItemId: sched.prescription_item_id,
      medicineName: item.medicine_name,
      doctorInstructions: item.doctor_instructions,
      frequencyLabel: item.frequency_label,
      timePeriod: sched.time_period,
      scheduledTime: sched.scheduled_time,
      scheduledForIso,
      status,
      snoozedUntil: existingEvent?.snoozed_until ?? null,
      eventId: existingEvent?.id ?? null,
      deliveryStatus: existingEvent?.delivery_status ?? 'pending',
    });
  }

  return out.sort((a, b) => a.scheduledForIso.localeCompare(b.scheduledForIso));
}

export function groupOccurrencesByPeriod(
  occurrences: readonly PlannedMedicationOccurrence[]
): Record<MedicationTimePeriod, PlannedMedicationOccurrence[]> {
  const groups: Record<MedicationTimePeriod, PlannedMedicationOccurrence[]> = {
    morning: [],
    afternoon: [],
    evening: [],
    custom: [],
  };
  for (const occ of occurrences) {
    groups[occ.timePeriod].push(occ);
  }
  return groups;
}

/**
 * Evaluates refill status strictly from the doctor-entered end_date / valid_until date.
 * Never calculates dosage or creates a new prescription.
 */
export function computeRefillStatus(params: {
  endDate: string | null | undefined;
  currentStatus: RefillStatus;
  refillLeadDays: number;
  todayDateKey: string;
}): RefillStatus {
  const { endDate, currentStatus, refillLeadDays, todayDateKey } = params;
  if (currentStatus === 'requested' || currentStatus === 'completed') {
    return currentStatus;
  }
  if (!endDate || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    return currentStatus;
  }
  const endMs = Date.parse(`${endDate}T00:00:00Z`);
  const todayMs = Date.parse(`${todayDateKey}T00:00:00Z`);
  const diffDays = Math.round((endMs - todayMs) / 86400000);
  if (diffDays <= refillLeadDays) {
    return 'due_soon';
  }
  return 'not_due';
}

export function isWithinQuietHours(
  currentTimeStr: string,
  quietStart: string | null | undefined,
  quietEnd: string | null | undefined
): boolean {
  const nowMin = parseTimeToMinutes(currentTimeStr);
  const startMin = parseTimeToMinutes(quietStart);
  const endMin = parseTimeToMinutes(quietEnd);
  if (nowMin === null || startMin === null || endMin === null || startMin === endMin) {
    return false;
  }
  if (startMin < endMin) {
    return nowMin >= startMin && nowMin < endMin;
  }
  // Overnight quiet window (e.g., 22:00 to 07:00)
  return nowMin >= startMin || nowMin < endMin;
}

/**
 * Builds a privacy-minimized notification payload so medicine names and instructions
 * are NEVER exposed on locked screens or push previews by default.
 */
export function buildPrivacySafePushPayload(params: {
  medicineName: string;
  scheduledTime: string;
  hideMedicineInPreview: boolean;
  dedupeKey: string;
}): { title: string; body: string; tag: string; url: string } {
  const { medicineName, scheduledTime, hideMedicineInPreview, dedupeKey } = params;
  if (hideMedicineInPreview) {
    return {
      title: 'SwasthyaSetu medication reminder',
      body: `Scheduled reminder (${scheduledTime} NPT). Open SwasthyaSetu to view instructions privately.`,
      tag: dedupeKey,
      url: '/medicines',
    };
  }
  return {
    title: `Medication reminder · ${scheduledTime} NPT`,
    body: `${sanitizePlainText(medicineName).slice(0, 80)} — open SwasthyaSetu to confirm.`,
    tag: dedupeKey,
    url: '/medicines',
  };
}

export function filterMedicalRecords(
  records: readonly PatientRecordItem[],
  criteria: {
    category?: '' | MedicalRecordCategory;
    query?: string;
    dateFrom?: string;
    dateTo?: string;
  }
): PatientRecordItem[] {
  const q = (criteria.query ?? '').trim().toLowerCase();
  return records.filter((rec) => {
    if (rec.is_archived) return false;
    if (criteria.category && rec.category !== criteria.category) return false;
    if (criteria.dateFrom && rec.record_date < criteria.dateFrom) return false;
    if (criteria.dateTo && rec.record_date > criteria.dateTo) return false;
    if (q) {
      const hay = [
        rec.title,
        rec.description,
        rec.provider_name,
        rec.facility_name,
        rec.category,
        ...(rec.tags ?? []),
        ...(rec.files ?? []).map((f) => f.file_name),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function getMedicationStatusBadgeTone(status: MedicationEventStatus): string {
  switch (status) {
    case 'taken':
      return 'text-success bg-success-soft border-success/30';
    case 'due':
      return 'text-warning bg-warning-soft border-warning/40';
    case 'snoozed':
      return 'text-brand bg-brand-soft border-brand/30';
    case 'skipped':
    case 'expired':
      return 'text-emergency bg-emergency-soft border-emergency/30';
    default:
      return 'text-ink-secondary bg-surface-subtle border-border';
  }
}

export function buildPrescriptionDownloadText(rx: PrescriptionRecord): string {
  const lines = [
    'SwasthyaSetu — Doctor-Issued Prescription Copy',
    `Reference: ${rx.reference_code}`,
    `Date Issued: ${rx.prescription_date}`,
    `Status: ${rx.status.toUpperCase()}`,
    `Doctor: ${rx.doctor_profile?.full_name ?? 'Authorized Clinician'}`,
    rx.doctor_profile?.registration_number
      ? `Registration: ${rx.doctor_profile.registration_number}`
      : '',
    rx.valid_until ? `Valid Until: ${rx.valid_until}` : '',
    rx.amendment_reason ? `Amendment Note: ${rx.amendment_reason}` : '',
    '',
    'Prescribed Medicines (Doctor-Entered Instructions):',
    '---------------------------------------------------',
  ].filter((l) => l !== '');

  for (const item of rx.items ?? []) {
    lines.push(`• ${item.medicine_name}`);
    lines.push(`  Frequency: ${item.frequency_label}`);
    lines.push(`  Instructions: ${item.doctor_instructions}`);
    lines.push(`  Start: ${item.start_date}${item.end_date ? `  End: ${item.end_date}` : ''}`);
    if (item.refill_notes) lines.push(`  Refill Notes: ${item.refill_notes}`);
    lines.push('');
  }

  if (rx.general_notes) {
    lines.push('General Doctor Notes:');
    lines.push(rx.general_notes);
    lines.push('');
  }

  lines.push(
    'Notice: This prescription copy is read-only. Only an authorized verified doctor may issue or amend prescriptions.'
  );
  return lines.join('\n');
}

export function buildVisitSummaryDownloadText(summary: ConsultationSummaryRecord): string {
  const lines = [
    'SwasthyaSetu — Doctor-Authored After-Visit Summary',
    `Consultation Date: ${summary.consultation_date}`,
    `Doctor: ${summary.doctor_profile?.full_name ?? 'Authorized Clinician'}`,
    '',
    'Clinical Summary:',
    summary.summary_text,
    '',
  ];
  if (summary.recommendations) {
    lines.push('Doctor Recommendations:');
    lines.push(summary.recommendations);
    lines.push('');
  }
  if (summary.follow_up_recommended) {
    lines.push('Follow-Up Recommended:');
    if (summary.follow_up_date) lines.push(`Suggested Date: ${summary.follow_up_date}`);
    if (summary.follow_up_instructions) lines.push(`Instructions: ${summary.follow_up_instructions}`);
    lines.push('');
  }
  lines.push('Notice: Doctor-authored clinical notes are strictly separated from patient notes.');
  return lines.join('\n');
}
