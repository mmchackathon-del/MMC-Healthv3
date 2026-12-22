import { getPublicAiStatus, testOwnerGeminiConnection } from './aiProviders.ts';
import { createServiceSupabaseClient, verifyBearerUser } from './auth.ts';
import {
  getCronSecret,
  getSupabaseServerEnv,
  getTurnEnvConfig,
  getVapidEnvConfig,
} from './env.ts';
import {
  enforceHttpMethod,
  getHeader,
  readJsonBody,
  sendJson,
  type NodeHttpRequest,
  type NodeHttpResponse,
} from './httpUtils.ts';
import { buildTurnCredentialsPayload } from './turnService.ts';

export type IntegrationStatusState =
  | 'configured'
  | 'partial'
  | 'missing'
  | 'unverified'
  | 'not_implemented';

export interface IntegrationReadinessItem {
  id: string;
  category: string;
  name: string;
  status: IntegrationStatusState;
  requiredForProduction: boolean;
  summary: string;
  details: string;
  missingVars: string[];
  ownerAction: string;
  testableAction?: 'test_supabase' | 'test_turn' | 'test_ai';
}

export interface StorageBucketCheck {
  name: string;
  expectedPublic: boolean;
  status: 'configured' | 'missing' | 'unverified';
}

export interface AdminIntegrationsStatusReport {
  checkedAt: string;
  runtimeHost: 'vercel' | 'node_server';
  appUrlConfigured: boolean;
  overallReady: boolean;
  schemaPending: boolean;
  migrationChecks: Array<{
    migration: string;
    probeTable: string;
    status: 'applied' | 'pending' | 'unverified';
  }>;
  storageBuckets: StorageBucketCheck[];
  items: IntegrationReadinessItem[];
}

const REQUIRED_BUCKETS: ReadonlyArray<{ name: string; expectedPublic: boolean }> = [
  { name: 'avatars', expectedPublic: true },
  { name: 'doctor-credentials', expectedPublic: false },
  { name: 'appointment-documents', expectedPublic: false },
  { name: 'medical-records', expectedPublic: false },
  { name: 'chat-media', expectedPublic: false },
];

const MIGRATION_PROBES: ReadonlyArray<{ migration: string; probeTable: string }> = [
  { migration: '0001_phase2_auth_profiles_rbac.sql', probeTable: 'profiles' },
  { migration: '0002_phase3_hospitals_emergency.sql', probeTable: 'healthcare_facilities' },
  { migration: '0003_phase4_doctors_appointments.sql', probeTable: 'appointments' },
  { migration: '0004_phase5_records_prescriptions_medications.sql', probeTable: 'patient_records' },
  { migration: '0005_phase6_maternal_newborn_care.sql', probeTable: 'pregnancy_records' },
  { migration: '0006_phase7_realtime_chat_webrtc.sql', probeTable: 'conversations' },
  { migration: '0007_phase8_ai_admin_cms_audit.sql', probeTable: 'ai_provider_configs' },
];

function isMissingRelationError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const msg = (err.message ?? '').toLowerCase();
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
}

