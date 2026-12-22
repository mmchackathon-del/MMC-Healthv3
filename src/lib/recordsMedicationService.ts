import { isSupabaseConfigured, supabase } from './supabase';
import type { ServiceResult } from './authService';
import type {
  ConsultationNoteRecord,
  ConsultationSummaryRecord,
  DeliveryStatus,
  FollowUpTaskRecord,
  MedicalRecordCategory,
  MedicationEventRecord,
  MedicationEventStatus,
  MedicationReminderPreferencesRecord,
  MedicationScheduleRecord,
  PatientRecordItem,
  PrescriptionItemRecord,
  PrescriptionRecord,
  RecordFileItem,
  RefillStatus,
} from '../types/database';
import {
  validateMedicalFile,
  validatePrescriptionDraft,
  type PrescriptionItemDraft,
} from '../utils/medicationUtils';
import { sanitizePlainText, sanitizeSingleLine } from '../utils/validation';

const NOT_CONFIGURED_MSG =
  'Supabase database is not configured yet. Connect VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and run migration 0004_phase5_records_prescriptions_medications.sql.';

const SCHEMA_PENDING_MSG =
  'Database migration 0004_phase5_records_prescriptions_medications.sql has not been applied to the connected Supabase project yet.';

function isSchemaPendingError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (
    error.code === 'PGRST205' ||
    error.code === 'PGRST202' ||
    error.code === '42P01' ||
    error.code === '42703' ||
    error.code === '42883'
  ) {
    return true;
  }
  const msg = (error.message ?? '').toLowerCase();
  return msg.includes('schema cache') || msg.includes('does not exist');
}

function handleError<T>(error: { code?: string; message?: string }, fallback: T): ServiceResult<T> {
  if (isSchemaPendingError(error)) {
    return { ok: false, code: 'schema_pending', error: SCHEMA_PENDING_MSG, data: fallback };
  }
  return { ok: false, code: 'network', error: error.message ?? 'Database request failed.', data: fallback };
}

function safeFileSegment(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9._-]/g, '_').slice(0, 80) || 'document';
}

// =========================================================================
// Audit Logging Helper
// =========================================================================

export async function logMedicalRecordAccess(params: {
  patientId: string;
  entityType: 'patient_record' | 'record_file' | 'prescription' | 'consultation_summary' | 'follow_up_task';
  entityId: string;
  action: 'created' | 'viewed' | 'downloaded' | 'updated' | 'amended' | 'replaced' | 'archived';
  detail?: string;
}): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    await supabase.rpc('log_record_access', {
      p_patient_id: params.patientId,
      p_entity_type: params.entityType,
      p_entity_id: params.entityId,
      p_action: params.action,
      p_detail: params.detail ?? null,
    });
  } catch {
    // Non-blocking audit call when RPC pending
  }
}

// =========================================================================
// Medical Records & Private Storage ('medical-records', strictly public=false)
// =========================================================================

export async function fetchPatientRecords(
  patientId: string
): Promise<ServiceResult<PatientRecordItem[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: [] };
  }
  const { data: records, error } = await supabase
    .from('patient_records')
    .select('*')
    .eq('patient_id', patientId)
    .eq('is_archived', false)
    .order('record_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) return handleError(error, []);

  const recList = (records ?? []) as PatientRecordItem[];
  if (recList.length === 0) return { ok: true, data: [] };

  const { data: files } = await supabase
    .from('record_files')
    .select('*')
    .in(
      'record_id',
      recList.map((r) => r.id)
    );

  const fileMap = new Map<string, RecordFileItem[]>();
  for (const f of (files ?? []) as RecordFileItem[]) {
    const arr = fileMap.get(f.record_id) ?? [];
    arr.push(f);
    fileMap.set(f.record_id, arr);
  }

  return {
    ok: true,
    data: recList.map((r) => ({ ...r, files: fileMap.get(r.id) ?? [] })),
  };
}

