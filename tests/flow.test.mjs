// Linked accounts: what leaves / reaches a savings or current account must agree with the deposit's own maths.
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../app/js/calc.js';
import { DEFAULT_SETTINGS } from '../app/js/config.js';
import { eventsOf, walletView, confirmEvent } from '../app/js/flow.js';

const settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
const near = (a, b, tol = 0.02, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} expected ${b}, got ${a}`);
const mk = (a, today) => ({ a, r: analyze(a, { today, settings }), name: a.id });
const wallet = { id: 'w', type: 'savings', balance: 50000, principal: 50000, balDate: '2026-01-01', rate: 3 };

test('FDR paying into a wallet: the maturity credit equals what the deposit says you receive', () => {
  const row = mk({ id: 'f', type: 'fdr', principal: 100000, rate: 10, start: '2026-01-01', term: { y: 1 }, freq: 'quarterly', payTo: 'w' }, '2027-02-01');
  const ev = (eventsOf([row], settings, '2027-02-01').get('w') || []).filter(e => e.kind === 'mat');
  assert.equal(ev.length, 1);
  near(ev[0].amt, row.r.net, 1, 'wallet credit vs net');
});

test('DPS paid from a wallet: instalments add up to the deposit', () => {
  const row = mk({ id: 'd', type: 'dps', principal: 5000, rate: 8, start: '2026-01-05', term: { y: 1 }, freq: 'monthly', payFrom: 'w' }, '2027-02-01');
  const ev = (eventsOf([row], settings, '2027-02-01').get('w') || []).filter(e => e.kind === 'inst');
  assert.equal(ev.length, 12);
  near(ev.reduce((t, e) => t + e.amt, 0), -row.r.deposit, 0.5, 'sum of instalments');
});

test('Confirming an event moves the balance by exactly that amount, once', () => {
  const row = mk({ id: 'd', type: 'dps', principal: 5000, rate: 8, start: '2026-01-05', term: { y: 1 }, freq: 'monthly', payFrom: 'w' }, '2026-03-10');
  const ev = eventsOf([row], settings, '2026-03-10').get('w');
  const v = walletView(wallet, ev, '2026-03-10');
  assert.ok(v.pending.length >= 2);
  near(v.expected, wallet.balance + v.pending.reduce((t, e) => t + e.amt, 0), 0.01);
  const w2 = confirmEvent(wallet, v.pending[0]);
  near(w2.balance, wallet.balance + v.pending[0].amt, 0.01);
  const v2 = walletView(w2, ev, '2026-03-10');
  assert.equal(v2.pending.length, v.pending.length - 1);
});

test('MIS paying into a wallet: payouts plus the final credit equal principal plus all interest after tax', () => {
  const row = mk({ id: 'm', type: 'mis', principal: 200000, rate: 9, start: '2026-01-01', term: { y: 1 }, payTo: 'w' }, '2027-02-01');
  const evs = (eventsOf([row], settings, '2027-02-01').get('w') || []);
  const total = evs.reduce((t, e) => t + e.amt, 0);
  const gross = row.r.prog.items.reduce((t, i) => t + i.amt, 0);
  near(total, 200000 + gross * (1 - row.r.taxRate / 100) - row.r.excise, 1.5, 'wallet total');
});
