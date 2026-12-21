import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLine } from '../app/js/oneline.js';

test('typed line becomes account fields (Bangla and English words, Bangla digits)', () => {
  assert.deepEqual(parseLine('FDR ইসলামী ব্যাংক ৫ লাখ ১২% ১ বছর'), { type: 'fdr', rate: 12, ty: 1, principal: 500000, bank: 'ইসলামী ব্যাংক' });
  assert.deepEqual(parseLine('dps 5000 tk 10% 5 years BRAC Bank'), { type: 'dps', rate: 10, ty: 5, principal: 5000, bank: 'BRAC Bank' });
  assert.deepEqual(parseLine('এফডিআর ১.৫ কোটি ৯.২৫ শতাংশ ১৮ মাস সোনালী'), { type: 'fdr', rate: 9.25, ty: 1, tm: 6, principal: 15000000, bank: 'সোনালী' });
  assert.deepEqual(parseLine('1,50,000 taka mis 8% 2 yr'), { type: 'mis', rate: 8, ty: 2, principal: 150000 });
});
test('no account type word → null, nothing is guessed', () => { assert.equal(parseLine('৫ লাখ ১২% ১ বছর'), null); assert.equal(parseLine(''), null); });
test('a word that merely contains a type letters is not a type (misc ≠ mis)', () => { assert.equal(parseLine('miscellaneous 5000'), null); });
