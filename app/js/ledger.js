// ============================================================
//  ledger.js · dated history of every money event, and the tax-year report built from it (pure logic).
//  Tax and excise are charged when interest is actually paid/credited, so the tax-year report only counts
//  events that fall inside the year: payouts, maturities, closures, half-yearly savings interest, excise.
// ============================================================
import { floatInterest, periodOf } from './float.js';
import { fyRange } from './calc.js';
import { isISO, diffDays } from './util.js';
import './util.js';
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const num = v => Number(v) || 0;

const exDate = (r, settings, y, end) => {
  let d = (settings.exciseMode === 'once' || r.payEvery || r.type === 'sanchaya') && r.maturity ? r.maturity : `${y}-12-31`;
  if (r.maturity && d > r.maturity) d = r.maturity;
  if (end && d > end) d = end;
  return d;
};

/** Every interest / tax / excise event of one account (past and scheduled). kind: payout | maturity | credit | excise */
export function eventsRealized({ a, r }, settings, today) {
  const ev = [];
  if (r.error) return ev;
  const push = (e) => ev.push({ interest: 0, tax: 0, excise: 0, ...e, status: e.date <= today ? 'done' : 'scheduled' });
  for (const rn of a.renewals || []) {
    const interest = rn.interest != null ? rn.interest : Math.max(0, num(rn.gross) - num(rn.principal));
    push({ date: rn.date, kind: 'maturity', renewed: true, interest: r2(interest), tax: r2(num(rn.tax)), excise: r2(num(rn.excise)) });
  }
  if (r.kind === 'bond') { for (const q of a.prizes || []) if (isISO(q.d)) push({ date: q.d, kind: 'credit', interest: r2(num(q.amt)), tax: r2(num(q.tax)), excise: r2(num(q.excise)) }); return ev.sort((x, y) => x.date.localeCompare(y.date)); }
  if (r.kind === 'loan' || r.kind === 'market') return ev.sort((x, y) => x.date.localeCompare(y.date));
  const closedEarly = a.status === 'closed' && a.closedAt && (!r.maturity || a.closedAt < r.maturity) ? a.closedAt : null;
  const p = r.prog;
  if (r.kind === 'open') {                          // savings: interest is credited half-yearly (30 Jun, 31 Dec)
    const bal = num(a.balance ?? a.principal), rate = num(r.rate), from = a.balDate || r.start, fl0 = (rate > 0 || (a.slabs || []).length) ? floatInterest(a, today, 0) : { end: '' };
    const freq = a.freq || 'halfyearly', logs = (a.intLog || []).filter(q => isISO(q.d));
    for (const q of logs) push({ date: q.d, kind: 'credit', interest: r2(num(q.gross)), tax: r2(num(q.tax)) });   // what the bank really paid, after its own tax
    const covered = d => logs.some(q => periodOf(q.d, freq).end === d || Math.abs(diffDays(q.d, d)) <= 20);
    if (rate > 0) for (let y = Number(from.slice(0, 4)); y <= Number(today.slice(0, 4)) + 2; y++) for (let mo = 1; mo <= 12; mo++) {
      const d = periodOf(`${y}-${String(mo).padStart(2, '0')}-01`, freq).end; if (d.slice(0, 7) !== `${y}-${String(mo).padStart(2, '0')}`) continue;
      if (d <= from || (closedEarly && d > closedEarly) || covered(d)) continue;
      const fi = d === fl0.end ? fl0.projected : null, interest = fi != null ? fi : r2(bal * rate / 100 * ({ monthly: 1, quarterly: 3, halfyearly: 6, yearly: 12 }[freq] || 6) / 12 * (a.cal?.n ? a.cal.r : 1)); push({ date: d, kind: 'credit', est: true, interest, tax: r2(interest * (r.taxRate || 0) / 100) });
    }
    for (const y of r.exciseYears || []) { const d = `${y.year}-12-31`; if (d > from || y.year > Number(from.slice(0, 4))) push({ date: d, kind: 'excise', excise: r2(y.duty) }); }
    return ev.sort((x, y) => x.date.localeCompare(y.date));
  }
  if (p?.type === 'payout') for (const x of p.items) {
    if (closedEarly && x.date > closedEarly) continue;
    push({ date: x.date, kind: 'payout', no: x.no, interest: r2(x.amt), tax: r2(x.amt * (r.taxRate || 0) / 100) });
  }
  const end = closedEarly || r.maturity;
  if (end) {
    const payoutType = p?.type === 'payout';
    const interest = payoutType ? 0 : closedEarly && r.interestUntil ? r.interestUntil(closedEarly) : r.interest;
    push({ date: end, kind: 'maturity', early: !!closedEarly, interest: r2(interest), tax: r2(interest * (r.taxRate || 0) / 100) });
    if (r.exciseManual) { if (r.excise > 0) push({ date: end, kind: 'excise', excise: r2(r.excise) }); }
    else for (const y of r.exciseYears || []) { const d = exDate(r, settings, y.year, closedEarly); push({ date: d, kind: 'excise', excise: r2(y.duty) }); }
  }
  return ev.sort((x, y) => x.date.localeCompare(y.date));
}

