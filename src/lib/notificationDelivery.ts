import type { DeliveryStatus } from '../types/database';
import { buildPrivacySafePushPayload, isWithinQuietHours } from '../utils/medicationUtils';
import { getKathmanduDateParts } from '../utils/kathmanduTime';
import { supabase } from './supabase';

export type BrowserNotificationPermissionState = NotificationPermission | 'unsupported';

export interface WebPushServerStatus {
  webPushConfigured: boolean;
  hasVapidPublicKey: boolean;
  hasVapidPrivateKey: boolean;
  hasServiceRoleKey: boolean;
  hasCronSecret: boolean;
  vapidPublicKey: string | null;
  activeSubscriptionCount: number | null;
}

export function getBrowserNotificationPermission(): BrowserNotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function isServiceWorkerSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    isServiceWorkerSupported() &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export async function registerCareConnectServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!isServiceWorkerSupported()) return null;
  try {
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  } catch {
    return null;
  }
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

export async function fetchWebPushServerStatus(): Promise<WebPushServerStatus | null> {
  try {
    const token = await getAccessToken();
    const res = await fetch('/api/push/status', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return null;
    return (await res.json()) as WebPushServerStatus;
  } catch {
    return null;
  }
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      await registerCareConnectServiceWorker();
    }
    return result;
  } catch {
    return Notification.permission;
  }
}

export async function subscribeBrowserToServerWebPush(
  vapidPublicKey: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isWebPushSupported()) {
    return { ok: false, error: 'Background Web Push is not supported in this browser.' };
  }
  const token = await getAccessToken();
  if (!token) {
    return { ok: false, error: 'Please sign in first to save your push subscription.' };
  }
  const reg = await registerCareConnectServiceWorker();
  if (!reg) {
    return { ok: false, error: 'Service Worker registration failed.' };
  }

  try {
    const readyReg = await navigator.serviceWorker.ready;
    let subscription = await readyReg.pushManager.getSubscription();
    if (!subscription) {
      subscription = await readyReg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource,
      });
    }
    const jsonSub = subscription.toJSON();
    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        endpoint: jsonSub.endpoint,
        keys: jsonSub.keys,
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 280) : null,
      }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || 'Could not save push subscription on server.' };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to register background push subscription.',
    };
  }
}

export async function unsubscribeBrowserFromServerWebPush(): Promise<{ ok: boolean; error?: string }> {
  const token = await getAccessToken();
  let endpoint: string | undefined;

  if (isWebPushSupported()) {
    try {
      const reg = await navigator.serviceWorker.getRegistration('/');
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        endpoint = sub.endpoint;
        await sub.unsubscribe();
      }
    } catch {
      // Proceed to server deactivation anyway
    }
  }

  if (!token) return { ok: true };

  try {
    const res = await fetch('/api/push/subscribe', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(endpoint ? { endpoint } : {}),
    });
    if (!res.ok) {
      const data = (await res.json()) as { error?: string };
      return { ok: false, error: data.error || 'Could not disable push subscription.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Network error disabling push subscription.' };
  }
}

export async function sendTestWebPush(): Promise<{
  ok: boolean;
  configured: boolean;
  message: string;
}> {
  const token = await getAccessToken();
  if (!token) {
    return {
      ok: false,
      configured: false,
      message: 'Sign in required before testing background push.',
    };
  }
  try {
    const res = await fetch('/api/push/test', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = (await res.json()) as {
      ok?: boolean;
      configured?: boolean;
      message?: string;
      error?: string;
    };
    return {
      ok: Boolean(res.ok && data.ok),
      configured: Boolean(data.configured),
      message: data.message || data.error || 'Unable to send test push notification.',
    };
  } catch {
    return {
      ok: false,
      configured: false,
      message: 'Network error testing background Web Push.',
    };
  }
}

/**
 * Attempts to send a local browser reminder strictly when:
 *  - user granted Notification permission
 *  - not inside quiet hours
 *  - not already dispatched for this dedupeKey in the session
 * Honestly returns delivery_status ('sent' | 'suppressed' | 'failed') and never claims 'delivered'
 * without transport confirmation.
 */
const dispatchedTags = new Set<string>();

export async function dispatchLocalMedicationNotification(params: {
  medicineName: string;
  scheduledTime: string;
  hideMedicineInPreview: boolean;
  dedupeKey: string;
  quietHoursStart?: string | null;
  quietHoursEnd?: string | null;
}): Promise<{ status: DeliveryStatus; reason?: string }> {
  if (dispatchedTags.has(params.dedupeKey)) {
    return { status: 'suppressed', reason: 'Duplicate prevented.' };
  }

  const { timeStr } = getKathmanduDateParts(new Date());
  if (isWithinQuietHours(timeStr, params.quietHoursStart, params.quietHoursEnd)) {
    return { status: 'suppressed', reason: 'Quiet hours active.' };
  }

  const perm = getBrowserNotificationPermission();
  if (perm !== 'granted') {
    return { status: 'suppressed', reason: 'Browser notification permission not granted.' };
  }

  const payload = buildPrivacySafePushPayload({
    medicineName: params.medicineName,
    scheduledTime: params.scheduledTime,
    hideMedicineInPreview: params.hideMedicineInPreview,
    dedupeKey: params.dedupeKey,
  });

  try {
    if (isServiceWorkerSupported()) {
      const reg = await navigator.serviceWorker.getRegistration('/');
      if (reg && reg.active) {
        reg.active.postMessage({ type: 'SHOW_REMINDER', payload });
        dispatchedTags.add(params.dedupeKey);
        return { status: 'sent' };
      }
    }
    new Notification(payload.title, {
      body: payload.body,
      tag: payload.tag,
    });
    dispatchedTags.add(params.dedupeKey);
    return { status: 'sent' };
  } catch (err) {
    return {
      status: 'failed',
      reason: err instanceof Error ? err.message : 'Notification dispatch failed.',
    };
  }
}

export function triggerTextFileDownload(filename: string, textContent: string): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
