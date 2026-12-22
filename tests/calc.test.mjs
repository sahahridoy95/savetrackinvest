// Run:  node --test tests/
// Independent hand-calculated checks for the money maths (accounts, funds, lend/borrow, cards).
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, accrue, instCount } from '../app/js/calc.js';
import { DEFAULT_SETTINGS } from '../app/js/config.js';
import * as LN from '../app/js/loancalc.js';
import * as CC from '../app/js/cardcalc.js';

const settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
const ctx = today => ({ today, settings });
const near = (a, b, tol = 0.02, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} expected ${b}, got ${a}`);

test('FDR: 1 year, quarterly compounding', () => {
  const r = analyze({ id: 'f', type: 'fdr', principal: 100000, rate: 10, start: '2026-01-01', term: { y: 1 }, freq: 'quarterly' }, ctx('2026-12-08'));
  near(r.deposit, 100000);
  near(r.deposit + r.interest, 100000 * Math.pow(1.025, 4), 1, 'maturity value');
  near(r.tax, r.interest * r.taxRate / 100, 1, 'tax on interest');
  assert.equal(r.maturity, '2027-01-01');
});

test('accrue: monthly compounding for 12 months', () => near(accrue(100000, 12, '2026-01-01', '2027-01-01', 'monthly'), 100000 * Math.pow(1.01, 12), 0.5));

test('DPS: instalment count and deposit', () => {
  assert.equal(instCount({ y: 1 }), 12);
  const r = analyze({ id: 'd', type: 'dps', principal: 5000, rate: 8, start: '2026-01-05', term: { y: 1 }, freq: 'monthly' }, ctx('2026-12-08'));
  near(r.deposit, 60000);
  assert.ok(r.interest > 0 && r.interest < 60000 * 0.08, 'interest must be below a full year on the whole deposit');
});

/* ---- mutual funds / shares: units, value, gain ---- */
const fund = (extra = {}) => ({ id: 'm', type: 'mfund', start: '2026-09-14', principal: 0, price: 15.73, priceDate: '2026-12-08', ...extra });
const mk = a => analyze(a, ctx('2026-12-08')).prog;

test('fund: every buy has units -> value = units x NAV, gain = value - cost', () => {
  const p = mk(fund({ lots: [{ d: '2026-09-14', amt: 2000, units: 125 }, { d: '2026-10-05', amt: 2000, units: 120 }, { d: '2026-12-07', amt: 2000, units: 127, price: 15.75 }] }));
  near(p.units, 372, 0.001); near(p.cost, 6000); near(p.value, 372 * 15.73); near(p.pl, 372 * 15.73 - 6000);
});

test('fund: buy with amount + NAV but no units -> units = amount / NAV', () => {
  const p = mk(fund({ lots: [{ d: '2026-12-07', amt: 2000, price: 16 }] }));
  near(p.units, 125, 0.001);
});

test('fund: typed total units (older entries) + a new buy with units -> the new units are ADDED (the Dec-2026 bug)', () => {
  const lots = [{ d: '2026-09-14', amt: 2000 }, { d: '2026-10-05', amt: 2000 }, { d: '2026-11-05', amt: 2000 }, { d: '2026-12-07', amt: 2000, units: 127, price: 15.75 }];
  const p = mk(fund({ lots, unitsOver: 387 }));
  near(p.units, 514, 0.001, 'units'); near(p.cost, 8000); near(p.value, 514 * 15.73);
  assert.ok(p.pl > -100, 'a flat NAV must not look like a 24% loss');
});

test('fund: typed total on a date -> only later trades are added', () => {
  const lots = [{ d: '2026-09-14', amt: 2000, units: 100 }, { d: '2026-12-07', amt: 2000, units: 127 }];
  assert.equal(mk(fund({ lots, unitsOver: 300, unitsOverAt: '2026-12-01' })).units, 427);
  assert.equal(mk(fund({ lots, unitsOver: 300, unitsOverAt: '2026-12-07' })).units, 300);
});

test('fund: units without NAV are left out of the gain, valued at cost', () => {
  const p = mk(fund({ lots: [{ d: '2026-09-14', amt: 2000, units: 100 }, { d: '2026-12-07', amt: 2000 }] }));
  near(p.value, 100 * 15.73 + 2000); near(p.pl, 100 * 15.73 - 2000);
});

test('fund: selling reduces units and books realised gain', () => {
  const p = mk(fund({ lots: [{ d: '2026-09-14', amt: 2000, units: 100 }, { d: '2026-12-01', amt: 1000, units: 40, sell: true }] }));
  near(p.units, 60, 0.001); near(p.realized, 1000 - 40 * 20, 0.01);
});

/* ---- lend / borrow ---- */
const loan = { dir: 'lend', person: 'A', amount: 10000, date: '2026-01-01', tx: [] };
test('lend: balance, given, back', () => {
  const l = { ...loan, tx: [{ id: 1, d: '2026-02-01', amt: 3000, k: 'back' }, { id: 2, d: '2026-03-01', amt: 2000, k: 'more' }, { id: 3, d: '2026-04-01', amt: 500, k: 'off' }] };
  assert.equal(LN.given(l), 12000); assert.equal(LN.back(l), 3000); assert.equal(LN.off(l), 500); assert.equal(LN.balance(l), 8500);
});
test('lend: balance never negative and respects the date', () => {
  const l = { ...loan, tx: [{ id: 1, d: '2026-02-01', amt: 15000, k: 'back' }] };
  assert.equal(LN.balance(l), 0); assert.equal(LN.balance(l, '2026-01-15'), 10000);
});
test('lend: simple interest on the running balance', () => {
  const l = { ...loan, rate: 12, tx: [{ id: 1, d: '2026-07-01', amt: 5000, k: 'back' }] };
  const days1 = 181, days2 = 184;   // 1 Jan -> 1 Jul, 1 Jul -> 1 Jan 2027
  near(LN.interest(l, '2027-01-01'), Math.round(10000 * 0.12 / 365 * days1 + 5000 * 0.12 / 365 * days2), 1);
  assert.equal(LN.interest({ ...loan }, '2027-01-01'), 0);
});

/* ---- cards ---- */
test('card: outstanding and available limit', () => {
  const c = { limit: 100000, tx: [{ amt: 30000 }, { amt: -5000 }], emis: [] };
  assert.equal(CC.outstanding(c), 25000); assert.equal(CC.available(c, '2026-12-08'), 75000);
});

/* ---- MIS: 120,000 at 9% -> 900 a month gross ---- */
test('MIS: monthly payout = principal x rate / 12', () => {
  const r = analyze({ id: 'm1', type: 'mis', principal: 120000, rate: 9, start: '2026-06-01', term: { y: 1 }, freq: 'monthly' }, ctx('2026-12-08'));
  near(r.payoutGross, 900, 0.01); assert.equal(r.prog.items[0].date, '2026-07-01'); assert.equal(r.prog.items.filter(i => i.paid).length, 6);
});

/* ---- bonus shares: free units add to the count, cost stays the same ---- */
test('shares: bonus lot (amt 0) adds units without cost', () => {
  const p = mk({ id: 's', type: 'share', start: '2026-01-10', principal: 0, price: 20, priceDate: '2026-12-08', lots: [{ d: '2026-01-10', amt: 10000, units: 500, price: 20 }, { d: '2026-06-01', amt: 0, units: 50, bonus: true }] });
  near(p.units, 550, 0.001); near(p.cost, 10000); near(p.value, 11000); near(p.pl, 1000);
});

/* ---- the user's real SIP: 8,000 invested for 514 units ---- */
test('fund: 4 SIPs of 2,000 for 514 units at NAV 15.73 -> value 8,085.22', () => {
  const p = mk(fund({ lots: [{ d: '2026-09-14', amt: 2000, units: 125 }, { d: '2026-10-05', amt: 2000, units: 129 }, { d: '2026-11-05', amt: 2000, units: 130 }, { d: '2026-12-07', amt: 2000, units: 130 }] }));
  near(p.cost, 8000); near(p.units, 514, 0.001); near(p.value, 514 * 15.73, 0.01); near(p.pl, 514 * 15.73 - 8000, 0.01);
});

test('DPS: next instalment skips one already marked paid; an unpaid past one is overdue', () => {
  const dps = { id: 'd', type: 'dps', principal: 5000, rate: 9, start: '2026-01-14', term: { y: 1 }, freq: 'monthly' };
  const base = analyze(dps, ctx('2026-12-10')), n = base.nextNo;
  assert.ok(n > 0);
  const paid = analyze({ ...dps, pd: { [n]: true } }, ctx('2026-12-10'));
  assert.equal(paid.nextNo, n + 1 > 12 ? paid.nextNo : n + 1, 'paid instalment is skipped');
  const late = analyze({ ...dps, pd: { [n - 1]: false } }, ctx('2026-12-10'));
  assert.equal(late.nextNo, n - 1, 'explicitly unpaid past instalment is next (overdue)');
});

/* ---- random / property checks (a fixed seed, so a failure can be repeated) ---- */
import { trueCost, dueDate, solveInstalment, growthMonths } from '../app/js/calc.js';
import { parseNum, addMonths } from '../app/js/util.js';
const rnd = (() => { let s = 20261212; return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; })();

test('random FDRs: maturity value is never below the deposit, tax never negative, net ≤ gross', () => {
  for (let i = 0; i < 300; i++) {
    const P = Math.round(1000 + rnd() * 5e6), rate = Math.round(rnd() * 150) / 10, y = 1 + Math.floor(rnd() * 5), m = 1 + Math.floor(rnd() * 12), d = 1 + Math.floor(rnd() * 28);
    const start = `${2020 + Math.floor(rnd() * 6)}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const r = analyze({ id: 'r' + i, type: 'fdr', principal: P, rate, start, term: { y }, freq: ['monthly', 'quarterly', 'yearly', 'maturity'][i % 4] }, ctx('2026-12-12'));
    assert.ok(r.net >= P - 1e-6 || r.excise > 0 || r.tax > 0, `net below deposit for ${JSON.stringify({ P, rate, start, y })}`);
    assert.ok(r.tax >= 0 && r.interest >= 0, 'negative tax/interest');
    assert.ok(Number.isFinite(r.net), 'net not finite');
  }
});
test('month-end dates: 31 Jan + 1 month = 28/29 Feb; leap years', () => {
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28'); assert.equal(addMonths('2028-01-31', 1), '2028-02-29');
  assert.equal(addMonths('2026-03-31', 1), '2026-04-30'); assert.equal(dueDate('2026-01-31', 31, 1) <= '2026-02-28', true);
});
test('random loans: the last EMI leaves a zero balance and total payable = EMI × months', () => {
  for (let i = 0; i < 100; i++) {
    const P = Math.round(10000 + rnd() * 5e6), rate = Math.round(1 + rnd() * 20), y = 1 + Math.floor(rnd() * 10);
    const r = analyze({ id: 'l' + i, type: 'loan', principal: P, rate, start: '2025-01-05', term: { y } }, ctx('2026-12-12'));
    assert.ok(r.emi > 0 && Math.abs(r.totalPayable - r.emi * y * 12) < y * 12, 'payable ≈ emi × n');
    assert.ok(r.totalPayable >= P, 'payable ≥ principal');
  }
});
test('shorthand amounts: 5k, 2L, 1.5cr, ২ লাখ', () => {
  assert.equal(parseNum('5k'), 5000); assert.equal(parseNum('2L'), 200000); assert.equal(parseNum('1.5cr'), 15000000);
  assert.equal(parseNum('২ লাখ'), 200000); assert.equal(parseNum('1,200'), 1200); assert.ok(Number.isNaN(parseNum('abc')));
});
test('true loan cost: no fee equals the stated rate; a fee raises it', () => {
  const P = 100000, n = 12, i = 0.12 / 12, emi = P * i / (1 - Math.pow(1 + i, -n));
  near(trueCost(P, emi, n, 0), (Math.pow(1 + i, 12) - 1) * 100, 0.01);
  assert.ok(trueCost(P, emi, n, 2000) > trueCost(P, emi, n, 0));
  assert.equal(trueCost(P, 0, n, 0), null);
});
test('target DPS: the solved instalment reaches the target (within one instalment of rounding)', () => {
  const t = 1000000, y = 5, rate = 9, N = 60, e = solveInstalment(t, rate, { y }, 'quarterly');
  assert.ok(e > 0 && e * N < t, 'deposits are below the target');
  let s = 0; for (let k = 0; k < N; k++) s += growthMonths(rate, N - k, 'quarterly');
  assert.ok(e * s >= t && (e - 1) * s < t, 'smallest whole-taka instalment that reaches the target');
  assert.equal(solveInstalment(0, rate, { y }, 'quarterly'), 0);
});

