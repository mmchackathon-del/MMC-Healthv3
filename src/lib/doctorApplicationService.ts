import { isSupabaseConfigured, supabase } from './supabase';
import type { ServiceResult } from './authService';
import type {
  DoctorApplicationDocumentRecord,
  DoctorApplicationDocumentType,
  DoctorApplicationHistoryRecord,
  DoctorApplicationRecord,
  DoctorApplicationStatus,
} from '../types/database';
import {
  buildApplicationDocStoragePath,
  validateApplicationDocumentFile,
  type AdminReviewAction,
  type DoctorApplicationFormInput,
} from '../utils/doctorApplicationUtils';
import { sanitizePlainText, sanitizeSingleLine } from '../utils/validation';
import { isSchemaMissingError } from '../utils/authValidation';

const DOC_BUCKET = 'doctor-application-documents';
const SIGNED_URL_TTL_SECONDS = 120;

async function getBearerHeaders(): Promise<Record<string, string>> {
  if (!isSupabaseConfigured || !supabase) return {};
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function safeParseJson<T>(res: Response): Promise<{ okJson: boolean; data: T | null }> {
  try {
    const text = await res.text();
    if (!text) return { okJson: true, data: {} as T };
    const parsed = JSON.parse(text) as T;
    return { okJson: true, data: parsed };
  } catch {
    return { okJson: false, data: null };
  }
}

function formatSupabaseAppError(
  err: { code?: string | null; message?: string | null } | null | undefined,
  fallback: string
): { code: 'schema_pending' | 'unauthorized' | 'network'; error: string } {
  if (isSchemaMissingError(err)) {
    return {
      code: 'schema_pending',
      error:
        'Doctor application tables are not installed yet. Run supabase/migrations/0010_doctor_applications_workflow.sql in your Supabase SQL Editor.',
    };
  }
  const msg = (err?.message ?? '').toLowerCase();
  if ((err?.code ?? '') === '42501' || msg.includes('permission denied')) {
    return {
      code: 'unauthorized',
      error:
        'Administrator permission required or table grants missing. Ensure migrations 0010 and 0011 are applied.',
    };
  }
  return {
    code: 'network',
    error: err?.message ? `${fallback}: ${err.message}` : fallback,
  };
}

// =========================================================================
// Applicant (Patient) Self-Service Operations
// =========================================================================

export async function fetchMyDoctorApplications(userId: string): Promise<
  ServiceResult<{
    applications: DoctorApplicationRecord[];
    documentsByApp: Record<string, DoctorApplicationDocumentRecord[]>;
    historyByApp: Record<string, DoctorApplicationHistoryRecord[]>;
  }>
> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      code: 'not_configured',
      data: { applications: [], documentsByApp: {}, historyByApp: {} },
    };
  }

  const appsRes = await supabase
    .from('doctor_applications')
    .select('*')
    .eq('applicant_user_id', userId)
    .order('submitted_at', { ascending: false });

  if (appsRes.error) {
    return {
      ok: false,
      code: 'network',
      error: appsRes.error.message,
      data: { applications: [], documentsByApp: {}, historyByApp: {} },
    };
  }

  const applications = (appsRes.data ?? []) as DoctorApplicationRecord[];
  if (applications.length === 0) {
    return { ok: true, data: { applications: [], documentsByApp: {}, historyByApp: {} } };
  }

  const appIds = applications.map((a) => a.id);
  const [docsRes, historyRes] = await Promise.all([
    supabase
      .from('doctor_application_documents')
      .select('*')
      .in('application_id', appIds)
      .order('created_at', { ascending: false }),
    supabase
      .from('doctor_application_history')
      .select('*')
      .in('application_id', appIds)
      .order('created_at', { ascending: false }),
  ]);

  const documentsByApp: Record<string, DoctorApplicationDocumentRecord[]> = {};
  for (const doc of (docsRes.data ?? []) as DoctorApplicationDocumentRecord[]) {
    if (!documentsByApp[doc.application_id]) documentsByApp[doc.application_id] = [];
    documentsByApp[doc.application_id].push(doc);
  }

  const historyByApp: Record<string, DoctorApplicationHistoryRecord[]> = {};
  for (const h of (historyRes.data ?? []) as DoctorApplicationHistoryRecord[]) {
    if (!historyByApp[h.application_id]) historyByApp[h.application_id] = [];
    historyByApp[h.application_id].push(h);
  }

  return { ok: true, data: { applications, documentsByApp, historyByApp } };
}

