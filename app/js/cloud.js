// ============================================================
//  cloud.js · everything is automatic: encrypted backup, sync between phones, restore on a new phone.
//  * One unique username + password is the only thing the user ever deals with.
//  * Data is encrypted on the device with the password-derived key BEFORE it leaves; the server only holds unreadable
//    data. The server login key is a separate derivation of the password (it can not open the data).
//  * Works offline: every edit is saved on the phone first; when the internet is back it merges and uploads by itself.
//  * New phone: log in with the same username + password → the data is fetched and the account is created locally.
// ============================================================
import { SUPA_URL, SUPA_KEY } from './config.js';
import { S, on, settings, setCodeHook, makeRecovery, makeEnvelope, decryptEnvelope, mergeVaults, replaceVault, restoreAsNewUser, canon } from './store.js';
import { deriveBits, toB64 } from './crypto.js';
import { snapNow, snapList } from './snap.js';
import { db } from './db.js';
import { dev } from './device.js';
import { L, fmtNum, fmtDate, localDigits } from './i18n.js';
import { esc, debounce } from './util.js';
import { acts, toast, $, submits, sheet, closeSheet, fld } from './ui.js';
import { rerender } from './main.js';

export const cloud = { state: 'off', at: 0, err: '' };     // off | syncing | ok | offline | needpin | taken | error
const subs = new Set();
export const onCloud = fn => { subs.add(fn); return () => subs.delete(fn); };
const set = (state, extra = {}) => { Object.assign(cloud, { state }, extra); subs.forEach(f => { try { f(cloud); } catch { /* ignore */ } }); };

const nameOf = () => String(S.user?.name || '').trim().toLowerCase();
const ck = () => 'cauth:' + (S.user?.id || '');
const enc = new TextEncoder();
/** the server-side login key: a separate derivation of the password (not the data key) */
export async function authKeyFor(name, pin) { return toB64(await deriveBits(pin, toB64(enc.encode('sti-cloud-auth:' + String(name).trim().toLowerCase())), 150000)); }

const lsKey = () => 'sti.cloud.' + (S.user?.id || '');
const lsGet = () => { try { return JSON.parse(localStorage.getItem(lsKey()) || '{}'); } catch { return {}; } };
const lsSet = p => { try { localStorage.setItem(lsKey(), JSON.stringify({ ...lsGet(), ...p })); } catch { /* private mode */ } };
const getAuth = async () => (S.user ? (await db.get('kv', ck()).catch(() => null)) || null : null);
const putAuth = async o => db.put('kv', o, ck());
export const cloudOn = () => !!S.user && !settings()?.cloudOff && cloud.state !== 'taken';

async function rpc(name, body) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(`${SUPA_URL}/rest/v1/rpc/${name}`, { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', apikey: SUPA_KEY, Authorization: 'Bearer ' + SUPA_KEY }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error('http ' + r.status);
    const txt = await r.text(); return txt ? JSON.parse(txt) : null;
  } finally { clearTimeout(t); }
}

