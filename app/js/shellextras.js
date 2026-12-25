// Small shell extras: today's earnings line, silent rules and holiday refresh, pull-to-refresh, mini total bar, install card, offline notice.
import { settings, saveSettings } from './store.js';
import { isHidden, L, fmtNum } from './i18n.js';
import { esc, todayISO } from './util.js';
import { acts, toast, sheet, closeSheet, icon } from './ui.js';
import { emo } from './faces.js';
import { dev } from './device.js';
import { activeRows } from './data.js';
import { setHolidays } from './holidays.js';
import { setOccasions } from './faces.js';

/* ---- today's earnings so far, ticking ---- */
export const earnPerDay = () => { let s = 0; for (const x of activeRows()) { const r = x.r; if (!(r.rate > 0) || r.matured || r.market || x.a.status === 'closed') continue; const v = Number(x.r.deposit) || Number(x.a.principal) || 0; s += v * r.rate / 100 / 365 * (1 - (r.taxRate || 0) / 100); } return s; };
export const earnLine = () => { const d = earnPerDay(); return d > 0 ? `<p class="earn mut sm">${esc(L('আজ এ পর্যন্ত আপনার টাকা আয় করেছে ≈ ', 'Your money has earned today ≈ '))}<b id="earnNow" data-day="${d.toFixed(4)}">৳ …</b></p>` : ''; };
let tick = 0;
export function bindEarn(root) {
  clearInterval(tick); const el = root?.querySelector('#earnNow'); if (!el) return;
  const run = () => { if (!document.body.contains(el)) return clearInterval(tick); const n = new Date(), sec = n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds(), v = Number(el.dataset.day) * sec / 86400; el.textContent = isHidden() ? '৳ ••••' : '৳ ' + fmtNum(v.toFixed(2)); };
  run(); tick = setInterval(run, 1000);
}

export const dropMini = () => document.getElementById('minibar')?.remove();

