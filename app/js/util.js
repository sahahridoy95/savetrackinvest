// Small pure helpers (no DOM, no storage) — safe to unit-test in Node.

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
  const x = normDigits(s).replace(/[,\s৳]/g, '').replace('٫', '.');
  if (x === '') return NaN;
  const n = Number(x);
  return Number.isFinite(n) ? n : NaN;
}
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const clone = o => JSON.parse(JSON.stringify(o));

// ---- dates: everything is an ISO "YYYY-MM-DD" string, maths done in UTC ----
export function todayISO() {
  const d = new Date();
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