export async function submitDoctorApplication(params: {
  applicantUserId: string;
  email: string;
  form: DoctorApplicationFormInput;
  documents: Array<{ file: File; documentType: DoctorApplicationDocumentType }>;
}): Promise<ServiceResult<DoctorApplicationRecord | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: 'Supabase is not configured.' };
  }

  // Validate all documents before inserting application row
  for (const item of params.documents) {
    const check = validateApplicationDocumentFile({
      name: item.file.name,
      type: item.file.type,
      size: item.file.size,
    });
    if (!check.valid) {
      return { ok: false, code: 'validation', error: check.error };
    }
  }

  const years = Number(String(params.form.experienceYears).trim());

  const { data: created, error } = await supabase
    .from('doctor_applications')
    .insert({
      applicant_user_id: params.applicantUserId,
      full_name: sanitizeSingleLine(params.form.fullName),
      email: sanitizeSingleLine(params.email).toLowerCase(),
      phone: sanitizeSingleLine(params.form.phone),
      specialization: sanitizeSingleLine(params.form.specialization),
      registration_number: sanitizeSingleLine(params.form.registrationNumber),
      qualification: sanitizeSingleLine(params.form.qualification),
      medical_institution: sanitizeSingleLine(params.form.medicalInstitution),
      experience_years: Number.isFinite(years) ? Math.max(0, Math.min(70, Math.floor(years))) : 0,
      experience_summary: sanitizePlainText(params.form.experienceSummary) || null,
      status: 'pending',
    })
    .select('*')
    .single();

  if (error || !created) {
    const msg = error?.message ?? 'Unable to submit application.';
    if (msg.toLowerCase().includes('idx_doctor_applications_one_active') || msg.toLowerCase().includes('duplicate')) {
      return {
        ok: false,
        code: 'validation',
        error: 'You already have an active doctor application under review.',
      };
    }
    return { ok: false, code: 'network', error: msg };
  }

  const application = created as DoctorApplicationRecord;

  // Record submission in immutable history
  await supabase.from('doctor_application_history').insert({
    application_id: application.id,
    previous_status: null,
    new_status: 'pending',
    action_type: 'submitted',
    actor_id: params.applicantUserId,
    notes: 'Doctor verification application submitted.',
    credentials_confirmed: false,
  });

  // Upload supporting documents to private bucket under applicant's folder
  for (const item of params.documents) {
    const check = validateApplicationDocumentFile({
      name: item.file.name,
      type: item.file.type,
      size: item.file.size,
    });
    if (!check.valid || !check.extension || !check.safeFileName) continue;

    const docId = crypto.randomUUID();
    const storagePath = buildApplicationDocStoragePath(
      params.applicantUserId,
      application.id,
      docId,
      check.extension
    );

    const uploadRes = await supabase.storage
      .from(DOC_BUCKET)
      .upload(storagePath, item.file, {
        contentType: item.file.type,
        upsert: false,
      });

    if (uploadRes.error) {
      return {
        ok: false,
        code: 'network',
        error: `Application saved, but uploading "${check.safeFileName}" failed: ${uploadRes.error.message}`,
        data: application,
      };
    }

    await supabase.from('doctor_application_documents').insert({
      id: docId,
      application_id: application.id,
      applicant_user_id: params.applicantUserId,
      document_type: item.documentType,
      file_name: check.safeFileName,
      storage_path: storagePath,
      mime_type: item.file.type,
      file_size_bytes: item.file.size,
    });
  }

  return { ok: true, data: application };
}

