// ============================================================
//  calc.js · all money maths. Pure functions, no DOM / storage.
//  Tested in tests/calc.test.mjs
// ============================================================
import { TYPES, FREQ_MONTHS } from './config.js';
import { applyPlan, rulesOf } from './sanchaya.js';
import { workDay, setHolidays } from './holidays.js';
import { addMonths, addDays, diffDays, daysInMonth, pad, isISO } from './util.js';
import { periodOf, intDue } from './float.js';

const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

/* ---------- term handling ---------- */
/** Term in years/months/days (years may be fractional, e.g. 5.6) -> whole months + leftover days. */
/** Real yearly cost of a loan: you receive P minus up-front charges, then pay `emi` for n months. Returns effective yearly % (or null). */
export function trueCost(P, emi, n, upfront) {
  const got = P - (Number(upfront) || 0); if (!(P > 0) || !(emi > 0) || !(n > 0) || !(got > 0) || emi * n <= got) return null;
  const pv = j => (j === 0 ? emi * n : emi * (1 - Math.pow(1 + j, -n)) / j);
  let lo = 0, hi = 1; for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (pv(m) > got) lo = m; else hi = m; }
  return (Math.pow(1 + (lo + hi) / 2, 12) - 1) * 100;
}
export function termParts(term) {
  term = term || {};
  const totalM = Math.round((num(term.y) * 12 + num(term.m)) * 1e6) / 1e6;
  const months = Math.floor(totalM);
  const days = Math.round((totalM - months) * 30) + Math.round(num(term.d));
  return { months, days };
}
export function maturityOf(start, term) {
  const { months, days } = termParts(term);
  return addDays(addMonths(start, months), days);
}
/** Monthly instalment that reaches `target` (before tax) after `term` at `ratePct`, credited per `freq`: rounded up to a whole taka. */
export function solveInstalment(target, ratePct, term, freq) {
  const N = instCount(term); let s = 0;
  for (let k = 0; k < N; k++) s += growthMonths(ratePct, N - k, freq);
  return target > 0 && s > 0 ? Math.ceil(target / s) : 0;
}
/** Number of monthly installments for DPS/SIP/EMI (whole months, min 1). */
export function instCount(term = {}) {
  const { months, days } = termParts(term);
  return Math.max(1, Math.round(months + days / 30));
}

/* ---------- interest ---------- */
export function yearFrac(start, end) {
  if (end <= start) return 0;
  let m = 0;
  while (addMonths(start, m + 1) <= end) m++;
  const left = diffDays(addMonths(start, m), end);
  return m / 12 + left / 365;
}
/** Value of `P` invested at `start`, at `ratePct` p.a., looked at on `end`, credited per `freq`. */
export function accrue(P, ratePct, start, end, freq) {
  const r = num(ratePct) / 100;
  const days = diffDays(start, end);
  if (days <= 0 || P <= 0) return P;
  if (freq === 'daily') return P * Math.pow(1 + r / 365, days);
  if (freq === 'maturity' || !FREQ_MONTHS[freq]) return P * (1 + r * yearFrac(start, end));
  const p = FREQ_MONTHS[freq];
  let bal = P, k = 0;
  while (addMonths(start, (k + 1) * p) <= end) { bal *= 1 + (r * p) / 12; k++; }
  const left = diffDays(addMonths(start, k * p), end);
  if (left > 0) bal *= 1 + (r * left) / 365;
  return bal;
}
/** Growth factor of one installment kept for `n` whole months. */
export function growthMonths(ratePct, n, freq) {
  const r = num(ratePct) / 100;
  if (n <= 0) return 1;
  if (freq === 'daily') return Math.pow(1 + r / 365, (n * 365) / 12);
  if (freq === 'maturity' || !FREQ_MONTHS[freq]) return 1 + (r * n) / 12;
  const p = FREQ_MONTHS[freq], k = Math.floor(n / p), rem = n - k * p;
  return Math.pow(1 + (r * p) / 12, k) * (1 + (r * rem) / 12);
}

/* ---------- installment dates ---------- */
export function dueDate(start, dueDay, k) {
  const base = addMonths(start, k);
  if (k === 0 || !dueDay) return base;
  const [y, m] = base.split('-').map(Number);
  return `${y}-${pad(m)}-${pad(Math.min(dueDay, daysInMonth(y, m - 1)))}`;
}

