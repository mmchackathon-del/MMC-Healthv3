export interface SupabaseServerEnv {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
  hasPublicConfig: boolean;
  hasServiceRoleKey: boolean;
}

export interface VapidEnvConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
  hasPublicKey: boolean;
  hasPrivateKey: boolean;
  hasSubject: boolean;
  configured: boolean;
}

export interface TurnEnvConfig {
  stunUrls: string[];
  turnUrls: string[];
  sharedSecret: string;
  staticUsername: string;
  staticPassword: string;
  ttlSeconds: number;
  mode: 'ephemeral_hmac' | 'static_env' | 'stun_only';
  configured: boolean;
}

export function parseCsvUrls(
  raw: string | undefined,
  allowedPrefixes: readonly string[],
  fallback: string[] = []
): string[] {
  const parsed = (raw || '')
    .split(',')
    .map((u) => u.trim())
    .filter((u) => allowedPrefixes.some((prefix) => u.startsWith(prefix)));
  return parsed.length > 0 ? parsed : fallback;
}

export function getSupabaseServerEnv(env: Record<string, string | undefined> = process.env): SupabaseServerEnv {
  const url = (env.VITE_SUPABASE_URL || env.SUPABASE_URL || '').trim();
  const anonKey = (env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY || '').trim();
  const serviceRoleKey = (env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return {
    url,
    anonKey,
    serviceRoleKey,
    hasPublicConfig: Boolean(url && anonKey),
    hasServiceRoleKey: serviceRoleKey.length > 20,
  };
}

export function getVapidEnvConfig(env: Record<string, string | undefined> = process.env): VapidEnvConfig {
  const publicKey = (env.VAPID_PUBLIC_KEY || env.VITE_VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (env.VAPID_PRIVATE_KEY || '').trim();
  const rawSubject = (env.VAPID_SUBJECT || '').trim();
  const appUrl = (env.APP_URL || '').trim();
  const subject =
    rawSubject ||
    (appUrl.startsWith('https://') ? appUrl : 'mailto:support@swasthyasetu.health');

  const hasPublicKey = publicKey.length >= 32;
  const hasPrivateKey = privateKey.length >= 24;
  return {
    publicKey,
    privateKey,
    subject,
    hasPublicKey,
    hasPrivateKey,
    hasSubject: Boolean(rawSubject),
    configured: hasPublicKey && hasPrivateKey,
  };
}

export function getTurnEnvConfig(env: Record<string, string | undefined> = process.env): TurnEnvConfig {
  const stunUrls = parseCsvUrls(
    env.STUN_URLS,
    ['stun:', 'stuns:'],
    ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302']
  );
  const turnUrls = parseCsvUrls(env.TURN_URLS, ['turn:', 'turns:'], []);
  const sharedSecret = (env.TURN_SHARED_SECRET || '').trim();
  const staticUsername = (env.TURN_USERNAME || '').trim();
  const staticPassword = (env.TURN_PASSWORD || '').trim();
  const rawTtl = Number(env.TURN_TTL_SECONDS || 900);
  const ttlSeconds = Number.isFinite(rawTtl) ? Math.min(3600, Math.max(300, Math.round(rawTtl))) : 900;

  let mode: TurnEnvConfig['mode'] = 'stun_only';
  if (turnUrls.length > 0 && sharedSecret) {
    mode = 'ephemeral_hmac';
  } else if (turnUrls.length > 0 && staticUsername && staticPassword) {
    mode = 'static_env';
  }

  return {
    stunUrls,
    turnUrls,
    sharedSecret,
    staticUsername,
    staticPassword,
    ttlSeconds,
    mode,
    configured: mode !== 'stun_only',
  };
}

export const DEFAULT_GEMINI_MODEL = 'gemini-helium';
export const PORTAL_GUIDE_MODEL: ApprovedGeminiModel = 'gemini-3.5-flash-lite';
export const APPROVED_FREE_TIER_GEMINI_MODELS = ['gemini-helium', 'gemini-3.5-flash-lite'] as const;
export type ApprovedGeminiModel = (typeof APPROVED_FREE_TIER_GEMINI_MODELS)[number];

export interface GeminiServerEnv {
  apiKey: string;
  configured: boolean;
  model: ApprovedGeminiModel;
  configuredModelRejected: boolean;
}

export function getGeminiServerEnv(env: Record<string, string | undefined> = process.env): GeminiServerEnv {
  const rawKey = (env.GEMINI_API_KEY || '').trim();
  const configured = Boolean(rawKey && rawKey !== 'MY_GEMINI_API_KEY');
  const requestedModel = (env.AI_DEFAULT_MODEL || '').trim();
  const isApproved = (APPROVED_FREE_TIER_GEMINI_MODELS as readonly string[]).includes(requestedModel);
  return {
    apiKey: configured ? rawKey : '',
    configured,
    model: isApproved ? (requestedModel as ApprovedGeminiModel) : DEFAULT_GEMINI_MODEL,
    configuredModelRejected: Boolean(requestedModel && !isApproved),
  };
}

export function getPortalGuideServerEnv(
  env: Record<string, string | undefined> = process.env
): GeminiServerEnv {
  const rawKey = (env.GEMINI_API_KEY || '').trim();
  const configured = Boolean(rawKey && rawKey !== 'MY_GEMINI_API_KEY');
  const requestedModel = (env.PORTAL_GUIDE_MODEL || '').trim();
  const isApproved = (APPROVED_FREE_TIER_GEMINI_MODELS as readonly string[]).includes(requestedModel);
  return {
    apiKey: configured ? rawKey : '',
    configured,
    model: isApproved ? (requestedModel as ApprovedGeminiModel) : PORTAL_GUIDE_MODEL,
    configuredModelRejected: Boolean(requestedModel && !isApproved),
  };
}

export function getCronSecret(env: Record<string, string | undefined> = process.env): string {
  return (env.CRON_SECRET || '').trim();
}
