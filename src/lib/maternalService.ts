import { isSupabaseConfigured, supabase } from './supabase';
import type { ServiceResult } from './authService';
import { logMedicalRecordAccess } from './recordsMedicationService';
import type {
  CaregiverInvitationRecord,
  CaregiverPermissionRecord,
  CaregiverPermissionScope,
  MaternalDocumentRecord,
  MaternalDocCategory,
  MaternalMeasurementRecord,
  MaternalVisitPhase,
  MaternalVisitRecord,
  NewbornRecord,
  NewbornVisitRecord,
  NewbornVisitType,
  PregnancyRecord,
  PregnancyStatus,
} from '../types/database';
import {
  validateCaregiverInvite,
  validateNewbornForm,
  validatePregnancyForm,
} from '../utils/maternalUtils';
import { validateMedicalFile } from '../utils/medicationUtils';
import { sanitizePlainText, sanitizeSingleLine } from '../utils/validation';

const NOT_CONFIGURED_MSG =
  'Supabase database is not configured yet. Connect VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and run migration 0005_phase6_maternal_newborn_care.sql.';

const SCHEMA_PENDING_MSG =
  'Database migration 0005_phase6_maternal_newborn_care.sql has not been applied to the connected Supabase project yet.';

const STORAGE_BUCKET = 'medical-records';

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

async function generateTokenHash(): Promise<{ tokenHash: string }> {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const rawHex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const encoded = new TextEncoder().encode(rawHex);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  const tokenHash = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  // Only the SHA-256 hash is returned and persisted; the plaintext secret is discarded.
  return { tokenHash };
}

export interface MaternalWorkspaceData {
  pregnancyRecords: PregnancyRecord[];
  maternalVisits: MaternalVisitRecord[];
  maternalMeasurements: MaternalMeasurementRecord[];
  newbornRecords: NewbornRecord[];
  newbornVisits: NewbornVisitRecord[];
  maternalDocuments: MaternalDocumentRecord[];
  caregiverInvitations: CaregiverInvitationRecord[];
  caregiverPermissions: CaregiverPermissionRecord[];
}

export const EMPTY_MATERNAL_WORKSPACE: MaternalWorkspaceData = {
  pregnancyRecords: [],
  maternalVisits: [],
  maternalMeasurements: [],
  newbornRecords: [],
  newbornVisits: [],
  maternalDocuments: [],
  caregiverInvitations: [],
  caregiverPermissions: [],
};

export async function fetchMaternalWorkspace(
  patientId: string
): Promise<ServiceResult<MaternalWorkspaceData>> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      code: 'not_configured',
      error: NOT_CONFIGURED_MSG,
      data: EMPTY_MATERNAL_WORKSPACE,
    };
  }

  const [
    pregRes,
    visitsRes,
    measRes,
    nbRes,
    nbVisitsRes,
    docsRes,
    invRes,
    permRes,
  ] = await Promise.all([
    supabase
      .from('pregnancy_records')
      .select('*')
      .eq('patient_id', patientId)
      .order('created_at', { ascending: false }),
    supabase
      .from('maternal_visits')
      .select('*')
      .eq('patient_id', patientId)
      .order('visit_date', { ascending: false }),
    supabase
      .from('maternal_measurements')
      .select('*')
      .eq('patient_id', patientId)
      .order('recorded_on', { ascending: false }),
    supabase
      .from('newborn_records')
      .select('*')
      .eq('patient_id', patientId)
      .order('birth_date', { ascending: false }),
    supabase
      .from('newborn_visits')
      .select('*')
      .eq('patient_id', patientId)
      .order('visit_date', { ascending: false }),
    supabase
      .from('maternal_documents')
      .select('*')
      .eq('patient_id', patientId)
      .order('document_date', { ascending: false }),
    supabase
      .from('caregiver_invitations')
      .select(
        'id, patient_id, invited_email, caregiver_label, relationship, allowed_scopes, selected_document_ids, guardian_consent_confirmed, status, expires_at, created_at, updated_at'
      )
      .eq('patient_id', patientId)
      .order('created_at', { ascending: false }),
    supabase
      .from('caregiver_permissions')
      .select('*')
      .eq('patient_id', patientId)
      .order('granted_at', { ascending: false }),
  ]);

  const firstError =
    pregRes.error ||
    visitsRes.error ||
    measRes.error ||
    nbRes.error ||
    nbVisitsRes.error ||
    docsRes.error ||
    invRes.error ||
    permRes.error;

  if (firstError) {
    return handleError(firstError, EMPTY_MATERNAL_WORKSPACE);
  }

  return {
    ok: true,
    data: {
      pregnancyRecords: (pregRes.data ?? []) as PregnancyRecord[],
      maternalVisits: (visitsRes.data ?? []) as MaternalVisitRecord[],
      maternalMeasurements: (measRes.data ?? []) as MaternalMeasurementRecord[],
      newbornRecords: (nbRes.data ?? []) as NewbornRecord[],
      newbornVisits: (nbVisitsRes.data ?? []) as NewbornVisitRecord[],
      maternalDocuments: (docsRes.data ?? []) as MaternalDocumentRecord[],
      caregiverInvitations: (invRes.data ?? []) as CaregiverInvitationRecord[],
      caregiverPermissions: (permRes.data ?? []) as CaregiverPermissionRecord[],
    },
  };
}

