// Lock screen (PIN or fingerprint/face) + biometric helpers.
import { S, verifyPin, logout, saveSettings, noteKind, secretKind } from '../store.js';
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
/* only the keys this user really has: PIN or password (whichever the secret is), and fingerprint if switched on */
function methodBtns() {
  const k = S.user ? secretKind(S.user.id) : '', b = (m, ic, t) => `<button class="lkb" data-act="lkPick" data-m="${m}" aria-label="${esc(t)}">${icon(ic)}<small>${esc(t)}</small></button>`;
  return (k === 'pin' ? b('pin', 'dots', L('পিন', 'PIN')) + b('pat', 'grid', L('প্যাটার্ন', 'Pattern')) : k === 'pw' ? b('pw', 'key', L('পাসওয়ার্ড', 'Password')) : b('pin', 'dots', L('পিন', 'PIN')) + b('pw', 'key', L('পাসওয়ার্ড', 'Password'))) + (bioOn() ? b('bio', 'finger', L('ফিঙ্গারপ্রিন্ট', 'Fingerprint')) : '');
}
acts.lkPick = el => {
  const m = el.dataset.m; document.querySelectorAll('#lkM .lkb').forEach(x => x.classList.toggle('on', x === el));
  const pt = $('#lkPat'); if (pt) pt.hidden = m !== 'pat';
  if (m === 'pat') { $('#lkF').hidden = true; return; }
  if (m === 'bio') { $('#lkF').hidden = true; return acts.lockBio({}); }
  const f = $('#lkF'), i = f.p; f.hidden = false; i.value = ''; i.type = 'password'; i.inputMode = m === 'pin' ? 'numeric' : 'text'; i.placeholder = m === 'pin' ? '••••••' : L('পাসওয়ার্ড', 'Password'); i.classList.toggle('pin', m === 'pin'); const pad = $('#lkPad'); pad.hidden = m !== 'pin'; i.readOnly = m === 'pin'; i.required = m !== 'pin'; i.hidden = m === 'pin'; dots(); if (m !== 'pin') i.focus();
};
export function show(done) {
  onOpen = done;
  let el = $('#lockRoot'); if (!el) { el = document.createElement('div'); el.id = 'lockRoot'; document.body.appendChild(el); }
  el.innerHTML = `<div class="screen"><div class="box stg">${LOGO(72)}<h2>${esc((() => { const h = new Date().getHours(); return h < 5 ? L('শুভ রাত্রি', 'Good night') : h < 12 ? L('শুভ সকাল', 'Good morning') : h < 17 ? L('শুভ দুপুর', 'Good afternoon') : h < 20 ? L('শুভ সন্ধ্যা', 'Good evening') : L('শুভ রাত্রি', 'Good night'); })())}, ${esc(S.user?.name || '')}</h2><p class="mut" style="margin:4px 0 18px">${esc(L('আপনার PIN দিন', 'Enter your PIN'))}</p>
    <div class="lkm" id="lkM">${methodBtns()}</div>
    <div id="lkPat" class="lkpat" hidden><div class="pg" id="pg">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<i data-n="${n}"></i>`).join('')}</div><p class="mut sm" id="pgM">${esc(L('আপনার পিনের অঙ্কগুলো (১–৯) ক্রমানুসারে ছুঁয়ে টানুন', 'Draw your PIN digits (1–9) in order'))}</p></div>
    <form data-submit="unlock" id="lkF" hidden><input name="p" type="password" class="pin" autocomplete="current-password" required><div id="lkDots" class="lkdots" aria-hidden="true"></div><p class="err" id="lkErr"></p>
    <div class="lkpad" id="lkPad" hidden>${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-act="lkKey" data-k="${n}">${esc(L(['১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'][n - 1], String(n)))}</button>`).join('')}<button type="button" class="fn" data-act="lkKey" data-k="del" aria-label="${esc(L('মুছুন', 'Delete'))}">⌫</button><button type="button" data-act="lkKey" data-k="0">${esc(L('০', '0'))}</button><button type="submit" class="fn go" aria-label="${esc(L('খুলুন', 'Unlock'))}">✓</button></div>
    <button class="btn block" type="submit" id="lkGo">${esc(L('খুলুন', 'Unlock'))}</button></form>
    <button class="link" data-act="lockOut" style="margin-top:16px">${esc(L('লগআউট / ইউজার বদল', 'Log out / Switch user'))}</button></div></div>`;
}
const dots = () => { const i = $('#lkF')?.p, d = $('#lkDots'); if (!i || !d) return; d.innerHTML = i.readOnly ? '<i></i>'.repeat(Math.max(0, i.value.length)) || '<em>' + esc(L('পিন দিন', 'Enter PIN')) + '</em>' : ''; $('#lkGo').hidden = i.readOnly; };
acts.lkKey = el => { const i = $('#lkF').p, k = el.dataset.k; if (k === 'del') i.value = i.value.slice(0, -1); else if (i.value.length < 12) i.value += k; $('#lkErr').textContent = ''; dots(); };
const open = () => { $('#lockRoot')?.remove(); fails = 0; onOpen?.(); };
acts.lockBio = async (el) => { if (!$('#lockRoot')) return; if (await bioAuth()) open(); else if (el?.auto) return; else toast(L('ফিঙ্গারপ্রিন্টে খোলেনি। আবার চাপুন বা পিন দিন', 'Fingerprint failed. Tap again or enter your PIN')); };
submits.unlock = async f => {
  if (await verifyPin(f.p.value)) { if (S.user) noteKind(S.user.id, f.p.value); return open(); }
  $('#lkErr').textContent = ++fails >= 5 ? L('অনেকবার ভুল হয়েছে। একটু অপেক্ষা করুন।', 'Too many tries. Wait a bit.') : L('পিন/পাসওয়ার্ড ঠিক নয়', 'Wrong PIN / password');
  f.p.value = ''; { const d = $('#lkDots'); dots(); d?.classList.remove('shake'); void d?.offsetWidth; d?.classList.add('shake', 'bad'); setTimeout(() => d?.classList.remove('shake', 'bad'), 700); } if (fails >= 5) { f.querySelector('button').disabled = true; setTimeout(() => { f.querySelector('button').disabled = false; fails = 0; }, 30000); }
};
acts.lockOut = async () => { $('#lockRoot')?.remove(); await logout(); };

