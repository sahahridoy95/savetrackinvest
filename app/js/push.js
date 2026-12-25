// Real push reminders (work even when the app is closed). The server only ever gets: this phone's push address, a time, and a GENERIC sentence —
// no account names, amounts or banks ever leave the device. Dates are worked out here and re-registered whenever the app is opened.
import { SUPA_URL, SUPA_KEY, VAPID_PUB } from './config.js';
import { activeRows, isFund } from './data.js';
import { remindersOf } from './calc.js';
import { L } from './i18n.js';
import { todayISO } from './util.js';
import { acts, sheet, closeSheet, toast, icon } from './ui.js';
import { live } from './store.js';
import { dev } from './device.js';
import { fmtNum } from './i18n.js';

export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
const key = () => { const p = '='.repeat((4 - VAPID_PUB.length % 4) % 4), s = atob((VAPID_PUB + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, c => c.charCodeAt(0)); };
const at = (iso, h) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, h, 0, 0); };
const addD = (iso, n) => { const t = new Date(iso + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

/* remind at the hour the app is usually opened on this phone (8am–9pm); 9am until there is enough history */
export function usualHour(opens) { const h = (opens || []).map(t => new Date(t).getHours()).sort((a, b) => a - b); return h.length < 3 ? 9 : Math.max(8, Math.min(21, h[h.length >> 1])); }
export function buildJobs() {
  const today = todayISO(), rows = activeRows().filter(x => !isFund(x.a)), items = remindersOf(rows, today, 60).filter(i => i.days >= 0);
  const byDay = new Map(), add = (d, k) => { const o = byDay.get(d) || { today: 0, before: 0 }; o[k]++; byDay.set(d, o); };
  for (const i of items) { add(i.date, 'today'); if (i.kind === 'maturity' && i.days >= 3) add(addD(i.date, -3), 'before'); }
  const jobs = [], now = Date.now(), hour = usualHour(dev.get().opens);
  /* one summary each Saturday, for the week that starts that day */
  for (let s = addD(today, (6 - new Date(today + 'T12:00:00Z').getUTCDay() + 7) % 7), w = 0; w < 8; w++, s = addD(s, 7)) {
    const end = addD(s, 6), n = items.filter(i => i.date >= s && i.date <= end).length, when = at(s, hour);
    if (n && when.getTime() > now) jobs.push({ at: when.toISOString(), title: L('এই সপ্তাহের হিসাব', 'Your week ahead'), body: L(`এই সপ্তাহে ${fmtNum(n)}টি তারিখ আছে · অ্যাপ খুলে দেখুন`, `${n} money date(s) this week · open the app`) });
  }
  for (const [d, o] of [...byDay].sort()) {
    const when = at(d, hour); if (when.getTime() <= now) continue;
    if (o.today) jobs.push({ at: when.toISOString(), title: L('আজ আপনার আর্থিক তারিখ আছে', 'You have money dates today'), body: L(`${fmtNum(o.today)}টি হিসাবের তারিখ আজ · অ্যাপ খুলে দেখুন`, `${o.today} account date(s) today · open the app`) });
    else if (o.before) jobs.push({ at: when.toISOString(), title: L('৩ দিন পরে মেয়াদ', 'Maturity in 3 days'), body: L(`${fmtNum(o.before)}টি হিসাবের মেয়াদ ৩ দিনের মধ্যে · দেখে নিন`, `${o.before} account(s) mature within 3 days`) });
  }
  return jobs.sort((a, b) => a.at.localeCompare(b.at)).slice(0, 100);
}
async function getSub(create) {
  const reg = await navigator.serviceWorker.ready; let s = await reg.pushManager.getSubscription();
  if (!s && create) s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key() });
  return s;
}
export async function syncPush(force) {
  if (!pushSupported() || Notification.permission !== 'granted' || navigator.onLine === false) return false;
  if (!force && Date.now() - Number(lsGet('pushSync') || 0) < 6 * 36e5) return true;
  try {
    const s = await getSub(true), j = s.toJSON(), r = await fetch(SUPA_URL + '/rest/v1/rpc/push_register', { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPA_KEY, authorization: 'Bearer ' + SUPA_KEY }, body: JSON.stringify({ p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_jobs: buildJobs() }) });
    if (r.ok) lsSet('pushSync', String(Date.now())); return r.ok;
  } catch { return false; }
}
const GUIDE = () => `<div class="card" style="margin:10px 0"><b>${esc2(L('ফোনে যা ঠিক করে নিন (একবারই)', 'One-time phone settings'))}</b><ol style="margin:6px 0 0;padding-left:20px;display:grid;gap:4px;font-size:.88rem"><li>${esc2(L('অ্যান্ড্রয়েড: সেটিংস → অ্যাপ → এই অ্যাপ → ব্যাটারি → "সীমাহীন / No restrictions"', 'Android: Settings → Apps → this app → Battery → "Unrestricted"'))}</li><li>${esc2(L('ব্রাউজার থেকে নয়, হোম স্ক্রিনে যোগ করা অ্যাপ থেকে খুলুন (আইফোনে এটি জরুরি)', 'Open it from the Home-screen app, not a browser tab (required on iPhone)'))}</li><li>${esc2(L('"বিরক্ত করবেন না" মোডে নোটিফিকেশন আসবে না', 'Notifications stay silent in Do Not Disturb'))}</li></ol></div>`;
const esc2 = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let seen = false;
export function offerPush() {
  if (seen) return; seen = true;       // once per app start
  if (!pushSupported() || Notification.permission !== 'default' || !live('accounts').length) return;
  if (Date.now() - Number(lsGet('pushAsk') || 0) < 7 * 864e5) return;
  const launches = Number(lsGet('launches') || 0) + 1; lsSet('launches', String(launches)); if (launches < 2) return;
  lsSet('pushAsk', String(Date.now()));
  sheet(`<div style="text-align:center"><div class="tic" style="--c:#2ec4a0;width:60px;height:60px;margin:0 auto 10px">${icon('bell')}</div><h3>${esc2(L('মেয়াদ ও কিস্তির রিমাইন্ডার চান?', 'Get reminders for maturities and instalments?'))}</h3></div>
    <p class="mut sm">${esc2(L('অ্যাপ বন্ধ থাকলেও আপনি সাধারণত যে সময়ে অ্যাপ খোলেন তখন নোটিফিকেশন আসবে। বার্তায় শুধু "আজ ২টি তারিখ আছে" লেখা থাকে · কোনো ব্যাংকের নাম বা টাকার অঙ্ক সার্ভারে যায় না।', 'You get a notification around the time you usually open the app even when the app is closed. It only says "2 dates today" · no bank names or amounts ever leave your phone.'))}</p>${GUIDE()}
    <button class="btn block" data-act="pushOn">${esc2(L('চালু করুন', 'Turn on'))}</button><button class="btn soft block" data-act="closeSheet" style="margin-top:8px">${esc2(L('এখন না', 'Not now'))}</button>`);
}
acts.pushOn = async () => {
  try { const p = await Notification.requestPermission(); closeSheet(); if (p !== 'granted') return toast(L('অনুমতি দেওয়া হয়নি · ফোনের সেটিংস থেকে পরে চালু করা যাবে', 'Permission not given · you can allow it later in phone settings')); await syncPush(true); toast(L('রিমাইন্ডার চালু হয়েছে ✓', 'Reminders on ✓')); } catch { toast(L('এই ডিভাইসে নোটিফিকেশন চালু করা গেল না', 'Could not enable notifications here')); }
};