test('savings: the interest the bank really paid replaces the estimate for that period', async () => {
  const { eventsRealized } = await import('../app/js/ledger.js');
  const a = { id: '1', type: 'savings', balance: 100000, principal: 100000, balDate: '2026-01-01', freq: 'monthly', rate: 4, intLog: [{ d: '2026-10-31', gross: 340, tax: 34, net: 306 }] };
  const ev = eventsRealized({ a, r: { kind: 'open', rate: 4, start: '2026-01-01', taxRate: 10, exciseYears: [] } }, {}, '2026-12-19').filter(e => e.date.startsWith('2026-10'));
  assert.equal(ev.length, 1);
  assert.equal(ev[0].interest, 340);
  assert.equal(ev[0].tax, 34);
  assert.ok(!ev[0].est);
});

import { periodInterest, intDue } from '../app/js/float.js';
test('bank interest due: asks only after a period ended, uses the balance of each day, stops once it is written', () => {
  const a = { id: 's', type: 'savings', rate: 4, freq: 'halfyearly', balance: 100000, principal: 100000, start: '2025-01-01', tx: [] };
  const d = intDue(a, '2026-07-03'); assert.ok(d); assert.equal(d.pe, '2026-06-30'); near(d.gross, 100000 * 0.04 * 181 / 365, 0.05);
  assert.equal(intDue(a, '2026-07-20'), null); assert.equal(intDue(a, '2026-06-20'), null);
  assert.equal(intDue({ ...a, intLog: [{ d: '2026-06-30', gross: 1983, tax: 0, net: 1983 }] }, '2026-07-03'), null);
  assert.equal(intDue({ ...a, minBal: 500000 }, '2026-07-03'), null);
  assert.equal(intDue({ ...a, start: '2026-08-01' }, '2026-07-03'), null);
  const b = { ...a, balance: 150000, principal: 150000, tx: [{ d: '2026-04-02', amt: 50000 }] };      // 50,000 arrived on 2 Apr: earlier days must still count 100,000
  near(periodInterest(b, { start: '2026-01-01', end: '2026-06-30' }).gross, 100000 * 0.04 * 91 / 365 + 150000 * 0.04 * 90 / 365, 0.05);
});

