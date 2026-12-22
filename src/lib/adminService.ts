import { isSupabaseConfigured, supabase } from './supabase';
import type { ServiceResult } from './authService';
import type {
  AccountStatus,
  AdminIntegrationsStatusReport,
  AdminUserSummary,
  AiProviderConfigSummary,
  AnnouncementCategory,
  AppRole,
  AppointmentRecord,
  CmsFaqRecord,
  CmsHelpArticleRecord,
  PlatformAnalyticsData,
  PlatformAnnouncementRecord,
  PlatformAuditLogRecord,
  PublicPlatformStats,
  SupportTicketPriority,
  SupportTicketRecord,
  SupportTicketStatus,
} from '../types/database';
import type { ContactSubmission } from '../utils/validation';

function isSchemaPendingError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const msg = (err.message ?? '').toLowerCase();
  return (
    err.code === '42P01' ||
    err.code === '42703' ||
    err.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
}

async function getBearerHeaders(): Promise<Record<string, string>> {
  if (!supabase) return {};
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// =========================================================================
// Public Data Connections (Homepage, /faq, /contact)
// =========================================================================

interface PublicHomePayload {
  stats: PublicPlatformStats | null;
  announcements: PlatformAnnouncementRecord[];
  faqs: CmsFaqRecord[];
}

async function fetchPublicHomeBundle(): Promise<PublicHomePayload> {
  try {
    const res = await fetch('/api/public-home', { headers: { Accept: 'application/json' } });
    if (!res.ok) return { stats: null, announcements: [], faqs: [] };
    const data = (await res.json()) as Partial<PublicHomePayload>;
    return {
      stats: data.stats ?? null,
      announcements: Array.isArray(data.announcements) ? data.announcements : [],
      faqs: Array.isArray(data.faqs) ? data.faqs : [],
    };
  } catch {
    return { stats: null, announcements: [], faqs: [] };
  }
}

export async function fetchPublicPlatformStats(): Promise<ServiceResult<PublicPlatformStats | null>> {
  const bundle = await fetchPublicHomeBundle();
  return { ok: true, data: bundle.stats };
}

export async function fetchPublishedAnnouncements(): Promise<ServiceResult<PlatformAnnouncementRecord[]>> {
  const bundle = await fetchPublicHomeBundle();
  return { ok: true, data: bundle.announcements };
}

export async function fetchPublishedCmsFaqs(): Promise<ServiceResult<CmsFaqRecord[]>> {
  const bundle = await fetchPublicHomeBundle();
  return { ok: true, data: bundle.faqs };
}

export async function submitContactInquiryToSupabase(
  submission: ContactSubmission,
  userId?: string | null
): Promise<ServiceResult<{ persistedToDb: boolean }>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: true, data: { persistedToDb: false } };
  }
  const { error } = await supabase.from('contact_inquiries').insert({
    reference_code: submission.id,
    user_id: userId ?? null,
    name: submission.name,
    email: submission.email,
    subject: submission.subject,
    message: submission.message,
  });

  if (error) {
    return {
      ok: false,
      code: isSchemaPendingError(error) ? 'schema_pending' : 'network',
      data: { persistedToDb: false },
      error: error.message,
    };
  }
  return { ok: true, data: { persistedToDb: true } };
}

// =========================================================================
// Admin AI Provider Management (/api/admin/ai-config)
// =========================================================================

export async function fetchAdminAiConfig(): Promise<ServiceResult<AiProviderConfigSummary>> {
  const auth = await getBearerHeaders();
  if (!auth.Authorization) {
    return { ok: false, code: 'unauthorized', error: 'Administrator session required.' };
  }
  try {
    const res = await fetch('/api/admin/ai-config', { headers: auth });
    const data = (await res.json()) as AiProviderConfigSummary & { error?: string };
    if (!res.ok) {
      const isUnauthorized = res.status === 401 || res.status === 403;
      return { ok: false, code: isUnauthorized ? 'unauthorized' : 'network', error: data.error };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, code: 'network', error: 'Unable to fetch Gemini AI status.' };
  }
}

