// Money lent to / borrowed from a person: no schedule, just what was given, what came back, and an optional simple interest.
// l = { dir:'lend'|'borrow', person, amount, date, rate?, due?, tx:[{id,d,amt,k:'back'|'more'|'off',note}] }  (back/off reduce the balance, more adds)
import { diffDays } from './util.js';
const sgn = x => (x.k === 'more' ? 1 : -1) * Math.abs(Number(x.amt) || 0);
export const entries = l => [{ id: 'o', d: l.date, amt: Number(l.amount) || 0, k: 'start' }, ...(l.tx || [])].sort((a, b) => a.d.localeCompare(b.d));
export const balance = (l, asOf = '9999-12-31') => Math.max(0, entries(l).filter(x => x.d <= asOf).reduce((s, x) => s + (x.k === 'start' ? x.amt : sgn(x)), 0));
export const given = l => (Number(l.amount) || 0) + (l.tx || []).filter(x => x.k === 'more').reduce((s, x) => s + Math.abs(Number(x.amt) || 0), 0);
export const back = l => (l.tx || []).filter(x => x.k === 'back').reduce((s, x) => s + Math.abs(Number(x.amt) || 0), 0);
export const off = l => (l.tx || []).filter(x => x.k === 'off').reduce((s, x) => s + Math.abs(Number(x.amt) || 0), 0);
/* simple (non-compounding) interest on the running balance; zero when no rate was given */
export const interest = (l, today) => {
  const r = Number(l.rate) || 0; if (!(r > 0)) return 0;
  let bal = 0, last = l.date, sum = 0;
  for (const x of entries(l)) { if (x.d > today) break; if (bal > 0) sum += bal * r / 36500 * Math.max(0, diffDays(last, x.d)); bal += x.k === 'start' ? x.amt : sgn(x); last = x.d; }
  if (bal > 0) sum += bal * r / 36500 * Math.max(0, diffDays(last, today));
  return Math.round(sum);
};
export const overdue = (l, today) => !!(l.due && l.due < today && balance(l, today) > 0);