export async function createPatientRecordWithOptionalFile(params: {
  patientId: string;
  authorId: string;
  authorRole: 'patient' | 'doctor';
  category: MedicalRecordCategory;
  title: string;
  description?: string;
  recordDate: string;
  providerName?: string;
  facilityName?: string;
  linkedAppointmentId?: string | null;
  tags?: string[];
  file?: File | null;
  onProgress?: (percent: number) => void;
}): Promise<ServiceResult<PatientRecordItem | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const title = sanitizeSingleLine(params.title);
  if (!title) {
    return { ok: false, code: 'validation', error: 'Record title is required.', data: null };
  }
  if (params.file) {
    const check = validateMedicalFile({
      name: params.file.name,
      type: params.file.type,
      size: params.file.size,
    });
    if (!check.valid) {
      return { ok: false, code: 'validation', error: check.error, data: null };
    }
  }

  params.onProgress?.(15);

  const { data: rec, error } = await supabase
    .from('patient_records')
    .insert({
      patient_id: params.patientId,
      category: params.category,
      title,
      description: params.description ? sanitizePlainText(params.description).slice(0, 3000) : null,
      record_date: params.recordDate,
      author_id: params.authorId,
      author_role: params.authorRole,
      provider_name: params.providerName ? sanitizeSingleLine(params.providerName) : null,
      facility_name: params.facilityName ? sanitizeSingleLine(params.facilityName) : null,
      linked_appointment_id: params.linkedAppointmentId ?? null,
      tags: (params.tags ?? []).map((t) => sanitizeSingleLine(t)).filter(Boolean).slice(0, 12),
    })
    .select('*')
    .single();
  if (error || !rec) return handleError(error ?? { message: 'Could not save record.' }, null);

  const recordItem = rec as PatientRecordItem;
  params.onProgress?.(45);

  if (params.file) {
    const path = `${params.patientId}/${recordItem.id}/${Date.now()}-${safeFileSegment(params.file.name)}`;
    const { error: uploadErr } = await supabase.storage
      .from('medical-records')
      .upload(path, params.file, {
        contentType: params.file.type,
        upsert: false,
      });
    if (uploadErr) {
      return handleError(uploadErr, recordItem);
    }
    params.onProgress?.(80);
    const { data: fileRow, error: fileDbErr } = await supabase
      .from('record_files')
      .insert({
        record_id: recordItem.id,
        patient_id: params.patientId,
        uploaded_by: params.authorId,
        file_name: sanitizeSingleLine(params.file.name).slice(0, 160),
        storage_path: path,
        mime_type: params.file.type,
        file_size_bytes: params.file.size,
      })
      .select('*')
      .single();
    if (!fileDbErr && fileRow) {
      recordItem.files = [fileRow as RecordFileItem];
    }
  }

  await logMedicalRecordAccess({
    patientId: params.patientId,
    entityType: 'patient_record',
    entityId: recordItem.id,
    action: 'created',
    detail: `Category: ${recordItem.category}`,
  });

  params.onProgress?.(100);
  return { ok: true, data: recordItem };
}

export async function createPrivateMedicalFileUrl(params: {
  patientId: string;
  file: RecordFileItem;
  action: 'viewed' | 'downloaded';
  expiresInSeconds?: number;
}): Promise<ServiceResult<string | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const { data, error } = await supabase.storage
    .from('medical-records')
    .createSignedUrl(params.file.storage_path, params.expiresInSeconds ?? 120);
  if (error || !data?.signedUrl) {
    return handleError(error ?? { message: 'Could not generate secure access link.' }, null);
  }
  await logMedicalRecordAccess({
    patientId: params.patientId,
    entityType: 'record_file',
    entityId: params.file.id,
    action: params.action,
    detail: params.file.file_name,
  });
  return { ok: true, data: data.signedUrl };
}

// =========================================================================
// Prescriptions (Doctor-issued, immutable history via RPC)
// =========================================================================