export async function testAdminAiConnectionClient(): Promise<ServiceResult<{ message: string }>> {
  const auth = await getBearerHeaders();
  if (!auth.Authorization) {
    return { ok: false, code: 'unauthorized', error: 'Administrator session required.' };
  }
  try {
    const res = await fetch('/api/admin/ai-config/test', {
      method: 'POST',
      headers: auth,
    });
    const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
    if (!res.ok || !data.ok) {
      const isUnauthorized = res.status === 401 || res.status === 403;
      return {
        ok: false,
        code: isUnauthorized ? 'unauthorized' : 'network',
        error: data.error || 'Gemini connection test failed.',
      };
    }
    return { ok: true, data: { message: data.message || 'Google Gemini connected successfully.' } };
  } catch {
    return { ok: false, code: 'network', error: 'Network error testing Gemini connection.' };
  }
}

// =========================================================================
// Admin Users & Roles Management
// =========================================================================

export async function fetchAdminUsersList(): Promise<ServiceResult<AdminUserSummary[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', data: [] };
  }

  const [profilesRes, rolesRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, email, display_name, province, district, preferred_language, account_status, status_reason, created_at')
      .order('created_at', { ascending: false })
      .limit(200),
    supabase.from('user_roles').select('user_id, role'),
  ]);

  if (profilesRes.error) {
    if (isSchemaPendingError(profilesRes.error)) {
      const fallback = await supabase
        .from('profiles')
        .select('id, email, display_name, province, district, preferred_language, created_at')
        .order('created_at', { ascending: false })
        .limit(200);
      if (fallback.error) {
        return { ok: false, code: 'network', data: [], error: fallback.error.message };
      }
      const roleMap = new Map<string, AppRole[]>();
      for (const r of (rolesRes.data ?? []) as Array<{ user_id: string; role: AppRole }>) {
        const list = roleMap.get(r.user_id) ?? [];
        list.push(r.role);
        roleMap.set(r.user_id, list);
      }
      const merged: AdminUserSummary[] = (fallback.data ?? []).map((p) => ({
        ...(p as Omit<AdminUserSummary, 'roles'>),
        account_status: 'active',
        roles: roleMap.get((p as { id: string }).id) ?? ['patient'],
      }));
      return { ok: true, data: merged };
    }
    return { ok: false, code: 'network', data: [], error: profilesRes.error.message };
  }

  const roleMap = new Map<string, AppRole[]>();
  for (const r of (rolesRes.data ?? []) as Array<{ user_id: string; role: AppRole }>) {
    const list = roleMap.get(r.user_id) ?? [];
    list.push(r.role);
    roleMap.set(r.user_id, list);
  }

  const merged: AdminUserSummary[] = (profilesRes.data ?? []).map((p) => ({
    ...(p as Omit<AdminUserSummary, 'roles'>),
    roles: roleMap.get((p as { id: string }).id) ?? ['patient'],
  }));

  return { ok: true, data: merged };
}

export async function updateAdminUserStatus(params: {
  userId: string;
  actorId: string;
  status: AccountStatus;
  reason?: string;
}): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: 'Supabase not configured.' };
  }
  const { error } = await supabase
    .from('profiles')
    .update({
      account_status: params.status,
      status_reason: params.reason?.trim() || null,
      status_updated_at: new Date().toISOString(),
    })
    .eq('id', params.userId);

  if (error) {
    return { ok: false, code: 'network', error: error.message };
  }

  await supabase.from('platform_audit_logs').insert({
    actor_id: params.actorId,
    action_category: 'user_status_change',
    target_type: 'profile',
    target_id: params.userId,
    summary: `Account status changed to ${params.status}`,
    metadata: { status: params.status },
  });

  return { ok: true, data: null };
}

