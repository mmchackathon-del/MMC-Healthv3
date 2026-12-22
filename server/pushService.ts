import { createRequire } from 'node:module';
import type webpushTypes from 'web-push';

const require = createRequire(import.meta.url);
const webpush = require('web-push') as typeof webpushTypes;
import { createRateLimiter, createServiceSupabaseClient, verifyBearerUser, verifyCronSecretHeader } from './auth.ts';
import { getSupabaseServerEnv, getVapidEnvConfig } from './env.ts';
import {
  enforceHttpMethod,
  getHeader,
  readJsonBody,
  sendJson,
  type NodeHttpRequest,
  type NodeHttpResponse,
} from './httpUtils.ts';
import { getKathmanduDateParts, parseTimeToMinutes } from '../src/utils/kathmanduTime.ts';
import { isWithinQuietHours } from '../src/utils/medicationUtils.ts';

const checkPushTestRateLimit = createRateLimiter(10, 60_000);

export interface PushSubscriptionInput {
  endpoint: string;
  p256dhKey: string;
  authKey: string;
  userAgent: string | null;
}

export interface ServerPushPayload {
  title: string;
  body: string;
  tag: string;
  url: string;
}

export function validatePushSubscriptionInput(body: Record<string, unknown>): {
  ok: boolean;
  data?: PushSubscriptionInput;
  error?: string;
} {
  const rawEndpoint = typeof body.endpoint === 'string' ? body.endpoint.trim() : '';
  const keys =
    typeof body.keys === 'object' && body.keys !== null
      ? (body.keys as Record<string, unknown>)
      : {};
  const p256dhKey =
    typeof keys.p256dh === 'string'
      ? keys.p256dh.trim()
      : typeof body.p256dhKey === 'string'
        ? body.p256dhKey.trim()
        : '';
  const authKey =
    typeof keys.auth === 'string'
      ? keys.auth.trim()
      : typeof body.authKey === 'string'
        ? body.authKey.trim()
        : '';

  if (!rawEndpoint || rawEndpoint.length > 2048) {
    return { ok: false, error: 'A valid Web Push endpoint URL is required.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawEndpoint);
  } catch {
    return { ok: false, error: 'Invalid Web Push endpoint URL format.' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Web Push endpoints must use HTTPS.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') {
    return { ok: false, error: 'Local or private Web Push endpoints are not permitted.' };
  }

  if (!p256dhKey || p256dhKey.length < 20 || p256dhKey.length > 512) {
    return { ok: false, error: 'Missing or invalid p256dh subscription key.' };
  }
  if (!authKey || authKey.length < 10 || authKey.length > 256) {
    return { ok: false, error: 'Missing or invalid auth subscription key.' };
  }

  const userAgent =
    typeof body.userAgent === 'string' && body.userAgent.trim()
      ? body.userAgent.trim().slice(0, 280)
      : null;

  return {
    ok: true,
    data: {
      endpoint: rawEndpoint,
      p256dhKey,
      authKey,
      userAgent,
    },
  };
}

export function isHhMmDueWithinWindow(
  scheduledHhMm: string,
  nowHhMm: string,
  lookbackMinutes = 15,
  lookaheadMinutes = 5
): boolean {
  const schedMin = parseTimeToMinutes(scheduledHhMm);
  const nowMin = parseTimeToMinutes(nowHhMm);
  if (schedMin === null || nowMin === null) return false;

  const diff = nowMin - schedMin;
  return diff >= -lookaheadMinutes && diff <= lookbackMinutes;
}

export function buildPrivacySafeServerPushPayload(params: {
  category: 'medication' | 'appointment' | 'follow_up' | 'test';
  scheduledTime?: string;
  medicineName?: string;
  hideSensitiveDetails?: boolean;
  dedupeKey?: string;
  customUrl?: string;
}): ServerPushPayload {
  const redact = params.hideSensitiveDetails !== false;

  if (params.category === 'test') {
    return {
      title: 'SwasthyaSetu notification check',
      body: 'Background push delivery is active for your account. Health details remain hidden on lock screens.',
      tag: 'swasthyasetu-push-test',
      url: '/medicines',
    };
  }

  if (params.category === 'appointment') {
    return {
      title: 'SwasthyaSetu appointment reminder',
      body: redact
        ? 'You have an upcoming scheduled consultation. Open SwasthyaSetu for visit details.'
        : 'Upcoming consultation scheduled. Open SwasthyaSetu to review visit instructions.',
      tag: params.dedupeKey || 'swasthyasetu-appointment',
      url: params.customUrl || '/appointments',
    };
  }

  if (params.category === 'follow_up') {
    return {
      title: 'SwasthyaSetu follow-up reminder',
      body: 'A clinician follow-up recommendation is ready to review in your private portal.',
      tag: params.dedupeKey || 'swasthyasetu-follow-up',
      url: params.customUrl || '/records',
    };
  }

  const timeLabel = params.scheduledTime ? ` (${params.scheduledTime} NPT)` : '';
  return {
    title: 'SwasthyaSetu health reminder',
    body:
      !redact && params.medicineName
        ? `Scheduled reminder${timeLabel}: ${params.medicineName}`
        : `You have a scheduled medication reminder${timeLabel}. Open SwasthyaSetu privately to view instructions.`,
    tag: params.dedupeKey || 'swasthyasetu-medication',
    url: params.customUrl || '/medicines',
  };
}

function configureWebPushVapid(): {
  ok: boolean;
  publicKey: string;
  reason?: string;
} {
  const vapid = getVapidEnvConfig();
  if (!vapid.configured) {
    return {
      ok: false,
      publicKey: vapid.publicKey,
      reason: 'Server VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are not configured yet.',
    };
  }
  try {
    webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
    return { ok: true, publicKey: vapid.publicKey };
  } catch (err) {
    return {
      ok: false,
      publicKey: '',
      reason: err instanceof Error ? err.message : 'Invalid VAPID key configuration.',
    };
  }
}

export async function handlePushStatusRequest(
  req: NodeHttpRequest,
  res: NodeHttpResponse
): Promise<void> {
  if (!enforceHttpMethod(req, res, ['GET'])) return;

  const vapid = getVapidEnvConfig();
  const supa = getSupabaseServerEnv();
  const cronConfigured = Boolean((process.env.CRON_SECRET || '').trim().length >= 16);

  let activeSubscriptionCount: number | null = null;
  const authHeader = getHeader(req, 'authorization');
  if (authHeader) {
    const verified = await verifyBearerUser(authHeader);
    if (verified) {
      try {
        const { count } = await verified.client
          .from('web_push_subscriptions')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', verified.userId)
          .eq('is_active', true);
        activeSubscriptionCount = count ?? 0;
      } catch {
        activeSubscriptionCount = null;
      }
    }
  }

  sendJson(
    res,
    200,
    {
      webPushConfigured: vapid.configured,
      hasVapidPublicKey: vapid.hasPublicKey,
      hasVapidPrivateKey: vapid.hasPrivateKey,
      hasServiceRoleKey: supa.hasServiceRoleKey,
      hasCronSecret: cronConfigured,
      vapidPublicKey: vapid.configured ? vapid.publicKey : null,
      activeSubscriptionCount,
    },
    'no-store'
  );
}

export async function handlePushSubscribeRequest(
  req: NodeHttpRequest,
  res: NodeHttpResponse
): Promise<void> {
  if (!enforceHttpMethod(req, res, ['GET', 'POST', 'DELETE'])) return;

  const verified = await verifyBearerUser(getHeader(req, 'authorization'));
  if (!verified) {
    sendJson(res, 401, { error: 'Authentication required to manage push notification subscriptions.' });
    return;
  }

  const method = (req.method || 'GET').toUpperCase();

  if (method === 'GET') {
    const { data, error } = await verified.client
      .from('web_push_subscriptions')
      .select('id, is_active, user_agent, created_at, updated_at')
      .eq('user_id', verified.userId)
      .order('updated_at', { ascending: false });

    if (error) {
      sendJson(res, 400, { error: error.message });
      return;
    }
    sendJson(res, 200, { subscriptions: data ?? [] }, 'no-store');
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid JSON payload.' });
    return;
  }

  if (method === 'DELETE') {
    const endpoint = typeof body.endpoint === 'string' ? body.endpoint.trim() : '';
    let query = verified.client
      .from('web_push_subscriptions')
      .update({ is_active: false })
      .eq('user_id', verified.userId);
    if (endpoint) {
      query = query.eq('endpoint', endpoint);
    }
    const { error } = await query;
    if (error) {
      sendJson(res, 400, { error: error.message });
      return;
    }
    sendJson(res, 200, { ok: true, subscribed: false }, 'no-store');
    return;
  }

  const parsed = validatePushSubscriptionInput(body);
  if (!parsed.ok || !parsed.data) {
    sendJson(res, 400, { error: parsed.error || 'Invalid push subscription.' });
    return;
  }

  const { data, error } = await verified.client
    .from('web_push_subscriptions')
    .upsert(
      {
        user_id: verified.userId,
        endpoint: parsed.data.endpoint,
        p256dh_key: parsed.data.p256dhKey,
        auth_key: parsed.data.authKey,
        user_agent: parsed.data.userAgent ?? getHeader(req, 'user-agent')?.slice(0, 280) ?? null,
        is_active: true,
      },
      { onConflict: 'user_id,endpoint' }
    )
    .select('id, is_active, updated_at')
    .single();

  if (error) {
    sendJson(res, 400, { error: error.message });
    return;
  }

  sendJson(res, 200, { ok: true, subscribed: true, subscription: data }, 'no-store');
}

export async function handlePushTestRequest(
  req: NodeHttpRequest,
  res: NodeHttpResponse
): Promise<void> {
  if (!enforceHttpMethod(req, res, ['POST'])) return;

  const verified = await verifyBearerUser(getHeader(req, 'authorization'));
  if (!verified) {
    sendJson(res, 401, { error: 'Authentication required to send a test push notification.' });
    return;
  }
  if (!checkPushTestRateLimit(verified.userId)) {
    sendJson(res, 429, { error: 'Too many test push requests. Please wait a minute.' });
    return;
  }

  const vapidSetup = configureWebPushVapid();
  if (!vapidSetup.ok) {
    sendJson(
      res,
      503,
      {
        ok: false,
        configured: false,
        sentCount: 0,
        failedCount: 0,
        deactivatedCount: 0,
        error: vapidSetup.reason,
      },
      'no-store'
    );
    return;
  }

  const { data: subs, error: subErr } = await verified.client
    .from('web_push_subscriptions')
    .select('id, endpoint, p256dh_key, auth_key')
    .eq('user_id', verified.userId)
    .eq('is_active', true);

  if (subErr) {
    sendJson(res, 400, { ok: false, configured: true, error: subErr.message }, 'no-store');
    return;
  }

  const activeSubs = (subs ?? []) as Array<{
    id: string;
    endpoint: string;
    p256dh_key: string | null;
    auth_key: string | null;
  }>;

  if (activeSubs.length === 0) {
    sendJson(
      res,
      400,
      {
        ok: false,
        configured: true,
        sentCount: 0,
        failedCount: 0,
        deactivatedCount: 0,
        error: 'No active browser push subscription saved for this device yet. Click Enable Push Notifications first.',
      },
      'no-store'
    );
    return;
  }

  const payload = JSON.stringify(
    buildPrivacySafeServerPushPayload({
      category: 'test',
      hideSensitiveDetails: true,
    })
  );

  let sentCount = 0;
  let failedCount = 0;
  let deactivatedCount = 0;

  for (const sub of activeSubs) {
    if (!sub.p256dh_key || !sub.auth_key) {
      failedCount += 1;
      continue;
    }
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh_key, auth: sub.auth_key },
        },
        payload,
        { TTL: 300, urgency: 'normal' }
      );
      sentCount += 1;
    } catch (err: unknown) {
      failedCount += 1;
      const statusCode =
        typeof err === 'object' && err !== null && 'statusCode' in err
          ? Number((err as { statusCode?: number }).statusCode)
          : 0;
      if (statusCode === 404 || statusCode === 410) {
        deactivatedCount += 1;
        await verified.client
          .from('web_push_subscriptions')
          .update({ is_active: false })
          .eq('id', sub.id);
      }
    }
  }

  sendJson(
    res,
    sentCount > 0 ? 200 : 502,
    {
      ok: sentCount > 0,
      configured: true,
      sentCount,
      failedCount,
      deactivatedCount,
      message:
        sentCount > 0
          ? `Dispatched test push to ${sentCount} active browser endpoint(s).`
          : 'Push service rejected active browser endpoints.',
    },
    'no-store'
  );
}

