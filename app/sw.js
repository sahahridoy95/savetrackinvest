/* Service worker: offline support. VERSION and FILES are filled in by `node tools/stamp.mjs`. */
const VERSION = 'c91acabe6e';
const FILES = [
  "./",
  "./rules.json",
  "./whatsnew.json",
  "./css/pages.css",
  "./css/ui.css",
  "./fonts/OFL-NotoSansBengali.txt",
  "./fonts/noto-sans-bengali-bengali-400-normal.woff2",
  "./fonts/noto-sans-bengali-bengali-600-normal.woff2",
  "./fonts/noto-sans-bengali-bengali-700-normal.woff2",
  "./fonts/noto-serif-bengali-digits-700.woff2",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./index.html",
  "./js/autobak.js",
  "./js/badgemerge.js",
  "./js/bankpick.js",
  "./js/banks.js",
  "./js/bondcalc.js",
  "./js/bondcheck.js",
  "./js/brand.js",
  "./js/build.js",
  "./js/calc.js",
  "./js/calcbar.js",
  "./js/cardcalc.js",
  "./js/cloud.js",
  "./js/config.js",
  "./js/crypto.js",
  "./js/csvimport.js",
  "./js/data.js",
  "./js/db.js",
  "./js/demo.js",
  "./js/device.js",
  "./js/dse.js",
  "./js/early.js",
  "./js/extrafields.js",
  "./js/faces.js",
  "./js/fieldhints.js",
  "./js/float.js",
  "./js/flow.js",
  "./js/health.js",
  "./js/heroart.js",
  "./js/holidays.js",
  "./js/i18n.js",
  "./js/incomeladder.js",
  "./js/insights.js",
  "./js/inst.js",
  "./js/ledger.js",
  "./js/linkpick.js",
  "./js/loancalc.js",
  "./js/logofield.js",
  "./js/logorepair.js",
  "./js/main.js",
  "./js/mile.js",
  "./js/noms.js",
  "./js/oneline.js",
  "./js/pages/accounts.js",
  "./js/pages/add.js",
  "./js/pages/auth.js",
  "./js/pages/bond.js",
  "./js/pages/calendar.js",
  "./js/pages/cards.js",
  "./js/pages/charts.js",
  "./js/pages/clean.js",
  "./js/pages/detail.js",
  "./js/pages/extras.js",
  "./js/pages/funds.js",
  "./js/pages/home.js",
  "./js/pages/homex.js",
  "./js/pages/hub.js",
  "./js/pages/lock.js",
  "./js/pages/more.js",
  "./js/pages/nominee.js",
  "./js/pages/people.js",
  "./js/pages/real.js",
  "./js/pages/search.js",
  "./js/pages/tax.js",
  "./js/pages/wallet.js",
  "./js/paper.js",
  "./js/printdoc.js",
  "./js/profform.js",
  "./js/push.js",
  "./js/rates.js",
  "./js/safetynets.js",
  "./js/sanchaya.js",
  "./js/sharedbits.js",
  "./js/shellextras.js",
  "./js/smsgoals.js",
  "./js/snap.js",
  "./js/store.js",
  "./js/typehelp.js",
  "./js/ui.js",
  "./js/uiparts.js",
  "./js/update.js",
  "./js/util.js",
  "./js/weather.js",
  "./manifest.webmanifest"
];
const CACHE = 'sti-' + VERSION;
let HAD_OLD = false;
self.addEventListener('install', e => {
  HAD_OLD = !!self.registration.active;
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => (HAD_OLD ? null : self.skipWaiting())));   // an older version is running: wait until the user taps Update (or the app is reopened)
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => (k.startsWith('sti-') || k.startsWith('bankdiary-')) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
    .then(() => { if (HAD_OLD) return self.clients.matchAll({ type: 'window' }).then(cs => cs.forEach(c => c.navigate(c.url).catch(() => {}))); }));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (new URL(req.url).searchParams.has('sti-time')) return;   // clock check: straight to the network, never from the saved copy
  if (/\/(rules|whatsnew)\.json$/.test(new URL(req.url).pathname)) { e.respondWith(fetch(req).catch(() => caches.match(req, { ignoreSearch: true }))); return; }
  const u = new URL(req.url), code = req.mode === 'navigate' || /\.(js|css|html|webmanifest)$/.test(u.pathname) || u.pathname.endsWith('/');
  const fromNet = () => fetch(req, { cache: 'no-cache' }).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; });
  const fallback = () => caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()));
  // code files: always the newest copy when online (3 s patience), the saved copy only when offline/slow; other files: saved copy first
  if (code) e.respondWith(Promise.race([fromNet(), new Promise((_, rej) => setTimeout(rej, 3000))]).catch(fallback));
  else e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fromNet().catch(fallback)));
});

// push reminders: a generic sentence only; tapping opens the app
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'Save, Track, & Invest', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Save, Track, & Invest', { body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag || 'sti', data: { url: './' }, actions: [{ action: 'done', title: '✓ Done / হয়েছে' }] }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const due = e.action === 'done';   // "Done": open straight on the due instalment's confirm sheet (nothing about it is stored on the server)
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => 'focus' in x);
    if (c) { if (due) c.postMessage({ sti: 'due' }); return c.focus(); }
    return self.clients.openWindow(due ? './?due=1' : './');
  }));
});
