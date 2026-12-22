import type { AppRole, DoctorVerificationStatus, ProfileRecord } from '../types/database';
import { sanitizeSingleLine } from './validation';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^[+\d][\d\s-]{6,18}$/;

export const ALLOWED_AVATAR_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

export interface RegisterValidationInput {
  displayName: string;
  email: string;
  password: string;
  confirmPassword: string;
  requestedRole: string;
}

export interface AuthValidationErrors {
  displayName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  requestedRole?: string;
}

export function sanitizeSelfAssignableRole(raw: string): 'patient' | 'doctor' {
  // Admin accounts can NEVER be self-assigned.
  return raw === 'doctor' ? 'doctor' : 'patient';
}

export function validatePasswordStrength(password: string): string | undefined {
  if (!password) return 'Please enter a password.';
  if (password.length < 8) return 'Password must be at least 8 characters long.';
  if (password.length > 128) return 'Password must be 128 characters or fewer.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include both letters and numbers.';
  }
  return undefined;
}

export function validateLoginForm(email: string, password: string): AuthValidationErrors {
  const errors: AuthValidationErrors = {};
  const cleanEmail = sanitizeSingleLine(email);
  if (!cleanEmail) {
    errors.email = 'Please enter your email address.';
  } else if (!EMAIL_PATTERN.test(cleanEmail)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!password) {
    errors.password = 'Please enter your password.';
  }
  return errors;
}

export function validateRegisterForm(input: RegisterValidationInput): AuthValidationErrors {
  const errors: AuthValidationErrors = {};
  const name = sanitizeSingleLine(input.displayName);
  const email = sanitizeSingleLine(input.email);

  if (!name) {
    errors.displayName = 'Please enter your full name.';
  } else if (name.length < 2) {
    errors.displayName = 'Name must be at least 2 characters.';
  } else if (name.length > 100) {
    errors.displayName = 'Name must be 100 characters or fewer.';
  }

  if (!email) {
    errors.email = 'Please enter your email address.';
  } else if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    errors.email = 'Please enter a valid email address.';
  }

  const pwError = validatePasswordStrength(input.password);
  if (pwError) {
    errors.password = pwError;
  }

  if (!input.confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.';
  } else if (input.password !== input.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  if (input.requestedRole === 'admin') {
    errors.requestedRole = 'Administrator accounts cannot be self-registered.';
  } else if (input.requestedRole !== 'patient' && input.requestedRole !== 'doctor') {
    errors.requestedRole = 'Please choose Patient or Doctor.';
  }

  return errors;
}

export function validateResetPasswordForm(
  password: string,
  confirmPassword: string
): AuthValidationErrors {
  const errors: AuthValidationErrors = {};
  const pwError = validatePasswordStrength(password);
  if (pwError) errors.password = pwError;
  if (password !== confirmPassword) errors.confirmPassword = 'Passwords do not match.';
  return errors;
}

export function validatePhoneOptional(phone: string): string | undefined {
  const clean = sanitizeSingleLine(phone);
  if (!clean) return undefined;
  if (!PHONE_PATTERN.test(clean)) {
    return 'Enter a valid phone number (7–19 digits, e.g., +977 98XXXXXXXX).';
  }
  return undefined;
}

export function validateAvatarFile(file: {
  name: string;
  type: string;
  size: number;
}): { valid: boolean; error?: string; extension?: 'jpg' | 'png' | 'webp' } {
  const mime = file.type.toLowerCase();
  if (!ALLOWED_AVATAR_MIME_TYPES.includes(mime as (typeof ALLOWED_AVATAR_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: 'Only JPEG, PNG, or WebP images are permitted.',
    };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Selected image file is empty.' };
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return { valid: false, error: 'Avatar image must be 2 MB or smaller.' };
  }
  const extension: 'jpg' | 'png' | 'webp' =
    mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  return { valid: true, extension };
}

export function calculateProfileCompletion(profile: Partial<ProfileRecord> | null): number {
  if (!profile) return 0;
  const fields: Array<keyof ProfileRecord> = [
    'display_name',
    'phone',
    'province',
    'district',
    'municipality',
    'date_of_birth',
    'emergency_contact_name',
    'emergency_contact_phone',
  ];
  const filled = fields.filter((key) => {
    const val = profile[key];
    return typeof val === 'string' && val.trim().length > 0;
  }).length;
  return Math.round((filled / fields.length) * 100);
}

export const VALID_APP_ROLES = ['patient', 'doctor', 'admin'] as const;

export function isValidAppRole(value: unknown): value is AppRole {
  return typeof value === 'string' && (VALID_APP_ROLES as readonly string[]).includes(value);
}

/**
 * Extracts strictly validated application roles from Supabase rows.
 * Never fabricates a fallback role when rows are missing or invalid.
 */
export function extractVerifiedRoles(rows: ReadonlyArray<{ role?: unknown }> | null | undefined): AppRole[] {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const seen = new Set<AppRole>();
  for (const row of rows) {
    if (row && isValidAppRole(row.role)) {
      seen.add(row.role);
    }
  }
  return Array.from(seen);
}

export function isSchemaMissingError(error: { code?: string | null; message?: string | null } | null | undefined): boolean {
  if (!error) return false;
  const code = (error.code ?? '').toUpperCase();
  const msg = (error.message ?? '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('could not find the table') ||
    (msg.includes('relation') && msg.includes('does not exist'))
  );
}

export function isMissingRpcError(error: { code?: string | null; message?: string | null } | null | undefined): boolean {
  if (!error) return false;
  const code = (error.code ?? '').toUpperCase();
  const msg = (error.message ?? '').toLowerCase();
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    msg.includes('could not find the function') ||
    (msg.includes('function') && msg.includes('does not exist'))
  );
}