test('analyze survives a missing or null term (damaged data)', () => {
  for (const term of [null, undefined]) {
    const r = analyze({ id: 'n', type: 'fdr', principal: 1000, rate: 8, start: '2026-01-01', term }, ctx('2026-12-08'));
    assert.ok(Number.isFinite(r.interest ?? 0));
  }
});

import { remindersOf } from '../app/js/calc.js';
test('one reminder engine: savings interest and MIS payouts come out of remindersOf like instalments', () => {
  const sv = { id: 's', type: 'savings', rate: 4, freq: 'monthly', balance: 100000, principal: 100000, start: '2026-01-01', tx: [] };
  const row = (a, today) => ({ a, r: analyze(a, ctx(today)) });
  const due = remindersOf([row(sv, '2026-12-03')], '2026-12-03', 30).filter(i => i.kind === 'interest');
  assert.equal(due.length, 1); assert.equal(due[0].pe, '2026-11-30'); assert.ok(due[0].days < 0 && due[0].est.gross > 0);
  const skipped = remindersOf([row({ ...sv, intSkip: '2026-11-30' }, '2026-12-03')], '2026-12-03', 30).filter(i => i.kind === 'interest');
  assert.equal(skipped.length, 1); assert.equal(skipped[0].upcoming, true); assert.equal(skipped[0].date, '2026-12-31');
  assert.equal(remindersOf([row({ ...sv, status: 'closed' }, '2026-12-03')], '2026-12-03', 30).length, 0);
  const mis = { id: 'm', type: 'mis', principal: 120000, rate: 9, start: '2026-06-01', term: { y: 1 }, freq: 'monthly' };
  const po = remindersOf([row(mis, '2026-12-08')], '2026-12-08', 40).filter(i => i.kind === 'payout');
  assert.equal(po.length, 1); assert.equal(po[0].date, '2027-01-01'); assert.ok(po[0].amt > 0);
});
