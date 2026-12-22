import type {
  AppointmentRecord,
  CaregiverPermissionRecord,
  CaregiverPermissionScope,
  FollowUpTaskRecord,
  MaternalDocumentRecord,
  MaternalTimelineEntry,
  MaternalVisitRecord,
  PregnancyRecord,
} from '../types/database';
import type { MaternalEducationCategory, MaternalEducationTopic } from '../data/maternalEducation';

export const ALL_CAREGIVER_SCOPES: CaregiverPermissionScope[] = [
  'view_pregnancy_overview',
  'view_timeline',
  'view_selected_documents',
  'view_newborn',
  'assist_appointments',
  'receive_reminders',
];

export interface EstimatedPregnancyWeek {
  week: number;
  day: number;
  basis: 'start_date' | 'due_date' | 'clinician_due_date';
  isEstimate: true;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DAY_MS = 86_400_000;
const FULL_TERM_DAYS = 280; // 40 weeks

function parseDateKeyUtc(dateKey: string | null | undefined): number | null {
  if (!dateKey || !DATE_RE.test(dateKey)) return null;
  const [y, m, d] = dateKey.split('-').map(Number);
  const ts = Date.UTC(y, m - 1, d);
  const check = new Date(ts);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return ts;
}

/**
 * Computes an informational gestational week estimate from user-entered dates.
 * Always returns `isEstimate: true` — NEVER presented as a clinical assessment.
 * Returns null if dates are missing, invalid, or outside a plausible 0..45 week window.
 */
export function calculateEstimatedPregnancyWeek(params: {
  pregnancyStartDate?: string | null;
  estimatedDueDate?: string | null;
  clinicianConfirmedDueDate?: string | null;
  todayDateKey: string;
}): EstimatedPregnancyWeek | null {
  const todayUtc = parseDateKeyUtc(params.todayDateKey);
  if (todayUtc === null) return null;

  let elapsedDays: number | null = null;
  let basis: EstimatedPregnancyWeek['basis'] | null = null;

  const clinicianDueUtc = parseDateKeyUtc(params.clinicianConfirmedDueDate);
  const estDueUtc = parseDateKeyUtc(params.estimatedDueDate);
  const startUtc = parseDateKeyUtc(params.pregnancyStartDate);

  if (clinicianDueUtc !== null) {
    elapsedDays = FULL_TERM_DAYS - Math.round((clinicianDueUtc - todayUtc) / DAY_MS);
    basis = 'clinician_due_date';
  } else if (startUtc !== null) {
    elapsedDays = Math.round((todayUtc - startUtc) / DAY_MS);
    basis = 'start_date';
  } else if (estDueUtc !== null) {
    elapsedDays = FULL_TERM_DAYS - Math.round((estDueUtc - todayUtc) / DAY_MS);
    basis = 'due_date';
  }

  if (elapsedDays === null || basis === null) return null;
  if (elapsedDays < 0 || elapsedDays > 45 * 7 + 6) return null;

  return {
    week: Math.floor(elapsedDays / 7),
    day: elapsedDays % 7,
    basis,
    isEstimate: true,
  };
}

export function buildMaternalTimeline(params: {
  pregnancy: PregnancyRecord | null;
  visits: MaternalVisitRecord[];
  appointments?: AppointmentRecord[];
  documents: MaternalDocumentRecord[];
  followUps?: FollowUpTaskRecord[];
  labels?: {
    profileCreated?: string;
    estimatedDue?: string;
    clinicianDue?: string;
    antenatalVisit?: string;
    postnatalVisit?: string;
    appointment?: string;
    document?: string;
    followUp?: string;
  };
}): MaternalTimelineEntry[] {
  const entries: MaternalTimelineEntry[] = [];
  const L = params.labels ?? {};

  if (params.pregnancy) {
    if (params.pregnancy.pregnancy_start_date) {
      entries.push({
        id: `preg-start-${params.pregnancy.id}`,
        date: params.pregnancy.pregnancy_start_date,
        type: 'profile',
        title: L.profileCreated ?? 'Pregnancy profile start date',
        subtitle: params.pregnancy.provider_name ?? params.pregnancy.facility_name ?? '',
        authorRole: 'patient',
      });
    }
    if (params.pregnancy.estimated_due_date) {
      entries.push({
        id: `preg-edd-${params.pregnancy.id}`,
        date: params.pregnancy.estimated_due_date,
        type: 'profile',
        title: L.estimatedDue ?? 'Estimated due date (user-entered)',
        subtitle: params.pregnancy.facility_name ?? '',
        authorRole: 'patient',
      });
    }
    if (params.pregnancy.clinician_confirmed_due_date) {
      entries.push({
        id: `preg-cdd-${params.pregnancy.id}`,
        date: params.pregnancy.clinician_confirmed_due_date,
        type: 'profile',
        title: L.clinicianDue ?? 'Clinician-confirmed due date',
        subtitle: params.pregnancy.provider_name ?? '',
        authorRole: 'doctor',
      });
    }
  }

  for (const visit of params.visits) {
    entries.push({
      id: `visit-${visit.id}`,
      date: visit.visit_date,
      type: visit.visit_phase === 'postnatal' ? 'postnatal_visit' : 'antenatal_visit',
      title:
        visit.visit_phase === 'postnatal'
          ? L.postnatalVisit ?? 'Postnatal visit'
          : L.antenatalVisit ?? 'Antenatal visit',
      subtitle:
        visit.clinician_instructions ||
        visit.notes ||
        visit.provider_name ||
        visit.facility_name ||
        '',
      authorRole: visit.author_role,
    });
    if (visit.follow_up_date) {
      entries.push({
        id: `visit-fu-${visit.id}`,
        date: visit.follow_up_date,
        type: 'follow_up',
        title: L.followUp ?? 'Scheduled follow-up checkup',
        subtitle: visit.provider_name ?? visit.facility_name ?? '',
        authorRole: visit.author_role,
      });
    }
  }

  for (const apt of params.appointments ?? []) {
    const dateKey = apt.scheduled_start.slice(0, 10);
    entries.push({
      id: `apt-${apt.id}`,
      date: dateKey,
      type: 'appointment',
      title: `${L.appointment ?? 'Appointment'} · ${apt.reference_code}`,
      subtitle: apt.reason_for_visit || apt.status,
      authorRole: 'patient',
    });
  }

  for (const doc of params.documents) {
    entries.push({
      id: `doc-${doc.id}`,
      date: doc.document_date,
      type: 'document',
      title: doc.title || L.document || 'Private document',
      subtitle: doc.file_name,
      authorRole: doc.author_role,
    });
  }

  for (const fu of params.followUps ?? []) {
    if (fu.suggested_date) {
      entries.push({
        id: `fu-${fu.id}`,
        date: fu.suggested_date,
        type: 'follow_up',
        title: L.followUp ?? 'Follow-up reminder',
        subtitle: fu.instructions ?? '',
        authorRole: 'doctor',
      });
    }
  }

  return entries.sort((a, b) => b.date.localeCompare(a.date));
}

export function hasCaregiverPermissionScope(
  permission: CaregiverPermissionRecord | null | undefined,
  scope: CaregiverPermissionScope
): boolean {
  if (!permission) return false;
  if (!permission.is_active) return false;
  if (permission.revoked_at !== null) return false;
  if (!permission.guardian_consent_confirmed) return false;
  return permission.allowed_scopes.includes(scope);
}

export function canCaregiverAccessDocument(
  permission: CaregiverPermissionRecord | null | undefined,
  documentId: string
): boolean {
  if (!hasCaregiverPermissionScope(permission, 'view_selected_documents')) {
    return false;
  }
  return Boolean(permission && permission.selected_document_ids.includes(documentId));
}

export function validatePregnancyForm(input: {
  pregnancyStartDate?: string;
  estimatedDueDate?: string;
  clinicianConfirmedDueDate?: string;
  emergencyContactPhone?: string;
}): { valid: boolean; error?: string } {
  const fields = [
    input.pregnancyStartDate,
    input.estimatedDueDate,
    input.clinicianConfirmedDueDate,
  ];
  for (const val of fields) {
    if (val && parseDateKeyUtc(val) === null) {
      return { valid: false, error: 'Please use valid dates in YYYY-MM-DD format.' };
    }
  }
  const startUtc = parseDateKeyUtc(input.pregnancyStartDate);
  const dueUtc = parseDateKeyUtc(input.estimatedDueDate);
  if (startUtc !== null && dueUtc !== null && dueUtc < startUtc) {
    return {
      valid: false,
      error: 'Estimated due date cannot be earlier than the pregnancy start date.',
    };
  }
  if (input.emergencyContactPhone && input.emergencyContactPhone.trim().length > 0) {
    const cleaned = input.emergencyContactPhone.replace(/[\s\-+()]/g, '');
    if (!/^\d{3,15}$/.test(cleaned)) {
      return { valid: false, error: 'Enter a valid emergency contact phone number.' };
    }
  }
  return { valid: true };
}

export function validateNewbornForm(input: {
  displayName: string;
  birthDate: string;
  guardianConsentConfirmed: boolean;
}): { valid: boolean; error?: string } {
  if (!input.displayName.trim()) {
    return { valid: false, error: 'Please enter a name or label for the newborn profile.' };
  }
  if (parseDateKeyUtc(input.birthDate) === null) {
    return { valid: false, error: 'Please provide a valid birth date.' };
  }
  if (!input.guardianConsentConfirmed) {
    return {
      valid: false,
      error: 'Parent or legal guardian consent must be confirmed to create a newborn profile.',
    };
  }
  return { valid: true };
}

export function validateCaregiverInvite(input: {
  invitedEmail: string;
  caregiverLabel: string;
  relationship: string;
  allowedScopes: CaregiverPermissionScope[];
  guardianConsentConfirmed: boolean;
}): { valid: boolean; error?: string } {
  if (!EMAIL_RE.test(input.invitedEmail.trim())) {
    return { valid: false, error: 'Please enter a valid caregiver email address.' };
  }
  if (!input.caregiverLabel.trim()) {
    return { valid: false, error: 'Please enter a name or label for the caregiver.' };
  }
  if (!input.relationship.trim()) {
    return { valid: false, error: 'Please enter your relationship with this caregiver.' };
  }
  if (input.allowedScopes.length === 0) {
    return { valid: false, error: 'Select at least one explicit permission scope.' };
  }
  if (!input.guardianConsentConfirmed) {
    return {
      valid: false,
      error: 'Please confirm explicit consent before inviting a caregiver.',
    };
  }
  return { valid: true };
}

export function filterMaternalEducation(
  topics: MaternalEducationTopic[],
  category: MaternalEducationCategory | 'all'
): MaternalEducationTopic[] {
  if (category === 'all') return topics;
  return topics.filter((topic) => topic.category === category);
}
