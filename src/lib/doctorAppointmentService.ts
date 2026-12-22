import { isSupabaseConfigured, supabase } from './supabase';
import type { ServiceResult } from './authService';
import type {
  AppointmentDocumentRecord,
  AppointmentRecord,
  AppointmentStatus,
  AppointmentStatusHistoryRecord,
  AvailabilityEntryType,
  ConsultationMethod,
  DoctorAvailabilityRecord,
  DoctorCredentialRecord,
  DoctorProfileRecord,
  DoctorVerificationRecord,
  DoctorVerificationStatus,
  TimeSlotInterval,
  UserNotificationRecord,
} from '../types/database';
import {
  MAX_APPOINTMENT_DOC_BYTES,
  MAX_CREDENTIAL_BYTES,
  slugifyDoctorName,
  validateSupportingFile,
} from '../utils/appointmentUtils';
import { sanitizeSingleLine } from '../utils/validation';

const NOT_CONFIGURED_MSG =
  'Supabase database is not configured yet. Connect VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and run migration 0003_phase4_doctors_appointments.sql.';

const SCHEMA_PENDING_MSG =
  'Database migration 0003_phase4_doctors_appointments.sql has not been applied to the connected Supabase project yet.';

function isMissingTableOrColumnError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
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
  if (isMissingTableOrColumnError(error)) {
    return { ok: false, code: 'schema_pending', error: SCHEMA_PENDING_MSG, data: fallback };
  }
  return { ok: false, code: 'network', error: error.message ?? 'Database request failed.', data: fallback };
}

function handlePublicReadError<T>(error: { code?: string; message?: string }, fallback: T): ServiceResult<T> {
  const msg = (error.message ?? '').toLowerCase();
  if (isMissingTableOrColumnError(error) || error.code === '42501' || msg.includes('permission denied')) {
    return { ok: false, code: 'schema_pending', error: SCHEMA_PENDING_MSG, data: fallback };
  }
  return { ok: false, code: 'network', error: error.message ?? 'Database request failed.', data: fallback };
}

// =========================================================================
// Public Doctor Directory & Profile
// =========================================================================

export async function fetchVerifiedDoctors(): Promise<ServiceResult<DoctorProfileRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: [] };
  }
  const { data, error } = await supabase
    .from('doctor_profiles')
    .select('*')
    .eq('verification_status', 'verified')
    .order('full_name', { ascending: true });
  if (error) return handlePublicReadError(error, []);
  return { ok: true, data: (data ?? []) as DoctorProfileRecord[] };
}

export async function fetchDoctorBySlugOrId(
  slugOrId: string
): Promise<ServiceResult<DoctorProfileRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const clean = slugOrId.trim();
  if (!clean) return { ok: true, data: null };
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean);
  const { data, error } = await supabase
    .from('doctor_profiles')
    .select('*')
    .eq(isUuid ? 'user_id' : 'slug', clean)
    .maybeSingle();
  if (error) return handlePublicReadError(error, null);
  return { ok: true, data: (data as DoctorProfileRecord | null) ?? null };
}

export async function fetchDoctorAvailability(
  doctorId: string
): Promise<ServiceResult<DoctorAvailabilityRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: [] };
  }
  const { data, error } = await supabase
    .from('doctor_availability')
    .select('*')
    .eq('doctor_id', doctorId)
    .eq('is_active', true)
    .order('entry_type', { ascending: true })
    .order('day_of_week', { ascending: true })
    .order('specific_date', { ascending: true })
    .order('start_time', { ascending: true });
  if (error) return handlePublicReadError(error, []);
  return { ok: true, data: (data ?? []) as DoctorAvailabilityRecord[] };
}

export async function fetchDoctorBookedSlots(
  doctorId: string,
  rangeStartIso: string,
  rangeEndIso: string
): Promise<ServiceResult<TimeSlotInterval[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: [] };
  }
  const { data, error } = await supabase.rpc('get_doctor_booked_slots', {
    p_doctor_id: doctorId,
    p_range_start: rangeStartIso,
    p_range_end: rangeEndIso,
  });
  if (error) return handlePublicReadError(error, []);
  return { ok: true, data: (data ?? []) as TimeSlotInterval[] };
}

// =========================================================================
// Doctor Extended Profile, Availability & Credentials Management
// =========================================================================