/* ---- silent tax / duty / holiday / occasion rules update (once a day, online only) ---- */
export async function autoRules() {
  try {
    if (!navigator.onLine) return; const day = todayISO(); if (localStorage.getItem('sti_rules_day') === day) return;
    const r = await fetch('rules.json?x=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; const rules = await r.json(); localStorage.setItem('sti_rules_day', day);
    const st = settings(); if (rules.version && rules.version === st.rulesVer) { if (Array.isArray(rules.occasions)) setOccasions(rules.occasions); return; }
    const patch = { rulesVer: rules.version }; if (rules.tax) patch.tax = { ...st.tax, ...rules.tax }; if (rules.slabs) patch.slabs = rules.slabs; if (rules.sanchaya) patch.sanchaya = rules.sanchaya; if (rules.prizeBond) patch.prizeBond = rules.prizeBond;
    if (Array.isArray(rules.holidays)) { patch.holidays = [...new Set([...rules.holidays, ...(st.holidaysAuto || [])])]; setHolidays(patch.holidays); } if (Array.isArray(rules.occasions)) setOccasions(rules.occasions);
    saveSettings(patch);
  } catch { /* stay as is */ }
}

/* ---- public holidays refreshed from a public calendar for this year and next, once a month (online only). Instalment dates that fall on them move to the next working day. ---- */
export async function autoHolidays() {
  try {
    if (!navigator.onLine) return; const ym = todayISO().slice(0, 7); if (localStorage.getItem('sti_hol_month') === ym) return;
    const y = Number(ym.slice(0, 4)), got = [];
    for (const yr of [y, y + 1]) { const r = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${yr}/BD`, { cache: 'no-store' }); if (!r.ok) return; const j = await r.json(); if (Array.isArray(j)) for (const h of j) if (/^\d{4}-\d\d-\d\d$/.test(h?.date || '')) got.push(h.date); }
    localStorage.setItem('sti_hol_month', ym); if (!got.length) return;
    const st = settings(), all = [...new Set([...(st.holidays || []).map(x => (typeof x === 'string' ? x : x.date)), ...got])].filter(Boolean).sort();
    saveSettings({ holidays: all, holidaysAuto: [...new Set([...(st.holidaysAuto || []), ...got])].sort(), holidaysAt: todayISO() }); setHolidays(all);
  } catch { /* offline or blocked: the built-in list still works */ }
}

/* ---- pull down at the top of a page to refresh weather and data ---- */
export function initPull(onPull) {
  let y0 = null, bar = null;
  const mk = () => { bar = document.createElement('div'); bar.id = 'ptr'; bar.innerHTML = '<span class="pr"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 4v13M6 12l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span><em></em>'; document.body.appendChild(bar); };
  addEventListener('touchstart', e => { if (document.getElementById('sheet') || document.getElementById('pdoc')) return; y0 = scrollY <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null; }, { passive: true });
  addEventListener('touchmove', e => { if (y0 === null) return; const d = e.touches[0].clientY - y0; if (d > 12) { if (!bar) mk(); const k = Math.min(1, d / 90); bar.style.transform = `translate(-50%,${Math.min(d, 110) * .55}px)`; bar.style.opacity = String(Math.min(1, k + .2)); bar.classList.toggle('go', d > 90); bar.querySelector('svg').style.transform = `rotate(${d > 90 ? 180 : 0}deg)`; bar.querySelector('em').textContent = d > 90 ? L('ছেড়ে দিন', 'Release') : L('টেনে রিফ্রেশ', 'Pull to refresh'); } }, { passive: true });
  addEventListener('touchend', e => { if (y0 === null) return; const d = (e.changedTouches[0]?.clientY ?? y0) - y0; if (bar) { if (d > 90) { bar.classList.add('spin'); bar.querySelector('em').textContent = L('রিফ্রেশ হচ্ছে…', 'Refreshing…'); const b = bar; setTimeout(() => b.remove(), 900); } else bar.remove(); bar = null; } if (d > 90) onPull(); y0 = null; }, { passive: true });
}

/* ---- slim bar that appears at the top when the big card has scrolled away ---- */
export function initMini() {
  let raf = 0; const run = () => { raf = 0;
    const h = document.querySelector('main [data-mini-t]'); let bar = document.getElementById('minibar');
    if (!h || document.getElementById('sheet')) return void bar?.remove();
    const show = h.getBoundingClientRect().bottom < 56; if (!show) return void bar?.classList.remove('on');
    if (!bar) { bar = document.createElement('div'); bar.id = 'minibar'; document.body.appendChild(bar); }
    const t = h.dataset.miniT, v = h.dataset.miniV; if (bar.dataset.k !== t + v) { bar.dataset.k = t + v; bar.innerHTML = `<span></span><b></b>`; bar.firstChild.textContent = t; bar.lastChild.textContent = v; }
    bar.classList.add('on'); };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(run); }, { passive: true });
}

/* ---- install as an app (phone or computer) ---- */
let deferred = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; });
addEventListener('appinstalled', () => { deferred = null; try { toast(L('অ্যাপ ইনস্টল হয়েছে ✓', 'Installed ✓')); } catch { /* ignore */ } });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const browser = () => {
  const u = navigator.userAgent, ios = /iphone|ipad|ipod/i.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios) return /crios|fxios|edgios/i.test(u) ? 'iosOther' : 'iosSafari';
  if (/samsungbrowser/i.test(u)) return 'samsung'; if (/firefox/i.test(u)) return /android/i.test(u) ? 'ffAndroid' : 'ffDesktop';
  if (/edg\//i.test(u)) return 'edge'; if (/opr\/|opera/i.test(u)) return 'opera'; if (/chrome|chromium/i.test(u)) return /android/i.test(u) ? 'chromeAndroid' : 'chromeDesktop';
  if (/safari/i.test(u)) return 'safariMac'; return 'other';
};
const STEPS = {
  iosSafari: ['Safari-র নিচের Share (□↑) বোতাম চাপুন → "Add to Home Screen" → "Add"।', 'In Safari tap Share (□↑) → “Add to Home Screen” → “Add”.'],
  iosOther: ['আইফোনে শুধু Safari দিয়ে ইনস্টল হয়: এই পাতার লিংক Safari-তে খুলে Share → "Add to Home Screen" চাপুন।', 'On iPhone only Safari can install: open this page in Safari, then Share → “Add to Home Screen”.'],
  samsung: ['ব্রাউজারের মেনু (≡) → "Add page to" → "Home screen"।', 'Browser menu (≡) → “Add page to” → “Home screen”.'],
  ffAndroid: ['Firefox মেনু (⋮) → "Install" (না থাকলে "Add to Home screen")।', 'Firefox menu (⋮) → “Install” (or “Add to Home screen”).'],
  ffDesktop: ['কম্পিউটারের Firefox অ্যাপ ইনস্টল করতে দেয় না। Chrome বা Edge-এ খুললে ঠিকানা-বারের ডানে ইনস্টল আইকন পাবেন।', 'Desktop Firefox cannot install apps. Open this in Chrome or Edge and use the install icon in the address bar.'],
  edge: ['ঠিকানা-বারের ডানে ইনস্টল আইকন (⊕) চাপুন, অথবা মেনু (…) → "Apps" → "Install this site as an app"।', 'Click the install icon (⊕) in the address bar, or menu (…) → Apps → “Install this site as an app”.'],
  opera: ['মেনু → "Add to Home screen" (বা ঠিকানা-বারের ইনস্টল আইকন)।', 'Menu → “Add to Home screen” (or the install icon in the address bar).'],
  chromeAndroid: ['Chrome মেনু (⋮) → "Install app" (না থাকলে "Add to Home screen")।', 'Chrome menu (⋮) → “Install app” (or “Add to Home screen”).'],
  chromeDesktop: ['ঠিকানা-বারের ডানে ইনস্টল আইকন (⊕) চাপুন, অথবা মেনু (⋮) → "Cast, save, and share" → "Install page as app"।', 'Click the install icon (⊕) in the address bar, or menu (⋮) → Cast, save and share → “Install page as app”.'],
  safariMac: ['Safari মেনু বারে File → "Add to Dock"।', 'In Safari choose File → “Add to Dock”.'],
  other: ['ব্রাউজারের মেনুতে "Install app" বা "Add to Home screen" খুঁজুন।', 'Look for “Install app” or “Add to Home screen” in the browser menu.']
};
export const installCard = () => {
  const done = standalone(), s = STEPS[browser()] || STEPS.other;
  return `<div class="sec"><h3>${esc(L('অ্যাপ হিসেবে ইনস্টল', 'Install as an app'))}</h3></div><div class="card"><div class="set"><div><b>${esc(done ? L('অ্যাপ হিসেবে চলছে ✓', 'Running as an app ✓') : L('ফোন বা কম্পিউটারে অ্যাপ বানান', 'Add to your phone or computer'))}</b><small>${esc(done ? L('হোম স্ক্রিন থেকে সরাসরি খুলতে পারবেন।', 'Open it straight from your home screen.') : deferred ? L('এক চাপেই ইনস্টল হবে; ইন্টারনেট ছাড়াও চলবে।', 'One tap to install; works offline too.') : L(s[0], s[1]))}</small></div>${!done && deferred ? `<button class="btn xs" data-act="installApp">${esc(L('ইনস্টল', 'Install'))}</button>` : ''}</div></div>`;
};
acts.installApp = async () => { if (!deferred) return; deferred.prompt(); try { await deferred.userChoice; } catch { /* ignore */ } deferred = null; import('./main.js').then(m => m.rerender()); };

/* ---- a friendly note when something breaks, with one tap to copy the details ---- */
let shown = false;
const STALE = /does not provide an export|Importing a module script failed|dynamically imported module|Unexpected token/;
function oops(msg, stack) {
  if (STALE.test(String(msg))) { try { if (!sessionStorage.getItem('sti_rl')) { sessionStorage.setItem('sti_rl', '1'); caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))).finally(() => navigator.serviceWorker?.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))).finally(() => location.reload())); return; } } catch { /* fall through */ } }
  try { dev.set({ errs: [{ d: new Date().toISOString().slice(0, 16).replace('T', ' '), m: String(msg).slice(0, 160) }, ...(dev.get().errs || [])].slice(0, 10) }); } catch { /* storage full */ }
  if (shown) return; shown = true;
  const b = document.createElement('div'); b.id = 'oops'; b.innerHTML = `<span>${esc(L('কিছু একটা ভুল হয়েছে। অ্যাপ চলছে, তবে ভুলের বিবরণ কপি করে পাঠাতে পারেন।', 'Something went wrong. The app keeps running · you can copy the details and send them.'))}</span><button class="btn xs" data-o="copy">${esc(L('কপি', 'Copy'))}</button><button class="btn xs soft" data-o="x">✕</button>`;
  b.addEventListener('click', e => { const t = e.target.closest('[data-o]')?.dataset.o; if (t === 'x') { b.remove(); shown = false; } if (t === 'copy') { try { navigator.clipboard.writeText(`${msg}\n${stack || ''}\n${navigator.userAgent}`); toast(L('কপি হয়েছে ✓', 'Copied ✓')); } catch { /* ignore */ } } });
  document.body.appendChild(b);
}
addEventListener('error', e => { if (/ResizeObserver|Script error/.test(e.message || '')) return; oops(e.message, e.error?.stack); });
addEventListener('unhandledrejection', e => { const m = String(e.reason?.message || e.reason || ''); if (/AbortError|NotAllowed|Failed to fetch|Load failed/.test(m)) return; oops(m, e.reason?.stack); });

/* ---- slim strip when there is no internet (the app keeps working; changes are saved on this phone) ---- */
export function initOffline() {
  const set = () => { let b = document.getElementById('offl'); if (navigator.onLine) return void b?.remove(); if (!b) { b = document.createElement('div'); b.id = 'offl'; b.setAttribute('role', 'status'); document.body.appendChild(b); } b.textContent = L('ইন্টারনেট নেই · অ্যাপ চলছে, তথ্য এই ফোনে সেভ হচ্ছে', 'Offline · the app still works, data is saved on this phone'); };
  addEventListener('online', set); addEventListener('offline', set); set();
}

/* ---------- first-run tour: three short screens, shown once on an empty app ---------- */
const TOUR = [
  ['hello', L('সব সঞ্চয় এক জায়গায়', 'All your savings in one place'), L('FDR, DPS, সঞ্চয়পত্র, ঋণ, কার্ড... এক এক করে যোগ করুন, বাকিটা অ্যাপ হিসাব করবে।', 'FDR, DPS, savings certificates, loans, cards... add them one by one and the app does the maths.')],
  ['think', L('ফোনেই থাকে, নেট লাগে না', 'Stays on your phone, no internet needed'), L('আপনার তথ্য এনক্রিপ্ট হয়ে শুধু আপনার ফোনে থাকে। চাইলে নিজের পাসওয়ার্ডে ক্লাউড ব্যাকআপও রাখা যায়।', 'Your data is encrypted and stays on your phone. You can also keep a cloud backup under your own password.')],
  ['cheer', L('সময়মতো মনে করিয়ে দেবে', 'Reminds you on time'), L('কিস্তি, সুদ, মেয়াদ কবে, সব সময়সূচিতে। প্রথম হিসাবটা যোগ করে দেখুন।', 'Instalments, interest, maturities, all in the schedule. Add your first account to see it.')],
];
let tourAt = 0;
const tourHtml = () => { const [e, t, d] = TOUR[tourAt]; return `<div class="tour">${emo(e, 96)}<h3>${esc(t)}</h3><p class="mut">${esc(d)}</p><div class="tdots">${TOUR.map((_, i) => `<i class="${i === tourAt ? 'on' : ''}"></i>`).join('')}</div><button class="btn block" data-act="${tourAt < TOUR.length - 1 ? 'tourNext' : 'tourEnd'}">${esc(tourAt < TOUR.length - 1 ? L('পরের', 'Next') : L('শুরু করি', 'Start'))}</button><button class="btn block soft" style="margin-top:8px" data-act="tourEnd">${esc(L('এখন নয়', 'Skip'))}</button></div>`; };
export function maybeTour() { if (dev.get().tourDone || activeRows().length) return; tourAt = 0; setTimeout(() => { if (!document.getElementById('sheet')) sheet(tourHtml()); }, 400); }
acts.tourNext = () => { tourAt++; closeSheet(); sheet(tourHtml()); };
acts.tourEnd = () => { dev.set({ tourDone: 1 }); closeSheet(); };