export async function savePregnancyProfile(params: {
  id?: string | null;
  patientId: string;
  status: PregnancyStatus;
  pregnancyStartDate?: string;
  estimatedDueDate?: string;
  clinicianConfirmedDueDate?: string;
  relevantHistory?: string;
  allergies?: string;
  providerName?: string;
  facilityName?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
}): Promise<ServiceResult<PregnancyRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const check = validatePregnancyForm({
    pregnancyStartDate: params.pregnancyStartDate,
    estimatedDueDate: params.estimatedDueDate,
    clinicianConfirmedDueDate: params.clinicianConfirmedDueDate,
    emergencyContactPhone: params.emergencyContactPhone,
  });
  if (!check.valid) {
    return { ok: false, code: 'validation', error: check.error, data: null };
  }

  const payload = {
    patient_id: params.patientId,
    status: params.status,
    pregnancy_start_date: params.pregnancyStartDate || null,
    estimated_due_date: params.estimatedDueDate || null,
    clinician_confirmed_due_date: params.clinicianConfirmedDueDate || null,
    relevant_history: params.relevantHistory ? sanitizePlainText(params.relevantHistory) : null,
    allergies: params.allergies ? sanitizePlainText(params.allergies) : null,
    provider_name: params.providerName ? sanitizeSingleLine(params.providerName) : null,
    facility_name: params.facilityName ? sanitizeSingleLine(params.facilityName) : null,
    emergency_contact_name: params.emergencyContactName
      ? sanitizeSingleLine(params.emergencyContactName)
      : null,
    emergency_contact_phone: params.emergencyContactPhone
      ? sanitizeSingleLine(params.emergencyContactPhone)
      : null,
  };

  const query = params.id
    ? supabase
        .from('pregnancy_records')
        .update(payload)
        .eq('id', params.id)
        .eq('patient_id', params.patientId)
        .select('*')
        .single()
    : supabase.from('pregnancy_records').insert(payload).select('*').single();

  const { data, error } = await query;
  if (error) return handleError(error, null);
  return { ok: true, data: data as PregnancyRecord };
}

export async function deactivatePregnancyProfile(params: {
  id: string;
  patientId: string;
  reason?: string;
}): Promise<ServiceResult<PregnancyRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const { data, error } = await supabase
    .from('pregnancy_records')
    .update({
      status: 'deactivated',
      deactivated_at: new Date().toISOString(),
      deactivation_reason: params.reason ? sanitizePlainText(params.reason) : null,
    })
    .eq('id', params.id)
    .eq('patient_id', params.patientId)
    .select('*')
    .single();
  if (error) return handleError(error, null);
  return { ok: true, data: data as PregnancyRecord };
}

export async function addMaternalVisit(params: {
  pregnancyId: string;
  patientId: string;
  visitPhase: MaternalVisitPhase;
  visitDate: string;
  providerName?: string;
  facilityName?: string;
  authorId: string;
  authorRole: 'patient' | 'doctor';
  notes?: string;
  clinicianInstructions?: string;
  followUpDate?: string;
}): Promise<ServiceResult<MaternalVisitRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const { data, error } = await supabase
    .from('maternal_visits')
    .insert({
      pregnancy_id: params.pregnancyId,
      patient_id: params.patientId,
      visit_phase: params.visitPhase,
      visit_date: params.visitDate,
      provider_name: params.providerName ? sanitizeSingleLine(params.providerName) : null,
      facility_name: params.facilityName ? sanitizeSingleLine(params.facilityName) : null,
      author_id: params.authorId,
      author_role: params.authorRole,
      notes: params.notes ? sanitizePlainText(params.notes) : null,
      clinician_instructions: params.clinicianInstructions
        ? sanitizePlainText(params.clinicianInstructions)
        : null,
      follow_up_date: params.followUpDate || null,
    })
    .select('*')
    .single();
  if (error) return handleError(error, null);
  return { ok: true, data: data as MaternalVisitRecord };
}