/* ---------- tax & excise ---------- */
export function exciseFor(balance, slabs) {
  for (const s of slabs) if (s.upTo == null || balance <= s.upTo) return s.duty;
  return slabs.length ? slabs[slabs.length - 1].duty : 0;
}
/** Blend the savings-certificate source-tax rate over a profile's certificates (first 5 lakh at the low rate). */
export function assignSanchayaRates(accs, settings) {
  const t = settings.tax, out = new Map();
  let left = num(t.sanchayaThreshold);
  const list = accs
    .filter(a => TYPES[a.type]?.tax === 'sanchaya' && a.status !== 'closed')
    .sort((a, b) => (a.start || '').localeCompare(b.start || '') || (a.id < b.id ? -1 : 1));
  for (const a of list) {
    const P = num(a.principal);
    const low = Math.min(P, Math.max(0, left));
    left -= low;
    out.set(a.id, P > 0 ? (low * num(t.sanchayaLow) + (P - low) * num(t.sanchayaHigh)) / P : num(t.sanchayaLow));
  }
  return out;
}
export function taxRateFor(acc, ctx) {
  const T = TYPES[acc.type] || TYPES.other;
  if (acc.taxRate != null && acc.taxRate !== '' && Number.isFinite(Number(acc.taxRate))) return { rate: Number(acc.taxRate), manual: true };
  if (T.tax === 'none') return { rate: 0 };
  if (acc._sTax != null) return { rate: acc._sTax };
  if (T.tax === 'sanchaya') return { rate: ctx.sRates?.get(acc.id) ?? num(ctx.settings.tax.sanchayaLow) };
  return { rate: acc.tin === false ? num(ctx.settings.tax.withoutTin) : num(ctx.settings.tax.withTin) };
}


/** Instalment amounts when the user changed the monthly amount: acc.sched = [{ from:'YYYY-MM-DD', amt }]. */
export const amtAt = (acc, P, date) => { let a = P; for (const c of [...(acc.sched || [])].sort((x, y) => x.from.localeCompare(y.from))) if (c.from <= date) a = Number(c.amt) || 0; return a; };

/* ---------- live progress (paid so far / remaining) ---------- */
// Instalments/payouts are assumed paid once their date has passed, unless the user overrides one:
// acc.pd = { "<no>": true|false }  (no = 1-based instalment number).
const effPaid = (acc, no, date, today) => (acc.pd && acc.pd[no] !== undefined ? !!acc.pd[no] : date <= today);
const mkItems = (acc, dates, today, amt) => dates.map((date, i) => {
  const no = i + 1, auto = date <= today, paid = effPaid(acc, no, date, today);
  return { no, date, sd: workDay(date), paid, auto, overdue: !paid && date < today, amt: Array.isArray(amt) ? amt[i] : amt };
});
const loanBal = (P, i, emi, m) => (i === 0 ? P - emi * m : P * Math.pow(1 + i, m) - (emi * (Math.pow(1 + i, m) - 1)) / i);
const clamp01 = x => Math.max(0, Math.min(1, x));

let _hol;
/* ---------- main entry ---------- */
/**
 * Analyse one account.
 * ctx = { settings, today:'YYYY-MM-DD', sRates?: Map }
 */