export async function updateAdminUserRole(params: {
  userId: string;
  role: AppRole;
  mode: 'grant' | 'revoke';
}): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: 'Supabase not configured.' };
  }
  if (params.mode === 'grant') {
    const { error } = await supabase
      .from('user_roles')
      .upsert({ user_id: params.userId, role: params.role }, { onConflict: 'user_id,role' });
    if (error) return { ok: false, code: 'network', error: error.message };
  } else {
    const { error } = await supabase
      .from('user_roles')
      .delete()
      .eq('user_id', params.userId)
      .eq('role', params.role);
    if (error) return { ok: false, code: 'network', error: error.message };
  }
  return { ok: true, data: null };
}

// =========================================================================
// Admin Appointments
// =========================================================================

export async function fetchAdminAppointments(): Promise<ServiceResult<AppointmentRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', data: [] };
  }
  const { data, error } = await supabase
    .from('appointments')
    .select('*, doctor_profile:doctors_directory(user_id, full_name, specialization)')
    .order('scheduled_start', { ascending: false })
    .limit(150);

  if (error) {
    return { ok: false, code: 'network', data: [], error: error.message };
  }
  return { ok: true, data: (data ?? []) as AppointmentRecord[] };
}

export async function updateAdminAppointmentStatus(params: {
  appointmentId: string;
  actorId: string;
  status: 'cancelled' | 'completed' | 'confirmed';
  reason?: string;
}): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: 'Supabase not configured.' };
  }
  const { error } = await supabase
    .from('appointments')
    .update({
      status: params.status,
      cancellation_reason: params.status === 'cancelled' ? (params.reason || 'Administrative review') : null,
      cancelled_by: params.status === 'cancelled' ? params.actorId : null,
    })
    .eq('id', params.appointmentId);

  if (error) {
    return { ok: false, code: 'network', error: error.message };
  }
  return { ok: true, data: null };
}

// =========================================================================
// Admin Content (Announcements, FAQs, Help Articles)
// =========================================================================

export async function fetchAdminAnnouncements(): Promise<ServiceResult<PlatformAnnouncementRecord[]>> {
  if (!isSupabaseConfigured || !supabase) return { ok: false, code: 'not_configured', data: [] };
  const { data, error } = await supabase
    .from('platform_announcements')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) {
    return {
      ok: false,
      code: isSchemaPendingError(error) ? 'schema_pending' : 'network',
      data: [],
      error: error.message,
    };
  }
  return { ok: true, data: (data ?? []) as PlatformAnnouncementRecord[] };
}

export async function createOrUpdateAnnouncement(params: {
  id?: string;
  actorId: string;
  title: string;
  summary: string;
  body?: string;
  category: AnnouncementCategory;
  isPublished: boolean;
}): Promise<ServiceResult<PlatformAnnouncementRecord>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: 'Supabase not configured.' };
  }
  const payload = {
    title: params.title.trim(),
    summary: params.summary.trim(),
    body: params.body?.trim() || null,
    category: params.category,
    is_published: params.isPublished,
    published_at: params.isPublished ? new Date().toISOString() : null,
    created_by: params.actorId,
  };

  const query = params.id
    ? supabase.from('platform_announcements').update(payload).eq('id', params.id).select().single()
    : supabase.from('platform_announcements').insert(payload).select().single();

  const { data, error } = await query;
  if (error || !data) {
    return { ok: false, code: 'network', error: error?.message ?? 'Unable to save announcement.' };
  }
  return { ok: true, data: data as PlatformAnnouncementRecord };
}

export async function deleteAnnouncement(id: string): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) return { ok: false, code: 'not_configured' };
  const { error } = await supabase.from('platform_announcements').delete().eq('id', id);
  if (error) return { ok: false, code: 'network', error: error.message };
  return { ok: true, data: null };
}

