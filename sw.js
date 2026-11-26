/* Service worker: offline support. VERSION and FILES are filled in by `node tools/stamp.mjs`. */
const VERSION = '6d3d62f56e';
const FILES = [
  "./",
  "./rules.json",
  "./css/sti.css",
  "./fonts/OFL-NotoSansBengali.txt",
  "./fonts/noto-sans-bengali-bengali-400-normal.woff2",
  "./fonts/noto-sans-bengali-bengali-600-normal.woff2",
  "./fonts/noto-sans-bengali-bengali-700-normal.woff2",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./index.html",
  "./js/badgemerge.js",
  "./js/badges.js",
  "./js/banks.js",
  "./js/bondcalc.js",
  "./js/brand.js",
  "./js/build.js",
  "./js/calc.js",
  "./js/cardcalc.js",
  "./js/cloud.js",
  "./js/cls.js",
  "./js/config.js",
  "./js/crypto.js",
  "./js/csvimport.js",
  "./js/data.js",
  "./js/db.js",
  "./js/demo.js",
  "./js/device.js",
  "./js/extras2.js",
  "./js/faces.js",
  "./js/float.js",
  "./js/flow.js",
  "./js/holidays.js",
  "./js/i18n.js",
  "./js/ledger.js",
  "./js/linkpick.js",
  "./js/loancalc.js",
  "./js/main.js",
  "./js/mile.js",
  "./js/noms.js",
  "./js/pages/accounts.js",
  "./js/pages/add.js",
  "./js/pages/auth.js",
  "./js/pages/bond.js",
  "./js/pages/cards.js",
  "./js/pages/charts.js",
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
  "./js/pages/tax.js",
  "./js/pages/wallet.js",
  "./js/paper.js",
  "./js/printdoc.js",
  "./js/profform.js",
  "./js/sanchaya.js",
  "./js/snap.js",
  "./js/store.js",
  "./js/translit.js",
  "./js/typehelp.js",
  "./js/ui.js",
  "./js/update.js",
  "./js/util.js",
  "./js/weather.js",
  "./manifest.webmanifest"
];
const CACHE = 'sti-' + VERSION;
let HAD_OLD = false;
self.addEventListener('install', e => {
  HAD_OLD = !!self.registration.active;
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => (k.startsWith('sti-') || k.startsWith('bankdiary-')) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
    .then(() => { if (HAD_OLD) return self.clients.matchAll({ type: 'window' }).then(cs => cs.forEach(c => c.navigate(c.url).catch(() => {}))); }));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (new URL(req.url).pathname.endsWith('/rules.json')) { e.respondWith(fetch(req).catch(() => caches.match(req, { ignoreSearch: true }))); return; }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; }).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});
