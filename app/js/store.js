// ============================================================
//  store.js · users, encrypted vault, profiles, accounts, merge.
//  Vault layout (encrypted as ONE blob):
//    { v, profiles:{id:rec}, accounts:{id:rec}, sugg:{id:rec}, meta:{settings} }
//  Every record has `u` (updated-at ms). Deleting = tombstone {id,del:true,u}.
//  Merging two vaults = per-record "newest wins" (so devices converge).
// ============================================================
import { mergeBadges } from './badgemerge.js';
import { db } from './db.js';
import { toB64, deriveKey, encryptJSON, decryptJSON, newSalt, newRecoveryCode, deriveBits, keyFromBits, wrapWithCode, unwrapWithCode } from './crypto.js';
import { PBKDF2_ITER, DEFAULT_SETTINGS } from './config.js';
import { clone, uid, debounce } from './util.js';

/* ---------- tiny event bus ---------- */
const subs = new Set();
export const on = fn => { subs.add(fn); return () => subs.delete(fn); };
export const emit = (ev, d) => subs.forEach(f => { try { f(ev, d); } catch (e) { console.error(e); } });

export const S = { user: null, key: null, pin: null, vault: null, profileId: null, decoy: false };
export const ui = {};                           // persisted UI state (route, filters, form draft…)

