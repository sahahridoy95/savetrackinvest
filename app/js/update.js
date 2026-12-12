// Update banner, "check for updates", cache repair, and the one-time "what's new".
import './config.js';
import { BUILD } from './build.js';
import { S, makeEnvelope, flush } from './store.js';
import { db } from './db.js';
import { cloudOn, syncNow } from './cloud.js';
import { dev } from './device.js';
import { L, getLang } from './i18n.js';
import { esc } from './util.js';
import { acts, toast, sheet, closeSheet, icon } from './ui.js';

let reg = null;
const safetyCopy = async () => { try { await flush(); if (S.user) await db.put('kv', { at: Date.now(), env: await makeEnvelope() }, 'safety:' + S.user.id); } catch { /* never block an update */ } };
function showBar() {
  if (document.getElementById('upbar')) return;
  const b = document.createElement('div'); b.id = 'upbar';
  b.innerHTML = `<span>${esc(L('নতুন সংস্করণ এসেছে', 'A new version is ready'))}</span><button class="btn xs" data-act="applyUpdate">${esc(L('এখনই আপডেট', 'Update now'))}</button>`;
  document.body.appendChild(b);
}
export async function hardRefresh() {
  try { for (const r of (await navigator.serviceWorker?.getRegistrations()) || []) await r.unregister(); } catch { /* ignore */ }
  try { for (const k of await caches.keys()) await caches.delete(k); } catch { /* ignore */ }
  location.replace(location.pathname + '?u=' + Date.now());
}
// Before every update: push the latest data to the cloud (automatic, never blocks).
const backupBeforeUpdate = async () => {
  try {
    if (cloudOn()) { await Promise.race([syncNow({ force: true }), new Promise(r => setTimeout(r, 6000))]); return; }
  } catch { /* never block an update */ }
};
/* update with a visible progress meter: safety copy → cloud backup → download new files → restart */
function meter() {
  closeSheet();
  sheet(`<div style="text-align:center"><div class="tic" style="--c:#2ec4a0;width:60px;height:60px;margin:0 auto 10px">${icon('sparkle')}</div><h3>${esc(L('আপডেট হচ্ছে…', 'Updating…'))}</h3></div>
    <div class="upm" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
    <p class="mut sm upl" style="text-align:center;margin:10px 0 0" aria-live="polite"></p><p class="upp" style="text-align:center;font-weight:800;margin:4px 0 0">0%</p>
    <p class="mut sm" style="text-align:center;margin:8px 0 0">${esc(L('অ্যাপ বন্ধ করবেন না — আপনার তথ্য যেমন আছে তেমনই থাকবে।', 'Please keep the app open — your data stays as it is.'))}</p>`);
  const bar = document.querySelector('.upm'), fill = bar?.firstElementChild, lbl = document.querySelector('.upl'), pc = document.querySelector('.upp'); let cur = 0;
  return (to, text) => { cur = Math.max(cur, Math.min(100, Math.round(to))); if (fill) fill.style.width = cur + '%'; if (pc) pc.textContent = cur + '%'; if (bar) bar.setAttribute('aria-valuenow', cur); if (text && lbl) lbl.textContent = text; };
}
acts.applyUpdate = async () => {
  const step = meter();
  step(5, L('তথ্যের নিরাপদ কপি রাখা হচ্ছে…', 'Saving a safety copy…')); await safetyCopy();
  step(20, L('ক্লাউডে ব্যাকআপ হচ্ছে…', 'Backing up to the cloud…')); await backupBeforeUpdate();
  step(40, L('পুরোনো ফাইল সরানো হচ্ছে…', 'Clearing old files…'));
  try { for (const r of (await navigator.serviceWorker?.getRegistrations()) || []) await r.unregister(); } catch { /* ignore */ }
  try { for (const k of await caches.keys()) await caches.delete(k); } catch { /* ignore */ }
  try {
    const t = await (await fetch('sw.js?' + Date.now(), { cache: 'no-store' })).text(), files = [...t.matchAll(/"\.\/([^"]*)"/g)].map(m => m[1]).filter(Boolean), n = files.length; let done = 0;
    step(45, L('নতুন ফাইল নামানো হচ্ছে…', 'Downloading new files…'));
    for (let i = 0; i < n; i += 8) { await Promise.all(files.slice(i, i + 8).map(f => fetch(f + '?v=' + Date.now(), { cache: 'reload' }).catch(() => 0).then(() => { done++; step(45 + done / n * 45); }))); }
  } catch { /* the restart below still fetches everything */ }
  step(95, L('চালু করা হচ্ছে…', 'Restarting…')); step(100);
  setTimeout(() => location.replace(location.pathname + '?u=' + Date.now()), 250);
};
let pending = null;   // { build, notes } when a newer version is on the server
export const updatePending = () => pending;
export async function loadNotes(fresh = true) {
  try { const r = await fetch('whatsnew.json?' + (fresh ? Date.now() : ''), { cache: fresh ? 'no-store' : 'default' }); if (r.ok) return await r.json(); } catch { /* offline */ }
  return null;
}
export const notesHtml = n => { const l = (n && (getLang() === 'en' ? n.en : n.bn)) || (n && n.bn) || [], ics = ['sparkle', 'trend', 'shield', 'bell', 'layers']; return l.length ? `<ul class="wn">${l.map((x, k) => `<li><span class="tic" style="--c:#2ec4a0">${icon(ics[k % ics.length])}</span><span>${esc(x)}</span></li>`).join('')}</ul>` : ''; };
const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
function offerUpdate(j, notes) {
  const later = lsGet('updLater');
  if (later && later.build === j.build && Date.now() - later.at < 7 * 864e5) return;      // said "later": ask again after a week
  if (document.querySelector('#sheet:not(:empty)') || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return setTimeout(() => offerUpdate(j, notes), 60000);
  sheet(`<div style="text-align:center"><div class="tic" style="--c:#2ec4a0;width:60px;height:60px;margin:0 auto 10px">${icon('sparkle')}</div><h3>${esc(L('নতুন সংস্করণ এসেছে', 'A new version is ready'))}</h3></div>
    <p class="mut sm" style="margin:8px 0 4px">${esc(L('এতে যা নতুন:', 'What is new:'))}</p>${notesHtml(notes)}
    <p class="mut sm">${esc(L('আপনার তথ্য যেমন আছে তেমনই থাকবে। চাইলে এখন না নিয়ে পুরোনো সংস্করণেই চালিয়ে যেতে পারেন।', 'Your data stays as it is. You can also keep using the current version for now.'))}</p>
    <button class="btn block" data-act="applyUpdate" style="margin-top:12px">${esc(L('এখনই আপডেট করুন', 'Update now'))}</button><button class="btn soft block" data-act="updLater" style="margin-top:8px">${esc(L('পরে', 'Later'))}</button>`);
}
acts.updLater = () => { try { localStorage.setItem('updLater', JSON.stringify({ build: pending?.build, at: Date.now() })); } catch { /* ignore */ } closeSheet(); toast(L('ঠিক আছে, পরে মনে করানো হবে', 'OK, I will remind you later')); };
export async function checkServerBuild() {
  try {
    const r = await fetch('version.json?' + Date.now(), { cache: 'no-store' }); if (!r.ok) return false;
    const j = await r.json(); if (j.build && BUILD !== 'dev' && j.build !== BUILD) {
      const notes = await loadNotes(); pending = { build: j.build, notes };
      offerUpdate(j, notes);
      return true;
    }
  } catch { /* offline */ }
  return false;
}
export async function initUpdates() {
  if (!('serviceWorker' in navigator)) return;
  try { reg = await navigator.serviceWorker.getRegistration(); } catch { /* ignore */ }
  const ping = () => { reg?.update().catch(() => {}); checkServerBuild(); };
  checkServerBuild(); setInterval(ping, 30 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ping(); });
}
/** after an update has been applied: show what changed once (the notes come from whatsnew.json of that release) */
export async function whatsNewOnce() {
  const seen = dev.get().seenBuild; dev.set({ seenBuild: BUILD });
  if (!seen || seen === BUILD || BUILD === 'dev') return;
  const h = notesHtml(await loadNotes()); if (!h) return;
  if (document.querySelector('#sheet:not(:empty)')) return setTimeout(whatsNewOnce, 20000);
  sheet(`<div style="text-align:center"><div class="tic" style="--c:#2ec4a0;width:60px;height:60px;margin:0 auto 10px">${icon('sparkle')}</div><h3>${esc(L('আপডেট হয়ে গেছে — যা নতুন', 'Updated — what is new'))}</h3></div>${h}<button class="btn block" data-act="closeSheet" style="margin-top:14px">${esc(L('ঠিক আছে', 'Got it'))}</button>`);
}