let busy = null, dirty = false;
/** Make sure this username exists on the server with this password (first time after sign-up, or after being offline). */
async function ensureRegistered(a) {
  if (a.reg) return true;
  const r = await rpc('cloud_register', { p_user: nameOf(), p_auth: a.key });
  if (r === 'ok') { await putAuth({ ...a, reg: true }); return true; }
  if (r === 'taken') { set('taken'); return false; }
  return false;
}
/** Pull (merge) then push if something changed here. Never throws. */
export function syncNow({ force = false } = {}) {
  if (!cloudOn()) return Promise.resolve(false);
  if (busy) { dirty = dirty || force; return busy; }
  busy = (async () => {
    try {
      const a = await getAuth(); if (!a?.key) { set('off'); return false; }
      set('syncing');
      if (!(await ensureRegistered(a))) { if (cloud.state !== 'taken') set('offline'); return false; }
      const got = await rpc('cloud_latest', { p_user: nameOf(), p_auth: a.key });
      const remote = Array.isArray(got) ? got[0] : null, seen = lsGet().at || 0;
      let needPin = false;
      if (remote && remote.at > seen) {
        try {
          const other = await decryptEnvelope(remote.env), merged = mergeVaults(S.vault, other);
          if (canon(merged) !== canon(S.vault)) { replaceVault(merged); dirty = true; }
        } catch (e) { if (e?.message === 'pin') needPin = true; else throw e; }
        if (!needPin) lsSet({ at: remote.at });
      }
      if (needPin) { set('needpin'); return false; }
      if (dirty || force || !remote) {
        dirty = false;
        const at = await rpc('cloud_put', { p_user: nameOf(), p_auth: a.key, p_env: await makeEnvelope() });
        lsSet({ at, dirty: 0 }); dev.set({ lastBackup: Date.now() });
      }
      set('ok', { at: Date.now(), err: '' }); retryEscrow(); return true;
    } catch (e) { dirty = true; set(navigator.onLine ? 'error' : 'offline', { err: String(e?.message || e) }); return false; }
    finally { busy = null; }
  })();
  return busy;
}

/** New phone / wiped browser: log in with the cloud account (username + password) and build the local account from it. */
export async function cloudLogin(name, pin) {
  const key = await authKeyFor(name, pin);
  const got = await rpc('cloud_latest', { p_user: String(name).trim().toLowerCase(), p_auth: key });
  const row = Array.isArray(got) ? got[0] : null;
  if (!row) throw new Error('nouser');
  await restoreAsNewUser(row.env, pin);                       // creates the local user + opens the session (emits 'login')
  await putAuth({ key, reg: true }); lsSet({ at: row.at });
  syncNow();
}
/** sign-up: is this username free in the cloud? (offline → 'offline', the app then claims it later) */
export async function claimName(name, pin) {
  try { const r = await rpc('cloud_register', { p_user: String(name).trim().toLowerCase(), p_auth: await authKeyFor(name, pin) }); return r === 'taken' ? 'taken' : r === 'ok' ? 'ok' : 'offline'; } catch { return 'offline'; }
}
export const cloudVersions = async () => { const a = await getAuth(); return a ? (await rpc('cloud_list', { p_user: nameOf(), p_auth: a.key })) || [] : []; };
export async function cloudRestoreAt(at) {
  const a = await getAuth(); const env = await rpc('cloud_get', { p_user: nameOf(), p_auth: a.key, p_at: at }); if (!env) throw new Error('none');
  const v = await decryptEnvelope(env);
  await snapNow('before-cloud-restore'); replaceVault(v); dirty = true; syncNow({ force: true });
}

/* ---------- automatic behaviour ---------- */
export function startCloud() {
  const soon = debounce(() => syncNow(), 1500);
  on(async (ev, d) => {
    if (ev === 'saved' && cloudOn()) { dirty = true; lsSet({ dirty: 1 }); soon(); }
    if (ev === 'login') setTimeout(async () => {
      if (!S.user) return;
      if (S.pin != null) { const key = await authKeyFor(S.user.name, S.pin), old = await getAuth(); if (!old || old.key !== key) await putAuth({ key, reg: false }); }
      if (lsGet().dirty) dirty = true;   // changed offline / just before the app closed: push now
      syncNow({ force: !(await getAuth())?.reg || !!lsGet().dirty });
    }, 1200);
    if (ev === 'pinok' && S.user && d != null) { const key = await authKeyFor(S.user.name, d), old = await getAuth(); if (!old) { await putAuth({ key, reg: false }); syncNow({ force: true }); } }
    if (ev === 'pinchanged' && S.user && S.pin != null) {
      const key = await authKeyFor(S.user.name, S.pin), old = await getAuth();
      if (old?.reg) { try { await rpc('cloud_rekey', { p_user: nameOf(), p_old: old.key, p_new: key }); await putAuth({ key, reg: true }); } catch { await putAuth({ key, reg: false, old: old.key }); } } else await putAuth({ key, reg: false });
      dirty = true; syncNow({ force: true });
    }
    if (ev === 'logout') set('off');
  });
  document.addEventListener('visibilitychange', () => { if (!cloudOn()) return; if (document.hidden) { if (dirty || lsGet().dirty) syncNow({ force: true }); } else syncNow(); });
  window.addEventListener('pagehide', () => { if (cloudOn() && (dirty || lsGet().dirty)) syncNow({ force: true }); });
  window.addEventListener('online', () => { if (cloudOn()) syncNow(); });
  /* every few seconds while the app is open: ask the server only "what is the newest save's time?" (a tiny reply); fetch everything only when it is newer than ours */
  const peek = async () => {
    if (document.hidden || !cloudOn() || busy || !navigator.onLine) return;
    try { const a = await getAuth(); if (!a?.key || !a.reg) return; const at = await rpc('cloud_stamp', { p_user: nameOf(), p_auth: a.key }); if (at && at > (lsGet().at || 0)) syncNow(); } catch { /* quiet: the normal sync reports problems */ }
  };
  setInterval(peek, 6000);
  window.addEventListener('focus', peek);
  setInterval(() => { if (!document.hidden && cloudOn()) syncNow(); }, 4 * 60000);
}

