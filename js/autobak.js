// Automatic backup into a folder the user picks once (desktop Chrome / Edge). The file is the same encrypted envelope the app uses, so the folder is safe to sync or copy.
// Phones do not let a web app keep a folder, so there the card explains the alternative; the daily on-device snapshots (snap.js) still run everywhere.
import { S, makeEnvelope } from './store.js';
import { db } from './db.js';
import { todayISO } from './util.js';
import { L, fmtNum } from './i18n.js';
import { esc } from './util.js';
import { acts, toast, icon } from './ui.js';
import { rerender } from './main.js';
import { dev } from './device.js';
import { settings } from './store.js';

export const folderSupported = () => typeof window !== 'undefined' && 'showDirectoryPicker' in window;
const hk = () => 'bakdir:' + (S.user?.id || '');
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

async function handle() { try { return S.user ? await db.get('kv', hk()) : null; } catch { return null; } }
async function perm(h, ask) { try { let p = await h.queryPermission({ mode: 'readwrite' }); if (p !== 'granted' && ask) p = await h.requestPermission({ mode: 'readwrite' }); return p === 'granted'; } catch { return false; } }

export async function writeBackup(h) {
  const env = JSON.stringify(await makeEnvelope()), t = todayISO();
  for (const name of ['SaveTrackInvest-latest.backup', `SaveTrackInvest-${t}.backup`]) { const f = await h.getFileHandle(name, { create: true }), w = await f.createWritable(); await w.write(env); await w.close(); }
  const olds = []; for await (const [n] of h.entries()) { const m = /^SaveTrackInvest-(\d{4}-\d{2}-\d{2})\.backup$/.exec(n); if (m) olds.push(m[1]); }
  for (const d of olds.sort().reverse().slice(7)) { try { await h.removeEntry(`SaveTrackInvest-${d}.backup`); } catch { /* ignore */ } }
  lsSet('bakLast', new Date().toISOString());
}
/** quietly, at most once an hour; does nothing when no folder was chosen or the browser needs a tap to allow it again */
export async function autoBackup(force) {
  if (!folderSupported() || !S.user || !S.key) return false;
  if (!force && Date.now() - Number(lsGet('bakTry') || 0) < 36e5) return false;
  lsSet('bakTry', String(Date.now()));
  const h = await handle(); if (!h || !(await perm(h, false))) return false;
  try { await writeBackup(h); return true; } catch { return false; }
}
acts.bakPick = async () => {
  try { const h = await window.showDirectoryPicker({ id: 'sti-backup', mode: 'readwrite' }); await db.put('kv', h, hk()); lsSet('bakName', h.name); await writeBackup(h); toast(L('ব্যাকআপ ফোল্ডার ঠিক হয়েছে ✓', 'Backup folder set ✓')); rerender(); }
  catch (e) { if (e?.name !== 'AbortError') toast(L('ফোল্ডার বাছা গেল না', 'Could not use that folder')); }
};
acts.bakAllow = async () => { const h = await handle(); if (h && await perm(h, true)) { await writeBackup(h).catch(() => {}); toast(L('ব্যাকআপ চালু ✓', 'Backup on ✓')); rerender(); } };
acts.bakNow = async () => { const h = await handle(); if (h && await perm(h, true)) { try { await writeBackup(h); toast(L('ব্যাকআপ হয়েছে ✓', 'Backed up ✓')); } catch { toast(L('ব্যাকআপ হয়নি', 'Backup failed')); } rerender(); } };
export function autoBakCard() {
  if (!folderSupported()) return `<div class="card" style="margin-top:12px"><b>${esc(L('অটো-ব্যাকআপ ফোল্ডার', 'Auto-backup folder'))}</b><p class="mut sm" style="margin:6px 0 0">${esc(L('এই সুবিধা কম্পিউটারের Chrome / Edge-এ চলে। ফোনে ব্রাউজার ফোল্ডার ধরে রাখতে দেয় না — তাই ফোনে প্রতিদিনের স্বয়ংক্রিয় রিস্টোর পয়েন্ট (উপরে) ও ক্লাউড সিঙ্কই আপনার ব্যাকআপ।', 'This works in desktop Chrome / Edge. Phones cannot keep a folder, so there the daily restore points (above) and cloud sync are your backup.'))}</p></div>`;
  const name = lsGet('bakName'), last = lsGet('bakLast');
  return `<div class="card side"><div class="sdt"><b>${esc(L('অটো-ব্যাকআপ ফোল্ডার', 'Auto-backup folder'))}</b><p class="mut sm">${esc(name ? L(`ফোল্ডার: ${name}${last ? ' · সর্বশেষ ' + new Date(last).toLocaleString() : ''}`, `Folder: ${name}${last ? ' · last ' + new Date(last).toLocaleString() : ''}`) : L('একবার ফোল্ডার বাছুন; এরপর অ্যাপ নিজেই এনক্রিপ্টেড ব্যাকআপ রাখবে (শেষ ৭ দিন)।', 'Pick a folder once; the app then keeps encrypted backups there on its own (last 7 days).'))}</p></div>
    <div class="sdb"><button class="btn xs" data-act="bakPick">${icon('upload')} ${esc(name ? L('বদলান', 'Change') : L('বাছুন', 'Choose'))}</button>${name ? `<button class="btn soft xs" data-act="bakNow">${icon('refresh')} ${esc(L('এখনই', 'Now'))}</button>` : ''}</div></div>`;
}

/** days since the newest backup we know of (cloud, folder, file); null when none was ever made */
export function backupAge() {
  const t = Math.max(Number(dev.get().lastBackup) || 0, Number(settings().lastBackupAt) || 0, Date.parse(lsGet('bakLast') || '') || 0);
  return t ? Math.floor((Date.now() - t) / 864e5) : null;
}
/** protection status: green shield (≤7 days), amber (older), red (never) */
export function shieldCard() {
  const d = backupAge(), z = d === null ? 2 : d <= 7 ? 0 : 1, t = [L('আপনার তথ্য সুরক্ষিত', 'Your data is protected'), L('ব্যাকআপ একটু পুরনো', 'Backup is getting old'), L('এখনো ব্যাকআপ নেই', 'No backup yet')][z];
  const sub = d === null ? L('নিচ থেকে একটি ব্যাকআপ নিন — ফোন হারালেও তথ্য থাকবে।', 'Make a backup below — your data survives a lost phone.') : d === 0 ? L('শেষ ব্যাকআপ আজ', 'Last backup today') : L(`শেষ ব্যাকআপ ${fmtNum(d)} দিন আগে`, `Last backup ${fmtNum(d)} days ago`);
  return `<div class="card shield z${z}"><span class="shd"><svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M12 2.5l8 3v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6z" fill="currentColor" opacity=".18"/><path d="M12 2.5l8 3v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>${z === 0 ? '<path d="M8 12.2l2.8 2.8L16 9.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' : '<path d="M12 8v5M12 16.2v.1" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'}</svg></span><div><b>${esc(t)}</b><small class="mut">${esc(sub)}</small></div></div>`;
}
