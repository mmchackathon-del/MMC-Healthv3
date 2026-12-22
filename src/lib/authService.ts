import { supabase, isSupabaseConfigured } from './supabase';
import {
  sanitizePlainText,
  sanitizeSingleLine,
} from '../utils/validation';
import {
  buildOAuthCallbackUrl,
  extractVerifiedRoles,
  formatMissingProfileError,
  isDuplicateKeyError,
  isMissingRpcError,
  isPermissionDeniedError,
  isSchemaMissingError,
  validateAvatarFile,
} from '../utils/authValidation';
import type {
  AccountBundle,
  DoctorProfileRecord,
  OnboardingStatusRecord,
  ProfileRecord,
  UserNotificationPreferencesRecord,
  UserPreferencesRecord,
} from '../types/database';

export type ServiceErrorCode =
  | 'not_configured'
  | 'schema_pending'
  | 'missing_profile'
  | 'missing_role'
  | 'timeout'
  | 'unauthorized'
  | 'validation'
  | 'network'
  | 'unknown';

export interface ServiceResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: ServiceErrorCode;
}

export const AUTH_REQUEST_TIMEOUT_MS = 10_000;

export class RequestTimeoutError extends Error {
  constructor(label: string, timeoutMs: number) {
    super(`${label} timed out after ${Math.round(timeoutMs / 1000)}s. Please check your connection and try again.`);
    this.name = 'RequestTimeoutError';
  }
}

export async function withTimeout<T>(
  promise: PromiseLike<T>,
  timeoutMs: number = AUTH_REQUEST_TIMEOUT_MS,
  label: string = 'Request'
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new RequestTimeoutError(label, timeoutMs)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

const NOT_CONFIGURED_MESSAGE =
  'Supabase authentication is not configured in this environment yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable live accounts.';

function mapAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please check your details and try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please verify your email address before signing in.';
  }
  if (lower.includes('user already registered')) {
    return 'An account with this email address already exists.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (lower.includes('expired') || lower.includes('invalid token')) {
    return 'Your session or reset link has expired. Please sign in or request a new link.';
  }
  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    return 'Google sign-in is not enabled in Supabase Authentication yet.';
  }
  if (lower.includes('oauth') && lower.includes('redirect')) {
    return 'The OAuth callback URL is not allowed in your Supabase Auth configuration.';
  }
  return message;
}

export async function registerWithSupabase(params: {
  email: string;
  password: string;
  displayName: string;
  requestedRole: 'patient' | 'doctor';
  preferredLanguage: 'en' | 'ne';
}): Promise<ServiceResult<{ needsEmailVerification: boolean }>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MESSAGE };
  }
  // Strict client-side defense-in-depth: never allow admin role metadata
  const safeRole = params.requestedRole === 'doctor' ? 'doctor' : 'patient';
  const email = sanitizeSingleLine(params.email).toLowerCase();
  const displayName = sanitizeSingleLine(params.displayName);

  const { data, error } = await supabase.auth.signUp({
    email,
    password: params.password,
    options: {
      emailRedirectTo: `${window.location.origin}/signin`,
      data: {
        display_name: displayName,
        requested_role: safeRole,
        preferred_language: params.preferredLanguage,
      },
    },
  });

  if (error) {
    return { ok: false, code: 'network', error: mapAuthError(error.message) };
  }

  return {
    ok: true,
    data: { needsEmailVerification: !data.session },
  };
}

export async function signInWithSupabase(
  email: string,
  password: string
): Promise<ServiceResult<{ userId: string }>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MESSAGE };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: sanitizeSingleLine(email).toLowerCase(),
    password,
  });

  if (error || !data.user) {
    return {
      ok: false,
      code: 'unauthorized',
      error: mapAuthError(error?.message ?? 'Unable to sign in.'),
    };
  }

  return { ok: true, data: { userId: data.user.id } };
}