export function analyze(acc0, ctx) {
  if (ctx.settings && ctx.settings.holidays !== _hol) { _hol = ctx.settings.holidays; setHolidays(_hol); }
  let acc = acc0;
  if (acc0.type === 'sanchaya' && acc0.scheme && ctx.sAccs) acc = applyPlan(acc0, ctx.sAccs, rulesOf(ctx.settings), ctx.settings);
  const T = TYPES[acc.type] || TYPES.other;
  const kind = T.kind;
  const P = num(acc.principal);
  const rate = num(acc.rate);
  const freq = acc.freq || T.freq;
  const start = isISO(acc.start) ? acc.start : ctx.today;
  const settings = ctx.settings;
  const out = { id: acc.id, kind, type: acc.type, start, freq, rate, principal: P };

  if (kind === 'bond') {                          // prize bond: no yearly interest; only prizes (with tax / excise taken off) matter
    const prizes = (acc.prizes || []).filter(q => isISO(q.d) && q.d <= ctx.today && q.got !== false), sum = k => prizes.reduce((t, q) => t + num(q[k]), 0), win = sum('amt'), tax = sum('tax'), exc = sum('excise');
    return { ...out, kind: 'bond', rate: 0, deposit: P, gross: P, interest: 0, tax: 0, excise: 0, net: P, maturity: null, matured: false, daysLeft: null, taxRate: 0, prog: { type: 'bond', prizes, win, tax, exc, net: Math.round((win - tax - exc) * 100) / 100 } };
  }
  if (kind === 'market') return analyzeMarket(acc, ctx, out, P, start);

  let N = 0, maturity = null, deposit = 0, gross = 0, interest = 0;
  let balanceAt = () => P;

  if (kind === 'lump' || kind === 'multiple') {
    maturity = maturityOf(start, acc.term);
    deposit = P;
    if (kind === 'multiple') {
      const mult = num(acc.mult) || T.mult || 2;
      gross = P * mult;
      interest = gross - P;
      const yrs = Math.max(yearFrac(start, maturity), 1e-9);
      out.impliedRate = (Math.pow(mult, 1 / yrs) - 1) * 100;
      out.mult = mult;
      balanceAt = d => (d >= maturity ? gross : P + interest * Math.max(0, diffDays(start, d)) / Math.max(1, diffDays(start, maturity)));
    } else if (acc.simple) {                           // 5-year certificate: simple interest, paid together at maturity
      const yr = Array.isArray(acc.yr) && acc.yr.length ? acc.yr.map(Number) : null;
      interest = yr ? yr.reduce((s, r, i) => s + P * r / 100 * Math.max(0, Math.min(1, yearFrac(start, maturity) - i)), 0) : P * (rate / 100) * yearFrac(start, maturity);
      gross = P + interest;
      balanceAt = d => P + interest * clamp01(diffDays(start, d) / Math.max(1, diffDays(start, maturity)));
    } else if (T.compound === false || acc.payout) {   // MIS / regular-payout certificate: interest paid out, principal stays
      const per = FREQ_MONTHS[freq] || 1, yr = Array.isArray(acc.yr) && acc.yr.length ? acc.yr.map(Number) : null;
      if (yr) {                                         // step-up rates: every payout is worked out with its own year's rate
        const dts = []; for (let j = 1; addMonths(start, per * j) <= maturity; j++) dts.push(j);
        out.payAmts = dts.map(j => P * (yr[Math.min(yr.length - 1, Math.floor(per * (j - 1) / 12))] / 100) * (per / 12));
        interest = out.payAmts.reduce((s, x) => s + x, 0);
        out.payoutGross = out.payAmts[0] ?? 0;
      } else {
        interest = P * (rate / 100) * yearFrac(start, maturity);
        out.payoutGross = P * (rate / 100) * (per / 12);
      }
      out.payEvery = per;
      gross = P + interest;
      balanceAt = () => P;
    } else {
      gross = accrue(P, rate, start, maturity, freq);
      interest = gross - P;
      balanceAt = d => accrue(P, rate, start, d > maturity ? maturity : d, freq);
    }
  } else if (kind === 'inst') {
    N = instCount(acc.term);
    maturity = addMonths(start, N);
    const dueDay = num(acc.dueDay) || Number(start.slice(8, 10));
    const amts = Array.from({ length: N }, (_, k) => (acc.pi && Number(acc.pi[k + 1]) >= 0 && acc.pi[k + 1] !== undefined && acc.pi[k + 1] !== null ? Number(acc.pi[k + 1]) : amtAt(acc, P, dueDate(start, dueDay, k))));   // acc.pi = one instalment corrected on its own
    out.amts = amts;
    deposit = amts.reduce((s, x) => s + x, 0);
    for (let k = 0; k < N; k++) gross += amts[k] * growthMonths(rate, N - k, freq);
    interest = gross - deposit;
    out.dueDay = dueDay;
    out.N = N;
    out.schedule = d => { let c = 0; for (let k = 0; k < N; k++) if (dueDate(start, dueDay, k) <= d) c++; return c; };
    balanceAt = d => {
      let b = 0;
      for (let k = 0; k < N; k++) { const dk = dueDate(start, dueDay, k); if (dk <= d) b += accrue(amts[k], rate, dk, d > maturity ? maturity : d, freq); }
      return b;
    };
    out.paidByNow = out.schedule(ctx.today);
    // next installment on/after today
    out.nextDue = null;
    for (let k = 0; k < N; k++) { const dk = dueDate(start, dueDay, k); if ((dk >= ctx.today && acc.pd?.[k + 1] !== true) || acc.pd?.[k + 1] === false) { out.nextDue = workDay(dk); out.nextDueRaw = dk; out.nextNo = k + 1; break; } }
  } else if (kind === 'open') {                    // savings account: 1-year projection
    const from = ctx.today, to = addMonths(from, 12);
    deposit = P;
    gross = accrue(P, rate, from, to, freq);
    interest = gross - P;
    maturity = null;
    balanceAt = () => gross;
    out.horizon = to;
  } else if (kind === 'loan') {
    N = instCount(acc.term);
    const i = rate / 1200;
    const emi = i === 0 ? P / N : (P * i) / (1 - Math.pow(1 + i, -N));
    out.emi = r2(emi);
    out.N = N;
    out.totalPayable = r2(emi * N);
    out.interest = r2(emi * N - P);
    const dueDay = num(acc.dueDay) || Number(start.slice(8, 10));
    out.dueDay = dueDay;
    maturity = addMonths(start, N);
    out.nextDue = null;
    for (let k = 1; k <= N; k++) { const dk = dueDate(start, dueDay, k); if ((dk >= ctx.today && acc.pd?.[k] !== true) || acc.pd?.[k] === false) { out.nextDue = workDay(dk); out.nextDueRaw = dk; out.nextNo = k; break; } }
    const items = mkItems(acc, Array.from({ length: N }, (_, k) => dueDate(start, dueDay, k + 1)), ctx.today, r2(emi));
    let done = items.filter(x => x.paid).length, outstanding = Math.max(0, loanBal(P, i, emi, done)), paidAmt = emi * done, remPay = emi * (N - done);
    const rh = (acc.rateHist || []).filter(h => h.from && Number(h.rate) >= 0).sort((a, b) => a.from.localeCompare(b.from));
    if (rh.length) {                                   // floating rate: on each change date the instalment is re-worked for the months that remain; the end date stays
      let bal = P, e = emi, cur = rate, paid = 0, rem = 0, bAtDone = P, lastE = emi;
      for (let k = 1; k <= N; k++) {
        const due = dueDate(start, dueDay, k); let r2_ = rate; for (const h of rh) if (h.from <= due) r2_ = Number(h.rate);
        if (r2_ !== cur) { cur = r2_; const ii = cur / 1200; e = ii === 0 ? bal / (N - k + 1) : (bal * ii) / (1 - Math.pow(1 + ii, -(N - k + 1))); }
        bal = bal * (1 + cur / 1200) - e; if (k <= done) { paid += e; bAtDone = bal; } else rem += e; lastE = e;
        if (k === done + 1) out.emi = r2(e);
      }
      if (done === 0) { let r0 = rate; for (const h of rh) if (h.from <= (out.nextDueRaw || start)) r0 = Number(h.rate); out.rateNow = r0; }
      outstanding = Math.max(0, bAtDone); paidAmt = paid; remPay = rem; out.totalPayable = r2(paid + rem); out.interest = r2(paid + rem - P); out.floating = true;
    }
    out.paidByNow = done;
    out.prog = { type: 'loan', items, total: N, done, pct: done / N, paidAmt: r2(paidAmt), remAmt: r2(remPay), outstanding: r2(outstanding), principalPaid: r2(P - outstanding), interestPaid: r2(paidAmt - (P - outstanding)), overdue: items.filter(x => x.overdue).length };
    Object.assign(out, { maturity, daysLeft: maturity ? diffDays(ctx.today, maturity) : null, liability: true, deposit: 0, gross: 0, tax: 0, taxRate: 0, excise: 0, exciseYears: [], netInterest: 0, net: 0, remaining: r2(remPay) });
    out.matured = maturity <= ctx.today;
    return out;
  }

  // ---- live progress + interest accrued up to a date (used by the tracker and the tax-year report) ----
  const tr0 = taxRateFor(acc, ctx).rate;
  const endCap = d => (d > maturity ? maturity : d);
  if (kind === 'inst') {
    const dates = Array.from({ length: N }, (_, k) => dueDate(start, out.dueDay, k));
    const items = mkItems(acc, dates, ctx.today, out.amts);
    const paidItems = items.filter(x => x.paid), done = paidItems.length, paidAmt = paidItems.reduce((s, x) => s + x.amt, 0);
    const now = endCap(ctx.today);
    const accrued = paidItems.reduce((sum, x) => sum + accrue(x.amt, rate, x.date, now, freq), 0) - paidAmt;
    out.paidByNow = done;
    out.prog = { type: 'inst', items, total: N, done, pct: done / N, paidAmt: r2(paidAmt), remAmt: r2(items.filter(x => !x.paid).reduce((s, x) => s + x.amt, 0)), accrued: r2(Math.max(0, accrued)), accruedNet: r2(Math.max(0, accrued) * (1 - tr0 / 100)), overdue: items.filter(x => x.overdue).length };
    out.interestUntil = d => (d < start ? 0 : Math.max(0, balanceAt(endCap(d)) - out.amts.slice(0, out.schedule(d)).reduce((s, x) => s + x, 0)));
  } else if (kind === 'lump' && out.payoutGross != null) {
    const per = FREQ_MONTHS[freq] || 1, dates = [];
    for (let j = 1; addMonths(start, per * j) <= maturity; j++) dates.push(addMonths(start, per * j));
    if (!dates.length) dates.push(maturity);
    const amts = out.payAmts && out.payAmts.length === dates.length ? out.payAmts.map(r2) : dates.map(() => r2(interest / dates.length)), items = mkItems(acc, dates, ctx.today, amts);
    const done = items.filter(x => x.paid).length, paid = items.filter(x => x.paid).reduce((s, x) => s + x.amt, 0), left = items.filter(x => !x.paid).reduce((s, x) => s + x.amt, 0);
    out.prog = { type: 'payout', items, total: dates.length, done, pct: done / dates.length, paidAmt: r2(paid), paidNet: r2(paid * (1 - tr0 / 100)), remAmt: r2(left), remNet: r2(left * (1 - tr0 / 100)), principalBack: maturity, overdue: items.filter(x => x.overdue).length };
    const span = Math.max(1, diffDays(start, maturity));
    out.interestUntil = d => interest * clamp01(diffDays(start, d) / span);
  } else if (kind === 'lump' || kind === 'multiple') {
    const now = endCap(ctx.today), accrued = Math.max(0, balanceAt(now) - P);
    out.prog = { type: 'accrual', pct: clamp01(diffDays(start, now) / Math.max(1, diffDays(start, maturity))), accrued: r2(accrued), accruedNet: r2(accrued * (1 - tr0 / 100)), remaining: r2(Math.max(0, interest - accrued)), valueNow: r2(P + accrued) };
    out.interestUntil = d => (d < start ? 0 : Math.max(0, balanceAt(endCap(d)) - P));
  }

  // ---- tax ----
  const tr = taxRateFor(acc, ctx);
  const tax = interest > 0 ? interest * tr.rate / 100 : 0;

  // ---- excise duty ----
  let excise = 0; const exciseYears = [];
  const exciseOn = acc.exciseOn ?? T.excise;
  if (exciseOn) {
    if (kind === 'open') {
      const bal = gross; excise = exciseFor(bal, settings.slabs);
      exciseYears.push({ year: ctx.today.slice(0, 4), balance: bal, duty: excise });
    } else if (settings.exciseMode === 'once') {
      const bal = balanceAt(maturity); excise = exciseFor(bal, settings.slabs);
      exciseYears.push({ year: maturity.slice(0, 4), balance: bal, duty: excise });
    } else {
      const y0 = Number(start.slice(0, 4)), y1 = Number(maturity.slice(0, 4));
      for (let y = y0; y <= y1; y++) {
        const end = `${y}-12-31` < maturity ? `${y}-12-31` : maturity;
        const bal = balanceAt(end);
        const duty = exciseFor(bal, settings.slabs);
        exciseYears.push({ year: String(y), balance: bal, duty });
        excise += duty;
      }
    }
  }
  const manualEx = acc.exciseManual;
  if (manualEx !== undefined && manualEx !== null && manualEx !== '' && Number.isFinite(Number(manualEx))) { excise = Number(manualEx); out.exciseManual = true; }

  Object.assign(out, {
    maturity, N, deposit: r2(deposit), gross: r2(gross), interest: r2(interest),
    taxRate: tr.rate, taxManual: !!tr.manual, tax: r2(tax), excise: r2(excise), exciseYears,
    netInterest: r2(interest - tax), net: r2(gross - tax - excise),
    daysLeft: maturity ? diffDays(ctx.today, maturity) : null,
    matured: maturity ? maturity <= ctx.today : false,
  });
  if (out.payoutGross != null) { out.payBack = r2(Math.max(0, P - excise)); }   // payout types: interest comes monthly/quarterly, at maturity only principal minus the whole term's excise duty (taken once)
  if (out.payoutGross != null) { out.payoutNet = r2(out.payoutGross * (1 - tr.rate / 100)); out.payoutGross = r2(out.payoutGross); }
  return out;
}

