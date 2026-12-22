/* SwasthyaSetu Privacy-First Notification Service Worker
 * - Strictly handles notification clicks and privacy-redacted push payloads.
 * - NEVER caches private medical records, API responses, or signed file URLs.
 */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'SwasthyaSetu reminder',
    body: 'Open SwasthyaSetu to view your scheduled health reminder privately.',
    tag: 'careconnect-reminder',
    url: '/medicines',
  };

  try {
    if (event.data) {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = {
          title: typeof parsed.title === 'string' ? parsed.title : payload.title,
          body: typeof parsed.body === 'string' ? parsed.body : payload.body,
          tag: typeof parsed.tag === 'string' ? parsed.tag : payload.tag,
          url: typeof parsed.url === 'string' && parsed.url.startsWith('/') ? parsed.url : '/medicines',
        };
      }
    }
  } catch {
    // Fallback to privacy-redacted copy
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      tag: payload.tag,
      renotify: false,
      data: { url: payload.url },
    })
  );
});

self.addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.type === 'SHOW_REMINDER') {
    const p = event.data.payload || {};
    const url = typeof p.url === 'string' && p.url.startsWith('/') ? p.url : '/medicines';
    event.waitUntil(
      self.registration.showNotification(p.title || 'SwasthyaSetu medication reminder', {
        body: p.body || 'Open SwasthyaSetu to review your reminder.',
        tag: p.tag || 'careconnect-med',
        renotify: false,
        data: { url },
      })
    );
    return;
  }
  if (event.data.type === 'SHOW_CALL') {
    const p = event.data.payload || {};
    const url = typeof p.url === 'string' && p.url.startsWith('/') ? p.url : '/messages';
    event.waitUntil(
      self.registration.showNotification(p.title || 'SwasthyaSetu incoming call', {
        body: p.body || 'Open SwasthyaSetu to answer or decline.',
        tag: p.tag || 'careconnect-call',
        renotify: true,
        requireInteraction: true,
        data: { url },
      })
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl =
    event.notification.data && typeof event.notification.data.url === 'string'
      ? event.notification.data.url
      : '/medicines';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