export async function addMaternalMeasurement(params: {
  pregnancyId: string;
  patientId: string;
  measurementType: string;
  measurementValue: string;
  unit?: string;
  recordedOn: string;
  authorId: string;
  authorRole: 'patient' | 'doctor';
  notes?: string;
}): Promise<ServiceResult<MaternalMeasurementRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const measurementType = sanitizeSingleLine(params.measurementType);
  const measurementValue = sanitizeSingleLine(params.measurementValue);
  if (!measurementType || !measurementValue) {
    return {
      ok: false,
      code: 'validation',
      error: 'Measurement label and value are required.',
      data: null,
    };
  }
  const { data, error } = await supabase
    .from('maternal_measurements')
    .insert({
      pregnancy_id: params.pregnancyId,
      patient_id: params.patientId,
      measurement_type: measurementType,
      measurement_value: measurementValue,
      unit: params.unit ? sanitizeSingleLine(params.unit) : null,
      recorded_on: params.recordedOn,
      author_id: params.authorId,
      author_role: params.authorRole,
      notes: params.notes ? sanitizePlainText(params.notes) : null,
    })
    .select('*')
    .single();
  if (error) return handleError(error, null);
  return { ok: true, data: data as MaternalMeasurementRecord };
}

export async function createNewbornProfile(params: {
  patientId: string;
  pregnancyId?: string | null;
  displayName: string;
  birthDate: string;
  birthNotes?: string;
  providerName?: string;
  facilityName?: string;
  guardianConsentConfirmed: boolean;
}): Promise<ServiceResult<NewbornRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const check = validateNewbornForm({
    displayName: params.displayName,
    birthDate: params.birthDate,
    guardianConsentConfirmed: params.guardianConsentConfirmed,
  });
  if (!check.valid) {
    return { ok: false, code: 'validation', error: check.error, data: null };
  }
  const { data, error } = await supabase
    .from('newborn_records')
    .insert({
      patient_id: params.patientId,
      pregnancy_id: params.pregnancyId || null,
      display_name: sanitizeSingleLine(params.displayName),
      birth_date: params.birthDate,
      birth_notes: params.birthNotes ? sanitizePlainText(params.birthNotes) : null,
      provider_name: params.providerName ? sanitizeSingleLine(params.providerName) : null,
      facility_name: params.facilityName ? sanitizeSingleLine(params.facilityName) : null,
      guardian_consent_confirmed: params.guardianConsentConfirmed,
      status: 'active',
    })
    .select('*')
    .single();
  if (error) return handleError(error, null);
  return { ok: true, data: data as NewbornRecord };
}

export async function addNewbornVisit(params: {
  newbornId: string;
  patientId: string;
  visitDate: string;
  visitType: NewbornVisitType;
  providerName?: string;
  authorId: string;
  authorRole: 'patient' | 'doctor';
  summary?: string;
  clinicianMeasurements?: string;
  clinicianInstructions?: string;
  nextDueDate?: string;
  referenceNote?: string;
}): Promise<ServiceResult<NewbornVisitRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const { data, error } = await supabase
    .from('newborn_visits')
    .insert({
      newborn_id: params.newbornId,
      patient_id: params.patientId,
      visit_date: params.visitDate,
      visit_type: params.visitType,
      provider_name: params.providerName ? sanitizeSingleLine(params.providerName) : null,
      author_id: params.authorId,
      author_role: params.authorRole,
      summary: params.summary ? sanitizePlainText(params.summary) : null,
      clinician_measurements: params.clinicianMeasurements
        ? sanitizePlainText(params.clinicianMeasurements)
        : null,
      clinician_instructions: params.clinicianInstructions
        ? sanitizePlainText(params.clinicianInstructions)
        : null,
      next_due_date: params.nextDueDate || null,
      reference_note: params.referenceNote ? sanitizeSingleLine(params.referenceNote) : null,
    })
    .select('*')
    .single();
  if (error) return handleError(error, null);
  return { ok: true, data: data as NewbornVisitRecord };
}