export async function buildAdminIntegrationsStatus(
  userClient?: {
    from: (table: string) => { select: (cols: string, opts?: Record<string, unknown>) => PromiseLike<{ error: { code?: string; message?: string } | null }> };
  } | null
): Promise<AdminIntegrationsStatusReport> {
  const checkedAt = new Date().toISOString();
  const supaEnv = getSupabaseServerEnv();
  const serviceClient = createServiceSupabaseClient();
  const probeClient = serviceClient ?? userClient ?? null;

  const migrationChecks: AdminIntegrationsStatusReport['migrationChecks'] = [];
  if (!supaEnv.hasPublicConfig || !probeClient) {
    for (const m of MIGRATION_PROBES) {
      migrationChecks.push({ ...m, status: 'unverified' });
    }
  } else {
    const results = await Promise.all(
      MIGRATION_PROBES.map(async (m) => {
        try {
          const { error } = await probeClient
            .from(m.probeTable)
            .select('*', { count: 'exact', head: true });
          if (!error) return { ...m, status: 'applied' as const };
          if (isMissingRelationError(error)) return { ...m, status: 'pending' as const };
          return { ...m, status: 'unverified' as const };
        } catch {
          return { ...m, status: 'unverified' as const };
        }
      })
    );
    migrationChecks.push(...results);
  }

  const schemaPending = migrationChecks.some((c) => c.status === 'pending');

  const storageBuckets: StorageBucketCheck[] = [];
  if (serviceClient) {
    try {
      const { data: buckets, error } = await serviceClient.storage.listBuckets();
      if (!error && Array.isArray(buckets)) {
        const byName = new Map(buckets.map((b) => [b.name, b]));
        for (const reqBucket of REQUIRED_BUCKETS) {
          const found = byName.get(reqBucket.name);
          const matchesVisibility = found ? Boolean(found.public) === reqBucket.expectedPublic : false;
          storageBuckets.push({
            name: reqBucket.name,
            expectedPublic: reqBucket.expectedPublic,
            status: found && matchesVisibility ? 'configured' : 'missing',
          });
        }
      } else {
        for (const reqBucket of REQUIRED_BUCKETS) {
          storageBuckets.push({ ...reqBucket, status: 'unverified' });
        }
      }
    } catch {
      for (const reqBucket of REQUIRED_BUCKETS) {
        storageBuckets.push({ ...reqBucket, status: 'unverified' });
      }
    }
  } else {
    for (const reqBucket of REQUIRED_BUCKETS) {
      storageBuckets.push({ ...reqBucket, status: 'unverified' });
    }
  }

  const aiStatus = await getPublicAiStatus();
  const turnEnv = getTurnEnvConfig();
  const vapid = getVapidEnvConfig();
  const cronSecret = getCronSecret();
  const runtimeHost: 'vercel' | 'node_server' = process.env.VERCEL ? 'vercel' : 'node_server';
  const appUrlConfigured = Boolean(
    (process.env.APP_URL || '').trim() && !(process.env.APP_URL || '').includes('MY_APP_URL')
  );

  const missingSupabaseVars: string[] = [];
  if (!supaEnv.url) missingSupabaseVars.push('VITE_SUPABASE_URL');
  if (!supaEnv.anonKey) missingSupabaseVars.push('VITE_SUPABASE_ANON_KEY');
  if (!supaEnv.hasServiceRoleKey) missingSupabaseVars.push('SUPABASE_SERVICE_ROLE_KEY');

  const appliedCount = migrationChecks.filter((c) => c.status === 'applied').length;
  const bucketConfiguredCount = storageBuckets.filter((b) => b.status === 'configured').length;

  const items: IntegrationReadinessItem[] = [
    {
      id: 'supabase_core',
      category: 'Database & Auth',
      name: 'Supabase Connection & Service Role',
      status:
        supaEnv.hasPublicConfig && supaEnv.hasServiceRoleKey
          ? 'configured'
          : supaEnv.hasPublicConfig
            ? 'partial'
            : 'missing',
      requiredForProduction: true,
      summary:
        supaEnv.hasPublicConfig && supaEnv.hasServiceRoleKey
          ? 'Public URL, anon key, and server service-role key are active.'
          : supaEnv.hasPublicConfig
            ? 'Public client connection is active, but SUPABASE_SERVICE_ROLE_KEY is unset on server.'
            : 'Supabase project URL and anon key are not configured.',
      details:
        'SUPABASE_SERVICE_ROLE_KEY is server-only and required for Admin encrypted AI keys, bucket inspection, and scheduled Web Push workers.',
      missingVars: missingSupabaseVars,
      ownerAction: 'Add SUPABASE_SERVICE_ROLE_KEY to server environment variables (never VITE_).',
      testableAction: 'test_supabase',
    },
    {
      id: 'supabase_migrations',
      category: 'Database & Auth',
      name: 'SQL Migrations (0001–0007) & Storage Buckets',
      status:
        appliedCount === MIGRATION_PROBES.length && bucketConfiguredCount === REQUIRED_BUCKETS.length
          ? 'configured'
          : schemaPending
            ? 'missing'
            : 'partial',
      requiredForProduction: true,
      summary: `${appliedCount}/${MIGRATION_PROBES.length} migration probes verified · ${bucketConfiguredCount}/${REQUIRED_BUCKETS.length} storage buckets verified.`,
      details:
        'Requires pgcrypto and btree_gist extensions, migrations 0001–0007 applied sequentially, and 5 storage buckets (avatars public; 4 clinical buckets private).',
      missingVars: migrationChecks.filter((m) => m.status === 'pending').map((m) => m.migration),
      ownerAction: 'Run supabase/migrations/0001 through 0007 in order via Supabase SQL Editor.',
    },
    {
      id: 'smtp_auth',
      category: 'Email & Auth',
      name: 'Custom SMTP & Auth Redirect Allowlist',
      status: 'unverified',
      requiredForProduction: true,
      summary: 'Configured externally in Supabase Dashboard (cannot be probed via runtime keys).',
      details:
        'Supabase default mailer is rate-limited for production. Configure Custom SMTP (Resend/Postmark/SES) + SPF/DKIM/DMARC and allowlist /signin and /reset-password redirect URLs.',
      missingVars: [],
      ownerAction: 'Verify Custom SMTP and Redirect URLs under Supabase Dashboard -> Authentication.',
    },
    {
      id: 'ai_assistant',
      category: 'AI Services',
      name: 'AI Health Assistant (Patient Gemini BYOK)',
      status: 'configured',
      requiredForProduction: false,
      summary: `Optional patient-supplied Google Gemini API key (${aiStatus.model}), held in memory for the current session only.`,
      details:
        'Patients connect their own Gemini key via AI Health Assistant → AI Settings. Keys are never persisted in Supabase, browser storage, cookies, or logs.',
      missingVars: [],
      ownerAction: 'No owner API key required for the patient AI Health Assistant.',
    },
    {
      id: 'portal_guide',
      category: 'AI Services',
      name: 'Portal Guide Chatbot (Owner Gemini API)',
      status: aiStatus.configured ? 'configured' : 'missing',
      requiredForProduction: false,
      summary: aiStatus.configured
        ? `Google Gemini active (${aiStatus.model}) using server GEMINI_API_KEY.`
        : 'Server GEMINI_API_KEY is not configured yet.',
      details:
        'Portal Guide answers navigation and FAQ questions using the owner’s single server-side GEMINI_API_KEY without asking visitors for a key.',
      missingVars: aiStatus.configured ? [] : ['GEMINI_API_KEY'],
      ownerAction: 'Set GEMINI_API_KEY in server environment variables / Secrets.',
      testableAction: 'test_ai',
    },
    {
      id: 'webrtc_turn',
      category: 'Realtime Calls',
      name: 'WebRTC TURN Media Relay',
      status: turnEnv.configured ? 'configured' : 'missing',
      requiredForProduction: true,
      summary: turnEnv.configured
        ? `TURN configured (${turnEnv.mode}) with ${turnEnv.turnUrls.length} relay endpoint(s).`
        : 'Currently STUN-only. Direct peer calls fail across strict mobile CGNAT or hospital firewalls.',
      details:
        'Supabase Realtime handles signaling cleanly. Media relay across strict networks requires TURN_URLS + TURN_SHARED_SECRET (or TURN_USERNAME + TURN_PASSWORD).',
      missingVars: turnEnv.configured ? [] : ['TURN_URLS', 'TURN_SHARED_SECRET'],
      ownerAction: 'Provision Metered, Cloudflare Calls TURN, Twilio NTS, or coturn and set server env vars.',
      testableAction: 'test_turn',
    },
    {
      id: 'web_push',
      category: 'Notifications',
      name: 'Background Web Push (VAPID & Cron)',
      status:
        vapid.configured && cronSecret.length >= 16 && supaEnv.hasServiceRoleKey
          ? 'configured'
          : vapid.configured || cronSecret.length >= 16
            ? 'partial'
            : 'missing',
      requiredForProduction: false,
      summary:
        vapid.configured && cronSecret.length >= 16 && supaEnv.hasServiceRoleKey
          ? 'VAPID keys, cron secret, and service worker push delivery are ready.'
          : 'In-tab reminders active; closed-tab background push requires VAPID keys + CRON_SECRET + service role key.',
      details:
        'Generate keys via `npx web-push generate-vapid-keys`, set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, CRON_SECRET, and schedule /api/push/cron.',
      missingVars: [
        ...(vapid.hasPublicKey ? [] : ['VAPID_PUBLIC_KEY']),
        ...(vapid.hasPrivateKey ? [] : ['VAPID_PRIVATE_KEY']),
        ...(cronSecret.length >= 16 ? [] : ['CRON_SECRET']),
        ...(supaEnv.hasServiceRoleKey ? [] : ['SUPABASE_SERVICE_ROLE_KEY']),
      ],
      ownerAction: 'Generate VAPID key pair and add VAPID_* + CRON_SECRET to server environment.',
    },
    {
      id: 'maps_service',
      category: 'Maps & Location',
      name: 'Interactive Maps (Leaflet + OpenFreeMap + Overpass OSM)',
      status: 'configured',
      requiredForProduction: false,
      summary:
        'Leaflet interactive mapping with OpenFreeMap vector tiles, OpenStreetMap Overpass nearby discovery, and OpenStreetMap directions requires zero paid API keys.',
      details:
        'Tile provider, style JSON URLs, optional raster tile endpoint, and Overpass API URL can be overridden via optional VITE_MAP_* / VITE_OVERPASS_API_URL environment variables.',
      missingVars: [],
      ownerAction: 'No API key required. Optionally customize VITE_MAP_* variables if using a private tile or Overpass server.',
    },
    {
      id: 'sms_gateway',
      category: 'Notifications',
      name: 'SMS / OTP Gateway',
      status: 'not_implemented',
      requiredForProduction: false,
      summary: 'Not implemented in this release by design.',
      details: 'Email auth and privacy-safe Web Push cover notifications without paid SMS dependencies.',
      missingVars: [],
      ownerAction: 'No action required unless SMS reminders are scoped in a future phase.',
    },
  ];

  const overallReady = items
    .filter((i) => i.requiredForProduction)
    .every((i) => i.status === 'configured');

  return {
    checkedAt,
    runtimeHost,
    appUrlConfigured,
    overallReady,
    schemaPending,
    migrationChecks,
    storageBuckets,
    items,
  };
}