export async function updateDoctorExtendedProfile(
  doctorId: string,
  patch: {
    full_name: string;
    bio?: string;
    specialization?: string;
    qualifications?: string;
    registration_number?: string;
    hospital_affiliation?: string;
    province?: string;
    district?: string;
    municipality?: string;
    consultation_methods: ConsultationMethod[];
    consultation_fee_npr?: number | null;
    slot_duration_minutes?: number;
    booking_instructions?: string;
  }
): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG };
  }
  const fullName = sanitizeSingleLine(patch.full_name);
  const { error } = await supabase
    .from('doctor_profiles')
    .update({
      full_name: fullName,
      slug: slugifyDoctorName(fullName, doctorId),
      bio: patch.bio ? sanitizeSingleLine(patch.bio) : null,
      specialization: patch.specialization ? sanitizeSingleLine(patch.specialization) : null,
      qualifications: patch.qualifications ? sanitizeSingleLine(patch.qualifications) : null,
      registration_number: patch.registration_number ? sanitizeSingleLine(patch.registration_number) : null,
      hospital_affiliation: patch.hospital_affiliation ? sanitizeSingleLine(patch.hospital_affiliation) : null,
      province: patch.province ? sanitizeSingleLine(patch.province) : null,
      district: patch.district ? sanitizeSingleLine(patch.district) : null,
      municipality: patch.municipality ? sanitizeSingleLine(patch.municipality) : null,
      consultation_methods: patch.consultation_methods,
      consultation_fee_npr:
        typeof patch.consultation_fee_npr === 'number' && Number.isFinite(patch.consultation_fee_npr)
          ? Math.max(0, Math.floor(patch.consultation_fee_npr))
          : null,
      slot_duration_minutes: Math.max(10, Math.min(120, patch.slot_duration_minutes ?? 30)),
      booking_instructions: patch.booking_instructions ? sanitizeSingleLine(patch.booking_instructions) : null,
    })
    .eq('user_id', doctorId);
  if (error) return handleError(error, null);
  return { ok: true, data: null };
}

export async function addDoctorAvailabilityEntry(input: {
  doctor_id: string;
  entry_type: AvailabilityEntryType;
  day_of_week: number | null;
  specific_date: string | null;
  start_time: string | null;
  end_time: string | null;
  slot_duration_minutes: number;
  consultation_methods: ConsultationMethod[];
  note?: string;
}): Promise<ServiceResult<DoctorAvailabilityRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG };
  }
  const { data, error } = await supabase
    .from('doctor_availability')
    .insert({
      doctor_id: input.doctor_id,
      entry_type: input.entry_type,
      day_of_week: input.day_of_week,
      specific_date: input.specific_date,
      start_time: input.start_time,
      end_time: input.end_time,
      slot_duration_minutes: input.slot_duration_minutes,
      consultation_methods: input.consultation_methods,
      timezone: 'Asia/Kathmandu',
      note: input.note ? sanitizeSingleLine(input.note) : null,
      is_active: true,
    })
    .select('*')
    .single();
  if (error) return handleError(error, null);
  return { ok: true, data: data as DoctorAvailabilityRecord };
}

export async function removeDoctorAvailabilityEntry(id: string): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG };
  }
  const { error } = await supabase.from('doctor_availability').delete().eq('id', id);
  if (error) return handleError(error, null);
  return { ok: true, data: null };
}

export async function fetchDoctorCredentials(
  doctorId: string
): Promise<ServiceResult<DoctorCredentialRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: [] };
  }
  const { data, error } = await supabase
    .from('doctor_credentials')
    .select('*')
    .eq('doctor_id', doctorId)
    .order('created_at', { ascending: false });
  if (error) return handleError(error, []);
  return { ok: true, data: (data ?? []) as DoctorCredentialRecord[] };
}