/* ---------- roll-ups ---------- */

/* ---------- reminders ---------- */
/** rows: [{a, r}] (active accounts only). Returns sorted reminder items. */
export function remindersOf(rows, today, windowDays) {
  const items = [];
  for (const { a, r } of rows) {
    if (a.status === 'closed') continue;
    if (r.maturity) {
      if (r.maturity < today) items.push({ kind: 'decision', a, r, date: r.maturity, days: diffDays(today, r.maturity) });
      else if (diffDays(today, r.maturity) <= windowDays) items.push({ kind: 'maturity', a, r, date: r.maturity, days: diffDays(today, r.maturity) });
    }
    if ((r.kind === 'inst' || r.kind === 'loan') && r.nextDue && diffDays(today, r.nextDue) <= windowDays)
      items.push({ kind: r.kind === 'loan' ? 'emi' : 'installment', a, r, date: r.nextDue, days: diffDays(today, r.nextDue) });
    // MIS / regular-payout certificate: the next interest payout (the last one is the maturity day, already covered above)
    const po = r.prog?.type === 'payout' ? r.prog.items.find(x => !x.paid) : null;
    if (po && po.date !== r.maturity && diffDays(today, po.date) <= windowDays) items.push({ kind: 'payout', a, r, date: po.date, days: diffDays(today, po.date), no: po.no, amt: po.amt });
    // savings / current: the bank pays floating interest at the end of each period. Period over and nothing written -> "did it arrive?"; otherwise the coming period end.
    if ((a.type === 'savings' || a.type === 'current') && a.status !== 'closed' && !a.noInt && (num(a.rate) > 0 || (a.slabs || []).length)) {
      const due = intDue(a, today, num(r.taxRate));
      if (due) items.push({ kind: 'interest', a, r, date: due.pe, days: diffDays(today, due.pe), pe: due.pe, est: due });
      else { const end = periodOf(today, a.freq || 'halfyearly').end; if (num(a.balance ?? a.principal) > 0 && (a.start || '0000-00-00') <= end && diffDays(today, end) <= windowDays) items.push({ kind: 'interest', a, r, date: end, days: diffDays(today, end), pe: end, upcoming: true }); }
    }
  }
  const order = { decision: 0, installment: 1, emi: 1, interest: 2, payout: 2, maturity: 3 };
  return items.sort((x, y) => x.days - y.days || order[x.kind] - order[y.kind]);
}

