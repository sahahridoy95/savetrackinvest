// Tiny IndexedDB wrapper (stores: users, kv). Falls back to memory if IndexedDB is unavailable.
const NAME = 'bankdiary', VER = 1;
let dbp = null;
const mem = { users: new Map(), kv: new Map() };
export let storageOK = true;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    try {
      const rq = indexedDB.open(NAME, VER);
      rq.onupgradeneeded = () => {
        const d = rq.result;
        if (!d.objectStoreNames.contains('users')) d.createObjectStore('users', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
      };
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error);
      rq.onblocked = () => rej(new Error('blocked'));
    } catch (e) { rej(e); }
  }).catch(e => { storageOK = false; console.warn('IndexedDB unavailable, using memory only', e); return null; });
  return dbp;
}
async function tx(store, mode, fn) {
  const d = await open();
  if (!d) return fn(null, store);
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode);
    const s = t.objectStore(store);
    let out;
    try { out = fn(s, store); } catch (e) { rej(e); return; }
    t.oncomplete = () => res(out && out.__req ? out.__req.result : out);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  });
}
const wrap = rq => ({ __req: rq });

export const db = {
  get: (store, key) => tx(store, 'readonly', (s, n) => s ? wrap(s.get(key)) : mem[n].get(key)),
  put: (store, val, key) => tx(store, 'readwrite', (s, n) => {
    if (!s) { mem[n].set(store === 'users' ? val.id : key, val); return; }
    return store === 'users' ? s.put(val) : s.put(val, key);
  }),
  del: (store, key) => tx(store, 'readwrite', (s, n) => { if (!s) mem[n].delete(key); else s.delete(key); }),
  keys: (store) => tx(store, 'readonly', (s, n) => s ? wrap(s.getAllKeys()) : [...mem[n].keys()]),
  all: (store) => tx(store, 'readonly', (s, n) => s ? wrap(s.getAll()) : [...mem[n].values()]),
};

/** Ask the browser not to evict our data. Returns true when storage is persistent. */
export async function persist() {
  try {
    if (navigator.storage?.persisted && await navigator.storage.persisted()) return true;
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch { /* ignore */ }
  return false;
}