export async function signInWithGoogleOAuth(): Promise<ServiceResult<{ url?: string }>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MESSAGE };
  }

  const redirectTo = buildOAuthCallbackUrl(window.location.origin);
  if (!redirectTo) {
    return {
      ok: false,
      code: 'validation',
      error: 'Google sign-in requires HTTPS (or localhost during development).',
    };
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: {
        prompt: 'select_account',
      },
    },
  });

  if (error) {
    return {
      ok: false,
      code: 'network',
      error: mapAuthError(error.message),
    };
  }

  return { ok: true, data: { url: data?.url } };
}

export async function signOutFromSupabase(): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: true, data: null };
  }
  const { error } = await supabase.auth.signOut();
  if (error) {
    return { ok: false, code: 'network', error: mapAuthError(error.message) };
  }
  return { ok: true, data: null };
}

export async function requestPasswordReset(email: string): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MESSAGE };
  }
  const { error } = await supabase.auth.resetPasswordForEmail(
    sanitizeSingleLine(email).toLowerCase(),
    { redirectTo: `${window.location.origin}/reset-password` }
  );
  if (error) {
    return { ok: false, code: 'network', error: mapAuthError(error.message) };
  }
  return { ok: true, data: null };
}

export async function updateAccountPassword(newPassword: string): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MESSAGE };
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    return { ok: false, code: 'network', error: mapAuthError(error.message) };
  }
  return { ok: true, data: null };
}

export type AccountProvisionPhase =
  | 'idle'
  | 'restoring_session'
  | 'loading_account'
  | 'creating_profile'
  | 'loading_dashboard';

interface DbErrorLike {
  code?: string | null;
  message?: string | null;
}

interface RawAccountRows {
  profile: { data: unknown | null; error: DbErrorLike | null };
  roles: { data: ReadonlyArray<{ role?: unknown }> | null; error: DbErrorLike | null };
  doctorProfile: { data: unknown | null; error: DbErrorLike | null };
  preferences: { data: unknown | null; error: DbErrorLike | null };
  notifications: { data: unknown | null; error: DbErrorLike | null };
  onboarding: { data: unknown | null; error: DbErrorLike | null };
}

export interface AccountBundleClient {
  fetchRows: (userId: string) => Promise<RawAccountRows>;
  ensureOwnProfile: () => Promise<{ error: DbErrorLike | null }>;
}

const PROVISION_IN_FLIGHT = new Map<string, Promise<{ error: DbErrorLike | null }>>();

function isSuspendedProfileRow(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return false;
  return (raw as { account_status?: unknown }).account_status === 'suspended';
}

function createSupabaseAccountBundleClient(): AccountBundleClient {
  return {
    async fetchRows(userId: string): Promise<RawAccountRows> {
      const client = supabase!;
      const [profile, roles, doctorProfile, preferences, notifications, onboarding] =
        await Promise.all([
          client.from('profiles').select('*').eq('id', userId).maybeSingle(),
          client.from('user_roles').select('role').eq('user_id', userId),
          client.from('doctor_profiles').select('*').eq('user_id', userId).maybeSingle(),
          client.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
          client.from('user_notification_preferences').select('*').eq('user_id', userId).maybeSingle(),
          client.from('onboarding_status').select('*').eq('user_id', userId).maybeSingle(),
        ]);
      return { profile, roles, doctorProfile, preferences, notifications, onboarding };
    },
    async ensureOwnProfile(): Promise<{ error: DbErrorLike | null }> {
      // Zero-parameter SECURITY DEFINER RPC: server derives auth.uid() and trusted auth.users metadata,
      // and strictly assigns only the default 'patient' role when no role exists.
      const { error } = await supabase!.rpc('ensure_own_profile');
      return { error: error ?? null };
    },
  };
}