export async function submitDoctorCredential(params: {
  doctor_id: string;
  credential_type: DoctorCredentialRecord['credential_type'];
  title: string;
  issuing_authority?: string;
  credential_number?: string;
  issued_on?: string | null;
  expires_on?: string | null;
  file?: File | null;
}): Promise<ServiceResult<DoctorCredentialRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG };
  }

  let storagePath: string | null = null;
  let fileName: string | null = null;
  let mimeType: string | null = null;
  let fileSizeBytes: number | null = null;

  if (params.file) {
    const check = validateSupportingFile(params.file, MAX_CREDENTIAL_BYTES);
    if (!check.valid) {
      return { ok: false, code: 'validation', error: check.error };
    }
    const safeName = params.file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
    storagePath = `${params.doctor_id}/${Date.now()}-${safeName}`;
    const { error: uploadErr } = await supabase.storage
      .from('doctor-credentials')
      .upload(storagePath, params.file, { contentType: params.file.type, upsert: false });
    if (uploadErr) return { ok: false, code: 'network', error: uploadErr.message };
    fileName = params.file.name.slice(0, 180);
    mimeType = params.file.type;
    fileSizeBytes = params.file.size;
  }

  const { data, error } = await supabase
    .from('doctor_credentials')
    .insert({
      doctor_id: params.doctor_id,
      credential_type: params.credential_type,
      title: sanitizeSingleLine(params.title),
      issuing_authority: params.issuing_authority ? sanitizeSingleLine(params.issuing_authority) : null,
      credential_number: params.credential_number ? sanitizeSingleLine(params.credential_number) : null,
      issued_on: params.issued_on || null,
      expires_on: params.expires_on || null,
      storage_path: storagePath,
      file_name: fileName,
      mime_type: mimeType,
      file_size_bytes: fileSizeBytes,
      review_status: 'pending',
    })
    .select('*')
    .single();
  if (error) return handleError(error, null);
  return { ok: true, data: data as DoctorCredentialRecord };
}

export async function createSignedDocumentUrl(
  bucket: 'doctor-credentials' | 'appointment-documents',
  storagePath: string
): Promise<ServiceResult<string | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(storagePath, 120);
  if (error) return { ok: false, code: 'unauthorized', error: error.message, data: null };
  return { ok: true, data: data?.signedUrl ?? null };
}

// =========================================================================
// Admin Verification Queue
// =========================================================================

export async function fetchAllDoctorsForAdmin(): Promise<ServiceResult<DoctorProfileRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: [] };
  }
  const { data, error } = await supabase
    .from('doctor_profiles')
    .select('*')
    .order('updated_at', { ascending: false });
  if (error) return handleError(error, []);
  return { ok: true, data: (data ?? []) as DoctorProfileRecord[] };
}

export async function fetchDoctorVerificationLogs(
  doctorId: string
): Promise<ServiceResult<DoctorVerificationRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: [] };
  }
  const { data, error } = await supabase
    .from('doctor_verifications')
    .select('*')
    .eq('doctor_id', doctorId)
    .order('reviewed_at', { ascending: false });
  if (error) return handleError(error, []);
  return { ok: true, data: (data ?? []) as DoctorVerificationRecord[] };
}

export async function reviewDoctorVerificationAsAdmin(params: {
  doctorId: string;
  newStatus: DoctorVerificationStatus;
  actionType: DoctorVerificationRecord['action_type'];
  notes?: string;
}): Promise<ServiceResult<DoctorProfileRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG };
  }
  const { data, error } = await supabase.rpc('review_doctor_verification', {
    p_doctor_id: params.doctorId,
    p_new_status: params.newStatus,
    p_action_type: params.actionType,
    p_notes: params.notes ? sanitizeSingleLine(params.notes) : null,
  });
  if (error) return handleError(error, null);
  return { ok: true, data: (data as DoctorProfileRecord) ?? null };
}

// =========================================================================
// Appointments (Transaction-Safe RPCs + Preparation + Notifications)
// =========================================================================

export async function bookAppointment(params: {
  doctorId: string;
  scheduledStartIso: string;
  scheduledEndIso: string;
  appointmentType: ConsultationMethod;
  reasonForVisit?: string;
  patientQuestions?: string;
}): Promise<ServiceResult<AppointmentRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG };
  }
  const { data, error } = await supabase.rpc('book_appointment', {
    p_doctor_id: params.doctorId,
    p_scheduled_start: params.scheduledStartIso,
    p_scheduled_end: params.scheduledEndIso,
    p_appointment_type: params.appointmentType,
    p_reason_for_visit: params.reasonForVisit ? sanitizeSingleLine(params.reasonForVisit) : null,
    p_patient_questions: params.patientQuestions ? sanitizeSingleLine(params.patientQuestions) : null,
  });
  if (error) return handleError(error, null);
  return { ok: true, data: (data as AppointmentRecord) ?? null };
}

export async function fetchMyAppointments(): Promise<ServiceResult<AppointmentRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: [] };
  }
  const { data, error } = await supabase
    .from('appointments')
    .select('*, doctor_profile:doctor_profiles(user_id, full_name, specialization, hospital_affiliation, slug, verification_status)')
    .order('scheduled_start', { ascending: false });
  if (error) return handleError(error, []);
  return { ok: true, data: (data ?? []) as unknown as AppointmentRecord[] };
}

