// Restore points: one encrypted snapshot per day (last 7 kept) on this device, plus one right before any restore.
import { S, makeEnvelope, decryptEnvelope, replaceVault } from './store.js';
import { db } from './db.js';
import { todayISO } from './util.js';

const pre = () => `snap:${S.user.id}:`;
export async function snapList() {
  if (!S.user) return [];
  const keys = (await db.keys('kv')).filter(k => typeof k === 'string' && k.startsWith(pre())).sort().reverse();
  return keys.map(k => ({ key: k, tag: k.slice(pre().length) }));
}
export async function snapNow(tag = todayISO()) {
  if (!S.user || !S.key) return;
  await db.put('kv', await makeEnvelope(), pre() + tag);
  const all = (await snapList()).filter(x => /^\d{4}-/.test(x.tag));
  for (const x of all.slice(7)) await db.del('kv', x.key);
}
export async function snapRestore(key) {
  const env = await db.get('kv', key); if (!env) throw new Error('none');
  const v = await decryptEnvelope(env);
  await snapNow('before-restore');
  replaceVault(v);
}
/** Take today's snapshot once the data has settled after sign-in. */
export function snapToday() { setTimeout(async () => { try { const t = todayISO(); if (!(await snapList()).some(x => x.tag === t)) await snapNow(t); } catch (e) { console.warn('snap', e); } }, 4000); }
