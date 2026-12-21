import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../app/js/calc.js';
import { DEFAULT_SETTINGS } from '../app/js/config.js';
import { dataIssues } from '../app/js/health.js';

const settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), today = '2026-12-20';
const row = a => ({ a, r: analyze(a, { today, settings }) });
const fdr = (id, extra = {}) => ({ id, type: 'fdr', bank: 'X', principal: 100000, rate: 9, start: '2026-01-01', term: { y: 1 }, freq: 'quarterly', ...extra });

test('a healthy set of accounts shows nothing', () => {
  assert.deepEqual(dataIssues([row(fdr('a')), row({ id: 'w', type: 'savings', balance: 5000, principal: 5000, rate: 3, start: '2026-01-01' })]), []);
});
test('missing rate, zero amount, broken links and duplicates are each reported once', () => {
  const l = [row(fdr('a', { rate: '', start: '2026-03-01' })), row(fdr('b', { principal: 0 })), row(fdr('c', { payTo: 'gone', start: '2026-02-01' })), row(fdr('d')), row(fdr('e'))];
  const t = k => dataIssues(l).filter(i => i.bn.includes(k)).map(i => i.id);
  assert.deepEqual(t('হার দেওয়া নেই'), ['a']); assert.deepEqual(t('শূন্য'), ['b']); assert.deepEqual(t('আর চালু নেই'), ['c']); assert.deepEqual(t('ডুপ্লিকেট'), ['e']);
});
test('negative savings balance is flagged; a closed pledged account is flagged on the loan', () => {
  const l = [row({ id: 'w', type: 'savings', balance: -50, principal: -50, rate: 3, start: '2026-01-01' }), row({ id: 'ln', type: 'loan', principal: 50000, rate: 12, start: '2026-01-01', term: { y: 1 }, lienIds: ['zz'] })];
  const ids = dataIssues(l).map(i => i.id); assert.ok(ids.includes('w')); assert.ok(ids.includes('ln'));
});