export async function handlePushCronRequest(
  req: NodeHttpRequest,
  res: NodeHttpResponse
): Promise<void> {
  if (!enforceHttpMethod(req, res, ['GET', 'POST'])) return;

  if (!verifyCronSecretHeader(getHeader(req, 'authorization'))) {
    sendJson(res, 401, { error: 'Unauthorized push worker invocation.' }, 'no-store');
    return;
  }

  const serviceClient = createServiceSupabaseClient();
  if (!serviceClient) {
    sendJson(
      res,
      503,
      {
        ok: false,
        error: 'SUPABASE_SERVICE_ROLE_KEY is required on the server to run scheduled Web Push delivery.',
      },
      'no-store'
    );
    return;
  }

  const vapidSetup = configureWebPushVapid();
  if (!vapidSetup.ok) {
    sendJson(
      res,
      503,
      {
        ok: false,
        error: vapidSetup.reason || 'VAPID keys are not configured.',
      },
      'no-store'
    );
    return;
  }

  const { dateKey, timeStr } = getKathmanduDateParts(new Date());
  let queuedCount = 0;
  let sentNotifications = 0;
  let suppressedNotifications = 0;
  let failedNotifications = 0;
  let deactivatedSubscriptions = 0;

  try {
    // 1. Materialize due medication reminders for users with active push subscriptions
    const { data: activeSubUsers } = await serviceClient
      .from('web_push_subscriptions')
      .select('user_id')
      .eq('is_active', true);

    const userIds = Array.from(
      new Set((activeSubUsers ?? []).map((r) => (r as { user_id: string }).user_id))
    );

    if (userIds.length > 0) {
      const [prefsRes, schedulesRes] = await Promise.all([
        serviceClient
          .from('medication_reminder_preferences')
          .select('user_id, browser_push_enabled, hide_medicine_in_preview, quiet_hours_start, quiet_hours_end')
          .in('user_id', userIds),
        serviceClient
          .from('medication_schedules')
          .select('id, patient_id, prescription_item_id, scheduled_time, start_date, end_date')
          .in('patient_id', userIds)
          .eq('is_active', true),
      ]);

      const prefByUser = new Map<
        string,
        {
          browser_push_enabled: boolean;
          hide_medicine_in_preview: boolean;
          quiet_hours_start: string | null;
          quiet_hours_end: string | null;
        }
      >();
      for (const p of prefsRes.data ?? []) {
        const row = p as {
          user_id: string;
          browser_push_enabled: boolean;
          hide_medicine_in_preview: boolean;
          quiet_hours_start: string | null;
          quiet_hours_end: string | null;
        };
        prefByUser.set(row.user_id, row);
      }

      const candidateInserts: Array<Record<string, unknown>> = [];
      for (const s of schedulesRes.data ?? []) {
        const sched = s as {
          id: string;
          patient_id: string;
          prescription_item_id: string;
          scheduled_time: string;
          start_date: string;
          end_date: string | null;
        };
        const pref = prefByUser.get(sched.patient_id);
        if (!pref?.browser_push_enabled) continue;
        if (sched.start_date > dateKey) continue;
        if (sched.end_date && sched.end_date < dateKey) continue;
        if (!isHhMmDueWithinWindow(sched.scheduled_time, timeStr, 15, 5)) continue;

        const dedupeKey = `med-push:${sched.id}:${dateKey}`;
        const safePayload = buildPrivacySafeServerPushPayload({
          category: 'medication',
          scheduledTime: sched.scheduled_time,
          hideSensitiveDetails: pref.hide_medicine_in_preview !== false,
          dedupeKey,
        });

        candidateInserts.push({
          user_id: sched.patient_id,
          category: 'medication',
          title: safePayload.title,
          body: safePayload.body,
          link_url: safePayload.url,
          channel: 'web_push',
          delivery_status: 'pending',
          dedupe_key: dedupeKey,
          scheduled_for: new Date().toISOString(),
          privacy_preview_redacted: pref.hide_medicine_in_preview !== false,
        });
      }

      if (candidateInserts.length > 0) {
        const { error: upsertErr } = await serviceClient
          .from('user_notifications')
          .upsert(candidateInserts, { onConflict: 'dedupe_key', ignoreDuplicates: true });
        if (!upsertErr) {
          queuedCount = candidateInserts.length;
        }
      }
    }

    // 2. Dispatch pending web_push notifications whose scheduled_for <= now
    const nowIso = new Date().toISOString();
    const { data: pendingNotifs } = await serviceClient
      .from('user_notifications')
      .select('id, user_id, title, body, link_url, dedupe_key, retry_count, privacy_preview_redacted')
      .eq('channel', 'web_push')
      .eq('delivery_status', 'pending')
      .lt('retry_count', 3)
      .lte('scheduled_for', nowIso)
      .order('scheduled_for', { ascending: true })
      .limit(100);

    const rows = (pendingNotifs ?? []) as Array<{
      id: string;
      user_id: string;
      title: string;
      body: string;
      link_url: string | null;
      dedupe_key: string | null;
      retry_count: number;
      privacy_preview_redacted: boolean;
    }>;

    if (rows.length > 0) {
      const targetUserIds = Array.from(new Set(rows.map((r) => r.user_id)));
      const [subsRes, prefsRes] = await Promise.all([
        serviceClient
          .from('web_push_subscriptions')
          .select('id, user_id, endpoint, p256dh_key, auth_key')
          .in('user_id', targetUserIds)
          .eq('is_active', true),
        serviceClient
          .from('medication_reminder_preferences')
          .select('user_id, browser_push_enabled, quiet_hours_start, quiet_hours_end')
          .in('user_id', targetUserIds),
      ]);

      const subsByUser = new Map<
        string,
        Array<{ id: string; endpoint: string; p256dh_key: string | null; auth_key: string | null }>
      >();
      for (const s of subsRes.data ?? []) {
        const sub = s as {
          id: string;
          user_id: string;
          endpoint: string;
          p256dh_key: string | null;
          auth_key: string | null;
        };
        const arr = subsByUser.get(sub.user_id) ?? [];
        arr.push(sub);
        subsByUser.set(sub.user_id, arr);
      }

      const quietByUser = new Map<
        string,
        { browser_push_enabled: boolean; quiet_hours_start: string | null; quiet_hours_end: string | null }
      >();
      for (const p of prefsRes.data ?? []) {
        const pref = p as {
          user_id: string;
          browser_push_enabled: boolean;
          quiet_hours_start: string | null;
          quiet_hours_end: string | null;
        };
        quietByUser.set(pref.user_id, pref);
      }

      for (const notif of rows) {
        const pref = quietByUser.get(notif.user_id);
        if (pref && !pref.browser_push_enabled) {
          suppressedNotifications += 1;
          await serviceClient
            .from('user_notifications')
            .update({ delivery_status: 'suppressed', last_error: 'Browser push disabled in user preferences.' })
            .eq('id', notif.id);
          continue;
        }
        if (pref && isWithinQuietHours(timeStr, pref.quiet_hours_start, pref.quiet_hours_end)) {
          suppressedNotifications += 1;
          await serviceClient
            .from('user_notifications')
            .update({ delivery_status: 'suppressed', last_error: 'Suppressed during configured quiet hours.' })
            .eq('id', notif.id);
          continue;
        }

        const userSubs = subsByUser.get(notif.user_id) ?? [];
        if (userSubs.length === 0) {
          suppressedNotifications += 1;
          await serviceClient
            .from('user_notifications')
            .update({ delivery_status: 'suppressed', last_error: 'No active push subscription.' })
            .eq('id', notif.id);
          continue;
        }

        const payloadJson = JSON.stringify({
          title: notif.title,
          body: notif.privacy_preview_redacted
            ? 'Open SwasthyaSetu privately to view your scheduled notification.'
            : notif.body,
          tag: notif.dedupe_key || notif.id,
          url: notif.link_url && notif.link_url.startsWith('/') ? notif.link_url : '/medicines',
        });

        let deliveredToAny = false;
        let lastErrText = '';
        for (const sub of userSubs) {
          if (!sub.p256dh_key || !sub.auth_key) continue;
          try {
            await webpush.sendNotification(
              { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh_key, auth: sub.auth_key } },
              payloadJson,
              { TTL: 900, urgency: 'normal' }
            );
            deliveredToAny = true;
          } catch (err: unknown) {
            const statusCode =
              typeof err === 'object' && err !== null && 'statusCode' in err
                ? Number((err as { statusCode?: number }).statusCode)
                : 0;
            lastErrText =
              err instanceof Error ? err.message.slice(0, 180) : `Push error ${statusCode || 'unknown'}`;
            if (statusCode === 404 || statusCode === 410) {
              deactivatedSubscriptions += 1;
              await serviceClient
                .from('web_push_subscriptions')
                .update({ is_active: false })
                .eq('id', sub.id);
            }
          }
        }

        if (deliveredToAny) {
          sentNotifications += 1;
          await serviceClient
            .from('user_notifications')
            .update({
              delivery_status: 'sent',
              delivered_at: new Date().toISOString(),
              last_error: null,
            })
            .eq('id', notif.id);
        } else {
          failedNotifications += 1;
          const nextRetry = (notif.retry_count ?? 0) + 1;
          await serviceClient
            .from('user_notifications')
            .update({
              retry_count: nextRetry,
              delivery_status: nextRetry >= 3 ? 'failed' : 'pending',
              last_error: lastErrText || 'Push delivery failed.',
            })
            .eq('id', notif.id);
        }
      }
    }

    sendJson(
      res,
      200,
      {
        ok: true,
        kathmanduDate: dateKey,
        kathmanduTime: timeStr,
        queuedCount,
        sentNotifications,
        suppressedNotifications,
        failedNotifications,
        deactivatedSubscriptions,
      },
      'no-store'
    );
  } catch (err) {
    sendJson(
      res,
      500,
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Push worker failed.',
      },
      'no-store'
    );
  }
}