export async function fetchPrescriptions(params: {
  patientId?: string;
  doctorId?: string;
}): Promise<ServiceResult<PrescriptionRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: [] };
  }
  let q = supabase
    .from('prescriptions')
    .select('*, doctor_profile:doctor_profiles(full_name, specialization, registration_number, hospital_affiliation)')
    .order('prescription_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (params.patientId) q = q.eq('patient_id', params.patientId);
  if (params.doctorId) q = q.eq('doctor_id', params.doctorId);

  const { data, error } = await q;
  if (error) return handleError(error, []);

  const list = (data ?? []) as PrescriptionRecord[];
  if (list.length === 0) return { ok: true, data: [] };

  const { data: items } = await supabase
    .from('prescription_items')
    .select('*')
    .in(
      'prescription_id',
      list.map((r) => r.id)
    )
    .order('created_at', { ascending: true });

  const itemMap = new Map<string, PrescriptionItemRecord[]>();
  for (const it of (items ?? []) as PrescriptionItemRecord[]) {
    const arr = itemMap.get(it.prescription_id) ?? [];
    arr.push(it);
    itemMap.set(it.prescription_id, arr);
  }

  return {
    ok: true,
    data: list.map((rx) => ({ ...rx, items: itemMap.get(rx.id) ?? [] })),
  };
}

export async function issuePrescriptionAsDoctor(params: {
  patientId: string;
  appointmentId?: string | null;
  generalNotes?: string;
  validUntil?: string | null;
  refillReminderEnabled?: boolean;
  pharmacyContact?: string;
  replacesPrescriptionId?: string | null;
  amendmentReason?: string;
  items: PrescriptionItemDraft[];
}): Promise<ServiceResult<PrescriptionRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const validationError = validatePrescriptionDraft(params.items);
  if (validationError) {
    return { ok: false, code: 'validation', error: validationError, data: null };
  }

  const { data, error } = await supabase.rpc('issue_prescription', {
    p_patient_id: params.patientId,
    p_appointment_id: params.appointmentId ?? null,
    p_general_notes: params.generalNotes ?? null,
    p_valid_until: params.validUntil || null,
    p_refill_reminder_enabled: Boolean(params.refillReminderEnabled),
    p_pharmacy_contact: params.pharmacyContact ?? null,
    p_replaces_prescription_id: params.replacesPrescriptionId ?? null,
    p_amendment_reason: params.amendmentReason ?? null,
    p_items: params.items,
  });
  if (error) return handleError(error, null);
  return { ok: true, data: data as PrescriptionRecord };
}

export async function updatePrescriptionRefillPreferences(params: {
  prescriptionId: string;
  refillReminderEnabled: boolean;
  refillStatus: RefillStatus;
  pharmacyContact: string;
}): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: false };
  }
  const { error } = await supabase
    .from('prescriptions')
    .update({
      refill_reminder_enabled: params.refillReminderEnabled,
      refill_status: params.refillStatus,
      pharmacy_contact: sanitizeSingleLine(params.pharmacyContact) || null,
    })
    .eq('id', params.prescriptionId);
  if (error) return handleError(error, false);
  return { ok: true, data: true };
}

// =========================================================================
// Medication Schedules, Events & Reminder Preferences
// =========================================================================

export async function fetchMedicationWorkspace(patientId: string): Promise<
  ServiceResult<{
    schedules: MedicationScheduleRecord[];
    events: MedicationEventRecord[];
    prefs: MedicationReminderPreferencesRecord | null;
  }>
> {
  const empty = { schedules: [], events: [], prefs: null };
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: empty };
  }

  const [schedRes, evtRes, prefRes] = await Promise.all([
    supabase
      .from('medication_schedules')
      .select('*')
      .eq('patient_id', patientId)
      .order('scheduled_time', { ascending: true }),
    supabase
      .from('medication_events')
      .select('*')
      .eq('patient_id', patientId)
      .order('scheduled_for', { ascending: false })
      .limit(200),
    supabase
      .from('medication_reminder_preferences')
      .select('*')
      .eq('user_id', patientId)
      .maybeSingle(),
  ]);

  if (schedRes.error) return handleError(schedRes.error, empty);
  if (evtRes.error) return handleError(evtRes.error, empty);
  if (prefRes.error) return handleError(prefRes.error, empty);

  return {
    ok: true,
    data: {
      schedules: (schedRes.data ?? []) as MedicationScheduleRecord[],
      events: (evtRes.data ?? []) as MedicationEventRecord[],
      prefs: (prefRes.data as MedicationReminderPreferencesRecord | null) ?? null,
    },
  };
}

