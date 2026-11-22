// Update banner, "check for updates", cache repair, and the one-time "what's new".
import { APP_VERSION } from './config.js';
import { BUILD } from './build.js';
import { S, makeEnvelope, flush } from './store.js';
import { db } from './db.js';
import { cloudOn, syncNow } from './cloud.js';
import { dev } from './device.js';
import { L, localDigits } from './i18n.js';
import { esc } from './util.js';
import { acts, toast, sheet } from './ui.js';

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
acts.applyUpdate = async el => { el.disabled = true; el.textContent = '…'; await safetyCopy(); await backupBeforeUpdate(); await hardRefresh(); };
acts.fixCache = async () => { await safetyCopy(); toast(L('ঠিক করা হচ্ছে…', 'Fixing…')); await hardRefresh(); };
export async function checkServerBuild() {
  try {
    const r = await fetch('version.json?' + Date.now(), { cache: 'no-store' }); if (!r.ok) return false;
    const j = await r.json(); if (j.build && BUILD !== 'dev' && j.build !== BUILD) {
      // new version is out: install it by itself when nothing is being typed; otherwise show the small bar
      let tried = ''; try { tried = sessionStorage.getItem('updTried') || ''; } catch { /* ignore */ }
      const idle = !document.querySelector('#sheet:not(:empty)') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '');
      if (idle && tried !== j.build) { try { sessionStorage.setItem('updTried', j.build); } catch { /* ignore */ } await safetyCopy(); await backupBeforeUpdate(); await hardRefresh(); }
      else showBar();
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
export function whatsNewOnce() {
  const seen = dev.get().seenVersion; dev.set({ seenVersion: APP_VERSION });
  if (!seen || seen === APP_VERSION) return;
  sheet(`<h3>${esc(L('নতুন সংস্করণ ', 'Version '))}${esc(localDigits(APP_VERSION))} ✨</h3><p>${esc(L('সম্পূর্ণ নতুন চেহারা ও নতুন নাম। আপনার সব তথ্য আগের মতোই আছে।', 'A completely new look and name. All your data is exactly as it was.'))}</p><button class="btn block" data-act="closeSheet" style="margin-top:14px">${esc(L('চমৎকার', 'Great'))}</button>`);
}