/* ---------- vault helpers ---------- */
export function canon(o) {
  if (o === null || typeof o !== 'object') return JSON.stringify(o) ?? 'null';
  if (Array.isArray(o)) return '[' + o.map(canon).join(',') + ']';
  return '{' + Object.keys(o).filter(k => o[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(o[k])).join(',') + '}';
}
export function normalizeVault(v) {
  const s = v?.meta?.settings || {};
  return {
    v: 1,
    profiles: { ...(v?.profiles || {}) },
    accounts: { ...(v?.accounts || {}) },
    sugg: { ...(v?.sugg || {}) },
    cards: { ...(v?.cards || {}) },
    loans: { ...(v?.loans || {}) },
    meta: {
      settings: {
        ...clone(DEFAULT_SETTINGS), ...s,
        ...(s.sanchaya ? { sanchaya: s.sanchaya } : {}),
        tax: { ...DEFAULT_SETTINGS.tax, ...(s.tax || {}) },
        slabs: Array.isArray(s.slabs) && s.slabs.length ? s.slabs : clone(DEFAULT_SETTINGS.slabs),
        u: s.u || 0,
      },
    },
  };
}
export const emptyVault = () => normalizeVault({});
function pick(x, y) {
  if (!x) return y; if (!y) return x;
  if ((x.u || 0) !== (y.u || 0)) return (x.u || 0) > (y.u || 0) ? x : y;
  return canon(x) >= canon(y) ? x : y;
}
export function mergeVaults(a, b) {
  const out = { v: 1, profiles: {}, accounts: {}, sugg: {}, cards: {}, loans: {}, meta: {} };
  for (const c of ['profiles', 'accounts', 'sugg', 'cards', 'loans']) {
    const ids = new Set([...Object.keys(a[c] || {}), ...Object.keys(b[c] || {})]);
    for (const id of ids) out[c][id] = pick(a[c]?.[id], b[c]?.[id]);
  }
  /* settings: the newer one wins, but things that only add up (logos, colours, fetched holidays) are kept from both devices */
  const sa = a.meta?.settings, sb = b.meta?.settings, sn = pick(sa, sb), so = sn === sa ? sb : sa;
  out.meta.settings = sn && so ? { ...sn, bankLogos: { ...(so.bankLogos || {}), ...(sn.bankLogos || {}) }, bankColors: { ...(so.bankColors || {}), ...(sn.bankColors || {}) }, holidaysAuto: [...new Set([...(so.holidaysAuto || []), ...(sn.holidaysAuto || [])])].sort(), badges: mergeBadges(so.badges, sn.badges), prizeDraws: Object.values(Object.fromEntries([...(so.prizeDraws || []), ...(sn.prizeDraws || [])].map(x => [x.date, x]))).sort((a, b) => a.date.localeCompare(b.date)) } : sn;
  return normalizeVault(out);
}
function purgeOldTombstones(v) {
  const cut = Date.now() - 180 * 864e5;
  for (const c of ['profiles', 'accounts', 'sugg', 'cards', 'loans'])
    for (const [id, r] of Object.entries(v[c] || {})) if (r.del && r.u < cut) delete v[c][id];
}

/* ---------- persistence ---------- */
let saving = Promise.resolve();
async function persistNow() {
  if (!S.key || !S.vault || !S.user) return;
  purgeOldTombstones(S.vault);
  const rec = await encryptJSON(S.key, S.vault);
  await db.put('users', { ...S.user, ...rec, t: Date.now() });
  emit('saved');
}
const saveSoon = debounce(() => { saving = saving.then(persistNow).catch(e => { console.error(e); emit('error', e); }); }, 350);
export function changed() { emit('change'); saveSoon(); }
export async function flush() { saveSoon.flush(); await saving; }

/** Another tab of this browser saved: read what it wrote and merge it in (newest change wins per record). */
export async function reloadFromDisk() {
  if (!S.key || !S.user || !S.vault) return;
  try { const row = await db.get('users', S.user.id); if (!row) return; S.vault = mergeVaults(S.vault, normalizeVault(await decryptJSON(S.key, row))); emit('remote'); } catch { /* ignore */ }
}

/** Encrypted snapshot of the current vault (for backup file / Drive). */
export async function makeEnvelope() {
  const rec = await encryptJSON(S.key, S.vault);
  return { app: 'bank-diary', v: 1, user: S.user.name, salt: S.user.salt, iter: S.user.iter, ...(S.user.rec ? { rec: S.user.rec } : {}), ...rec, t: Date.now() };
}
export async function decryptEnvelope(env, pin) {
  const same = S.user && env.salt === S.user.salt && env.iter === S.user.iter && S.key;
  let key = same ? S.key : null;
  if (!key) {
    const p = pin ?? S.pin;
    if (p == null) throw new Error('pin');
    key = await deriveKey(p, env.salt, env.iter);
  }
  try { return normalizeVault(await decryptJSON(key, env)); } catch { throw new Error('pin'); }
}
/** Replace the in-memory vault (after merging with remote) and persist. */
export function replaceVault(v) { S.vault = normalizeVault(v); emit('remote'); changed(); }

/* ---------- ui state (resume where you left off) ---------- */
const uiKey = () => 'bd.ui.' + (S.user?.id || '');
export function loadUi() {
  for (const k of Object.keys(ui)) delete ui[k];
  try { Object.assign(ui, JSON.parse(localStorage.getItem(uiKey()) || '{}')); } catch { /* ignore */ }
}
const writeUi = debounce(() => { try { localStorage.setItem(uiKey(), JSON.stringify(ui)); } catch { /* ignore */ } }, 300);
export function setUi(patch) { Object.assign(ui, patch); writeUi(); }
export const flushUi = () => writeUi.flush();

/* ---------- records ---------- */
/* a hidden decoy profile (see enterDecoy): real records are invisible while it is open, and the decoy's records are invisible the rest of the time */
export const live = coll => {
  const all = Object.values(S.vault[coll]).filter(r => !r.del), d = S.vault.meta?.settings?.decoyPid; if (!d) return all;
  return all.filter(r => coll === 'profiles' ? (S.decoy ? r.id === d : r.id !== d) : coll === 'sugg' ? true : S.decoy ? r.profileId === d : r.profileId !== d);
};
/* A change must always beat everything this device has already seen (also what came from the other device), even if this phone's or computer's clock is a few minutes behind · otherwise the other device's older-looking edit silently loses the merge and has to be typed again. */
let hlcVault = null, hlcMax = 0;
function nextU(prev) {
  if (hlcVault !== S.vault) { hlcVault = S.vault; hlcMax = 0; }
  for (const c of ['profiles', 'accounts', 'sugg', 'cards', 'loans']) for (const r of Object.values(S.vault[c] || {})) if ((r.u || 0) > hlcMax) hlcMax = r.u;
  hlcMax = Math.max(hlcMax, S.vault.meta?.settings?.u || 0);
  const n = Math.max(Date.now(), hlcMax + 1, (prev?.u || 0) + 1); hlcMax = n; return n;
}
export function put(coll, rec) {
  const prev = S.vault[coll][rec.id];
  rec.u = nextU(prev);
  S.vault[coll][rec.id] = rec;
  changed();
  return rec;
}
let lastRemoved = null;
/** Put back what remove() last deleted (accounts, or a profile with its accounts). */
export function undoRemove() {
  if (!lastRemoved) return false;
  const now = Date.now();
  lastRemoved.forEach(([c, id, rec], i) => { S.vault[c][id] = { ...rec, u: now + 10 + i }; });
  lastRemoved = null; changed(); return true;
}
export function remove(coll, id) {
  const prev = S.vault[coll][id];
  lastRemoved = [[coll, id, prev]];
  if (prev && !prev.del && !prev.demo && coll !== 'profiles') {          // 30-day recycle bin (kept inside the encrypted settings)
    const cut = Date.now() - 3 * 864e5, tr = (settings().trash || []).filter(x => x.t > cut && x.rec.id !== id);
    saveSettings({ trash: [...tr, { c: coll, t: Date.now(), rec: prev }].slice(-40) });
  }
  if (coll === 'profiles') for (const c of ['accounts', 'cards', 'loans']) for (const r of live(c)) if (r.profileId === id) lastRemoved.push([c, r.id, r]);
  S.vault[coll][id] = { id, del: true, u: nextU(prev) };
  if (coll === 'profiles') {
    for (const a of live('accounts')) if (a.profileId === id) S.vault.accounts[a.id] = { id: a.id, del: true, u: nextU(prev) + 1 };
    for (const g of live('cards')) if (g.profileId === id) S.vault.cards[g.id] = { id: g.id, del: true, u: nextU(prev) + 1 };
    for (const g of live('loans')) if (g.profileId === id) S.vault.loans[g.id] = { id: g.id, del: true, u: nextU(prev) + 1 };
  }
  changed();
}
export const profiles = () => live('profiles').sort((a, b) => (a.c || 0) - (b.c || 0));
export const profileById = id => { const p = S.vault?.profiles[id]; return p && !p.del ? p : null; };
export const newId = uid;

export function addSugg(kind, name) {
  name = String(name || '').trim();
  if (!name) return;
  const id = kind + ':' + name.toLowerCase();
  const cur = S.vault.sugg[id];
  if (cur && !cur.del) return;
  put('sugg', { id, kind, name });
}
export const suggestions = kind => live('sugg').filter(s => s.kind === kind).map(s => s.name).sort((a, b) => a.localeCompare(b));
export const settings = () => S.vault.meta.settings;
/** Remember inside the vault (so it travels with every backup) when a backup was made. No 'saved' event on purpose. */
export function trashList() { const cut = Date.now() - 3 * 864e5; return (settings().trash || []).filter(x => x.t > cut && S.vault[x.c]?.[x.rec.id]?.del).sort((a, b) => b.t - a.t); }
export function restoreTrash(id) {
  const x = (settings().trash || []).find(q => q.rec.id === id); if (!x) return false;
  S.vault[x.c][id] = { ...x.rec, u: Date.now() + 5 };
  saveSettings({ trash: (settings().trash || []).filter(q => q.rec.id !== id) }); return true;
}
export function saveSettings(patch) {
  const cur = settings();
  S.vault.meta.settings = { ...cur, ...patch, tax: { ...cur.tax, ...(patch.tax || {}) }, u: Math.max(Date.now(), cur.u + 1) };
  changed();
}

/* ---------- auth / sessions ---------- */
const idOf = name => String(name || '').trim().toLowerCase();
export const userId = idOf;

async function startSession(row, key, vault, pin) {
  S.user = { id: row.id, name: row.name, salt: row.salt, iter: row.iter, rec: row.rec };
  S.key = key; S.vault = vault; S.pin = pin ?? null; S.profileId = null;
  if (pin != null) noteKind(row.id, pin);
  loadUi(); markDecoy(false);
  await db.put('kv', { userId: row.id, key }, 'session');
  emit('login');
}

export async function signup(name, pin) {
  name = String(name || '').trim();
  const id = idOf(name);
  if (await db.get('users', id)) throw new Error('exists');
  const salt = newSalt();
  const key = await deriveKey(pin, salt, PBKDF2_ITER);
  const vault = emptyVault();
  const rec = await encryptJSON(key, vault);
  const row = { id, name, salt, iter: PBKDF2_ITER, ...rec, t: Date.now() };
  await db.put('users', row);
  await startSession(row, key, vault, pin);
  return makeRecovery(pin);
}
export async function login(name, pin) {
  const row = await db.get('users', idOf(name));
  if (!row) throw new Error('nouser');
  const key = await deriveKey(pin, row.salt, row.iter);
  let vault;
  try { vault = normalizeVault(await decryptJSON(key, row)); } catch { throw new Error('badpin'); }
  await startSession(row, key, vault, pin);
}
/** Re-open the saved session after the app/browser was closed (no PIN needed until the lock kicks in). */
export async function resume() {
  const sess = await db.get('kv', 'session');
  if (!sess) return false;
  const row = await db.get('users', sess.userId);
  if (!row) return false;
  try {
    const vault = normalizeVault(await decryptJSON(sess.key, row));
    S.user = { id: row.id, name: row.name, salt: row.salt, iter: row.iter, rec: row.rec };
    S.key = sess.key; S.vault = vault; S.pin = null; loadUi();
    if (settings().duressH && decoyMark() === row.id) enterDecoy(); // a restart must not open the real data after the duress code
    return true;
  } catch { await db.del('kv', 'session'); return false; }
}
export async function verifyPin(pin) {
  const row = await db.get('users', S.user.id);
  try { await decryptJSON(await deriveKey(pin, row.salt, row.iter), row); emit('pinok', pin); return true; } catch { return false; }
}
export async function logout() {
  await flush(); flushUi();
  await db.del('kv', 'session'); markDecoy(false);
  S.user = S.key = S.pin = S.vault = S.profileId = null; S.decoy = false;
  for (const k of Object.keys(ui)) delete ui[k];
  emit('logout');
}
export async function changePin(oldPin, newPin) {
  if (!(await verifyPin(oldPin))) throw new Error('badpin');
  await flush();
  const salt = newSalt();
  const key = await deriveKey(newPin, salt, S.user.iter);
  S.user = { ...S.user, salt }; S.key = key; S.pin = newPin;
  await persistNow();
  await db.put('kv', { userId: S.user.id, key }, 'session');
  emit('pinchanged');
  return S.user.rec ? makeRecovery(newPin) : null;       // the old code no longer matches the new PIN, so hand out a fresh one
}
/** Create (or replace) the recovery code. Needs the current PIN. Returns the code: show it once. */
export async function makeRecovery(pin) {
  if (!(await verifyPin(pin))) throw new Error('badpin');
  await flush();
  const code = newRecoveryCode();
  S.user = { ...S.user, rec: await wrapWithCode(code, await deriveBits(pin, S.user.salt, S.user.iter)) };
  await persistNow();
  try { codeHook?.(code, pin); } catch { /* optional */ }
  return code;
}
/** Forgotten PIN: open the vault of a stored user row or backup file with the recovery code, set a new PIN.
 *  Returns { code } (a fresh recovery code for the new PIN). `env` = db row or backup envelope. */
export async function recoverWithCode(env, code, newPin, { asNew = false } = {}) {
  if (!env?.rec) throw new Error('norec');
  let vault;
  try { vault = normalizeVault(await decryptJSON(await keyFromBits(await unwrapWithCode(code, env.rec)), env)); } catch { throw new Error('badcode'); }
  const id = idOf(env.user || env.name || env.id);
  if (asNew && await db.get('users', id)) throw new Error('exists');
  const salt = newSalt(), iter = env.iter, key = await deriveKey(newPin, salt, iter), fresh = newRecoveryCode();
  const rec = await wrapWithCode(fresh, await deriveBits(newPin, salt, iter));
  const row = { id, name: env.user || env.name, salt, iter, rec, ...(await encryptJSON(key, vault)), t: Date.now() };
  await db.put('users', row);
  await startSession(row, key, vault, newPin);
  try { codeHook?.(fresh, newPin); } catch { /* optional */ }
  return { code: fresh };
}
/** cloud.js listens here: a fresh recovery code was made (so the email-recovery copy can be refreshed) */
let codeHook = null; export const setCodeHook = f => { codeHook = f; };
export const hasRecovery = () => !!S.user?.rec;
/** Create a local user from a backup file / Drive copy (new device, or browser data was wiped). */
export async function restoreAsNewUser(env, pin) {
  if (env?.app !== 'bank-diary' || !env.ct || !env.salt || !env.user) throw new Error('badfile');
  const id = idOf(env.user);
  if (await db.get('users', id)) throw new Error('exists');
  const key = await deriveKey(pin, env.salt, env.iter);
  let vault;
  try { vault = normalizeVault(await decryptJSON(key, env)); } catch { throw new Error('badpin'); }
  const row = { id, name: env.user, salt: env.salt, iter: env.iter, iv: env.iv, ct: env.ct, ...(env.rec ? { rec: env.rec } : {}), t: Date.now() };
  await db.put('users', row);
  await startSession(row, key, vault, pin);
}
/** Merge a backup file of the SAME user into the open vault. */
export async function forgetDevice() {
  const id = S.user.id;
  await db.del('users', id); await db.del('kv', 'session'); await db.del('kv', 'rp:' + id);
  try { localStorage.removeItem('bd.ui.' + id); } catch { /* ignore */ }
  markDecoy(false);
  S.user = S.key = S.pin = S.vault = S.profileId = null; S.decoy = false;
  emit('logout');
}
export const hasAnyUser = async () => (await db.keys('users')).length > 0;

/** remember (on this device only) whether this user's secret is a numeric PIN or a text password, so the lock screen shows the right key */
export function noteKind(id, secret) { try { const m = JSON.parse(localStorage.getItem('sti_kind') || '{}'); m[id] = /^\d+$/.test(secret) ? 'pin' : 'pw'; localStorage.setItem('sti_kind', JSON.stringify(m)); } catch { /* ignore */ } }
export const secretKind = id => { try { return JSON.parse(localStorage.getItem('sti_kind') || '{}')[id] || ''; } catch { return ''; } };


/* ---------- duress code: a second secret on the lock screen that opens a decoy profile instead of the real data (kept in settings so it survives sync) ---------- */
const sha = async t => toB64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
export const hasDuress = () => !!settings().duressH && !S.decoy;
export async function setDuress(code, addDemo) {
  const st = settings(), salt = newSalt(); let pid = st.decoyPid;
  if (!pid) { const rec = put('profiles', { id: newId(), c: Date.now(), name: 'ব্যক্তিগত', lang: 'bn', theme: 'sapphire', mode: 'light', hasTin: true, decoy: true }); pid = rec.id; addDemo?.(pid); }
  saveSettings({ duressS: salt, duressH: await sha(salt + String(code)), decoyPid: pid });
}
export function clearDuress() {
  const d = settings().decoyPid; if (!d) return;
  for (const c of ['accounts', 'cards', 'loans']) for (const r of Object.values(S.vault[c])) if (r.profileId === d && !r.del) S.vault[c][r.id] = { id: r.id, del: true, u: Date.now() };
  if (S.vault.profiles[d]) S.vault.profiles[d] = { id: d, del: true, u: Date.now() };
  saveSettings({ duressS: null, duressH: null, decoyPid: null });
}
export async function isDuress(code) { const st = S.vault?.meta?.settings; return !!(st?.duressH && await sha(st.duressS + String(code)) === st.duressH); }
export function enterDecoy() { S.decoy = true; S.profileId = settings().decoyPid; markDecoy(true); emit('view'); }
export function leaveDecoy() { S.decoy = false; S.profileId = null; markDecoy(false); emit('view'); }
const decoyMark = () => { try { return localStorage.getItem('sti_dc'); } catch { return null; } };
function markDecoy(on) { try { if (on) localStorage.setItem('sti_dc', S.user.id); else localStorage.removeItem('sti_dc'); } catch { /* ignore */ } }