export async function resubmitMoreInfoDoctorApplication(params: {
  applicantUserId: string;
  applicationId: string;
  note?: string;
  documents: Array<{ file: File; documentType: DoctorApplicationDocumentType }>;
}): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: 'Supabase is not configured.' };
  }

  for (const item of params.documents) {
    const check = validateApplicationDocumentFile({
      name: item.file.name,
      type: item.file.type,
      size: item.file.size,
    });
    if (!check.valid) {
      return { ok: false, code: 'validation', error: check.error };
    }
  }

  for (const item of params.documents) {
    const check = validateApplicationDocumentFile({
      name: item.file.name,
      type: item.file.type,
      size: item.file.size,
    });
    if (!check.valid || !check.extension || !check.safeFileName) continue;

    const docId = crypto.randomUUID();
    const storagePath = buildApplicationDocStoragePath(
      params.applicantUserId,
      params.applicationId,
      docId,
      check.extension
    );

    const uploadRes = await supabase.storage
      .from(DOC_BUCKET)
      .upload(storagePath, item.file, { contentType: item.file.type, upsert: false });

    if (uploadRes.error) {
      return { ok: false, code: 'network', error: uploadRes.error.message };
    }

    await supabase.from('doctor_application_documents').insert({
      id: docId,
      application_id: params.applicationId,
      applicant_user_id: params.applicantUserId,
      document_type: item.documentType,
      file_name: check.safeFileName,
      storage_path: storagePath,
      mime_type: item.file.type,
      file_size_bytes: item.file.size,
    });
  }

  const updateRes = await supabase
    .from('doctor_applications')
    .update({
      status: 'pending',
      experience_summary: params.note ? sanitizePlainText(params.note).slice(0, 2000) : undefined,
    })
    .eq('id', params.applicationId)
    .eq('applicant_user_id', params.applicantUserId);

  if (updateRes.error) {
    return { ok: false, code: 'network', error: updateRes.error.message };
  }

  await supabase.from('doctor_application_history').insert({
    application_id: params.applicationId,
    previous_status: 'more_info_required',
    new_status: 'pending',
    action_type: 'resubmitted',
    actor_id: params.applicantUserId,
    notes: sanitizePlainText(params.note ?? '') || 'Applicant uploaded requested information.',
    credentials_confirmed: false,
  });

  return { ok: true, data: null };
}

export async function createApplicantSignedDocUrl(storagePath: string): Promise<ServiceResult<string | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', data: null };
  }
  const { data, error } = await supabase.storage
    .from(DOC_BUCKET)
    .createSignedUrl(storagePath, 120);
  if (error || !data?.signedUrl) {
    return { ok: false, code: 'network', error: error?.message ?? 'Unable to open document.', data: null };
  }
  return { ok: true, data: data.signedUrl };
}

// =========================================================================
// Protected Admin Operations (/api/admin/doctor-applications)
// =========================================================================

async function fetchAdminDoctorApplicationsViaSupabase(params: {
  status?: '' | DoctorApplicationStatus;
  page: number;
  pageSize: number;
}): Promise<ServiceResult<{ items: DoctorApplicationRecord[]; total: number; page: number; pageSize: number }>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: 'Supabase is not configured.' };
  }
  const from = (params.page - 1) * params.pageSize;
  const to = from + params.pageSize - 1;
  let query = supabase
    .from('doctor_applications')
    .select(
      'id, applicant_user_id, full_name, email, phone, specialization, registration_number, qualification, medical_institution, experience_years, experience_summary, status, admin_note, rejection_reason, credentials_confirmed, reviewed_by, reviewed_at, approved_by, approved_at, submitted_at, updated_at',
      { count: 'exact' }
    )
    .order('submitted_at', { ascending: false })
    .range(from, to);

  if (params.status) {
    query = query.eq('status', params.status);
  }

  const { data, count, error } = await query;
  if (error) {
    const mapped = formatSupabaseAppError(error, 'Unable to load doctor applications');
    return { ok: false, code: mapped.code, error: mapped.error };
  }
  return {
    ok: true,
    data: {
      items: (data ?? []) as DoctorApplicationRecord[],
      total: count ?? 0,
      page: params.page,
      pageSize: params.pageSize,
    },
  };
}