/* ---------- financial (tax) year ---------- */
export const fyOf = (iso, startMonth = 7) => { const y = Number(iso.slice(0, 4)), m = Number(iso.slice(5, 7)); return startMonth === 1 ? y : (m >= startMonth ? y : y - 1); };
export const fyRange = (fy, startMonth = 7) => ({ from: `${fy}-${pad(startMonth)}-01`, to: addDays(`${startMonth === 1 ? fy + 1 : fy + 1}-${pad(startMonth)}-01`, -1) });
/** Label of the year that STARTS in `fy`: Jul 2025–Jun 2026 is called 2026-2027 (as the user's tax calendar does). */

/* ---------- shares / mutual funds: no promised return; value = units × the price the user last entered ---------- */
function xirr(flows) {                      // flows: [{d, v}] (buys negative, sells/final value positive) -> annual %
  const t0 = new Date(flows[0].d + 'T00:00:00Z').getTime();
  const f = r => flows.reduce((s, x) => s + x.v / Math.pow(1 + r, (new Date(x.d + 'T00:00:00Z').getTime() - t0) / 31557600000), 0);
  let lo = -0.95, hi = 5; if (f(lo) * f(hi) > 0) return null;
  for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid; }
  return ((lo + hi) / 2) * 100;
}
function analyzeMarket(acc, ctx, out, P, start) {
  const lots = (acc.lots && acc.lots.length ? acc.lots : [{ d: start, amt: P, units: num(acc.units) || undefined }]).slice().sort((a, b) => a.d.localeCompare(b.d));
  let units = 0, cost = 0, realized = 0, missing = 0, unk = 0; const flows = [], fifo = [];
  for (const l of lots) {
    const amt = num(l.amt), fee = num(l.fee), u = num(l.units) || (num(l.price) > 0 ? amt / num(l.price) : 0);
    if (!l.sell) { if (!(u > 0)) { missing++; unk += amt + fee; } units += u; cost += amt + fee; flows.push({ d: l.d, v: -(amt + fee) }); if (u > 0) fifo.push({ d: l.d, u }); }
    else { const avg = units > 0 ? cost / units : 0, sold = Math.min(u, units); cost -= avg * sold; units -= sold; realized += amt - fee - avg * sold; flows.push({ d: l.d, v: amt - fee }); let k = sold; while (k > 1e-9 && fifo.length) { const t = Math.min(k, fifo[0].u); fifo[0].u -= t; k -= t; if (fifo[0].u <= 1e-9) fifo.shift(); } }
  }
  const uo = num(acc.unitsOver);
  if (uo > 0) {
    const first = lots[0]?.d || start;
    if (acc.unitsOverAt) {   // the user typed the total on that day: only trades after it are added on top
      units = uo; fifo.length = 0; fifo.push({ d: first, u: uo }); unk = 0; missing = 0;
      for (const l of lots) { if (!(l.d > acc.unitsOverAt)) continue; const amt = num(l.amt), fee = num(l.fee), u = num(l.units) || (num(l.price) > 0 ? amt / num(l.price) : 0);
        if (!l.sell) { if (u > 0) { units += u; fifo.push({ d: l.d, u }); } else { missing++; unk += amt + fee; } } else { const sold = Math.min(u, units); units -= sold; let k = sold; while (k > 1e-9 && fifo.length) { const q = Math.min(k, fifo[0].u); fifo[0].u -= q; k -= q; if (fifo[0].u <= 1e-9) fifo.shift(); } } }
    } else if (missing > 0) {   // older entries: the typed total stands in for the buys that have no units; buys that do have units are added on top
      units += uo; fifo.unshift({ d: first, u: uo }); unk = 0; missing = 0;
    } else { units = uo; fifo.length = 0; fifo.push({ d: first, u: units }); unk = 0; missing = 0; }
  }
  const price = num(acc.price), known = units > 0 && price > 0;
  /* exit fee: units still inside the fee window (bought less than N months ago) */
  const xm = num(acc.exitMonths), xv = num(acc.exitVal); let exit = null;
  if (xm > 0 && xv > 0 && known) { let fu = 0, free = null; for (const q of fifo) { const until = acc.exitUnit === 'd' ? addDays(q.d, xm) : addMonths(q.d, xm); if (until > ctx.today) { fu += q.u; if (!free || until > free) free = until; } } const fee = fu > 0 ? (acc.exitType === 'flat' ? xv : fu * price * xv / 100) : 0; exit = { fee: r2(fee), units: r2(fu), free, months: xm, unit: acc.exitUnit === 'd' ? 'd' : 'm' }; }
  const mv = known ? units * price : 0, value = known ? mv + unk : cost, pl = known ? mv - (cost - unk) : value - cost;   // unit-less buys are counted at cost in the value   // buys without units are left out of the gain so it is not shown as a fake loss
  let rate = null;
  if (!missing && value > 0 && flows.length && diffDays(flows[0].d, ctx.today) > 30) rate = xirr([...flows, { d: ctx.today, v: value }]);
  out.prog = { type: 'market', units: r2(units), cost: r2(cost), value: r2(value), pl: r2(pl), pct: cost - unk > 0 ? pl / (cost - unk) : 0, realized: r2(realized), xirr: rate, price, priceDate: acc.priceDate || null, needUnits: price > 0 && units <= 0, missing: units > 0 ? missing : 0, lots, avg: units > 0 ? r2(cost / units) : 0, exit };
  return Object.assign(out, { maturity: null, daysLeft: null, deposit: r2(cost), gross: r2(value), interest: r2(pl), tax: 0, taxRate: 0, excise: 0, exciseYears: [], netInterest: r2(pl), net: r2(value), remaining: 0, market: true });
}