/** Tax-year report: only events whose date falls inside the year. */
export function fyReport(rows, fy, settings, today) {
  const sm = settings.fyStartMonth || 7, { from, to } = fyRange(fy, sm), list = [];
  const tot = { interest: 0, tax: 0, excise: 0, net: 0 }, done = { interest: 0, tax: 0, excise: 0, net: 0 };
  for (const row of rows) {
    const events = eventsRealized(row, settings, today).filter(e => e.date >= from && e.date <= to && (e.interest || e.excise));
    if (!events.length) continue;
    const s = { interest: 0, tax: 0, excise: 0 };
    for (const e of events) {
      for (const k of ['interest', 'tax', 'excise']) { const v = r2(e[k] || 0); s[k] += v; tot[k] += v; if (e.status === 'done') done[k] += v; }   // each line is rounded first, like the statement rows, so every total adds up to what is printed
    }
    list.push({ a: row.a, r: row.r, name: row.name, events, interest: r2(s.interest), tax: r2(s.tax), excise: r2(s.excise), net: r2(s.interest - s.tax - s.excise) });
  }
  for (const o of [tot, done]) { o.net = o.interest - o.tax - o.excise; for (const k in o) o[k] = r2(o[k]); }
  return { from, to, list, total: tot, done };
}

/** Dated history of one account, newest first: instalments, payouts, interest, tax, excise, maturity, deposits/withdrawals. */
export function ledgerOf(row, settings, today) {
  const { a, r } = row, out = [];
  const add = (date, kind, amt, extra = {}) => out.push({ date, kind, amt: r2(amt), id: a.id, name: row.name, ...extra });
  const p = r.prog;
  if (p?.type === 'inst' || p?.type === 'loan') for (const x of p.items) if (x.paid && x.date <= today) add(x.date, p.type === 'loan' ? 'emi' : 'inst', x.amt, { dir: p.type === 'loan' ? 'out' : 'in', no: x.no });
  for (const e of eventsRealized(row, settings, today)) {
    if (e.status !== 'done' || e.est) continue;
    if (e.kind === 'payout') { add(e.date, 'interest', e.interest, { dir: 'in', no: e.no }); if (e.tax) add(e.date, 'tax', e.tax, { dir: 'out', no: e.no }); }
    else if (e.kind === 'maturity') { if (e.interest) add(e.date, 'interest', e.interest, { dir: 'in' }); if (e.tax) add(e.date, 'tax', e.tax, { dir: 'out' }); if (e.excise) add(e.date, 'excise', e.excise, { dir: 'out' }); add(e.date, e.early ? 'closed' : e.renewed ? 'renewed' : 'matured', 0); }
    else if (e.kind === 'credit') { add(e.date, 'interest', e.interest, { dir: 'in' }); if (e.tax) add(e.date, 'tax', e.tax, { dir: 'out' }); }
    else if (e.kind === 'excise') add(e.date, 'excise', e.excise, { dir: 'out' });
  }
  for (const tx of a.tx || []) add(tx.d, 'tx', Math.abs(tx.amt), { dir: tx.amt >= 0 ? 'in' : 'out', note: tx.note });
  for (const l of a.lots || []) add(l.d, l.sell ? 'sell' : 'buy', l.amt, { dir: l.sell ? 'in' : 'out', units: l.units });
  return out.sort((x, y) => y.date.localeCompare(x.date));
}