export async function fetchAppointmentDetail(
  appointmentId: string
): Promise<
  ServiceResult<{
    appointment: AppointmentRecord;
    history: AppointmentStatusHistoryRecord[];
    documents: AppointmentDocumentRecord[];
  } | null>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const [apptRes, histRes, docRes] = await Promise.all([
    supabase
      .from('appointments')
      .select('*, doctor_profile:doctor_profiles(user_id, full_name, specialization, hospital_affiliation, slug, verification_status, booking_instructions)')
      .eq('id', appointmentId)
      .maybeSingle(),
    supabase
      .from('appointment_status_history')
      .select('*')
      .eq('appointment_id', appointmentId)
      .order('changed_at', { ascending: false }),
    supabase
      .from('appointment_documents')
      .select('*')
      .eq('appointment_id', appointmentId)
      .order('created_at', { ascending: false }),
  ]);

  if (apptRes.error) return handleError(apptRes.error, null);
  if (!apptRes.data) return { ok: true, data: null };

  return {
    ok: true,
    data: {
      appointment: apptRes.data as unknown as AppointmentRecord,
      history: (histRes.data ?? []) as AppointmentStatusHistoryRecord[],
      documents: (docRes.data ?? []) as AppointmentDocumentRecord[],
    },
  };
}

export async function transitionAppointmentStatus(params: {
  appointmentId: string;
  newStatus: AppointmentStatus;
  note?: string;
  newStartIso?: string | null;
  newEndIso?: string | null;
  followUpRequired?: boolean | null;
  followUpDate?: string | null;
  followUpInstructions?: string | null;
}): Promise<ServiceResult<AppointmentRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG };
  }
  const { data, error } = await supabase.rpc('transition_appointment_status', {
    p_appointment_id: params.appointmentId,
    p_new_status: params.newStatus,
    p_note: params.note ? sanitizeSingleLine(params.note) : null,
    p_new_start: params.newStartIso ?? null,
    p_new_end: params.newEndIso ?? null,
    p_follow_up_required: params.followUpRequired ?? null,
    p_follow_up_date: params.followUpDate || null,
    p_follow_up_instructions: params.followUpInstructions
      ? sanitizeSingleLine(params.followUpInstructions)
      : null,
  });
  if (error) return handleError(error, null);
  return { ok: true, data: (data as AppointmentRecord) ?? null };
}

export async function updateAppointmentPatientQuestions(
  appointmentId: string,
  patientQuestions: string
): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG };
  }
  const { error } = await supabase
    .from('appointments')
    .update({ patient_questions: sanitizeSingleLine(patientQuestions) || null })
    .eq('id', appointmentId);
  if (error) return handleError(error, null);
  return { ok: true, data: null };
}

export async function uploadAppointmentDocument(params: {
  appointmentId: string;
  uploadedBy: string;
  file: File;
  note?: string;
}): Promise<ServiceResult<AppointmentDocumentRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG };
  }
  const check = validateSupportingFile(params.file, MAX_APPOINTMENT_DOC_BYTES);
  if (!check.valid) return { ok: false, code: 'validation', error: check.error };

  const safeName = params.file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
  const storagePath = `${params.appointmentId}/${Date.now()}-${safeName}`;
  const { error: uploadErr } = await supabase.storage
    .from('appointment-documents')
    .upload(storagePath, params.file, { contentType: params.file.type, upsert: false });
  if (uploadErr) return { ok: false, code: 'network', error: uploadErr.message };

  const { data, error } = await supabase
    .from('appointment_documents')
    .insert({
      appointment_id: params.appointmentId,
      uploaded_by: params.uploadedBy,
      file_name: params.file.name.slice(0, 180),
      storage_path: storagePath,
      mime_type: params.file.type,
      file_size_bytes: params.file.size,
      note: params.note ? sanitizeSingleLine(params.note) : null,
    })
    .select('*')
    .single();
  if (error) return handleError(error, null);
  return { ok: true, data: data as AppointmentDocumentRecord };
}

export async function fetchMyNotifications(): Promise<ServiceResult<UserNotificationRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: [] };
  }
  const { data, error } = await supabase
    .from('user_notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) return handleError(error, []);
  return { ok: true, data: (data ?? []) as UserNotificationRecord[] };
}

export async function markNotificationRead(id: string): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG };
  }
  const { error } = await supabase
    .from('user_notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', id);
  if (error) return handleError(error, null);
  return { ok: true, data: null };
}