export async function fetchAdminDoctorApplications(params: {
  status?: '' | DoctorApplicationStatus;
  page?: number;
  pageSize?: number;
}): Promise<ServiceResult<{ items: DoctorApplicationRecord[]; total: number; page: number; pageSize: number }>> {
  const auth = await getBearerHeaders();
  if (!auth.Authorization) {
    return { ok: false, code: 'unauthorized', error: 'Administrator session required.' };
  }
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, params.pageSize ?? 12));
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', params.status);
  qs.set('page', String(page));
  qs.set('pageSize', String(pageSize));

  try {
    const res = await fetch(`/api/admin/doctor-applications?${qs.toString()}`, { headers: auth });
    const parsed = await safeParseJson<{
      items?: DoctorApplicationRecord[];
      total?: number;
      page?: number;
      pageSize?: number;
      error?: string;
    }>(res);

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        code: 'unauthorized',
        error: parsed.data?.error || 'Administrator privileges required.',
      };
    }

    if (res.ok && parsed.okJson && parsed.data && Array.isArray(parsed.data.items)) {
      return {
        ok: true,
        data: {
          items: parsed.data.items,
          total: parsed.data.total ?? 0,
          page: parsed.data.page ?? page,
          pageSize: parsed.data.pageSize ?? pageSize,
        },
      };
    }

    if (parsed.okJson && parsed.data?.error && res.status < 500 && res.status !== 404) {
      return { ok: false, code: 'network', error: parsed.data.error };
    }
  } catch {
    // Fall through to RLS-protected Supabase admin query when API proxy/rewrite is unavailable
  }

  return fetchAdminDoctorApplicationsViaSupabase({ status: params.status, page, pageSize });
}

async function fetchAdminDoctorApplicationDetailViaSupabase(applicationId: string): Promise<
  ServiceResult<{
    application: DoctorApplicationRecord;
    documents: DoctorApplicationDocumentRecord[];
    history: DoctorApplicationHistoryRecord[];
  }>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: 'Supabase is not configured.' };
  }

  const [appRes, docsRes, historyRes] = await Promise.all([
    supabase.from('doctor_applications').select('*').eq('id', applicationId).maybeSingle(),
    supabase
      .from('doctor_application_documents')
      .select('id, application_id, applicant_user_id, document_type, file_name, storage_path, mime_type, file_size_bytes, created_at')
      .eq('application_id', applicationId)
      .order('created_at', { ascending: false }),
    supabase
      .from('doctor_application_history')
      .select('id, application_id, previous_status, new_status, action_type, actor_id, notes, credentials_confirmed, created_at')
      .eq('application_id', applicationId)
      .order('created_at', { ascending: false }),
  ]);

  if (appRes.error) {
    const mapped = formatSupabaseAppError(appRes.error, 'Unable to load application details');
    return { ok: false, code: mapped.code, error: mapped.error };
  }
  if (!appRes.data) {
    return { ok: false, code: 'network', error: 'Doctor application not found.' };
  }

  const docs = (docsRes.data ?? []) as DoctorApplicationDocumentRecord[];
  const docsWithSigned = await Promise.all(
    docs.map(async (doc) => {
      if (!doc.storage_path || !supabase) return { ...doc, signed_url: null };
      const signed = await supabase.storage
        .from(DOC_BUCKET)
        .createSignedUrl(doc.storage_path, SIGNED_URL_TTL_SECONDS);
      return {
        ...doc,
        signed_url: signed.error ? null : (signed.data?.signedUrl ?? null),
      };
    })
  );

  return {
    ok: true,
    data: {
      application: appRes.data as DoctorApplicationRecord,
      documents: docsWithSigned,
      history: (historyRes.data ?? []) as DoctorApplicationHistoryRecord[],
    },
  };
}