/* ---------- one small status line (Security page) ---------- */
const z = n => String(n).padStart(2, '0');
const fmtAt = t => { const d = new Date(t); return localDigits(`${z(d.getDate())}/${z(d.getMonth() + 1)} ${z(d.getHours())}:${z(d.getMinutes())}`); };
const statusText = () => ({
  syncing: L('সিংক হচ্ছে…', 'Syncing…'), ok: L('সব তথ্য নিরাপদে ক্লাউডে আছে · ', 'All data is safe in the cloud · ') + fmtAt(cloud.at),
  offline: L('ইন্টারনেট নেই · এলে নিজেই সিংক হবে', 'Offline · syncs by itself when online'),
  needpin: L('অন্য ফোনে পাসওয়ার্ড বদলানো হয়েছে · একবার লগআউট করে নতুন পাসওয়ার্ডে ঢুকুন', 'Password changed elsewhere · log out and in again'),
  taken: L('এই ইউজারনেম ক্লাউডে অন্য কেউ নিয়ে ফেলেছে · ক্লাউড ব্যাকআপ বন্ধ আছে। প্রোফাইল থেকে নাম বদলান', 'This username is taken in the cloud · cloud backup is off'),
  error: L('সিংক হয়নি, আবার চেষ্টা হবে', 'Sync failed, will retry'), off: L('ক্লাউড সিংক চালু হচ্ছে…', 'Starting cloud sync…'),
}[cloud.state] || '');
export const cloudCard = () => `<div class="set"><div><b id="cloudSt">${esc(statusText())}</b><small>${esc(L('তথ্য আগে ফোনে এনক্রিপ্ট হয়; পাসওয়ার্ড ছাড়া কেউ পড়তে পারে না। যেকোনো ফোনে একই ইউজারনেম-পাসওয়ার্ডে ঢুকলেই সব পাবেন।', 'Data is encrypted on the phone first. Log in with the same username and password on any phone to get everything.'))}</small></div></div>`;
onCloud(() => { const e = $('#cloudSt'); if (e) e.textContent = statusText(); });

