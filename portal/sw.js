// Portal como app: recibe las notificaciones, abre el portal en la página del aviso y deja verlo sin señal.
// Sin señal: siempre se pide primero a la red (versión publicada y datos al día); solo si no hay conexión
// se usa la última copia guardada en este dispositivo. Las copias de datos se borran al cerrar sesión.
const APP = 'reg-app-v1', DATOS = 'reg-datos-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (![APP, DATOS].includes(k)) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'borrar-datos') e.waitUntil(caches.delete(DATOS)); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  let caja = null;
  if (u.origin === self.location.origin && (u.pathname.startsWith('/portal/') || u.pathname.startsWith('/assets/'))) caja = APP;
  else if (/\.supabase\.co$/.test(u.hostname) && u.pathname.startsWith('/rest/v1/')) caja = DATOS;
  else if (/fonts\.(googleapis|gstatic)\.com$|cdn\.jsdelivr\.net$/.test(u.hostname)) caja = APP;
  if (!caja) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(r);
      if (res.ok && (res.type === 'basic' || res.type === 'cors')) { const c = await caches.open(caja); c.put(r, res.clone()).catch(() => {}); }
      return res;
    } catch (err) {
      const c = await caches.open(caja);
      const v = await c.match(r) || (caja === APP ? await c.match(r, { ignoreSearch: true }) : null) || (r.mode === 'navigate' ? await c.match('/portal/', { ignoreSearch: true }) : null);
      if (v) return v;
      throw err;
    }
  })());
});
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