export async function fetchAdminCmsFaqs(): Promise<ServiceResult<CmsFaqRecord[]>> {
  if (!isSupabaseConfigured || !supabase) return { ok: false, code: 'not_configured', data: [] };
  const { data, error } = await supabase
    .from('cms_faqs')
    .select('*')
    .order('sort_order', { ascending: true });
  if (error) {
    return {
      ok: false,
      code: isSchemaPendingError(error) ? 'schema_pending' : 'network',
      data: [],
      error: error.message,
    };
  }
  return { ok: true, data: (data ?? []) as CmsFaqRecord[] };
}

export async function saveCmsFaq(params: {
  id?: string;
  category: CmsFaqRecord['category'];
  questionEn: string;
  answerEn: string;
  questionNe: string;
  answerNe: string;
  relatedRoute?: string;
  isPublished: boolean;
}): Promise<ServiceResult<CmsFaqRecord>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: 'Supabase not configured.' };
  }
  const payload = {
    category: params.category,
    question_en: params.questionEn.trim(),
    answer_en: params.answerEn.trim(),
    question_ne: params.questionNe.trim(),
    answer_ne: params.answerNe.trim(),
    related_route: params.relatedRoute?.trim() || null,
    is_published: params.isPublished,
  };
  const query = params.id
    ? supabase.from('cms_faqs').update(payload).eq('id', params.id).select().single()
    : supabase.from('cms_faqs').insert(payload).select().single();
  const { data, error } = await query;
  if (error || !data) {
    return { ok: false, code: 'network', error: error?.message ?? 'Unable to save FAQ.' };
  }
  return { ok: true, data: data as CmsFaqRecord };
}

export async function deleteCmsFaq(id: string): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) return { ok: false, code: 'not_configured' };
  const { error } = await supabase.from('cms_faqs').delete().eq('id', id);
  if (error) return { ok: false, code: 'network', error: error.message };
  return { ok: true, data: null };
}

export async function fetchAdminHelpArticles(): Promise<ServiceResult<CmsHelpArticleRecord[]>> {
  if (!isSupabaseConfigured || !supabase) return { ok: false, code: 'not_configured', data: [] };
  const { data, error } = await supabase
    .from('cms_help_articles')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) {
    return {
      ok: false,
      code: isSchemaPendingError(error) ? 'schema_pending' : 'network',
      data: [],
      error: error.message,
    };
  }
  return { ok: true, data: (data ?? []) as CmsHelpArticleRecord[] };
}

export async function saveCmsHelpArticle(params: {
  id?: string;
  slug: string;
  titleEn: string;
  bodyEn: string;
  titleNe: string;
  bodyNe: string;
  isPublished: boolean;
}): Promise<ServiceResult<CmsHelpArticleRecord>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: 'Supabase not configured.' };
  }
  const payload = {
    slug: params.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
    title_en: params.titleEn.trim(),
    body_en: params.bodyEn.trim(),
    title_ne: params.titleNe.trim(),
    body_ne: params.bodyNe.trim(),
    is_published: params.isPublished,
  };
  const query = params.id
    ? supabase.from('cms_help_articles').update(payload).eq('id', params.id).select().single()
    : supabase.from('cms_help_articles').insert(payload).select().single();
  const { data, error } = await query;
  if (error || !data) {
    return { ok: false, code: 'network', error: error?.message ?? 'Unable to save article.' };
  }
  return { ok: true, data: data as CmsHelpArticleRecord };
}

// =========================================================================
// Admin Support Tickets (Strict inquiry-only access — zero medical files)
// =========================================================================

export async function fetchAdminSupportTickets(): Promise<ServiceResult<SupportTicketRecord[]>> {
  if (!isSupabaseConfigured || !supabase) return { ok: false, code: 'not_configured', data: [] };
  const { data, error } = await supabase
    .from('contact_inquiries')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(150);

  if (error) {
    return { ok: false, code: 'network', data: [], error: error.message };
  }
  return { ok: true, data: (data ?? []) as SupportTicketRecord[] };
}

