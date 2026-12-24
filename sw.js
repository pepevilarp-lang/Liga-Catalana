/* Service worker de Polo A: app instalable, funcionamiento sin conexión y notificaciones push */
const CACHE = 'dev';  // la compilación (scripts/build.js) pone aquí la huella de la versión
const SHELL = ['/', '/index.html', '/styles.css', '/fonts/mona-sans.woff2', '/app.js', '/config.js', '/analytics.js', '/club-config.js', '/report-doc.js', '/access.js', '/club.js', '/season-views.js', '/automation.js', '/scout.js', '/captain.js', '/install.js', '/errors.js', '/reply.js', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/badge-96.png', '/img/ball.webp', '/img/escudo.webp', '/img/escudo-sm.webp', '/img/court.jpg', '/img/felt.jpg', '/img/fuzz.webp'];

// Notificaciones (Firebase Cloud Messaging)
try {
  self.window = self;               // config.js escribe en window.POLO_CONFIG
  importScripts('/config.js');
  const cfg = self.POLO_CONFIG && self.POLO_CONFIG.firebase;
  if (cfg && cfg.apiKey) {
    importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
                  'https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');
    firebase.initializeApp(cfg);
    firebase.messaging().onBackgroundMessage(p => {
      const d = (p && p.data) || {};
      // Disponibilidad: botones «Puedo / No puedo» que responden sin abrir la app (Android y ordenador; el iPhone no
      // muestra botones en las notificaciones web y abre la pantalla de respuesta de un toque)
      const actions = d.act === 'avail' && d.t ? [{ action: 'yes', title: 'Puedo' }, { action: 'no', title: 'No puedo' }] : undefined;
      return self.registration.showNotification(d.title || 'Polo A', {
        body: d.body || '', icon: '/icons/icon-192.png', badge: '/icons/badge-96.png',
        tag: d.tag || undefined, renotify: !!d.tag, actions, data: { url: d.url || '/', t: d.t || '', j: d.j || '' }
      });
    });
  }
} catch (e) { /* sin configuración: la app funciona igual, sin push */ }

const openUrl = url => clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
  for (const c of list) { if ('focus' in c) { c.navigate(url).catch(() => {}); return c.focus(); } }
  return clients.openWindow(url);
});
// Respuesta desde el botón de la notificación: se guarda con el código del aviso (api/avail-reply) y se confirma con
// otra notificación. Si falla (sin conexión, plazo cerrado…), se abre la pantalla de respuesta.
function replyFromNotification(n, v) {
  const d = n.data || {}, j = d.j ? ' la jornada ' + d.j : '';
  return fetch('/api/avail-reply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: d.t, v }) })
    .then(r => r.json().then(x => ({ ok: r.ok, x })))
    .then(({ ok, x }) => {
      if (!ok) return openUrl(d.url || '/');
      return self.registration.showNotification(v === 'yes' ? 'Anotado: puedes jugar' : 'Anotado: no puedes jugar', {
        body: (v === 'yes' ? 'Te hemos apuntado como disponible para' + j + '.' : 'Gracias por avisar. No cuentan contigo para' + j + '.') + ' Puedes cambiarlo en la app.',
        icon: '/icons/icon-192.png', badge: '/icons/badge-96.png', tag: n.tag || undefined, data: { url: (d.url || '/').replace(/\?r=[^#]*/, '') }
      });
    })
    .catch(() => openUrl(d.url || '/'));
}

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const d = e.notification.data || {};
  if ((e.action === 'yes' || e.action === 'no') && d.t) { e.waitUntil(replyFromNotification(e.notification, e.action)); return; }
  e.waitUntil(openUrl(d.url || '/'));
});

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
// Red primero (siempre la última versión); si no hay conexión, la copia guardada
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/_vercel/')) return;   // analítica de Vercel: siempre directa
  // Imágenes e iconos: primero la copia guardada (no cambian dentro de una versión; cada versión estrena caché)
  if (/^\/(img|icons)\//.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {}); return r; })));
    return;
  }
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {}); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('/index.html'))));
});
