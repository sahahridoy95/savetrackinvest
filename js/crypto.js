// AES-GCM encryption with a PBKDF2-derived key. Everything saved on disk / Drive is encrypted.
const enc = new TextEncoder(), dec = new TextDecoder();

export function toB64(buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
export const fromB64 = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
export const newSalt = () => toB64(crypto.getRandomValues(new Uint8Array(16)));

/** Derive a non-extractable AES-GCM key. Non-extractable keys can still be stored in IndexedDB. */
export async function deriveKey(pin, saltB64, iter) {
  const base = await crypto.subtle.importKey('raw', enc.encode(String(pin).normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: fromB64(saltB64), iterations: iter, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function encryptJSON(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
  return { iv: toB64(iv), ct: toB64(ct) };
}
/** Throws if the key/PIN is wrong or the data was tampered with. */
export async function decryptJSON(key, { iv, ct }) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(iv) }, key, fromB64(ct));
  return JSON.parse(dec.decode(pt));
}
export async function sha256hex(str) {
  const h = await crypto.subtle.digest('SHA-256', enc.encode(str));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/* ---------- recovery code ---------- */
const RC_ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';           // no I, L, O, U: hard to misread
export const REC_ITER = 200000;
/** 160-bit random code shown as XXXX-XXXX-… (8 groups of 4). */
export function newRecoveryCode() {
  const b = crypto.getRandomValues(new Uint8Array(32)); let s = '';
  for (let i = 0; i < 32; i++) s += RC_ALPHA[b[i] & 31];
  return s.match(/.{4}/g).join('-');
}
export function normCode(c) { return String(c || '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, ''); }
/** The raw bytes a PIN turns into (same bytes deriveKey() uses as its AES key). */
export async function deriveBits(pin, saltB64, iter) {
  const base = await crypto.subtle.importKey('raw', enc.encode(String(pin).normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: fromB64(saltB64), iterations: iter, hash: 'SHA-256' }, base, 256));
}
export const keyFromBits = bits => crypto.subtle.importKey('raw', bits, 'AES-GCM', false, ['encrypt', 'decrypt']);
/** Wrap the PIN-key bytes under the recovery code. Result is stored beside the vault (safe: code is 160-bit random). */
export async function wrapWithCode(code, bits) {
  const salt = newSalt(), rk = await deriveKey(normCode(code), salt, REC_ITER);
  return { salt, iter: REC_ITER, ...(await encryptJSON(rk, { k: toB64(bits) })) };
}
export async function unwrapWithCode(code, rec) {
  const rk = await deriveKey(normCode(code), rec.salt, rec.iter);
  return fromB64((await decryptJSON(rk, rec)).k);
}
