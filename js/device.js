// Per-device settings (NOT synced): language on login screen, auto-lock timing, Drive client id.
import { db } from './db.js';
const K = 'bd.dev';
const DEF = { lang: 'bn', anim: 'auto', lockMinutes: 5, linked: false, lastBackup: 0, lastActive: 0, notified: '' };
let cache = null;
function read() {
  if (cache) return cache;
  try { cache = { ...DEF, ...JSON.parse(localStorage.getItem(K) || '{}') }; } catch { cache = { ...DEF }; }
  return cache;
}
export const dev = {
  get: () => read(),
  set(patch) {
    cache = { ...read(), ...patch };
    try { localStorage.setItem(K, JSON.stringify(cache)); } catch { /* storage blocked */ }
    db.put('kv', cache, 'dev').catch(() => {});          // second copy: survives if only localStorage is lost
    return cache;
  },
  /** Call once at start: bring the second copy back if localStorage was emptied. */
  async hydrate() {
    let has = false; try { has = !!localStorage.getItem(K); } catch { /* ignore */ }
    if (has) { db.put('kv', read(), 'dev').catch(() => {}); return; }
    try { const c = await db.get('kv', 'dev'); if (c) { cache = { ...DEF, ...c }; try { localStorage.setItem(K, JSON.stringify(cache)); } catch { /* ignore */ } } } catch { /* ignore */ }
  },
};
