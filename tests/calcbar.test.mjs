import test from 'node:test'; import assert from 'node:assert/strict';
import { sumExpr } from '../app/js/util.js';
test('sums in money boxes', () => {
  assert.equal(sumExpr('500+250'), 750);
  assert.equal(sumExpr('৫০০+২৫০×২'), 1000);
  assert.equal(sumExpr('1,000−0.5'), 999.5);
  for (const s of ['500', '5k', '500+', '', 'abc', '2/1']) assert.ok(Number.isNaN(sumExpr(s)), s);
});