export async function fetchAdminDoctorApplicationDetail(applicationId: string): Promise<
  ServiceResult<{
    application: DoctorApplicationRecord;
    documents: DoctorApplicationDocumentRecord[];
    history: DoctorApplicationHistoryRecord[];
  }>
> {
  const auth = await getBearerHeaders();
  if (!auth.Authorization) {
    return { ok: false, code: 'unauthorized', error: 'Administrator session required.' };
  }
  try {
    const res = await fetch(
      `/api/admin/doctor-applications?id=${encodeURIComponent(applicationId)}`,
      { headers: auth }
    );
    const parsed = await safeParseJson<{
      application?: DoctorApplicationRecord;
      documents?: DoctorApplicationDocumentRecord[];
      history?: DoctorApplicationHistoryRecord[];
      error?: string;
    }>(res);

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        code: 'unauthorized',
        error: parsed.data?.error || 'Administrator privileges required.',
      };
    }

    if (res.ok && parsed.okJson && parsed.data?.application) {
      return {
        ok: true,
        data: {
          application: parsed.data.application,
          documents: parsed.data.documents ?? [],
          history: parsed.data.history ?? [],
        },
      };
    }

    if (parsed.okJson && parsed.data?.error && res.status < 500 && res.status !== 404) {
      return { ok: false, code: 'network', error: parsed.data.error };
    }
  } catch {
    // Fall through to RLS-protected Supabase admin query
  }

  return fetchAdminDoctorApplicationDetailViaSupabase(applicationId);
}

export async function reviewDoctorApplicationViaApi(params: {
  applicationId: string;
  action: AdminReviewAction;
  notes?: string;
  rejectionReason?: string;
  credentialsConfirmed?: boolean;
}): Promise<ServiceResult<{ application: DoctorApplicationRecord; roleGranted: boolean }>> {
  const auth = await getBearerHeaders();
  if (!auth.Authorization) {
    return { ok: false, code: 'unauthorized', error: 'Administrator session required.' };
  }
  try {
    const res = await fetch('/api/admin/doctor-applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth },
      body: JSON.stringify(params),
    });
    const parsed = await safeParseJson<{
      ok?: boolean;
      application?: DoctorApplicationRecord;
      roleGranted?: boolean;
      error?: string;
    }>(res);

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        code: 'unauthorized',
        error: parsed.data?.error || 'Administrator privileges required.',
      };
    }

    if (res.ok && parsed.okJson && parsed.data?.ok && parsed.data.application) {
      return {
        ok: true,
        data: {
          application: parsed.data.application,
          roleGranted: Boolean(parsed.data.roleGranted),
        },
      };
    }

    if (parsed.okJson && parsed.data?.error && res.status < 500 && res.status !== 404) {
      return { ok: false, code: 'network', error: parsed.data.error };
    }
  } catch {
    // Fall through to RLS-protected SECURITY DEFINER RPC below
  }

  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('review_doctor_application', {
    p_application_id: params.applicationId,
    p_action: params.action,
    p_notes: params.notes?.trim() || null,
    p_rejection_reason: params.rejectionReason?.trim() || null,
    p_credentials_confirmed: params.credentialsConfirmed === true,
  });

  if (error || !data) {
    const mapped = formatSupabaseAppError(error, 'Unable to save review decision');
    return { ok: false, code: mapped.code, error: mapped.error };
  }

  return {
    ok: true,
    data: {
      application: data as DoctorApplicationRecord,
      roleGranted: params.action === 'approve',
    },
  };
}