export function isDuplicateKeyError(error: { code?: string | null; message?: string | null } | null | undefined): boolean {
  if (!error) return false;
  const code = (error.code ?? '').toUpperCase();
  const msg = (error.message ?? '').toLowerCase();
  return code === '23505' || msg.includes('duplicate key value');
}

export function isPermissionDeniedError(error: { code?: string | null; message?: string | null } | null | undefined): boolean {
  if (!error) return false;
  const code = (error.code ?? '').toUpperCase();
  const msg = (error.message ?? '').toLowerCase();
  return code === '42501' || msg.includes('permission denied');
}

export function getPrimaryRole(roles: readonly AppRole[]): AppRole {
  if (roles.includes('admin')) return 'admin';
  if (roles.includes('doctor')) return 'doctor';
  return 'patient';
}

export function canAccessRoleArea(
  userRoles: readonly AppRole[],
  requiredRole: AppRole
): boolean {
  if (userRoles.includes('admin')) return requiredRole === 'admin' || requiredRole === 'doctor' || requiredRole === 'patient';
  return userRoles.includes(requiredRole);
}

export function hasVerifiedDoctorPrivileges(
  userRoles: readonly AppRole[],
  verificationStatus: DoctorVerificationStatus | null | undefined
): boolean {
  return userRoles.includes('doctor') && verificationStatus === 'verified';
}

export function getDashboardRouteForRoles(roles: readonly AppRole[]): '/dashboard' | '/dashboard/doctor' | '/dashboard/admin' {
  const primary = getPrimaryRole(roles);
  if (primary === 'admin') return '/dashboard/admin';
  if (primary === 'doctor') return '/dashboard/doctor';
  return '/dashboard';
}

export function getPrimaryDashboardRedirect(
  roles: readonly AppRole[],
  currentRequiredRole: AppRole
): '/dashboard/doctor' | '/dashboard/admin' | null {
  if (currentRequiredRole !== 'patient') return null;
  const primary = getPrimaryRole(roles);
  if (primary === 'admin') return '/dashboard/admin';
  if (primary === 'doctor') return '/dashboard/doctor';
  return null;
}

export function getInitials(displayName: string): string {
  const parts = sanitizeSingleLine(displayName).split(' ').filter(Boolean);
  if (parts.length === 0) return 'CC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function buildOAuthCallbackUrl(origin: string): string | null {
  if (!origin) return null;
  try {
    const parsed = new URL(origin);
    const isLocalhost =
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1';
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocalhost)) {
      return null;
    }
    return `${parsed.origin}/auth/callback`;
  } catch {
    return null;
  }
}

export function sanitizeInternalRedirectPath(
  raw: string | null | undefined,
  fallback: string = '/dashboard'
): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//') || trimmed.includes('\\')) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return fallback;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return fallback;
  const pathOnly = trimmed.split(/[?#]/)[0] ?? '/';
  if (pathOnly.toLowerCase() === '/auth/callback') return fallback;
  return pathOnly || fallback;
}

export function formatOAuthCallbackError(
  errorCode: string | null | undefined,
  errorDescription: string | null | undefined
): string {
  const code = (errorCode ?? '').toLowerCase();
  const desc = (errorDescription ?? '').toLowerCase();
  if (code === 'access_denied' || desc.includes('access_denied') || desc.includes('cancelled')) {
    return 'Google sign-in was cancelled before finishing. You can try again anytime.';
  }
  if (desc.includes('provider is not enabled') || desc.includes('unsupported provider')) {
    return 'Google sign-in is not enabled in Supabase Authentication yet. Please use email/password or enable Google in Supabase.';
  }
  if (code === 'invalid_request' || desc.includes('invalid redirect') || desc.includes('redirect_uri')) {
    return 'The OAuth redirect URL is not authorized. Please confirm your Supabase redirect URL configuration.';
  }
  if (code === 'server_error' || code === 'temporarily_unavailable') {
    return 'Google authentication is temporarily unavailable. Please try again shortly.';
  }
  return 'Unable to complete Google sign-in. Please try again or sign in with email and password.';
}

export function formatMissingProfileError(reason: 'missing_rpc' | 'permission_denied' | 'suspended' | 'provision_failed' | 'still_missing', detail?: string | null): string {
  const suffix = detail?.trim() ? ` (${detail.trim()})` : '';
  switch (reason) {
    case 'missing_rpc':
      return 'Your Google account signed in, but automatic profile setup is not yet installed in the database. Apply migration 0013_fix_google_oauth_profile_provisioning.sql (and confirm 0001, 0009, and 0011 are applied), then click Retry.';
    case 'permission_denied':
      return `Your account does not have database permission to read or set up its profile. Confirm migration 0011_fix_phase2_auth_table_grants.sql and 0013_fix_google_oauth_profile_provisioning.sql are applied${suffix}.`;
    case 'suspended':
      return 'This account is currently suspended. Contact a SwasthyaSetu administrator for assistance.';
    case 'provision_failed':
      return `We could not finish creating your patient profile${suffix}. Please click Retry or sign in again.`;
    default:
      return 'No profile record was found for this authenticated account even after attempting setup. Confirm migrations 0001, 0009, 0011, and 0013 are applied in Supabase, then click Retry.';
  }
}

