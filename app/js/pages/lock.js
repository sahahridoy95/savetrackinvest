// Lock screen (PIN or fingerprint/face) + biometric helpers.
import { S, verifyPin, logout, saveSettings, noteKind, secretKind, isDuress, enterDecoy, leaveDecoy } from '../store.js';
import { dev } from '../device.js';
import { toB64, fromB64 } from '../crypto.js';
import { fmtNum, L } from '../i18n.js';
import { esc, lockWait, lockMiss, lockClear } from '../util.js';
import { rerender, enterProfile, afterLogin } from '../main.js';
import { $, acts, submits, icon, LOGO, toast, closeSheet } from '../ui.js';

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

let onOpen = null;
/* only the keys this user really has: PIN or password (whichever the secret is), and fingerprint if switched on */
function methodBtns() {
  const k = S.user ? secretKind(S.user.id) : '', b = (m, ic, t) => `<button class="lkb" data-act="lkPick" data-m="${m}" aria-label="${esc(t)}">${icon(ic)}<small>${esc(t)}</small></button>`;
  return (k === 'pin' ? b('pin', 'dots', L('পিন', 'PIN')) : k === 'pw' ? b('pw', 'key', L('পাসওয়ার্ড', 'Password')) : b('pin', 'dots', L('পিন', 'PIN')) + b('pw', 'key', L('পাসওয়ার্ড', 'Password'))) + (bioOn() ? b('bio', 'finger', L('ফিঙ্গারপ্রিন্ট', 'Fingerprint')) : '');
}
acts.lkPick = el => {
  const m = el.dataset.m; document.querySelectorAll('#lkM .lkb').forEach(x => x.classList.toggle('on', x === el));
  if (m === 'bio') { $('#lkF').hidden = true; return acts.lockBio({}); }
  const f = $('#lkF'), i = f.p; f.hidden = false; i.value = ''; i.type = 'password'; i.inputMode = m === 'pin' ? 'numeric' : 'text'; i.placeholder = m === 'pin' ? '••••••' : L('পাসওয়ার্ড', 'Password'); i.classList.toggle('pin', m === 'pin'); const pad = $('#lkPad'); pad.hidden = m !== 'pin'; i.readOnly = m === 'pin'; i.required = m !== 'pin'; i.hidden = m === 'pin'; dots(); if (m !== 'pin') i.focus();
};
/* what a locked phone may show: a task COUNT (never amounts or names) and the owner's own return-me card */
const lockNote = () => { const d = dev.get(), o = d.owner || {}, due = d.due?.n > 0 && d.due.u === S.user?.id ? `<p class="lknote">${esc(L(`আজ ${fmtNum(d.due.n)}টি কাজ বাকি`, `${d.due.n} task(s) waiting`))}</p>` : '';
  return due + (o.phone || o.name ? `<p class="lknote">${esc(L('ফোনটি পেলে ফেরত দিন', 'If found, please return'))}: <b>${esc(o.name || '')}</b>${o.phone ? ` · <a href="tel:${esc(o.phone.replace(/[^+\d]/g, ''))}">${esc(o.phone)}</a>` : ''}</p>` : ''); };