async function fetchAdminVerificationHistoryViaSupabase(params: {
  page: number;
  pageSize: number;
}): Promise<
  ServiceResult<{
    items: DoctorApplicationHistoryRecord[];
    total: number;
    page: number;
    pageSize: number;
  }>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: 'Supabase is not configured.' };
  }
  const from = (params.page - 1) * params.pageSize;
  const to = from + params.pageSize - 1;

  const { data, count, error } = await supabase
    .from('doctor_application_history')
    .select('id, application_id, previous_status, new_status, action_type, actor_id, notes, credentials_confirmed, created_at', {
      count: 'exact',
    })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) {
    const mapped = formatSupabaseAppError(error, 'Unable to load verification history');
    return { ok: false, code: mapped.code, error: mapped.error };
  }

  const rows = (data ?? []) as DoctorApplicationHistoryRecord[];
  const appIds = [...new Set(rows.map((r) => r.application_id).filter(Boolean))];
  const actorIds = [...new Set(rows.map((r) => r.actor_id ?? '').filter(Boolean))];

  const [appsRes, actorsRes] = await Promise.all([
    appIds.length > 0
      ? supabase.from('doctor_applications').select('id, full_name').in('id', appIds)
      : Promise.resolve({ data: [] as Array<{ id: string; full_name: string }> }),
    actorIds.length > 0
      ? supabase.from('profiles').select('id, display_name, email').in('id', actorIds)
      : Promise.resolve({ data: [] as Array<{ id: string; display_name: string; email: string }> }),
  ]);

  const appMap = new Map(
    ((appsRes.data ?? []) as Array<{ id: string; full_name: string }>).map((a) => [a.id, a.full_name])
  );
  const actorMap = new Map(
    ((actorsRes.data ?? []) as Array<{ id: string; display_name: string; email: string }>).map((p) => [
      p.id,
      p.display_name || p.email,
    ])
  );

  const enriched = rows.map((row) => ({
    ...row,
    applicant_name: appMap.get(row.application_id) ?? null,
    actor_name: row.actor_id ? (actorMap.get(row.actor_id) ?? null) : null,
  }));

  return {
    ok: true,
    data: {
      items: enriched,
      total: count ?? enriched.length,
      page: params.page,
      pageSize: params.pageSize,
    },
  };
}

export async function fetchAdminVerificationHistory(params: {
  page?: number;
  pageSize?: number;
}): Promise<
  ServiceResult<{
    items: DoctorApplicationHistoryRecord[];
    total: number;
    page: number;
    pageSize: number;
  }>
> {
  const auth = await getBearerHeaders();
  if (!auth.Authorization) {
    return { ok: false, code: 'unauthorized', error: 'Administrator session required.' };
  }
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, params.pageSize ?? 20));
  const qs = new URLSearchParams({
    view: 'history',
    page: String(page),
    pageSize: String(pageSize),
  });
  try {
    const res = await fetch(`/api/admin/doctor-applications?${qs.toString()}`, { headers: auth });
    const parsed = await safeParseJson<{
      items?: DoctorApplicationHistoryRecord[];
      total?: number;
      page?: number;
      pageSize?: number;
      error?: string;
    }>(res);

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        code: 'unauthorized',
        error: parsed.data?.error || 'Administrator privileges required.',
      };
    }

    if (res.ok && parsed.okJson && parsed.data && Array.isArray(parsed.data.items)) {
      return {
        ok: true,
        data: {
          items: parsed.data.items,
          total: parsed.data.total ?? 0,
          page: parsed.data.page ?? page,
          pageSize: parsed.data.pageSize ?? pageSize,
        },
      };
    }

    if (parsed.okJson && parsed.data?.error && res.status < 500 && res.status !== 404) {
      return { ok: false, code: 'network', error: parsed.data.error };
    }
  } catch {
    // Fall through to RLS-protected Supabase admin query
  }

  return fetchAdminVerificationHistoryViaSupabase({ page, pageSize });
}
