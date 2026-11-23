// Credit-card maths: outstanding, available limit, rate on a date (rate changes apply from their effective date on), EMI plans, due dates, and the EMI events a linked account must pay.
import { addMonths, diffDays } from './util.js';
const r2 = x => Math.round(x * 100) / 100, n = x => Number(x) || 0;

export const outstanding = c => r2((c.tx || []).reduce((s, t) => s + n(t.amt), 0));
/** annual rate (%) in force on a date: the last change whose effective date has come */
export function rateOn(c, d) { const l = (c.rates || []).filter(r => r.from <= d).sort((a, b) => a.from.localeCompare(b.from)); return l.length ? n(l[l.length - 1].rate) : n((c.rates || [])[0]?.rate); }
export const nextRate = (c, d) => (c.rates || []).filter(r => r.from > d).sort((a, b) => a.from.localeCompare(b.from))[0] || null;

/** EMI plan: monthly instalment (reducing balance at the plan's yearly rate; 0 % → equal parts), instalment dates, how many are done */
export function emiOf(e, today) {
  const N = Math.max(1, n(e.months)), i = n(e.rate) / 1200, total = n(e.total), amt = r2(i > 0 ? total * i / (1 - Math.pow(1 + i, -N)) : total / N);
  const dates = Array.from({ length: N }, (_, k) => addMonths(e.start, k)), done = dates.filter(d => d <= today).length;
  let bal = total; for (let k = 0; k < done; k++) bal = bal * (1 + i) - amt;       // principal still owed after the paid instalments
  return { amt, N, dates, done, left: N - done, owed: Math.max(0, r2(bal)), totalPay: r2(amt * N), fee: n(e.fee), next: dates.find(d => d > today) || null };
}
export const emiOwed = (c, today) => r2((c.emis || []).reduce((s, e) => s + emiOf(e, today).owed, 0));
export const available = (c, today) => r2(n(c.limit) - Math.max(0, outstanding(c)) - emiOwed(c, today));

/** next date a day-of-month falls on (today counts) */
export function nextDay(day, today) { const d = Math.min(28, Math.max(1, n(day) || 1)), t = today.slice(0, 8) + String(d).padStart(2, '0'); return t >= today ? t : addMonths(t, 1); }
export function dueInfo(c, today) {
  if (!n(c.dueDay)) return null; const due = nextDay(c.dueDay, today), amt = Math.max(0, outstanding(c)), minPct = n(c.minPct) || 5;
  return { date: due, days: diffDays(today, due), amt, min: r2(amt * minPct / 100), monthlyInterest: r2(amt * rateOn(c, due) / 1200) };
}
export function feeInfo(c, today) {
  if (!c.opened || !n(c.annualFee)) return null; let d = c.opened; while (d < today) d = addMonths(d, 12); return { date: d, days: diffDays(today, d), amt: n(c.annualFee) };
}
export const expiring = (c, today) => c.expiry ? diffDays(today, c.expiry + '-28') : null;

/** EMI instalments as events of the account that pays them (same shape the savings/current flow understands) */
export function cardEvents(cards, today) {
  const out = new Map();
  for (const c of cards) for (const e of c.emis || []) {
    if (!e.wallet) continue; const m = emiOf(e, today);
    m.dates.forEach((d, k) => { if (!out.has(e.wallet)) out.set(e.wallet, []); out.get(e.wallet).push({ key: `c:${c.id}:${e.id}:${k + 1}`, date: d, amt: -m.amt, srcId: c.id, name: `${c.bank || ''} ${c.name || ''} · ${e.title || 'EMI'}`.trim(), kind: 'emi' }); });
  }
  return out;
}