/* ---------- "undo a big mistake": older cloud versions, tucked away ---------- */
export const versionsCard = () => `<details class="bks card"><summary><span class="bkn">↺</span><span><b>${esc(L('ভুলে মুছে ফেললে', 'Deleted by mistake?'))}</b><small>${esc(L('আগের অবস্থায় ফিরুন', 'Go back to an earlier state'))}</small></span></summary><div class="bkb" id="cloudList" data-lazy="1">…</div></details>`;
export async function versionsAfter() {
  const box = $('#cloudList'); if (!box) return;
  const loc = await localRows(); let cloud = '';
  try {
    const rows = await cloudVersions();
    cloud = rows.length ? rows.slice(0, 10).map(r => `<div class="set"><div><b>${esc(fmtAt(r.at))}</b><small>${esc(fmtNum(Math.max(1, Math.round(r.size / 1024))))} KB · ${esc(L('ক্লাউডে', 'In the cloud'))}</small></div><button class="btn xs soft" data-act="cloudRestore" data-at="${r.at}">${esc(L('এটি ফেরান', 'Restore'))}</button></div>`).join('') : '';
  } catch { cloud = `<p class="mut sm">${esc(L('ক্লাউডের তালিকা পাওয়া যায়নি (ইন্টারনেট নেই?)', 'Cloud list not available (offline?)'))}</p>`; }
  box.innerHTML = (loc + cloud) || esc(L('এখনো কিছু নেই', 'None yet'));
}
/** What a restore would change: records only in the backup (come back), only here (go away), or different. */
function diffVault(v) {
  let add = 0, del = 0, chg = 0;
  const strip = r => JSON.stringify(Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'u')));
  for (const c of ['accounts', 'cards', 'loans']) {
    const now = Object.fromEntries(Object.entries(S.vault[c] || {}).filter(([, r]) => !r.del)), then = Object.fromEntries(Object.entries(v[c] || {}).filter(([, r]) => !r.del));
    for (const id of Object.keys(then)) if (!now[id]) add++; else if (strip(then[id]) !== strip(now[id])) chg++;
    for (const id of Object.keys(now)) if (!then[id]) del++;
  }
  return { add, del, chg };
}
async function restoreDiff(at) {
  const a = await getAuth(), env = await rpc('cloud_get', { p_user: nameOf(), p_auth: a.key, p_at: at }); if (!env) throw new Error('none');
  return diffVault(await decryptEnvelope(env));
}
const diffMsg = d => d.add + d.del + d.chg === 0 ? L('এই সংস্করণ আর এখনকার অবস্থায় কোনো পার্থক্য নেই।', 'No difference from what you have now.') : L(`ফিরলে: ${d.add}টি হিসাব ফিরে আসবে, ${d.chg}টি বদলে যাবে, ${d.del}টি সরে যাবে।`, `If you restore: ${d.add} account(s) come back, ${d.chg} change, ${d.del} go away.`);

/* ---- restore points kept on THIS phone (snap.js): one per day for a week + the one made before any delete-all / restore ---- */
const POINT = t => /^\d{4}-\d{2}-\d{2}$/.test(t) ? fmtDate(t) : t.startsWith('before-delete') ? L('সব মোছার ঠিক আগে', 'Just before delete-all') : L('ফেরানোর ঠিক আগে', 'Just before a restore');
async function localRows() {
  try { return (await snapList()).map(x => `<div class="set"><div><b>${esc(POINT(x.tag))}</b><small>${esc(L('এই ফোনে রাখা', 'Kept on this phone'))}</small></div><button class="btn xs soft" data-act="localRestore" data-key="${esc(x.key)}">${esc(L('এটি ফেরান', 'Restore'))}</button></div>`).join(''); } catch { return ''; }
}
acts.localRestore = async el => {
  let v = null;
  try { const env = await db.get('kv', el.dataset.key); if (!env) throw new Error('none'); v = await decryptEnvelope(env); } catch { return toast(L('ফেরানো যায়নি', 'Could not restore')); }
  if (!confirm(diffMsg(diffVault(v)) + '\n' + L('এই সময়ের অবস্থায় ফিরবেন? এখনকার অবস্থা আগে সংরক্ষণ হবে।', 'Go back to this point? The current state is saved first.'))) return;
  try { await snapNow('before-local-restore'); replaceVault(v); dirty = true; syncNow({ force: true }); toast(L('ফেরানো হয়েছে ✓', 'Restored ✓')); rerender(); } catch { toast(L('ফেরানো যায়নি', 'Could not restore')); }
};
acts.cloudRestore = async el => {
  let d = null; try { d = await restoreDiff(Number(el.dataset.at)); } catch { return toast(L('ফেরানো যায়নি', 'Could not restore')); }
  const msg = diffMsg(d);
  if (!confirm(msg + '\n' + L('এই সময়ের অবস্থায় ফিরবেন? এখনকার অবস্থা আগে সংরক্ষণ হবে।', 'Go back to this version? The current state is saved first.'))) return;
  try { await cloudRestoreAt(Number(el.dataset.at)); toast(L('ফেরানো হয়েছে ✓', 'Restored ✓')); rerender(); } catch { toast(L('ফেরানো যায়নি', 'Could not restore')); }
};