export function show(done) {
  onOpen = done;
  let el = $('#lockRoot'); if (!el) { el = document.createElement('div'); el.id = 'lockRoot'; document.body.appendChild(el); }
  el.innerHTML = `<div class="screen"><div class="lkhead"><div class="lkring">${LOGO(72)}</div><h2>${esc((() => { const h = new Date().getHours(); return h < 5 ? L('শুভ রাত্রি', 'Good night') : h < 12 ? L('শুভ সকাল', 'Good morning') : h < 17 ? L('শুভ দুপুর', 'Good afternoon') : h < 20 ? L('শুভ সন্ধ্যা', 'Good evening') : L('শুভ রাত্রি', 'Good night'); })())}, ${esc(S.user?.name || '')}</h2><p>${esc(L('আপনার PIN দিন', 'Enter your PIN'))}</p></div><div class="box stg">
    ${lockNote()}<div class="lkm" id="lkM">${methodBtns()}</div>
    <form data-submit="unlock" id="lkF" hidden><input name="p" type="password" class="pin" autocomplete="current-password" required><div id="lkDots" class="lkdots" aria-hidden="true"></div><p class="err" id="lkErr"></p>
    <div class="lkpad" id="lkPad" hidden>${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-act="lkKey" data-k="${n}">${esc(L(['১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'][n - 1], String(n)))}</button>`).join('')}<button type="button" class="fn" data-act="lkKey" data-k="del" aria-label="${esc(L('মুছুন', 'Delete'))}">⌫</button><button type="button" data-act="lkKey" data-k="0">${esc(L('০', '0'))}</button><button type="submit" class="fn go" aria-label="${esc(L('খুলুন', 'Unlock'))}">✓</button></div>
    <button class="btn block" type="submit" id="lkGo">${esc(L('খুলুন', 'Unlock'))}</button></form>
    <button class="link" data-act="lockOut" style="margin-top:8px">${esc(L('লগআউট / ইউজার বদল', 'Log out / Switch user'))}</button></div></div>`;
  const bs = el.querySelectorAll('.lkb'); if (bs.length === 1) { acts.lkPick(bs[0]); $('#lkM').hidden = true; }
}
const dots = () => { const i = $('#lkF')?.p, d = $('#lkDots'); if (!i || !d) return; const n = i.value.length; d.innerHTML = i.readOnly ? '<i class="on"></i>'.repeat(n) + '<i></i>'.repeat(Math.max(0, 6 - n)) : ''; $('#lkGo').hidden = i.readOnly; };
acts.lkKey = el => { const i = $('#lkF').p, k = el.dataset.k; if (k === 'del') i.value = i.value.slice(0, -1); else if (i.value.length < 12) i.value += k; $('#lkErr').textContent = ''; dots(); };
/* the security page asks for the PIN again when the app has been left open for a while */
let freshAt = Date.now();
export const stale = () => Date.now() - freshAt > 5 * 60e3;
const open = () => { freshAt = Date.now(); try { const d = dev.get(); dev.set({ opens: [Date.now(), ...(d.opens || [])].slice(0, 5) }); } catch { /* log is optional */ } $('#lockRoot')?.remove(); lockClear(); onOpen?.(); };
acts.lockBio = async (el) => { if (!$('#lockRoot')) return; if (await bioAuth()) open(); else if (el?.auto) return; else toast(L('ফিঙ্গারপ্রিন্টে খোলেনি। আবার চাপুন বা পিন দিন', 'Fingerprint failed. Tap again or enter your PIN')); };
submits.unlock = async f => {
  const wait = () => { const w = lockWait(); if (w) $('#lkErr').textContent = L(`অনেকবার ভুল হয়েছে। ${w} সেকেন্ড পরে চেষ্টা করুন`, `Too many wrong tries. Try again in ${w}s`); return w; };
  if (wait()) { f.p.value = ''; dots(); return; }
  if (await isDuress(f.p.value)) { closeSheet(); enterDecoy(); enterProfile(S.profileId); return open(); }
  if (await verifyPin(f.p.value)) { if (S.user) noteKind(S.user.id, f.p.value); if (S.decoy) { closeSheet(); leaveDecoy(); afterLogin(true); } return open(); }
  lockMiss();
  if (!wait()) $('#lkErr').textContent = L('পিন/পাসওয়ার্ড ঠিক নয়', 'Wrong PIN / password');
  f.p.value = ''; { const d = $('#lkDots'); dots(); d?.classList.remove('shake'); void d?.offsetWidth; d?.classList.add('shake', 'bad'); setTimeout(() => d?.classList.remove('shake', 'bad'), 700); }
};
acts.lockOut = async () => { $('#lockRoot')?.remove(); await logout(); };

export const reauthPage = () => ({ title: L('নিরাপত্তা', 'Security'), body: `<form class="card" data-submit="reauth"><h3>${icon('lock')} ${esc(L('আবার পিন বা পাসওয়ার্ড দিন', 'Enter your PIN or password again'))}</h3><p class="mut sm">${esc(L('এই পাতায় গোপন সেটিং আছে।', 'This page holds private settings.'))}</p><label class="f"><input name="p" type="password" autocomplete="current-password" aria-label="${esc(L('পিন বা পাসওয়ার্ড', 'PIN or password'))}" required></label><p class="err" id="raErr"></p><button class="btn block" type="submit">${esc(L('খুলুন', 'Open'))}</button></form>` });
submits.reauth = async f => {
  const w = lockWait(), say = t => { $('#raErr').textContent = t; };
  if (w) return say(L(`অনেকবার ভুল হয়েছে। ${fmtNum(w)} সেকেন্ড পরে চেষ্টা করুন`, `Too many wrong tries. Try again in ${w}s`));
  if (await verifyPin(f.p.value)) { lockClear(); freshAt = Date.now(); return rerender(); }
  lockMiss(); f.p.value = ''; say(L('পিন/পাসওয়ার্ড ঠিক নয়', 'Wrong PIN / password'));
};