function ensureOwnProfileOnce(
  userId: string,
  client: AccountBundleClient
): Promise<{ error: DbErrorLike | null }> {
  const existing = PROVISION_IN_FLIGHT.get(userId);
  if (existing) return existing;

  const flight = withTimeout(
    client.ensureOwnProfile(),
    AUTH_REQUEST_TIMEOUT_MS,
    'Patient profile creation'
  ).finally(() => {
    if (PROVISION_IN_FLIGHT.get(userId) === flight) {
      PROVISION_IN_FLIGHT.delete(userId);
    }
  });

  PROVISION_IN_FLIGHT.set(userId, flight);
  return flight;
}

function buildAccountBundleFromRows(
  userId: string,
  rows: RawAccountRows
): ServiceResult<AccountBundle> {
  if (isSchemaMissingError(rows.profile.error) || isSchemaMissingError(rows.roles.error)) {
    return {
      ok: false,
      code: 'schema_pending',
      error:
        'Required Supabase authentication tables (profiles / user_roles) are missing. Run the migrations in supabase/migrations/ (starting with 0001_phase2_auth_profiles_rbac.sql).',
    };
  }

  if (rows.profile.error) {
    if (isPermissionDeniedError(rows.profile.error)) {
      return {
        ok: false,
        code: 'missing_profile',
        error: formatMissingProfileError('permission_denied', rows.profile.error.message),
      };
    }
    return {
      ok: false,
      code: 'network',
      error: rows.profile.error.message || 'Unable to load your account profile.',
    };
  }

  if (!rows.profile.data) {
    return {
      ok: false,
      code: 'missing_profile',
      error: formatMissingProfileError('still_missing'),
    };
  }

  if (rows.roles.error) {
    if (isPermissionDeniedError(rows.roles.error)) {
      return {
        ok: false,
        code: 'missing_role',
        error: formatMissingProfileError('permission_denied', rows.roles.error.message),
      };
    }
    return {
      ok: false,
      code: 'network',
      error: rows.roles.error.message || 'Unable to verify your assigned account role.',
    };
  }

  const verifiedRoles = extractVerifiedRoles(rows.roles.data);
  if (verifiedRoles.length === 0) {
    if (isSuspendedProfileRow(rows.profile.data)) {
      return {
        ok: false,
        code: 'missing_role',
        error: formatMissingProfileError('suspended'),
      };
    }
    return {
      ok: false,
      code: 'missing_role',
      error:
        'No valid application role (patient, doctor, or admin) is assigned to this account yet. Contact an administrator to assign your role before accessing a dashboard.',
    };
  }

  const now = new Date().toISOString();

  return {
    ok: true,
    data: {
      profile: rows.profile.data as ProfileRecord,
      roles: verifiedRoles,
      doctorProfile: !rows.doctorProfile.error
        ? ((rows.doctorProfile.data as DoctorProfileRecord | null) ?? null)
        : null,
      preferences:
        !rows.preferences.error && rows.preferences.data
          ? (rows.preferences.data as UserPreferencesRecord)
          : {
              user_id: userId,
              theme: 'system',
              accent_color: 'blue',
              easy_mode: false,
              preferred_language: 'en',
              read_aloud_enabled: false,
              updated_at: now,
            },
      notifications:
        !rows.notifications.error && rows.notifications.data
          ? (rows.notifications.data as UserNotificationPreferencesRecord)
          : {
              user_id: userId,
              email_updates: true,
              appointment_reminders: true,
              medication_reminders: true,
              maternal_updates: false,
              platform_announcements: true,
              updated_at: now,
            },
      onboarding:
        !rows.onboarding.error && rows.onboarding.data
          ? (rows.onboarding.data as OnboardingStatusRecord)
          : {
              user_id: userId,
              completed: false,
              skipped: false,
              current_step: 1,
              completed_at: null,
              updated_at: now,
            },
    },
  };
}

