import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseConfigStatus {
  configured: boolean;
  hasUrl: boolean;
  hasAnonKey: boolean;
  missingVars: string[];
}

function readPublicEnv(key: string): string {
  try {
    const env = (import.meta as { env?: Record<string, string | undefined> }).env;
    return (env?.[key] ?? '').trim();
  } catch {
    return '';
  }
}

const supabaseUrl = readPublicEnv('VITE_SUPABASE_URL');
const supabaseAnonKey = readPublicEnv('VITE_SUPABASE_ANON_KEY');

function isValidHttpsUrl(value: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

export function getSupabaseConfigStatus(): SupabaseConfigStatus {
  const hasUrl = isValidHttpsUrl(supabaseUrl);
  const hasAnonKey = supabaseAnonKey.length > 0;
  const missingVars: string[] = [];
  if (!hasUrl) missingVars.push('VITE_SUPABASE_URL');
  if (!hasAnonKey) missingVars.push('VITE_SUPABASE_ANON_KEY');
  return {
    configured: hasUrl && hasAnonKey,
    hasUrl,
    hasAnonKey,
    missingVars,
  };
}

export const isSupabaseConfigured = getSupabaseConfigStatus().configured;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'careconnect.supabase.auth',
      },
    })
  : null;
