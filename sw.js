// Service Worker: Seite auch bei schlechtem Netz öffnen (Netz zuerst, sonst Zwischenspeicher)
const VERSION = '1.44.3';
const CACHE = 'apps-v' + VERSION;
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './spotify-w.svg', './spotify-b.svg'];
const WEXCORE = ['wex-core.css', 'wex-base.js', 'wex-core.js', 'wex-weather.js'].map(f => '/wexhainis-stundentracker/core/' + f);   // gemeinsame Bausteine, schon beim ersten Öffnen sichern
// Firebase (versionierte Adresse, ändert sich nie) und Schriften: eigener Speicher, von WexUmzug, Chat und WexApps gemeinsam genutzt, übersteht Updates
const FBC = 'wex-fb', LIBS = ['app', 'auth', 'firestore'].map(x => 'https://www.gstatic.com/firebasejs/13.4.0/firebase-' + x + '.js');
const keep = (name, list, opt) => caches.open(name).then(c => Promise.all(list.map(u => (opt ? Promise.resolve() : c.match(u)).then(h => h || c.add(new Request(u, opt))).catch(() => {}))));
self.addEventListener('install', e => { e.waitUntil(Promise.all([caches.open(CACHE).then(c => c.addAll(CORE)), keep(CACHE, WEXCORE, { cache: 'reload' }), keep(FBC, LIBS)]).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('apps-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method === 'GET' && ((u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) || u.hostname === 'fonts.gstatic.com')) {
    e.respondWith(caches.open(FBC).then(c => c.match(e.request).then(h => h || fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; })))); return;
  }
  if (e.request.method === 'GET' && u.hostname === 'fonts.googleapis.com') {
    e.respondWith(fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') { const k = r.clone(); caches.open(FBC).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request).then(r => r || Response.error()))); return;
  }
  const core = u.origin === location.origin && u.pathname.startsWith('/wexhainis-stundentracker/core/');   // gemeinsame Bausteine immer frisch (sonst bis zu 10 Min. alter Stand)
  if (e.request.method !== 'GET' || u.origin !== location.origin || (!core && !u.pathname.startsWith(new URL('./', self.registration.scope).pathname))) return;
  if (u.searchParams.has('code') && u.searchParams.has('state')) return;   // zurück von der Spotify-Anmeldung: Adresse mit Code nicht speichern
  e.respondWith(fetch(e.request, core ? { cache: 'no-cache' } : undefined).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(e.request, c)); } return r; })
    .catch(() => caches.open(CACHE).then(c => c.match(e.request)).then(r => r || caches.match(e.request)).then(r => r || (e.request.mode === 'navigate' ? caches.open(CACHE).then(c => c.match('./index.html')) : null)).then(r => r || Response.error())));   // zuerst die eigene Kopie: andere Apps können ältere Bausteine haben
});

/* ---------- Push über WexApps (Server: functions/hub.js im Strichliste-Repo) ----------
   Für weitergeleitete Mitglieder kommen alle Nachrichten hier an. n.a = Kürzel der App (sl, std, um, ch): Symbol und Ziel beim Antippen. */