export async function loadAccountBundleWithClient(
  userId: string,
  client: AccountBundleClient,
  options: { onPhase?: (phase: AccountProvisionPhase) => void } = {}
): Promise<ServiceResult<AccountBundle>> {
  options.onPhase?.('loading_account');

  let rows: RawAccountRows;
  try {
    rows = await withTimeout(
      client.fetchRows(userId),
      AUTH_REQUEST_TIMEOUT_MS,
      'Account profile and role lookup'
    );
  } catch (err) {
    if (err instanceof RequestTimeoutError) {
      return { ok: false, code: 'timeout', error: err.message };
    }
    return {
      ok: false,
      code: 'network',
      error: err instanceof Error ? err.message : 'Unable to reach Supabase to load your account.',
    };
  }

  // Stop immediately on missing tables or hard read errors
  if (
    isSchemaMissingError(rows.profile.error) ||
    isSchemaMissingError(rows.roles.error) ||
    rows.profile.error ||
    rows.roles.error
  ) {
    return buildAccountBundleFromRows(userId, rows);
  }

  const initialRoles = extractVerifiedRoles(rows.roles.data);
  const needsProfile = !rows.profile.data;
  const needsRole = Boolean(rows.profile.data) && initialRoles.length === 0 && !isSuspendedProfileRow(rows.profile.data);

  // Fast path: existing accounts with both profile and role return immediately with zero writes
  if (!needsProfile && !needsRole) {
    options.onPhase?.('loading_dashboard');
    return buildAccountBundleFromRows(userId, rows);
  }

  // First-time Google OAuth or missing trigger row: provision safely via server-trusted RPC
  options.onPhase?.('creating_profile');
  try {
    const provisionRes = await ensureOwnProfileOnce(userId, client);
    if (provisionRes.error && !isDuplicateKeyError(provisionRes.error)) {
      if (isMissingRpcError(provisionRes.error)) {
        return {
          ok: false,
          code: needsProfile ? 'missing_profile' : 'missing_role',
          error: formatMissingProfileError('missing_rpc'),
        };
      }
      if (isPermissionDeniedError(provisionRes.error)) {
        return {
          ok: false,
          code: needsProfile ? 'missing_profile' : 'missing_role',
          error: formatMissingProfileError('permission_denied', provisionRes.error.message),
        };
      }
      return {
        ok: false,
        code: needsProfile ? 'missing_profile' : 'missing_role',
        error: formatMissingProfileError('provision_failed', provisionRes.error.message),
      };
    }
  } catch (err) {
    if (err instanceof RequestTimeoutError) {
      return { ok: false, code: 'timeout', error: err.message };
    }
    return {
      ok: false,
      code: needsProfile ? 'missing_profile' : 'missing_role',
      error: formatMissingProfileError(
        'provision_failed',
        err instanceof Error ? err.message : undefined
      ),
    };
  }

  // Re-read once after provisioning (or benign duplicate-key race)
  options.onPhase?.('loading_dashboard');
  let refreshedRows: RawAccountRows;
  try {
    refreshedRows = await withTimeout(
      client.fetchRows(userId),
      AUTH_REQUEST_TIMEOUT_MS,
      'Account profile verification'
    );
  } catch (err) {
    if (err instanceof RequestTimeoutError) {
      return { ok: false, code: 'timeout', error: err.message };
    }
    return {
      ok: false,
      code: 'network',
      error: err instanceof Error ? err.message : 'Unable to verify your newly created profile.',
    };
  }

  return buildAccountBundleFromRows(userId, refreshedRows);
}

export async function loadAccountBundle(
  userId: string,
  options: { onPhase?: (phase: AccountProvisionPhase) => void } = {}
): Promise<ServiceResult<AccountBundle>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MESSAGE };
  }
  return loadAccountBundleWithClient(userId, createSupabaseAccountBundleClient(), options);
}

