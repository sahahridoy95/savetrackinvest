// ============================================================
//  backup.js — local restore point.
//  1) "Restore point file": on desktop Chrome/Edge the user picks a file once and the app
//     rewrites it (encrypted) after every change — survives even if the browser wipes its data.
//  2) Everywhere else: one-tap encrypted backup download + a reminder when it is old.
//  Restore: login screen -> "restore from backup file" (works on a brand-new / wiped browser).
// ============================================================
import { S, on, makeEnvelope as mk0, stampBackup, settings } from './store.js';
const makeEnvelope = async () => { stampBackup(); return mk0(); };
import { db } from './db.js';
import { dev } from './device.js';
import { debounce, todayISO } from './util.js';


const fileName = () => `save-track-invest-${(S.user?.id || 'user').replace(/[^\w\-]+/g, '_')}-${todayISO()}.bdbackup`;

export async function exportBackup() {
  const env = await makeEnvelope();
  const blob = new Blob([JSON.stringify(env)], { type: 'application/octet-stream' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = fileName();
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  dev.set({ lastBackup: Date.now() });
}
/** One-tap backup to Google Drive (or any app): opens the phone's share sheet with the encrypted file. */
export async function shareBackup() {
  const prev = Number(settings()?.lastBackupAt) || 0;
  const env = await makeEnvelope();
  const name = fileName().replace(/\.bdbackup$/, '') + '.json';
  const file = new File([JSON.stringify(env)], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); dev.set({ lastBackup: Date.now() }); return 'shared'; }
    catch (e) { if (e?.name === 'AbortError') { stampBackup(prev); return 'cancelled'; } }
  }
  await exportBackup(); return 'downloaded';
}
export async function parseBackup(file) {
  let env;
  try { env = JSON.parse(await file.text()); } catch { throw new Error('badfile'); }
  if (env?.app !== 'bank-diary' || !env.ct) throw new Error('badfile');
  return env;
}

/* ---------- backup folder (desktop Chrome/Edge): pick once, the app keeps the latest copy there by itself ---------- */
export const dirSupported = () => typeof window.showDirectoryPicker === 'function';
export const rp = { state: 'none', name: '' };           // none | ok | needs-permission | error
const subs = new Set();
export const onRp = fn => { subs.add(fn); return () => subs.delete(fn); };
const setRp = (state, name = rp.name) => { rp.state = state; rp.name = name; subs.forEach(f => f(rp)); };
const handle = () => (S.user ? db.get('kv', 'dir:' + S.user.id) : null);
const folderName = () => 'Save Track Invest - ' + String(S.user?.name || 'me').replace(/[\\/:*?"<>|]+/g, ' ').trim();
const LATEST = 'latest.bdbackup';
export async function dirInit() {
  if (!dirSupported() || !S.user) return setRp('none', '');
  const h = await handle(); if (!h) return setRp('none', '');
  const p = await h.queryPermission({ mode: 'readwrite' }).catch(() => 'denied');
  setRp(p === 'granted' ? 'ok' : 'needs-permission', h.name);
}
/** Ask for a place once; the app makes its own folder (named after the user) inside it. */
export async function dirLink() {
  const parent = await window.showDirectoryPicker({ mode: 'readwrite', id: 'sti-backup' });
  const sub = await parent.getDirectoryHandle(folderName(), { create: true });
  await db.put('kv', sub, 'dir:' + S.user.id); setRp('ok', sub.name); await dirWrite(true);
}
export async function dirResume() {
  const h = await handle(); if (!h) return;
  const p = await h.requestPermission({ mode: 'readwrite' }); setRp(p === 'granted' ? 'ok' : 'needs-permission', h.name);
  if (p === 'granted') await dirWrite(true);
}
export async function dirUnlink() { if (S.user) await db.del('kv', 'dir:' + S.user.id); setRp('none', ''); }
export async function dirWrite() {
  if (!dirSupported() || !S.user || !S.key) return false;
  const h = await handle(); if (!h) return false;
  try {
    if ((await h.queryPermission({ mode: 'readwrite' })) !== 'granted') { setRp('needs-permission', h.name); return false; }
    const text = JSON.stringify(await makeEnvelope());
    for (const name of [LATEST, `backup-${todayISO()}.bdbackup`]) { const w = await (await h.getFileHandle(name, { create: true })).createWritable(); await w.write(text); await w.close(); }
    dev.set({ lastBackup: Date.now() }); setRp('ok', h.name); return true;
  } catch (e) { console.warn('folder backup failed', e); setRp('error', h.name); return false; }
}
/** Read the newest backup from the folder (user picks the folder again on a fresh browser). */
export async function dirReadLatest() {
  let h = await handle().catch(() => null);
  if (!h || (await h.requestPermission({ mode: 'read' }).catch(() => 'denied')) !== 'granted') {
    const parent = await window.showDirectoryPicker({ id: 'sti-backup' });
    try { h = await parent.getDirectoryHandle(folderName()); } catch { h = parent; }
  }
  const f = await (await h.getFileHandle(LATEST)).getFile();
  return parseBackup(f);
}
export function startBackup() {
  const soon = debounce(() => dirWrite(), 4000);
  on(ev => { if (ev === 'saved' && S.user) soon(); if (ev === 'login') dirInit(); });
}
export const backupAgeDays = () => { let at = 0; try { at = Number(settings()?.lastBackupAt) || 0; } catch { /* not signed in */ } const t = Math.max(dev.get().lastBackup || 0, at); return t ? Math.floor((Date.now() - t) / 864e5) : null; };
