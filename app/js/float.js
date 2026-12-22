// Savings interest is floating: banks work it out on each day's closing balance (annual rate ÷ 365), then pay it monthly / quarterly / half-yearly / yearly after tax.
// This module rebuilds the daily balances from the transaction list and estimates the current period. The bank's real figure, once entered, corrects the picture.
import { addDays, diffDays } from './util.js';

const r2 = x => Math.round(x * 100) / 100;
const CYC = { monthly: 1, quarterly: 3, halfyearly: 6, yearly: 12 };
export const CYCLES = Object.keys(CYC);

/** the interest period (calendar-based) that contains `d` */
export function periodOf(d, freq = 'halfyearly') {
  const m = CYC[freq] || 6, y = Number(d.slice(0, 4)), mo = Number(d.slice(5, 7)) - 1, s = Math.floor(mo / m) * m, e = s + m;
  const z = n => String(n).padStart(2, '0'), start = `${y}-${z(s + 1)}-01`, end = addDays(e >= 12 ? `${y + Math.floor(e / 12)}-${z((e % 12) + 1)}-01` : `${y}-${z(e + 1)}-01`, -1);
  return { start, end };
}

/** slabs: [{min, rate}] · the whole balance earns the rate of the highest slab it reaches. minBal: below it nothing is paid. */
export function rateAt(a, bal) {
  if (Number(a.minBal) > 0 && bal < Number(a.minBal)) return 0;
  const sl = (a.slabs || []).filter(s => Number.isFinite(Number(s.min)) && Number.isFinite(Number(s.rate))).sort((p, q) => p.min - q.min);
  if (!sl.length) return Number(a.rate) || 0;
  let r = 0; for (const s of sl) if (bal >= s.min) r = Number(s.rate); return r;
}
/** "10000 3, 100000 3.5" or one per line → [{min, rate}] */
export function parseSlabs(t) {
  return String(t || '').split(/[\n,;]+/).map(l => l.trim().match(/^([\d.]+)\s*[=:\s]\s*([\d.]+)/)).filter(Boolean).map(m => ({ min: Number(m[1]), rate: Number(m[2]) })).filter(s => s.min >= 0 && s.rate >= 0);
}
export const slabsText = a => (a.slabs || []).map(s => `${s.min} ${s.rate}`).join('\n');

/** closing balance of every day in [from, to] (balance now minus what came after that day) */
export function dailyBalances(a, from, to, today) {
  const now = Number(a.balance ?? a.principal) || 0, tx = (a.tx || []).filter(t => t.d <= today), out = [];
  for (let d = from, n = 0; d <= to && n < 400; d = addDays(d, 1), n++) {
    const cap = d > today ? today : d; let b = now; for (const t of tx) if (t.d > cap) b -= Number(t.amt) || 0;
    out.push({ d, bal: Math.max(0, r2(b)) });
  }
  return out;
}

/** estimate for the period that contains today */
export function floatInterest(a, today, taxPct = 0) {
  const per = periodOf(today, a.freq || 'halfyearly'), base = Number(a.dayBase) || 365, days = dailyBalances(a, per.start, per.end, today);
  let so = 0, proj = 0; const seg = [];
  for (const x of days) {
    const rt = rateAt(a, x.bal), i = x.bal * rt / 100 / base; proj += i; if (x.d <= today) so += i;
    const last = seg[seg.length - 1]; if (last && last.bal === x.bal && last.rate === rt) { last.to = x.d; last.days++; last.int += i; } else seg.push({ from: x.d, to: x.d, bal: x.bal, rate: rt, days: 1, int: i });
  }
  const net = v => r2(v * (1 - taxPct / 100));
  return { start: per.start, end: per.end, soFar: r2(so), projected: r2(proj), netSoFar: net(so), netProjected: net(proj), tax: r2(proj * taxPct / 100), seg: seg.map(s => ({ ...s, int: r2(s.int) })), daysDone: Math.max(0, diffDays(per.start, today) + 1), daysAll: days.length, minBal: Number(a.minBal) || 0, below: Number(a.minBal) > 0 && (Number(a.balance ?? a.principal) || 0) < Number(a.minBal) };
}

/** interest of ANY period (also a finished one): each day's closing balance is rebuilt from ALL transactions, so a later deposit does not leak into an earlier day */
export function periodInterest(a, per, taxPct = 0) {
  const now = Number(a.balance ?? a.principal) || 0, tx = a.tx || [], base = Number(a.dayBase) || 365; let sum = 0;
  for (let d = per.start, n = 0; d <= per.end && n < 400; d = addDays(d, 1), n++) { let b = now; for (const t of tx) if (t.d > d) b -= Number(t.amt) || 0; b = Math.max(0, b); sum += b * rateAt(a, b) / 100 / base; }
  return { gross: r2(sum), tax: r2(sum * taxPct / 100), net: r2(sum * (1 - taxPct / 100)) };
}

/** "the bank should have paid interest by now": the previous period ended 1-10 days ago, nothing was written for it, and some interest was expected. null = nothing to ask. */
export function intDue(a, today, taxPct = 0) {
  if (!(Number(a.rate) > 0 || (a.slabs || []).length) || a.noInt || a.status === 'closed') return null;
  const per = periodOf(today, a.freq || 'halfyearly'), pe = addDays(per.start, -1), ago = diffDays(pe, today);
  if (!(ago >= 1 && ago <= 10)) return null;
  if ((a.start || '0000-00-00') > pe) return null;
  if (a.intSkip && a.intSkip >= pe) return null;                       // the user said "the bank did not pay this period"
  if ((a.intLog || []).some(x => x.d >= addDays(pe, -7))) return null;
  const prev = periodOf(pe, a.freq || 'halfyearly'), est = periodInterest(a, prev, taxPct);
  return est.gross >= 1 ? { pe, from: prev.start, ...est } : null;
}