export async function handleAdminIntegrationsStatusRequest(
  req: NodeHttpRequest,
  res: NodeHttpResponse
): Promise<void> {
  if (!enforceHttpMethod(req, res, ['GET', 'POST'])) return;

  const verified = await verifyBearerUser(getHeader(req, 'authorization'));
  if (!verified) {
    sendJson(res, 401, { error: 'Authentication required.' }, 'no-store');
    return;
  }
  if (verified.isSuspended || !verified.isAdmin) {
    sendJson(res, 403, { error: 'Administrator privileges required.' }, 'no-store');
    return;
  }

  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET') {
    const report = await buildAdminIntegrationsStatus(verified.client);
    sendJson(res, 200, report, 'no-store');
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Invalid request body.' });
    return;
  }

  const action = typeof body.action === 'string' ? body.action : '';

  if (action === 'test_turn') {
    const payload = buildTurnCredentialsPayload(verified.userId);
    sendJson(
      res,
      200,
      {
        ok: payload.configured,
        mode: payload.mode,
        serverCount: payload.iceServers.length,
        message: payload.configured
          ? `TURN credential check passed (${payload.mode}, ${payload.iceServers.length} ICE server group(s)).`
          : payload.notice || 'TURN relay is not configured yet (STUN-only fallback).',
      },
      'no-store'
    );
    return;
  }

  if (action === 'test_ai') {
    try {
      const testRes = await testOwnerGeminiConnection();
      sendJson(res, testRes.ok ? 200 : 400, testRes, 'no-store');
    } catch {
      sendJson(res, 400, { ok: false, error: 'Gemini connection test failed.' }, 'no-store');
    }
    return;
  }

  if (action === 'test_supabase') {
    const report = await buildAdminIntegrationsStatus(verified.client);
    const applied = report.migrationChecks.filter((m) => m.status === 'applied').length;
    sendJson(
      res,
      200,
      {
        ok: applied === report.migrationChecks.length && !report.schemaPending,
        message:
          applied === report.migrationChecks.length
            ? 'All 7 Supabase migration schema probes passed.'
            : `${applied}/${report.migrationChecks.length} migrations verified; pending migrations must be applied in Supabase SQL Editor.`,
        report,
      },
      'no-store'
    );
    return;
  }

  sendJson(res, 400, { ok: false, error: 'Unsupported integration test action.' });
}
