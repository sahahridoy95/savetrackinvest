// Lock screen (PIN or fingerprint/face) + biometric helpers.
import { S, verifyPin, logout, saveSettings } from '../store.js';
import { dev } from '../device.js';
import { toB64, fromB64 } from '../crypto.js';
import { L } from '../i18n.js';
import { esc } from '../util.js';
import { $, acts, submits, icon, LOGO, toast } from '../ui.js';

const rnd = n => crypto.getRandomValues(new Uint8Array(n));
export async function bioSupported() { try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; } }
export const bioOn = () => !!(dev.get().bio && S.user && dev.get().bioUser === S.user.id);
export async function bioEnroll() {
  const c = await navigator.credentials.create({ publicKey: { rp: { name: 'Save, Track, & Invest' }, user: { id: rnd(16), name: S.user.id, displayName: S.user.name }, challenge: rnd(32),
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000 } });
  dev.set({ bio: toB64(c.rawId), bioUser: S.user.id }); saveSettings({ bio: true });
}
export async function bioAuth() {
  const id = dev.get().bio; if (!id) return false;
  try { await navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: 'public-key', id: fromB64(id), transports: ['internal'] }], userVerification: 'required', timeout: 60000 } }); return true; } catch { return false; }
}

let onOpen = null, fails = 0;
export function show(done) {
  onOpen = done;
  let el = $('#lockRoot'); if (!el) { el = document.createElement('div'); el.id = 'lockRoot'; document.body.appendChild(el); }
  el.innerHTML = `<div class="screen"><div class="box stg">${LOGO(72)}<h2>${esc((() => { const h = new Date().getHours(); return h < 5 ? L('শুভ রাত্রি', 'Good night') : h < 12 ? L('শুভ সকাল', 'Good morning') : h < 17 ? L('শুভ দুপুর', 'Good afternoon') : h < 20 ? L('শুভ সন্ধ্যা', 'Good evening') : L('শুভ রাত্রি', 'Good night'); })())}, ${esc(S.user?.name || '')}</h2><p class="mut" style="margin:4px 0 18px">${esc(L('আপনার PIN দিন', 'Enter your PIN'))}</p>
    <form data-submit="unlock"><input name="p" type="password" class="pin" autocomplete="current-password" placeholder="••••" required autofocus><p class="err" id="lkErr"></p>
    <button class="btn block" type="submit">${esc(L('খুলুন', 'Unlock'))}</button></form>
    ${bioOn() ? `<button class="btn soft block bioic" data-act="lockBio" aria-label="${esc(L('ফিঙ্গারপ্রিন্ট', 'Fingerprint'))}" style="margin-top:12px">${icon('finger')}</button>` : ''}
    <button class="link" data-act="lockOut" style="margin-top:12px">${esc(L('অন্য ইউজার / লগআউট', 'Switch user / log out'))}</button></div></div>`;
  if (bioOn()) setTimeout(() => acts.lockBio({ auto: true }), 350);
}
const open = () => { $('#lockRoot')?.remove(); fails = 0; onOpen?.(); };
acts.lockBio = async (el) => { if (!$('#lockRoot')) return; if (await bioAuth()) open(); else if (el?.auto) return; else toast(L('ফিঙ্গারপ্রিন্টে খোলেনি। আবার চাপুন বা পিন দিন', 'Fingerprint failed. Tap again or enter your PIN')); };
submits.unlock = async f => {
  if (await verifyPin(f.p.value)) return open();
  $('#lkErr').textContent = ++fails >= 5 ? L('অনেকবার ভুল হয়েছে। একটু অপেক্ষা করুন।', 'Too many tries. Wait a bit.') : L('পিন ঠিক নয়', 'Wrong PIN');
  f.p.value = ''; if (fails >= 5) { f.querySelector('button').disabled = true; setTimeout(() => { f.querySelector('button').disabled = false; fails = 0; }, 30000); }
};
acts.lockOut = async () => { $('#lockRoot')?.remove(); await logout(); };