export async function updateOwnProfile(
  userId: string,
  updates: Partial<
    Pick<
      ProfileRecord,
      | 'display_name'
      | 'phone'
      | 'address'
      | 'province'
      | 'district'
      | 'municipality'
      | 'date_of_birth'
      | 'emergency_contact_name'
      | 'emergency_contact_phone'
      | 'preferred_language'
      | 'avatar_url'
    >
  >
): Promise<ServiceResult<ProfileRecord>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MESSAGE };
  }

  const sanitized: Record<string, string | null> = {};
  if (updates.display_name !== undefined) {
    sanitized.display_name = sanitizeSingleLine(updates.display_name);
  }
  if (updates.phone !== undefined) sanitized.phone = updates.phone ? sanitizeSingleLine(updates.phone) : null;
  if (updates.address !== undefined) sanitized.address = updates.address ? sanitizeSingleLine(updates.address) : null;
  if (updates.province !== undefined) sanitized.province = updates.province ? sanitizeSingleLine(updates.province) : null;
  if (updates.district !== undefined) sanitized.district = updates.district ? sanitizeSingleLine(updates.district) : null;
  if (updates.municipality !== undefined) {
    sanitized.municipality = updates.municipality ? sanitizeSingleLine(updates.municipality) : null;
  }
  if (updates.date_of_birth !== undefined) sanitized.date_of_birth = updates.date_of_birth || null;
  if (updates.emergency_contact_name !== undefined) {
    sanitized.emergency_contact_name = updates.emergency_contact_name
      ? sanitizeSingleLine(updates.emergency_contact_name)
      : null;
  }
  if (updates.emergency_contact_phone !== undefined) {
    sanitized.emergency_contact_phone = updates.emergency_contact_phone
      ? sanitizeSingleLine(updates.emergency_contact_phone)
      : null;
  }
  if (updates.preferred_language !== undefined) {
    sanitized.preferred_language = updates.preferred_language === 'ne' ? 'ne' : 'en';
  }
  if (updates.avatar_url !== undefined) {
    if (updates.avatar_url === null || updates.avatar_url.startsWith('https://')) {
      sanitized.avatar_url = updates.avatar_url;
    } else {
      return { ok: false, code: 'validation', error: 'Avatar URL must use HTTPS.' };
    }
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(sanitized)
    .eq('id', userId)
    .select('*')
    .single();

  if (error || !data) {
    return { ok: false, code: 'network', error: error?.message ?? 'Could not save profile.' };
  }
  return { ok: true, data: data as ProfileRecord };
}

export async function updateOwnDoctorProfile(
  userId: string,
  updates: Partial<
    Pick<
      DoctorProfileRecord,
      | 'full_name'
      | 'specialization'
      | 'qualifications'
      | 'registration_number'
      | 'hospital_affiliation'
      | 'consultation_info'
      | 'availability_status'
    >
  >
): Promise<ServiceResult<DoctorProfileRecord>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MESSAGE };
  }

  // Never allow client to mutate verification_status, verified_by, or verified_at
  const sanitized = {
    full_name: updates.full_name ? sanitizeSingleLine(updates.full_name) : undefined,
    specialization:
      updates.specialization !== undefined
        ? updates.specialization
          ? sanitizeSingleLine(updates.specialization) || null
          : null
        : undefined,
    qualifications:
      updates.qualifications !== undefined
        ? updates.qualifications
          ? sanitizeSingleLine(updates.qualifications) || null
          : null
        : undefined,
    registration_number:
      updates.registration_number !== undefined
        ? updates.registration_number
          ? sanitizeSingleLine(updates.registration_number) || null
          : null
        : undefined,
    hospital_affiliation:
      updates.hospital_affiliation !== undefined
        ? updates.hospital_affiliation
          ? sanitizeSingleLine(updates.hospital_affiliation) || null
          : null
        : undefined,
    consultation_info:
      updates.consultation_info !== undefined
        ? updates.consultation_info
          ? sanitizePlainText(updates.consultation_info) || null
          : null
        : undefined,
    availability_status: updates.availability_status,
  };

  const { data, error } = await supabase
    .from('doctor_profiles')
    .update(sanitized)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error || !data) {
    return { ok: false, code: 'network', error: error?.message ?? 'Could not update doctor profile.' };
  }
  return { ok: true, data: data as DoctorProfileRecord };
}

