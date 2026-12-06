// Portal como app: recibe las notificaciones y abre el portal en la página del aviso.
// No guarda el portal en caché (siempre carga la versión publicada).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { cuerpo: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'regenerativo', {
    body: d.cuerpo || '', icon: '/assets/favicon-192.png', badge: '/assets/favicon-192.png', data: { url: d.url || '/portal/#/' }, tag: d.url || 'regenerativo', renotify: true,
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/portal/#/', self.location.origin).href;
  e.waitUntil((async () => {
    if (new URL(url).origin !== self.location.origin) return self.clients.openWindow(url);   // correo: abre Outlook aparte
    const l = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const c = l.find(x => x.url.includes('/portal/'));
    if (c) { await c.focus(); return c.navigate ? c.navigate(url) : null; }
    return self.clients.openWindow(url);
  })());
});