export async function uploadMaternalDocument(params: {
  patientId: string;
  uploadedBy: string;
  authorRole: 'patient' | 'doctor';
  pregnancyId?: string | null;
  newbornId?: string | null;
  docCategory: MaternalDocCategory;
  title: string;
  documentDate: string;
  notes?: string;
  file: File;
}): Promise<ServiceResult<MaternalDocumentRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const title = sanitizeSingleLine(params.title);
  if (!title) {
    return { ok: false, code: 'validation', error: 'Document title is required.', data: null };
  }
  const check = validateMedicalFile({
    name: params.file.name,
    type: params.file.type,
    size: params.file.size,
  });
  if (!check.valid) {
    return { ok: false, code: 'validation', error: check.error, data: null };
  }

  const folder = params.newbornId
    ? `${params.patientId}/newborn/${params.newbornId}`
    : `${params.patientId}/maternal/${params.pregnancyId ?? 'general'}`;
  const storagePath = `${folder}/${Date.now()}-${safeFileSegment(params.file.name)}`;

  const uploadRes = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, params.file, {
      cacheControl: '0',
      upsert: false,
      contentType: params.file.type,
    });
  if (uploadRes.error) {
    return { ok: false, code: 'network', error: uploadRes.error.message, data: null };
  }

  const { data, error } = await supabase
    .from('maternal_documents')
    .insert({
      patient_id: params.patientId,
      pregnancy_id: params.pregnancyId || null,
      newborn_id: params.newbornId || null,
      doc_category: params.docCategory,
      title,
      document_date: params.documentDate,
      uploaded_by: params.uploadedBy,
      author_role: params.authorRole,
      file_name: sanitizeSingleLine(params.file.name).slice(0, 180) || 'document',
      storage_path: storagePath,
      mime_type: params.file.type,
      file_size_bytes: params.file.size,
      notes: params.notes ? sanitizePlainText(params.notes) : null,
    })
    .select('*')
    .single();

  if (error) {
    await supabase.storage.from(STORAGE_BUCKET).remove([storagePath]);
    return handleError(error, null);
  }

  await logMedicalRecordAccess({
    patientId: params.patientId,
    entityType: 'record_file',
    entityId: (data as MaternalDocumentRecord).id,
    action: 'created',
    detail: `maternal_doc:${params.docCategory}`,
  });

  return { ok: true, data: data as MaternalDocumentRecord };
}

export async function createPrivateMaternalDocUrl(params: {
  patientId: string;
  documentId: string;
  storagePath: string;
  action?: 'viewed' | 'downloaded';
}): Promise<ServiceResult<string | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(params.storagePath, 120);
  if (error || !data?.signedUrl) {
    return {
      ok: false,
      code: 'network',
      error: error?.message ?? 'Could not create private document link.',
      data: null,
    };
  }
  await logMedicalRecordAccess({
    patientId: params.patientId,
    entityType: 'record_file',
    entityId: params.documentId,
    action: params.action ?? 'viewed',
    detail: 'maternal_signed_url_120s',
  });
  return { ok: true, data: data.signedUrl };
}

export async function inviteCaregiver(params: {
  patientId: string;
  invitedEmail: string;
  caregiverLabel: string;
  relationship: string;
  allowedScopes: CaregiverPermissionScope[];
  selectedDocumentIds: string[];
  guardianConsentConfirmed: boolean;
}): Promise<ServiceResult<CaregiverInvitationRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const check = validateCaregiverInvite({
    invitedEmail: params.invitedEmail,
    caregiverLabel: params.caregiverLabel,
    relationship: params.relationship,
    allowedScopes: params.allowedScopes,
    guardianConsentConfirmed: params.guardianConsentConfirmed,
  });
  if (!check.valid) {
    return { ok: false, code: 'validation', error: check.error, data: null };
  }

  const { tokenHash } = await generateTokenHash();
  const { data, error } = await supabase
    .from('caregiver_invitations')
    .insert({
      patient_id: params.patientId,
      invited_email: sanitizeSingleLine(params.invitedEmail).toLowerCase(),
      caregiver_label: sanitizeSingleLine(params.caregiverLabel),
      relationship: sanitizeSingleLine(params.relationship),
      allowed_scopes: params.allowedScopes,
      selected_document_ids: params.allowedScopes.includes('view_selected_documents')
        ? params.selectedDocumentIds
        : [],
      guardian_consent_confirmed: true,
      token_hash: tokenHash,
      status: 'pending',
    })
    .select(
      'id, patient_id, invited_email, caregiver_label, relationship, allowed_scopes, selected_document_ids, guardian_consent_confirmed, status, expires_at, created_at, updated_at'
    )
    .single();

  if (error) return handleError(error, null);
  return { ok: true, data: data as CaregiverInvitationRecord };
}

export async function revokeCaregiverPermission(params: {
  id: string;
  patientId: string;
}): Promise<ServiceResult<CaregiverPermissionRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const { data, error } = await supabase
    .from('caregiver_permissions')
    .update({
      is_active: false,
      revoked_at: new Date().toISOString(),
    })
    .eq('id', params.id)
    .eq('patient_id', params.patientId)
    .select('*')
    .single();
  if (error) return handleError(error, null);
  return { ok: true, data: data as CaregiverPermissionRecord };
}

export async function revokeCaregiverInvitation(params: {
  id: string;
  patientId: string;
}): Promise<ServiceResult<CaregiverInvitationRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }
  const { data, error } = await supabase
    .from('caregiver_invitations')
    .update({ status: 'revoked' })
    .eq('id', params.id)
    .eq('patient_id', params.patientId)
    .select(
      'id, patient_id, invited_email, caregiver_label, relationship, allowed_scopes, selected_document_ids, guardian_consent_confirmed, status, expires_at, created_at, updated_at'
    )
    .single();
  if (error) return handleError(error, null);
  return { ok: true, data: data as CaregiverInvitationRecord };
}
