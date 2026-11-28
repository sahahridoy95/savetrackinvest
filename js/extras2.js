// Small extras: time-travel slider, today's earnings ticker, amount-in-words hint, silent rules update, pull-to-refresh, mini total bar.
import { settings, saveSettings } from './store.js';
import { L, fmtMoney, fmtNum, fmtDate } from './i18n.js';
import { esc, todayISO } from './util.js';
import { acts, toast } from './ui.js';
import { activeRows } from './data.js';
import { setHolidays } from './holidays.js';
import { setOccasions } from './faces.js';

/* ---- today's earnings so far, ticking ---- */
export const earnPerDay = () => { let s = 0; for (const x of activeRows()) { const r = x.r; if (!(r.rate > 0) || r.matured || r.market || x.a.status === 'closed') continue; const v = Number(x.r.deposit) || Number(x.a.principal) || 0; s += v * r.rate / 100 / 365 * (1 - (r.taxRate || 0) / 100); } return s; };
export const earnLine = () => { const d = earnPerDay(); return d > 0 ? `<p class="earn mut sm">${esc(L('আজ এ পর্যন্ত আপনার টাকা আয় করেছে ≈ ', 'Your money has earned today ≈ '))}<b id="earnNow" data-day="${d.toFixed(4)}">৳ …</b></p>` : ''; };
let tick = 0;
export function bindEarn(root) {
  clearInterval(tick); const el = root?.querySelector('#earnNow'); if (!el) return;
  const run = () => { if (!document.body.contains(el)) return clearInterval(tick); const n = new Date(), sec = n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds(), v = Number(el.dataset.day) * sec / 86400; el.textContent = '৳ ' + fmtNum(v.toFixed(2)); };
  run(); tick = setInterval(run, 1000);
}

export const dropMini = () => document.getElementById('minibar')?.remove();

/* ---- amount in words under money boxes ---- */
const WORDS = /^(principal|amt|sipAmt|bal|balance|p|a)$/;
function words(n) {
  n = Math.floor(n); if (!(n >= 1000)) return '';
  const cr = Math.floor(n / 1e7), lk = Math.floor(n % 1e7 / 1e5), th = Math.floor(n % 1e5 / 1e3), rest = n % 1e3, p = [];
  if (cr) p.push(fmtNum(cr, 0) + L(' কোটি', ' crore')); if (lk) p.push(fmtNum(lk, 0) + L(' লাখ', ' lakh')); if (th) p.push(fmtNum(th, 0) + L(' হাজার', ' thousand')); if (rest) p.push(fmtNum(rest, 0));
  return p.join(' ') + L(' টাকা', ' taka');
}
document.addEventListener('input', e => {
  const el = e.target; if (!(el instanceof HTMLInputElement) || !WORDS.test(el.name || '') || !/decimal|numeric/.test(el.inputMode || '')) return;
  const v = parseFloat(String(el.value).replace(/,/g, '').replace(/[০-৯]/g, c => '০১২৩৪৫৬৭৮৯'.indexOf(c))); let h = el.parentNode.querySelector(':scope > .words');
  const t = Number.isFinite(v) ? words(v) : ''; if (!t) return void h?.remove();
  if (!h) { h = document.createElement('div'); h.className = 'words mut sm'; el.after(h); } h.textContent = t;
});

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
  addEventListener('touchstart', e => { if (document.getElementById('sheet') || document.getElementById('pdoc')) return; y0 = scrollY <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null; }, { passive: true });
  addEventListener('touchmove', e => { if (y0 === null) return; const d = e.touches[0].clientY - y0; if (d > 12) { if (!bar) { bar = document.createElement('div'); bar.id = 'ptr'; document.body.appendChild(bar); } bar.textContent = d > 90 ? L('ছেড়ে দিন ↻', 'Release ↻') : L('টেনে রিফ্রেশ ↓', 'Pull to refresh ↓'); bar.style.opacity = Math.min(1, d / 90); } }, { passive: true });
  addEventListener('touchend', e => { if (y0 === null) return; const d = (e.changedTouches[0]?.clientY ?? y0) - y0; bar?.remove(); bar = null; if (d > 90) onPull(); y0 = null; }, { passive: true });
}

