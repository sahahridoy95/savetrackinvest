// Old backups must still open: a vault from an earlier version is filled up with today's defaults and loses nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeVault, mergeVaults, canon } from '../app/js/store.js';

const old = { profiles: { p1: { id: 'p1', name: 'হৃদয়' } }, accounts: { a1: { id: 'a1', type: 'fdr', principal: 100000, u: 5 } }, meta: { settings: { lang: 'bn', u: 3 } } };

test('an old vault keeps every record and gets the missing sections', () => {
  const v = normalizeVault(old);
  assert.equal(v.accounts.a1.principal, 100000);
  assert.equal(v.profiles.p1.name, 'হৃদয়');
  for (const k of ['sugg', 'cards', 'loans']) assert.deepEqual(v[k], {});
  assert.ok(Array.isArray(v.meta.settings.slabs) && v.meta.settings.slabs.length > 0, 'tax slabs filled in');
  assert.ok(v.meta.settings.tax && typeof v.meta.settings.tax === 'object', 'tax rules filled in');
});
test('normalising twice changes nothing', () => {
  const once = normalizeVault(old);
  assert.equal(canon(normalizeVault(once)), canon(once));
});
test('an empty or broken backup becomes an empty vault, not a crash', () => {
  for (const bad of [undefined, null, {}, { accounts: null, meta: null }]) assert.deepEqual(Object.keys(normalizeVault(bad)).sort(), ['accounts', 'cards', 'loans', 'meta', 'profiles', 'sugg', 'v']);
});
test('merging two devices keeps records from both and the newer edit of a shared one', () => {
  const a = normalizeVault({ accounts: { x: { id: 'x', principal: 1, u: 1 }, y: { id: 'y', principal: 5, u: 1 } } });
  const b = normalizeVault({ accounts: { x: { id: 'x', principal: 2, u: 9 }, z: { id: 'z', principal: 7, u: 1 } } });
  const m = mergeVaults(a, b);
  assert.deepEqual(Object.keys(m.accounts).sort(), ['x', 'y', 'z']);
  assert.equal(m.accounts.x.principal, 2);
});

import { S, live, put, settings, setDuress, clearDuress, isDuress, enterDecoy, hasDuress } from '../app/js/store.js';
test('duress code: real data is hidden while the decoy profile is open, and the decoy is hidden the rest of the time', async () => {
  S.vault = normalizeVault(old); S.user = null; S.key = null; S.decoy = false;
  put('accounts', { id: 'a2', type: 'dps', profileId: 'p1', u: 1 });
  await setDuress('4321', pid => put('accounts', { id: 'demo1', type: 'fdr', profileId: pid, demo: true }));
  assert.ok(hasDuress() && await isDuress('4321') && !await isDuress('1234'));
  assert.deepEqual(live('profiles').map(p => p.id), ['p1'], 'decoy profile invisible normally');
  assert.deepEqual(live('accounts').map(a => a.id).sort(), ['a1', 'a2'], 'decoy accounts invisible normally');
  enterDecoy();
  assert.deepEqual(live('accounts').map(a => a.id), ['demo1'], 'only the decoy accounts inside the decoy');
  assert.equal(live('profiles').length, 1);
  assert.equal(live('profiles')[0].decoy, true);
  S.decoy = false; clearDuress();
  assert.ok(!settings().duressH && live('accounts').length === 2 && live('profiles').length === 1, 'turning it off removes the decoy completely');
});
