// Service worker: shows push notifications and opens the right screen on tap.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { title: 'תקציב', body: event.data && event.data.text() }; }
  event.waitUntil(self.registration.showNotification(data.title || 'תקציב משפחתי', {
    body: data.body || '',
    tag: data.tag,
    renotify: Boolean(data.tag),
    dir: 'rtl',
    lang: 'he',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
    data: { url: data.url || '/#home' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/#home', self.location.origin).href;
  event.waitUntil((async () => {
    // The Android app opens on its home screen whatever we ask for – leave the address where
    // the page will look for it when it starts (or comes back to the front)
    try { await (await caches.open('nav')).put('/__pending_nav', new Response(JSON.stringify({ url, t: Date.now() }))); } catch { /* ignore */ }
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) {
      if (new URL(w.url).origin === self.location.origin) {
        await w.focus();
        w.postMessage({ type: 'navigate', url });
        return;
      }
    }
    await self.clients.openWindow(url);
  })());
});