export async function saveMedicationReminderPreferences(
  prefs: Omit<MedicationReminderPreferencesRecord, 'updated_at'>
): Promise<ServiceResult<MedicationReminderPreferencesRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const { data, error } = await supabase
    .from('medication_reminder_preferences')
    .upsert(prefs, { onConflict: 'user_id' })
    .select('*')
    .single();
  if (error) return handleError(error, null);
  return { ok: true, data: data as MedicationReminderPreferencesRecord };
}

export async function recordMedicationEventAction(params: {
  patientId: string;
  scheduleId: string;
  prescriptionItemId: string;
  scheduledForIso: string;
  dedupeKey: string;
  status: MedicationEventStatus;
  snoozedUntilIso?: string | null;
  deliveryStatus?: DeliveryStatus;
  patientNote?: string;
}): Promise<ServiceResult<MedicationEventRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const { data, error } = await supabase
    .from('medication_events')
    .upsert(
      {
        patient_id: params.patientId,
        schedule_id: params.scheduleId,
        prescription_item_id: params.prescriptionItemId,
        scheduled_for: params.scheduledForIso,
        dedupe_key: params.dedupeKey,
        status: params.status,
        snoozed_until: params.snoozedUntilIso ?? null,
        acted_at: new Date().toISOString(),
        delivery_status: params.deliveryStatus ?? 'delivered',
        patient_note: params.patientNote ? sanitizeSingleLine(params.patientNote).slice(0, 300) : null,
      },
      { onConflict: 'dedupe_key' }
    )
    .select('*')
    .single();
  if (error) return handleError(error, null);
  return { ok: true, data: data as MedicationEventRecord };
}

// =========================================================================
// After-Visit Summaries, Authored Notes & Follow-Up Tasks
// =========================================================================

export async function fetchAppointmentClinicalDetails(appointmentId: string): Promise<
  ServiceResult<{
    summary: ConsultationSummaryRecord | null;
    notes: ConsultationNoteRecord[];
    followUps: FollowUpTaskRecord[];
    prescriptions: PrescriptionRecord[];
  }>
> {
  const empty = { summary: null, notes: [], followUps: [], prescriptions: [] };
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: empty };
  }
  const [sumRes, noteRes, fuRes, rxRes] = await Promise.all([
    supabase
      .from('consultation_summaries')
      .select('*, doctor_profile:doctor_profiles(full_name, specialization, registration_number)')
      .eq('appointment_id', appointmentId)
      .maybeSingle(),
    supabase
      .from('consultation_notes')
      .select('*')
      .eq('appointment_id', appointmentId)
      .order('created_at', { ascending: true }),
    supabase
      .from('follow_up_tasks')
      .select('*, doctor_profile:doctor_profiles(full_name, specialization, slug)')
      .eq('source_appointment_id', appointmentId)
      .order('created_at', { ascending: false }),
    supabase
      .from('prescriptions')
      .select('*, doctor_profile:doctor_profiles(full_name, specialization, registration_number)')
      .eq('appointment_id', appointmentId)
      .order('created_at', { ascending: false }),
  ]);

  if (sumRes.error) return handleError(sumRes.error, empty);
  if (noteRes.error) return handleError(noteRes.error, empty);
  if (fuRes.error) return handleError(fuRes.error, empty);
  if (rxRes.error) return handleError(rxRes.error, empty);

  const rxList = (rxRes.data ?? []) as PrescriptionRecord[];
  if (rxList.length > 0) {
    const { data: items } = await supabase
      .from('prescription_items')
      .select('*')
      .in(
        'prescription_id',
        rxList.map((r) => r.id)
      );
    const map = new Map<string, PrescriptionItemRecord[]>();
    for (const it of (items ?? []) as PrescriptionItemRecord[]) {
      const arr = map.get(it.prescription_id) ?? [];
      arr.push(it);
      map.set(it.prescription_id, arr);
    }
    rxList.forEach((rx) => {
      rx.items = map.get(rx.id) ?? [];
    });
  }

  return {
    ok: true,
    data: {
      summary: (sumRes.data as ConsultationSummaryRecord | null) ?? null,
      notes: (noteRes.data ?? []) as ConsultationNoteRecord[],
      followUps: (fuRes.data ?? []) as FollowUpTaskRecord[],
      prescriptions: rxList,
    },
  };
}