export async function uploadUserAvatar(
  userId: string,
  file: File
): Promise<ServiceResult<{ publicUrl: string }>> {
  const fileCheck = validateAvatarFile({ name: file.name, type: file.type, size: file.size });
  if (!fileCheck.valid) {
    return { ok: false, code: 'validation', error: fileCheck.error };
  }
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MESSAGE };
  }

  const ext = fileCheck.extension ?? 'jpg';
  const filePath = `${userId}/avatar-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(filePath, file, {
      contentType: file.type,
      upsert: true,
      cacheControl: '3600',
    });

  if (uploadError) {
    return { ok: false, code: 'network', error: uploadError.message };
  }

  const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
  const saveRes = await updateOwnProfile(userId, { avatar_url: data.publicUrl });
  if (!saveRes.ok) {
    return { ok: false, code: saveRes.code, error: saveRes.error };
  }
  return { ok: true, data: { publicUrl: data.publicUrl } };
}

export async function upsertUserPreferences(
  prefs: Omit<UserPreferencesRecord, 'updated_at'>
): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MESSAGE };
  }
  const { error } = await supabase.from('user_preferences').upsert(prefs, { onConflict: 'user_id' });
  if (error) {
    return { ok: false, code: 'network', error: error.message };
  }
  return { ok: true, data: null };
}

export async function upsertNotificationPreferences(
  prefs: Omit<UserNotificationPreferencesRecord, 'updated_at'>
): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MESSAGE };
  }
  const { error } = await supabase
    .from('user_notification_preferences')
    .upsert(prefs, { onConflict: 'user_id' });
  if (error) {
    return { ok: false, code: 'network', error: error.message };
  }
  return { ok: true, data: null };
}

export async function upsertOnboardingStatus(
  status: Omit<OnboardingStatusRecord, 'updated_at'>
): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MESSAGE };
  }
  const { error } = await supabase
    .from('onboarding_status')
    .upsert(status, { onConflict: 'user_id' });
  if (error) {
    return { ok: false, code: 'network', error: error.message };
  }
  return { ok: true, data: null };
}

export async function fetchAdminOverviewCounts(): Promise<
  ServiceResult<{ users: number; doctors: number; pendingDoctors: number; inquiries: number }>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MESSAGE };
  }
  let results;
  try {
    results = await withTimeout(
      Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase
          .from('doctor_profiles')
          .select('user_id', { count: 'exact', head: true })
          .eq('verification_status', 'verified'),
        supabase
          .from('doctor_applications')
          .select('id', { count: 'exact', head: true })
          .in('status', ['pending', 'under_review', 'more_info_required']),
        supabase
          .from('doctor_profiles')
          .select('user_id', { count: 'exact', head: true })
          .eq('verification_status', 'pending'),
        supabase.from('contact_inquiries').select('id', { count: 'exact', head: true }),
      ]),
      AUTH_REQUEST_TIMEOUT_MS,
      'Admin overview metrics'
    );
  } catch (err) {
    if (err instanceof RequestTimeoutError) {
      return { ok: false, code: 'timeout', error: err.message };
    }
    return {
      ok: false,
      code: 'network',
      error: err instanceof Error ? err.message : 'Unable to load admin overview metrics.',
    };
  }

  const [usersRes, doctorsRes, pendingAppRes, pendingDocRes, inquiriesRes] = results;

  if (usersRes.error) {
    return {
      ok: false,
      code: isSchemaMissingError(usersRes.error) ? 'schema_pending' : 'unauthorized',
      error: usersRes.error.message,
    };
  }

  const pendingCount = !pendingAppRes.error
    ? (pendingAppRes.count ?? 0)
    : (pendingDocRes.count ?? 0);

  return {
    ok: true,
    data: {
      users: usersRes.count ?? 0,
      doctors: doctorsRes.count ?? 0,
      pendingDoctors: pendingCount,
      inquiries: inquiriesRes.count ?? 0,
    },
  };
}