export async function updateSupportTicket(params: {
  id: string;
  actorId: string;
  status: SupportTicketStatus;
  priority: SupportTicketPriority;
  adminReply?: string;
}): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: 'Supabase not configured.' };
  }
  const trimmedReply = params.adminReply?.trim() || null;
  const { error } = await supabase
    .from('contact_inquiries')
    .update({
      status: params.status,
      priority: params.priority,
      admin_reply: trimmedReply,
      replied_by: trimmedReply ? params.actorId : null,
      replied_at: trimmedReply ? new Date().toISOString() : null,
    })
    .eq('id', params.id);

  if (error) {
    return { ok: false, code: 'network', error: error.message };
  }
  return { ok: true, data: null };
}

// =========================================================================
// Admin Analytics & Audit Logs
// =========================================================================

export async function fetchAdminPlatformAnalytics(): Promise<ServiceResult<PlatformAnalyticsData | null>> {
  if (!isSupabaseConfigured || !supabase) return { ok: false, code: 'not_configured', data: null };
  const { data, error } = await supabase.rpc('admin_get_platform_analytics');
  if (error) {
    return {
      ok: false,
      code: isSchemaPendingError(error) ? 'schema_pending' : 'unauthorized',
      data: null,
      error: error.message,
    };
  }
  return { ok: true, data: (data ?? null) as PlatformAnalyticsData | null };
}

export async function fetchPlatformAuditLogs(
  category?: string
): Promise<ServiceResult<PlatformAuditLogRecord[]>> {
  if (!isSupabaseConfigured || !supabase) return { ok: false, code: 'not_configured', data: [] };
  let query = supabase
    .from('platform_audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(120);

  if (category) {
    query = query.eq('action_category', category);
  }
  const { data, error } = await query;
  if (error) {
    return {
      ok: false,
      code: isSchemaPendingError(error) ? 'schema_pending' : 'network',
      data: [],
      error: error.message,
    };
  }
  return { ok: true, data: (data ?? []) as PlatformAuditLogRecord[] };
}

export async function fetchAdminIntegrationsStatus(): Promise<
  ServiceResult<AdminIntegrationsStatusReport>
> {
  const auth = await getBearerHeaders();
  if (!auth.Authorization) {
    return { ok: false, code: 'unauthorized', error: 'Administrator session required.' };
  }
  try {
    const res = await fetch('/api/admin/integrations-status', { headers: auth });
    const data = (await res.json()) as AdminIntegrationsStatusReport & { error?: string };
    if (!res.ok) {
      const isUnauthorized = res.status === 401 || res.status === 403;
      return {
        ok: false,
        code: isUnauthorized ? 'unauthorized' : 'network',
        error: data.error || 'Unable to check integration status.',
      };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, code: 'network', error: 'Network error fetching integration readiness.' };
  }
}

export async function runAdminIntegrationTest(
  action: 'test_supabase' | 'test_turn' | 'test_ai'
): Promise<ServiceResult<{ ok: boolean; message: string; report?: AdminIntegrationsStatusReport }>> {
  const auth = await getBearerHeaders();
  if (!auth.Authorization) {
    return { ok: false, code: 'unauthorized', error: 'Administrator session required.' };
  }
  try {
    const res = await fetch('/api/admin/integrations-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth },
      body: JSON.stringify({ action }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      message?: string;
      error?: string;
      report?: AdminIntegrationsStatusReport;
    };
    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        code: 'unauthorized',
        error: data.error || 'Administrator privileges required.',
      };
    }
    return {
      ok: Boolean(res.ok && data.ok),
      data: {
        ok: Boolean(res.ok && data.ok),
        message: data.message || data.error || 'Test completed.',
        report: data.report,
      },
      error: data.ok ? undefined : (data.message || data.error),
    };
  } catch {
    return { ok: false, code: 'network', error: 'Network error testing integration.' };
  }
}

