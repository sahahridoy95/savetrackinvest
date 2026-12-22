// The same account must give the same money on every page: detail (analyze), statement (ledgerOf) and tax-year report (fyReport).
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, fyOf } from '../app/js/calc.js';
import { DEFAULT_SETTINGS } from '../app/js/config.js';
import { fyReport, ledgerOf } from '../app/js/ledger.js';
import { addMonths, addDays, diffDays, toISO, toDate } from '../app/js/util.js';
import { periodOf } from '../app/js/float.js';

const settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
let seed = 20261220; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const pick = arr => arr[Math.floor(rnd() * arr.length)];
const make = i => {
  const type = pick(['fdr', 'fdr', 'mis', 'dps']), start = addMonths('2024-01-05', Math.floor(rnd() * 20)), y = pick([1, 2, 3]);
  const a = { id: 'r' + i, type, principal: pick([25000, 100000, 250000, 1000000]), rate: pick([6, 7.5, 9, 10.25, 12]), start, term: { y }, freq: pick(['monthly', 'quarterly', 'halfyearly', 'yearly']), tin: rnd() > 0.3 };
  if (type === 'dps') { a.principal = pick([1000, 2500, 5000]); a.freq = 'monthly'; }
  return a;
};
const near = (x, y, tol, msg) => assert.ok(Math.abs(x - y) <= tol, `${msg}: ${x} vs ${y}`);

test('statement totals = tax-year report totals, for every random account', () => {
  for (let i = 0; i < 60; i++) {
    const a = make(i), today = '2032-06-30', r = analyze(a, { today, settings }), row = { a, r, name: a.id };
    const led = ledgerOf(row, settings, today), sum = k => led.filter(e => e.kind === k).reduce((t, e) => t + e.amt, 0);
    let fi = 0, ft = 0, fe = 0;
    for (let fy = fyOf(a.start, settings.fyStartMonth) - 1; fy <= fyOf(today, settings.fyStartMonth) + 1; fy++) { const f = fyReport([row], fy, settings, today).done; fi += f.interest; ft += f.tax; fe += f.excise; }
    near(sum('interest'), fi, 0.005, `interest ${a.type} #${i}`); near(sum('tax'), ft, 0.005, `tax ${a.type} #${i}`); near(sum('excise'), fe, 0.005, `excise ${a.type} #${i}`);
  }
});

test('matured lump FDR: principal + interest − tax − excise equals what the detail page says you receive', () => {
  for (let i = 0; i < 40; i++) {
    const a = { ...make(i + 100), type: 'fdr' }, today = '2032-06-30', r = analyze(a, { today, settings }), row = { a, r, name: a.id };
    const led = ledgerOf(row, settings, today), sum = k => led.filter(e => e.kind === k).reduce((t, e) => t + e.amt, 0);
    near(a.principal + sum('interest') - sum('tax') - sum('excise'), r.net, 1, `FDR #${i} ${a.freq}`);
  }
});

/* ---------- date edges ---------- */
test('month-end arithmetic never skips or repeats a day', () => {
  assert.equal(addMonths('2024-01-31', 1), '2024-02-29'); assert.equal(addMonths('2025-01-31', 1), '2025-02-28');
  assert.equal(addMonths('2025-03-31', -1), '2025-02-28'); assert.equal(addMonths('2024-02-29', 12), '2025-02-28'); assert.equal(addMonths('2024-12-31', 2), '2025-02-28');
  assert.equal(addDays('2024-02-28', 2), '2024-03-01'); assert.equal(addDays('2025-12-31', 1), '2026-01-01'); assert.equal(diffDays('2024-02-28', '2024-03-01'), 2);
});

test('interest periods tile the calendar exactly: each ends the day before the next starts', () => {
  for (const freq of ['monthly', 'quarterly', 'halfyearly', 'yearly']) {
    let d = '2023-12-15';
    for (let k = 0; k < 40; k++) {
      const p = periodOf(d, freq), nx = periodOf(addDays(p.end, 1), freq);
      assert.equal(addDays(p.end, 1), nx.start, `${freq} after ${p.end}`); assert.ok(p.start <= d && d <= p.end, `${freq} contains ${d}`);
      d = addDays(p.end, 1);
    }
  }
});

test('Dhaka day: 23:30 UTC is already tomorrow in Dhaka, and todayISO says so', async () => {
  const { todayISO } = await import('../app/js/util.js'), RealDate = Date, fixed = RealDate.parse('2026-12-19T23:30:00Z');
  globalThis.Date = class extends RealDate { constructor(...x) { super(...(x.length ? x : [fixed])); } static now() { return fixed; } };
  try { assert.equal(todayISO(), '2026-12-20'); } finally { globalThis.Date = RealDate; }
  assert.equal(toISO(toDate('2026-12-20')), '2026-12-20');
});
