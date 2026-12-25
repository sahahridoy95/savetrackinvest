// Small pure helpers (no DOM, no storage) · safe to unit-test in Node.

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
export const pad = n => String(n).padStart(2, '0');

/** Convert Bangla (and Arabic-Indic) digits to ASCII so users can type in either. */
export function normDigits(s) {
  return String(s ?? '')
    .replace(/[০-৯]/g, d => BN_DIGITS.indexOf(d))
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
}
/** Parse a user typed number; returns NaN when empty/invalid. */
export function parseNum(s) {
  if (typeof s === 'number') return s;
  let x = normDigits(s).toLowerCase().replace(/[,\s৳]/g, '').replace('٫', '.');
  if (x === '') return NaN;
  // shorthand: 5k, 2L / 2lakh / ২লাখ, 1.5cr / ১.৫কোটি, 3hajar / ৩হাজার
  const m = x.match(/^(\d*\.?\d+)(k|হাজার|hajar|hazar|l|lac|lakh|lakhs|লাখ|লক্ষ|cr|crore|কোটি|m|mn|million)$/);
  if (m) { const u = { k: 1e3, 'হাজার': 1e3, hajar: 1e3, hazar: 1e3, l: 1e5, lac: 1e5, lakh: 1e5, lakhs: 1e5, 'লাখ': 1e5, 'লক্ষ': 1e5, cr: 1e7, crore: 1e7, 'কোটি': 1e7, m: 1e6, mn: 1e6, million: 1e6 }[m[2]]; return Math.round(Number(m[1]) * u * 100) / 100; }
  const n = Number(x);
  return Number.isFinite(n) ? n : NaN;
}
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const clone = o => JSON.parse(JSON.stringify(o));

// ---- dates: everything is an ISO "YYYY-MM-DD" string, maths done in UTC ----
// "today" is the Bangladesh calendar day (banks run on Dhaka time), whatever time zone the phone is set to
const dhaka = typeof Intl !== 'undefined' ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }) : null;
export function todayISO() {
  const d = new Date();
  if (dhaka) { try { const p = dhaka.format(d); if (/^\d{4}-\d{2}-\d{2}$/.test(p)) return p; } catch { /* fall through */ } }
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export const toDate = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
export const toISO = dt => dt.toISOString().slice(0, 10);
export const daysInMonth = (y, m0) => new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();
export function addMonths(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const t = y * 12 + (m - 1) + n;
  const ny = Math.floor(t / 12), nm = t % 12;
  return `${ny}-${pad(nm + 1)}-${pad(Math.min(d, daysInMonth(ny, nm)))}`;
}
export function addDays(iso, n) { const dt = toDate(iso); dt.setUTCDate(dt.getUTCDate() + n); return toISO(dt); }
export const diffDays = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
export const isISO = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

export function debounce(fn, ms) {
  let t = null, lastArgs = null;
  const d = (...a) => { lastArgs = a; clearTimeout(t); t = setTimeout(() => { t = null; fn(...lastArgs); }, ms); };
  d.flush = () => { if (t) { clearTimeout(t); t = null; return fn(...lastArgs); } };
  d.pending = () => t !== null;
  return d;
}

/** New PIN / password rule. All digits = a PIN (6+ digits). Otherwise a password: 8+ characters with a letter, a number and a special character. Returns '' or a problem code. */
export function secretIssue(s) {
  s = String(s ?? '');
  if (/^\d+$/.test(normDigits(s))) return s.length >= 6 ? '' : 'pin6';
  if (s.length < 8) return 'pw8';
  return /[A-Za-zঀ-৿]/.test(s) && /\d/.test(normDigits(s)) && /[^A-Za-z0-9ঀ-৿\s]/.test(normDigits(s)) ? '' : 'pwmix';
}
export const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim());

/** NAV / price history: add (or replace) the value for a date; keeps the latest 500 days. */
export const navPush = (hist, d, v) => { const h = (hist || []).filter(q => q.d !== d); h.push({ d, v: Number(v) }); h.sort((a, b) => a.d.localeCompare(b.d)); return h.slice(-500); };

/* wrong-PIN brake kept on the phone (survives a reload): from the 5th miss a wait of 30 s that doubles every 5 misses (max 15 min); a good PIN clears it */
const LKF = 'sti.pinfail';
const lkGet = () => { try { return JSON.parse(localStorage.getItem(LKF) || '{}'); } catch { return {}; } };
export const lockWait = () => Math.max(0, Math.ceil(((lkGet().until || 0) - Date.now()) / 1000));
export function lockMiss() { try { const o = lkGet(), n = (o.n || 0) + 1; let until = o.until || 0; if (n >= 5) until = Date.now() + Math.min(900, 30 * 2 ** Math.floor((n - 5) / 5)) * 1000; localStorage.setItem(LKF, JSON.stringify({ n, until })); } catch { /* storage blocked: nothing to remember */ } }
export const lockClear = () => { try { localStorage.removeItem(LKF); } catch { /* ignore */ } };

/** Safety net for every place that turns a string into page HTML: parses it inertly, removes anything that could run code
 *  (script/iframe/object/embed, on* attributes, javascript: links) or phone home (link/meta/base), then fills `el`.
 *  Text is still escaped with esc() everywhere; this only catches a forgotten esc(). */
const BAD_TAG = new Set(['script', 'iframe', 'frame', 'object', 'embed', 'link', 'meta', 'base', 'style']);
export function setHtml(el, html) {
  const t = document.createElement('template'); t.innerHTML = html;
  for (const n of t.content.querySelectorAll('*')) {
    if (BAD_TAG.has(n.localName)) { n.remove(); continue; }
    for (const at of [...n.attributes]) {
      const k = at.name.toLowerCase();
      if (k.startsWith('on') || ((k === 'href' || k === 'src' || k === 'xlink:href' || k === 'action' || k === 'formaction') && /^\s*(javascript|vbscript|data:text\/html)/i.test(at.value))) n.removeAttribute(at.name);
    }
  }
  el.replaceChildren(t.content);
}

/** "500+250×2" → 1000 (× before + −). NaN unless it is a complete sum; plain numbers and "5k" stay with parseNum. */
export function sumExpr(s) {
  const x = normDigits(String(s ?? '')).replace(/[,\s৳]/g, '').replace(/[*x]/g, '×').replace(/−/g, '-');
  if (!/^\d+(\.\d+)?([+\-×]\d+(\.\d+)?)+$/.test(x)) return NaN;
  let total = 0;
  for (const term of x.match(/[+\-]?[^+\-]+/g)) total += (term[0] === '-' ? -1 : 1) * term.replace(/^[+\-]/, '').split('×').reduce((p, n) => p * Number(n), 1);
  return Math.round(total * 100) / 100;
}