export async function saveConsultationSummaryAsDoctor(params: {
  appointmentId: string;
  patientId: string;
  doctorId: string;
  consultationDate: string;
  summaryText: string;
  recommendations?: string;
  followUpRecommended: boolean;
  followUpDate?: string | null;
  followUpInstructions?: string;
}): Promise<ServiceResult<ConsultationSummaryRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const summaryText = sanitizePlainText(params.summaryText);
  if (!summaryText) {
    return { ok: false, code: 'validation', error: 'Summary text is required.', data: null };
  }
  const { data, error } = await supabase
    .from('consultation_summaries')
    .upsert(
      {
        appointment_id: params.appointmentId,
        patient_id: params.patientId,
        doctor_id: params.doctorId,
        consultation_date: params.consultationDate,
        summary_text: summaryText.slice(0, 4000),
        recommendations: params.recommendations ? sanitizePlainText(params.recommendations).slice(0, 2000) : null,
        follow_up_recommended: params.followUpRecommended,
        follow_up_date: params.followUpDate || null,
        follow_up_instructions: params.followUpInstructions
          ? sanitizePlainText(params.followUpInstructions).slice(0, 1000)
          : null,
      },
      { onConflict: 'appointment_id' }
    )
    .select('*')
    .single();
  if (error || !data) return handleError(error ?? { message: 'Could not save visit summary.' }, null);

  const summary = data as ConsultationSummaryRecord;

  if (params.followUpRecommended) {
    await supabase.from('follow_up_tasks').insert({
      patient_id: params.patientId,
      doctor_id: params.doctorId,
      source_appointment_id: params.appointmentId,
      summary_id: summary.id,
      suggested_date: params.followUpDate || null,
      instructions: params.followUpInstructions
        ? sanitizePlainText(params.followUpInstructions).slice(0, 1000)
        : null,
      status: 'pending',
    });
  }

  await logMedicalRecordAccess({
    patientId: params.patientId,
    entityType: 'consultation_summary',
    entityId: summary.id,
    action: 'created',
    detail: `Visit date: ${params.consultationDate}`,
  });

  return { ok: true, data: summary };
}

export async function addConsultationNote(params: {
  appointmentId: string;
  patientId: string;
  authorId: string;
  authorRole: 'doctor' | 'patient';
  noteText: string;
}): Promise<ServiceResult<ConsultationNoteRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const clean = sanitizePlainText(params.noteText);
  if (!clean) {
    return { ok: false, code: 'validation', error: 'Note text is required.', data: null };
  }
  const { data, error } = await supabase
    .from('consultation_notes')
    .insert({
      appointment_id: params.appointmentId,
      patient_id: params.patientId,
      author_id: params.authorId,
      author_role: params.authorRole,
      note_text: clean.slice(0, 3000),
    })
    .select('*')
    .single();
  if (error) return handleError(error, null);
  return { ok: true, data: data as ConsultationNoteRecord };
}

export async function fetchPatientFollowUps(
  patientId: string
): Promise<ServiceResult<FollowUpTaskRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: [] };
  }
  const { data, error } = await supabase
    .from('follow_up_tasks')
    .select('*, doctor_profile:doctor_profiles(full_name, specialization, slug)')
    .eq('patient_id', patientId)
    .order('suggested_date', { ascending: true });
  if (error) return handleError(error, []);
  return { ok: true, data: (data ?? []) as FollowUpTaskRecord[] };
}

export async function fetchPatientSummaries(
  patientId: string
): Promise<ServiceResult<ConsultationSummaryRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: [] };
  }
  const { data, error } = await supabase
    .from('consultation_summaries')
    .select('*, doctor_profile:doctor_profiles(full_name, specialization, registration_number)')
    .eq('patient_id', patientId)
    .order('consultation_date', { ascending: false });
  if (error) return handleError(error, []);
  return { ok: true, data: (data ?? []) as ConsultationSummaryRecord[] };
}

export async function updateFollowUpTaskStatus(
  taskId: string,
  status: FollowUpTaskRecord['status']
): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: false };
  }
  const { error } = await supabase.from('follow_up_tasks').update({ status }).eq('id', taskId);
  if (error) return handleError(error, false);
  return { ok: true, data: true };
}
