// Service Worker: Seite auch bei schlechtem Netz öffnen (Netz zuerst, sonst Zwischenspeicher)
const VERSION = '1.12.0';
const CACHE = 'apps-v' + VERSION;
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('apps-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  const core = u.origin === location.origin && u.pathname.startsWith('/wexhainis-stundentracker/core/');   // gemeinsame Bausteine immer frisch (sonst bis zu 10 Min. alter Stand)
  if (e.request.method !== 'GET' || u.origin !== location.origin || (!core && !u.pathname.startsWith(new URL('./', self.registration.scope).pathname))) return;
  e.respondWith(fetch(e.request, core ? { cache: 'no-cache' } : undefined).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
