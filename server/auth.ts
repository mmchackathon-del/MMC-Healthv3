import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getCronSecret, getSupabaseServerEnv } from './env.ts';

export interface VerifiedBearerUser {
  userId: string;
  token: string;
  isSuspended: boolean;
  isAdmin: boolean;
  client: SupabaseClient;
}

export function createUserSupabaseClient(token: string): SupabaseClient | null {
  const env = getSupabaseServerEnv();
  if (!env.hasPublicConfig) return null;
  return createClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

export function createServiceSupabaseClient(): SupabaseClient | null {
  const env = getSupabaseServerEnv();
  if (!env.url || !env.hasServiceRoleKey) return null;
  return createClient(env.url, env.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function verifyBearerUser(
  authHeader: string | undefined
): Promise<VerifiedBearerUser | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length < 20) return null;

  const client = createUserSupabaseClient(token);
  if (!client) return null;

  try {
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) return null;

    let isSuspended = false;
    let isAdmin = false;
    try {
      const [profileRes, roleRes] = await Promise.all([
        client.from('profiles').select('account_status').eq('id', data.user.id).maybeSingle(),
        client.from('user_roles').select('role').eq('user_id', data.user.id),
      ]);
      if (profileRes.data && (profileRes.data as { account_status?: string }).account_status === 'suspended') {
        isSuspended = true;
      }
      if (Array.isArray(roleRes.data)) {
        isAdmin = roleRes.data.some((r) => (r as { role?: string }).role === 'admin');
      }
    } catch {
      // Optional columns/policies may not be applied if migrations are pending
    }

    return { userId: data.user.id, token, isSuspended, isAdmin, client };
  } catch {
    return null;
  }
}

export function verifyCronSecretHeader(
  authHeader: string | undefined,
  configuredSecret = getCronSecret()
): boolean {
  if (!configuredSecret || configuredSecret.length < 16) return false;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const provided = authHeader.slice('Bearer '.length).trim();
  if (!provided) return false;

  const expectedHash = crypto.createHash('sha256').update(configuredSecret).digest();
  const providedHash = crypto.createHash('sha256').update(provided).digest();
  return crypto.timingSafeEqual(expectedHash, providedHash);
}

export function createRateLimiter(maxRequests: number, windowMs = 60_000): (key: string) => boolean {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return (key: string): boolean => {
    const now = Date.now();
    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (existing.count >= maxRequests) return false;
    existing.count += 1;
    return true;
  };
}