/* ---- install as an app (phone or computer) ---- */
let deferred = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; });
addEventListener('appinstalled', () => { deferred = null; try { toast(L('অ্যাপ ইনস্টল হয়েছে ✓', 'Installed ✓')); } catch { /* ignore */ } });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const installCard = () => {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent), done = standalone();
  const how = done ? '' : deferred ? '' : ios ? L('আইফোনে: নিচের Share বোতাম চেপে "Add to Home Screen" বেছে নিন।', 'On iPhone: tap Share, then “Add to Home Screen”.') : L('ব্রাউজারের মেনু (⋮) খুলে "অ্যাপ ইনস্টল করুন" বা "Add to Home screen" চাপুন।', 'Open the browser menu (⋮) and choose “Install app” or “Add to Home screen”.');
  return `<div class="sec"><h3>${esc(L('অ্যাপ হিসেবে ইনস্টল', 'Install as an app'))}</h3></div><div class="card"><div class="set"><div><b>${esc(done ? L('অ্যাপ হিসেবে চলছে ✓', 'Running as an app ✓') : L('ফোন বা কম্পিউটারে অ্যাপ বানান', 'Add to your phone or computer'))}</b><small>${esc(done ? L('হোম স্ক্রিন থেকে সরাসরি খুলতে পারবেন।', 'Open it straight from your home screen.') : how || L('ইন্টারনেট ছাড়াও চলবে, আলাদা ব্রাউজার ট্যাব লাগবে না।', 'Works offline, no browser tab needed.'))}</small></div>${!done && deferred ? `<button class="btn xs" data-act="installApp">${esc(L('ইনস্টল', 'Install'))}</button>` : ''}</div></div>`;
};
acts.installApp = async () => { if (!deferred) return; deferred.prompt(); try { await deferred.userChoice; } catch { /* ignore */ } deferred = null; import('./main.js').then(m => m.rerender()); };

/* ---- a friendly note when something breaks, with one tap to copy the details ---- */
let shown = false;
const STALE = /does not provide an export|Importing a module script failed|dynamically imported module|Unexpected token/;
function oops(msg, stack) {
  if (STALE.test(String(msg))) { try { if (!sessionStorage.getItem('sti_rl')) { sessionStorage.setItem('sti_rl', '1'); caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))).finally(() => navigator.serviceWorker?.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))).finally(() => location.reload())); return; } } catch { /* fall through */ } }
  if (shown) return; shown = true;
  const b = document.createElement('div'); b.id = 'oops'; b.innerHTML = `<span>${esc(L('কিছু একটা ভুল হয়েছে। অ্যাপ চলছে, তবে ভুলের বিবরণ কপি করে পাঠাতে পারেন।', 'Something went wrong. The app keeps running — you can copy the details and send them.'))}</span><button class="btn xs" data-o="copy">${esc(L('কপি', 'Copy'))}</button><button class="btn xs soft" data-o="x">✕</button>`;
  b.addEventListener('click', e => { const t = e.target.closest('[data-o]')?.dataset.o; if (t === 'x') { b.remove(); shown = false; } if (t === 'copy') { try { navigator.clipboard.writeText(`${msg}\n${stack || ''}\n${navigator.userAgent}`); toast(L('কপি হয়েছে ✓', 'Copied ✓')); } catch { /* ignore */ } } });
  document.body.appendChild(b);
}
addEventListener('error', e => { if (/ResizeObserver|Script error/.test(e.message || '')) return; oops(e.message, e.error?.stack); });
addEventListener('unhandledrejection', e => { const m = String(e.reason?.message || e.reason || ''); if (/AbortError|NotAllowed|Failed to fetch|Load failed/.test(m)) return; oops(m, e.reason?.stack); });