const PAPP = {
  sl: { k: 'sl', n: 'Getränke', ic: '/wexhainis-strichliste/icons/icon-192.png', bd: '/wexhainis-strichliste/icons/badge-96.png' },
  std: { k: 'st', n: 'Stundentracker', ic: '/wexhainis-stundentracker/icon-192.png?v=5', bd: '/wexhainis-stundentracker/badge-96.png?v=1' },
  um: { k: 'um', n: 'WexUmzug', ic: '/wexhainis-umzug/icon-192.png?v=4', bd: '/wexhainis-strichliste/icons/badge-96.png' },
  ch: { k: 'ch', n: 'We(x) Chat', ic: '/wexhainis-chat/icon-192.png?v=1', bd: '/wexhainis-chat/badge-96.png?v=1' },
  sh: { k: 'sh', n: 'WexShop', ic: '/wexhainis-shop/icon-192.png?v=1', bd: '/wexhainis-strichliste/icons/badge-96.png' },
  adm: { k: 'adm', n: 'WexSuperAdmin', ic: '/wexhainis-admin/icon-192.png', bd: '/wexhainis-strichliste/icons/badge-96.png' }
};
// Nachrichten, die nur der Super-Admin bekommt, gehören in die Admin-App (Ziele: functions/index.js im Strichliste-Repo über pushTo)
const admGo = n => { const g = String(n.go || ''), m = n.a === 'sl' ? /^admin:((?:inbox|user|fam|backup|log|push|home)(?::.*)?)$/.exec(g) : n.a === 'std' ? /^adm:msg:super:(.+)$/.exec(g) : null; return !m ? '' : n.a === 'sl' ? m[1] : 'inbox:' + m[1]; };
self.addEventListener('push', event => {
  let p = {};
  try { p = event.data ? event.data.json() : {}; } catch (e) { try { p = { body: event.data.text() }; } catch (e2) {} }
  const n = p.data || p.notification || p, ag = admGo(n), a = ag ? PAPP.adm : PAPP[n.a] || { k: '', n: 'WexApps', ic: './icon-192.png?v=2', bd: PAPP.ch.bd };
  // Zugestellt-Haken im Chat (functions/chat.js → chatDlv)
  if (n.dlv) event.waitUntil(fetch('https://europe-west3-wexhainis-getraenkestrichliste.cloudfunctions.net/chatDlv', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ d: n.dlv, c: n.go || '' }) }).catch(() => {}));
  const url = u => new URL(u, self.registration.scope).href;
  event.waitUntil(wexRcpt(n, 'r').then(() => self.registration.showNotification(n.title || a.n, { body: n.body || '', tag: (a.k || 'wa') + ':' + (n.tag || 'bell'), renotify: n.silent !== '1', silent: n.silent === '1',
    data: { k: a.k, go: ag || String(n.go || '').replace(/^(um|sh):/, '') }, icon: url(a.ic), badge: url(a.bd) })).then(() => wexRcpt(n)).then(() => n.test && self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l.forEach(c => c.postMessage({ hubTest: n.test })))).catch(() => {}).then(wexRcptFlush));   // hubTest: Rückmeldung an „Test-Nachricht senden“
});
// Benachrichtigung antippen: WexApps nach vorne holen und die passende App an der richtigen Stelle öffnen
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const d = event.notification.data || {}, k = d.k || '', go = d.go || '';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const c = list.find(x => x.url.startsWith(self.registration.scope) && x.frameType !== 'nested');
    if (c) { c.postMessage({ hub: k, go }); return c.focus(); }
    return self.clients.openWindow('./' + (k ? '#' + k + (go ? '?go=' + encodeURIComponent(go) : '') : ''));
  }));
});
// Push-Kennung im Hintergrund erneuern (Periodic Background Sync): Löscht der Browser das Push-Abo (z. B. Chrome auf dem Pixel beim Neustart),
// meldet der Service Worker das Handy selbst neu an – ohne dass die App geöffnet wird. Zugangsdaten legt die App beim Öffnen in den Cache 'wex-diag'.
async function wexRenew() {
  const c = await caches.open('wex-diag'), reg = self.registration, sc = reg.scope;
  const log = async r => { try { const k = sc + '__bg', x = await c.match(k), a = x ? await x.json() : []; a.push({ t: Date.now(), r }); await c.put(k, new Response(JSON.stringify(a.slice(-5)))); } catch (e) {} return r; };
  try {
    const rr = await c.match(sc + '__renew'); if (!rr) return log('keine Daten');
    const g = await rr.json();
    const b64 = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(s + '='.repeat((4 - s.length % 4) % 4)), ch => ch.charCodeAt(0)); };
    const send = async t => {
      const r = await fetch('https://europe-west3-' + g.p + '.cloudfunctions.net/pushRenew', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app: g.app, u: g.u, d: g.d, s: g.s, t }) });
      if (!r.ok) throw new Error('Server ' + r.status);
      await c.delete(sc + '__pend');
    };
    let sub = await reg.pushManager.getSubscription();
    if (sub) { const pe = await c.match(sc + '__pend'); if (pe) { await send((await pe.json()).t); return log('Kennung nachgemeldet'); } return log('Abo ok'); }
    const key = b64(g.v);
    if ((await reg.pushManager.permissionState({ userVisibleOnly: true, applicationServerKey: key })) !== 'granted') return log('keine Erlaubnis');
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    const j = sub.toJSON(), hd = { 'Content-Type': 'application/json', Accept: 'application/json', 'x-goog-api-key': g.k };
    const fb = crypto.getRandomValues(new Uint8Array(17)); fb[0] = 0x70 | (fb[0] & 0x0f);
    const fid = btoa(String.fromCharCode.apply(null, fb)).replace(/\+/g, '-').replace(/\//g, '_').slice(0, 22);
    const ir = await fetch('https://firebaseinstallations.googleapis.com/v1/projects/' + g.p + '/installations', { method: 'POST', headers: hd, body: JSON.stringify({ fid, authVersion: 'FIS_v2', appId: g.a, sdkVersion: 'w:0.6.18' }) });
    if (!ir.ok) throw new Error('Installation ' + ir.status);
    const at = (await ir.json()).authToken.token;
    const fr = await fetch('https://fcmregistrations.googleapis.com/v1/projects/' + g.p + '/registrations', { method: 'POST', headers: Object.assign({ 'x-goog-firebase-installations-auth': 'FIS ' + at }, hd), body: JSON.stringify({ web: { endpoint: sub.endpoint, auth: j.keys.auth, p256dh: j.keys.p256dh, applicationPubKey: g.v } }) });
    if (!fr.ok) throw new Error('FCM ' + fr.status);
    const tok = (await fr.json()).token; if (!tok) throw new Error('ohne Kennung');
    await c.put(sc + '__pend', new Response(JSON.stringify({ t: tok })));
    await send(tok);
    return log('neu angemeldet');
  } catch (e) { return log('Fehler: ' + String(e && (e.message || e)).slice(0, 60)); }
}
self.addEventListener('periodicsync', event => { if (event.tag === 'wex-renew') event.waitUntil(wexRenew().then(wexRcptFlush)); });
self.addEventListener('pushsubscriptionchange', event => { event.waitUntil(wexRenew()); });
// Empfangsquittungen (Push mit rid) wie in Strichliste und Stundentracker; a sagt dem Server, für welche App
async function wexRcptFlush() {
  try {
    // Jede Quittung ist ein eigener Cache-Eintrag (__rq/<rid>): so überschreiben sich gleichzeitig eintreffende Pushes nicht gegenseitig
    const c = await caches.open('wex-diag'), sc = self.registration.scope, pre = sc + '__rq/', ks = (await c.keys()).filter(k => k.url.startsWith(pre));
    for (const k of ks) {
      let x; try { x = await (await c.match(k)).json(); } catch (e) { await c.delete(k); continue; }
      try {
        const r = await fetch('https://europe-west3-' + x.p + '.cloudfunctions.net/pushReceipt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(x) });
        if (!((r.status >= 500 || r.status === 403) && Date.now() - x.g < 2 * 864e5)) await c.delete(k);
      } catch (e) { if (Date.now() - x.g > 2 * 864e5) await c.delete(k); }
    }
  } catch (e) {}
}
async function wexRcpt(n, st) {
  try {
    if (n && (n.a === 'um' || n.a === 'sh')) n = Object.assign({}, n, { a: 'sl' });   // WexUmzug und WexShop verschicken über den Weg der Strichliste
    if (!n || !n.rid || !['sl', 'std', 'ch', 'hub'].includes(n.a)) return;
    const c = await caches.open('wex-diag'), sc = self.registration.scope, rr = await c.match(sc + '__renew'); if (!rr) return;
    const g = await rr.json(); if (!g || !g.u || !g.d || !g.s || !g.p) return;
    await c.put(sc + '__rq/' + String(n.rid) + '.' + n.a + (st ? '.r' : ''), new Response(JSON.stringify({ st: st || '', app: 'hub', a: n.a, u: g.u, d: g.d, s: g.s, p: g.p, rid: String(n.rid), ts: +n.ts || 0, g: Date.now() })));
  } catch (e) {}
}
// Signal „App geöffnet“ (je App höchstens alle 3 Min.): beendet das Nachsenden offener Meldungen
async function wexOpenSignal(a) {
  try {
    if (a !== 'sl' && a !== 'std') return;
    const c = await caches.open('wex-diag'), sc = self.registration.scope, rr = await c.match(sc + '__renew'); if (!rr) return;
    const g = await rr.json(); if (!g || !g.u || !g.d || !g.s || !g.p) return;
    const lr = await c.match(sc + '__open/' + a), last = lr ? (+(await lr.text()) || 0) : 0; if (Date.now() - last < 3 * 60000) return;
    await c.put(sc + '__open/' + a, new Response(String(Date.now())));
    await fetch('https://europe-west3-' + g.p + '.cloudfunctions.net/pushReceipt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app: 'hub', a, u: g.u, d: g.d, s: g.s, rid: 'open', g: Date.now() }) });
  } catch (e) {}
}
self.addEventListener('message', e => { if (e.data && e.data.wexOpen !== undefined) e.waitUntil(wexRcptFlush().then(() => wexOpenSignal(e.data.wexOpen))); });