/* pattern: the same PIN, drawn on a 3×3 grid (dots are the digits 1–9). Works for PINs made of different digits 1–9. */
let pat = null;
const patAt = e => { const el = document.elementFromPoint(e.clientX, e.clientY); return el?.closest?.('#pg > i'); };
addEventListener('pointerdown', e => { const d = e.target.closest?.('#pg'); if (!d) return; pat = []; d.classList.remove('bad'); d.querySelectorAll('i').forEach(i => i.classList.remove('on')); patAdd(e); });
addEventListener('pointermove', e => { if (pat) patAdd(e); });
const patAdd = e => { const i = patAt(e); if (!i || pat.includes(i.dataset.n)) return; pat.push(i.dataset.n); i.classList.add('on'); };
const patEnd = async () => { if (!pat) return; const v = pat.join(''), g = $('#pg'); pat = null; if (v.length < 4) { g?.querySelectorAll('i').forEach(i => i.classList.remove('on')); return; }
  if (await verifyPin(v)) { if (S.user) noteKind(S.user.id, v); return open(); }
  g?.classList.add('bad'); const m = $('#pgM'); if (m) m.textContent = ++fails >= 5 ? L('অনেকবার ভুল হয়েছে। একটু অপেক্ষা করুন।', 'Too many tries. Wait a bit.') : L('ঠিক হয়নি — আবার চেষ্টা করুন', 'Not right — try again'); setTimeout(() => { g?.classList.remove('bad'); g?.querySelectorAll('i').forEach(i => i.classList.remove('on')); }, 700); };
addEventListener('pointerup', patEnd); addEventListener('pointercancel', patEnd);