/* ================= email recovery =================
   The recovery code of the vault is kept on the server (encrypted with a key that lives only in the server function) and is released
   only after a one-time code reaches the user's own email. The server can never read the vault itself · that stays encrypted with the password. */
export async function recoveryCall(body) {
  const r = await fetch(SUPA_URL + '/functions/v1/recovery', { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPA_KEY, authorization: 'Bearer ' + SUPA_KEY }, body: JSON.stringify(body) });
  return r.json().catch(() => ({ ok: false, error: 'server' }));
}
const escKey = () => 'sti.escrow.' + (S.user?.id || '');
let pendingEsc = null;
export async function escrowCode(pin, email, code) {
  pendingEsc = { pin, email, code };
  if (!email || !navigator.onLine || cloud.state === 'off') return false;
  try {
    const r = await recoveryCall({ action: 'escrow', user: nameOf(), auth: await authKeyFor(nameOf(), pin), email, code });
    if (r.ok) { pendingEsc = null; try { localStorage.setItem(escKey(), email); } catch { /* ignore */ } return true; }
  } catch { /* retried after the next sync */ }
  return false;
}
setCodeHook((code, pin) => { const em = settings().email; if (em) escrowCode(pin, em, code); });
/** after each good sync, finish an escrow that could not be sent earlier (new account not yet registered, offline…) */
export const retryEscrow = () => { if (pendingEsc) escrowCode(pendingEsc.pin, pendingEsc.email, pendingEsc.code); };

/** the email was added or changed: make a fresh recovery code and keep it for that address (asks for the password if the app was reopened without typing it) */
export async function refreshEscrow() {
  if (!settings().email) return;
  if (S.pin) { try { await makeRecovery(S.pin); } catch { /* ignore */ } return; }
  sheet(`<form data-submit="escrowPw"><h3>${esc(L('ই-মেইল রিকভারি চালু করুন', 'Turn on email recovery'))}</h3><p class="mut sm">${esc(L('নিরাপত্তার জন্য একবার পাসওয়ার্ড/পিন দিন।', 'Enter your password / PIN once to confirm.'))}</p><p class="mut sm">${esc(L('ই-মেইল রিকভারি চালু থাকলে রিকভারি কোডটি এনক্রিপ্ট করে আমাদের সার্ভারে রাখা হয় এবং ই-মেইলে আসা কোড দিলে ফেরত দেওয়া হয়। তাই ই-মেইলের নিরাপত্তাও আপনার তথ্যের নিরাপত্তার অংশ।', 'With email recovery on, your recovery code is kept encrypted on our server and handed back when you enter the code sent to your email. So the safety of your email is part of the safety of your data.'))}</p>${fld(L('পাসওয়ার্ড / পিন', 'Password / PIN'), '<input name="p" type="password" autocomplete="current-password" required>')}<p class="err" id="escErr"></p><button class="btn block" type="submit">${esc(L('চালু করুন', 'Turn on'))}</button></form>`);
}
submits.escrowPw = async f => { try { await makeRecovery(f.p.value); closeSheet(); toast(L('ই-মেইল রিকভারি চালু ✓', 'Email recovery on ✓')); } catch { const e = $('#escErr'); if (e) e.textContent = L('পাসওয়ার্ড ঠিক নয়', 'Wrong password'); } };
