// Landing / login / sign-up / restore / forgot-PIN, first-profile setup.
import { S, signup, login, restoreAsNewUser, recoverWithCode, userId, profiles, put, newId, setUi, live } from '../store.js';
import { db } from '../db.js';
import { parseBackup } from '../backup.js';
import { dev } from '../device.js';
import { L, getLang, setLang } from '../i18n.js';
import { esc } from '../util.js';
import { $, acts, submits, changes, icon, LOGO, toast, sheet, closeSheet, fld } from '../ui.js';
import { applyLook, enterProfile, afterLogin, introOnce } from '../main.js';
import { addDemo } from '../demo.js';
import { profFields, readProf } from '../profform.js';

let mode = 'login', fails = 0, blockUntil = 0, pending = null;
const errText = e => ({
  badpin: L('পিন/পাসওয়ার্ড ঠিক নয়', 'Wrong PIN / password'), nouser: L('এই নামে কোনো ইউজার এই ডিভাইসে নেই। নতুন হলে “নতুন তৈরি” চাপুন, অথবা ব্যাকআপ ফাইল থেকে ফিরিয়ে আনুন।', 'No such user on this device. Create one, or restore from a backup file.'),
  exists: L('এই নামের ইউজার এই ডিভাইসে আগেই আছে। লগইন করুন।', 'This user already exists here. Please log in.'), badfile: L('ফাইলটি ব্যাকআপ ফাইল নয়', 'This is not a backup file'),
  badcode: L('রিকভারি কোড ঠিক নয়', 'Wrong recovery code'), norec: L('এই ইউজারের রিকভারি কোড বানানো ছিল না', 'No recovery code was made for this user'),
}[e?.message] || L('কিছু একটা ভুল হয়েছে', 'Something went wrong'));

let authKey = '';
export function show() {
  $('#app').innerHTML = '';
  const fresh = authKey !== 'login' + mode; authKey = 'login' + mode;
  const signup_ = mode === 'signup';
  $('#authRoot').innerHTML = `<div class="auth page${fresh ? ' stg' : ''}">
    <button class="chip langsw" data-act="authLang">${getLang() === 'bn' ? 'English' : 'বাংলা'}</button>
    <div class="hero2">${LOGO(84)}<h1>Save, Track,<br>&amp; Invest</h1><p class="tag">${esc(L('আপনার সঞ্চয় আর বিনিয়োগ, এক জায়গায়', 'Your savings and investments, in one place'))}</p></div>
    <div class="card"><div class="seg" style="margin-bottom:16px"><button data-act="authMode" data-m="login" class="${signup_ ? '' : 'on'}">${esc(L('লগইন', 'Log in'))}</button><button data-act="authMode" data-m="signup" class="${signup_ ? 'on' : ''}">${esc(L('নতুন তৈরি', 'Create'))}</button></div>
      <form data-submit="auth" autocomplete="on">
        ${fld(L('ইউজারনেম', 'Username'), `<input name="u" autocomplete="username" autocapitalize="none" required>`)}
        ${fld(L('পিন / পাসওয়ার্ড', 'PIN / password'), `<input name="p" type="password" autocomplete="${signup_ ? 'new-password' : 'current-password'}" required>`, signup_ ? L('কমপক্ষে ৪ অক্ষর। এটি ভুলবেন না — আপনার তথ্য এই পিন দিয়েই তালাবদ্ধ থাকে।', 'At least 4 characters. Your data is locked with it.') : '')}
        ${signup_ ? fld(L('আবার লিখুন', 'Repeat'), `<input name="p2" type="password" autocomplete="new-password" required>`) : ''}
        <p class="err" id="authErr" role="alert"></p>
        <button class="btn block" type="submit">${esc(signup_ ? L('শুরু করুন', 'Get started') : L('ভেতরে যান', 'Enter'))}</button></form>
      <div class="row2" style="margin-top:14px"><button class="link" data-act="forgot">${esc(L('পিন ভুলে গেছেন?', 'Forgot PIN?'))}</button><button class="link" data-act="pickBk">${esc(L('ব্যাকআপ থেকে ফেরান', 'Restore backup'))}</button></div>
      <input type="file" id="bkFile" accept=".bdbackup,.json,application/json" hidden data-change="bkFile"></div>
    <p class="mut sm" style="text-align:center">${icon('lock', '')} ${esc(L('আপনার তথ্য এই ডিভাইসেই এনক্রিপ্ট করা থাকে। কোথাও যায় না।', 'Your data stays encrypted on this device.'))}</p></div>`;
}
acts.authLang = () => { const l = getLang() === 'bn' ? 'en' : 'bn'; dev.set({ lang: l }); setLang(l); show(); };
acts.authMode = el => { mode = el.dataset.m; show(); };
acts.pickBk = () => $('#bkFile').click();

submits.auth = async f => {
  const err = m => { $('#authErr').textContent = m; };
  const u = f.u.value.trim(), p = f.p.value; err('');
  if (Date.now() < blockUntil) return err(L(`অনেকবার ভুল হয়েছে। ${Math.ceil((blockUntil - Date.now()) / 1000)} সেকেন্ড পরে চেষ্টা করুন`, `Too many wrong tries. Try again in ${Math.ceil((blockUntil - Date.now()) / 1000)} seconds`));
  if (u.length < 3) return err(L('ইউজারনেম কমপক্ষে ৩ অক্ষরের হতে হবে', 'Username needs 3+ characters'));
  if (p.length < 4) return err(L('পিন কমপক্ষে ৪ অক্ষরের হতে হবে', 'PIN needs 4+ characters'));
  const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
  try {
    if (mode === 'signup') {
      if (p !== f.p2.value) { err(L('দুটি পিন মেলেনি', 'The two PINs differ')); return; }
      const code = await signup(u, p); setTimeout(() => showCode(code), 500);
    } else await login(u, p);
  } catch (e) { if (e.message === 'badpin' && ++fails >= 5) { blockUntil = Date.now() + 30000; fails = 0; } err(errText(e)); }
  finally { btn.disabled = false; }
};

export function showCode(code) {
  sheet(`<h3>${esc(L('রিকভারি কোড', 'Recovery code'))}</h3><p class="mut sm">${esc(L('পিন ভুলে গেলে এই কোড দিয়ে তথ্য ফেরত পাবেন। কাগজে লিখে বা ছবি তুলে নিরাপদে রাখুন। এটি আর দেখানো হবে না।', 'If you forget the PIN, this code gets your data back. Write it down; it will not be shown again.'))}</p>
    <div class="card" style="text-align:center;margin:14px 0"><b dir="ltr" style="font-size:1.05rem;letter-spacing:.08em;word-break:break-all">${esc(code)}</b></div>
    <div class="row2"><button class="btn soft" data-act="copyCode" data-c="${esc(code)}">${icon('copy')} ${esc(L('কপি', 'Copy'))}</button><button class="btn" data-act="closeSheet">${esc(L('লিখে রেখেছি', 'I saved it'))}</button></div>`);
}
acts.copyCode = async el => { try { await navigator.clipboard.writeText(el.dataset.c); toast(L('কপি হয়েছে', 'Copied')); } catch { toast(L('কপি করা গেল না', 'Could not copy')); } };

/* ----- restore from a backup file (works with every earlier version's backup) ----- */
changes.bkFile = async el => {
  const file = el.files[0]; el.value = ''; if (!file) return;
  try { pending = await parseBackup(file); } catch (e) { return toast(errText(e)); }
  sheet(`<form data-submit="restorePin"><h3>${esc(L('ব্যাকআপ ফেরান', 'Restore backup'))}</h3><p class="mut">${esc(L('ইউজার: ', 'User: '))}<b>${esc(pending.user)}</b><br>${esc(L('ব্যাকআপ নেওয়ার সময়কার পিন দিন।', 'Enter the PIN from when the backup was made.'))}</p>
    ${fld(L('পিন / পাসওয়ার্ড', 'PIN / password'), '<input name="p" type="password" autocomplete="current-password" required>')}<p class="err" id="sErr"></p>
    <button type="button" class="link" data-act="restoreForgot">${esc(L('পিন ভুলে গেছি (রিকভারি কোড আছে)', 'Forgot PIN (I have the code)'))}</button>
    <button class="btn block" type="submit" style="margin-top:10px">${esc(L('ফেরান', 'Restore'))}</button></form>`);
};
submits.restorePin = async f => { try { await restoreAsNewUser(pending, f.p.value); pending = null; closeSheet(); toast(L('তথ্য ফিরে এসেছে ✓', 'Data restored ✓')); } catch (e) { $('#sErr').textContent = errText(e); } };
acts.restoreForgot = () => { closeSheet(); forgotSheet(pending, true); };
acts.forgot = async () => forgotSheet(null, false);

function forgotSheet(env, asNew) {
  sheet(`<form data-submit="forgotGo"><h3>${esc(L('পিন ফিরিয়ে আনুন', 'Reset PIN'))}</h3>
    ${env ? '' : fld(L('ইউজারনেম', 'Username'), '<input name="u" autocapitalize="none" required>')}
    ${fld(L('রিকভারি কোড', 'Recovery code'), '<input name="c" autocapitalize="characters" dir="ltr" required>')}
    ${fld(L('নতুন পিন', 'New PIN'), '<input name="n" type="password" autocomplete="new-password" required>')}<p class="err" id="sErr"></p>
    <input type="hidden" name="as" value="${asNew ? 1 : 0}"><button class="btn block" type="submit">${esc(L('নতুন পিন দিন', 'Set new PIN'))}</button></form>`);
  forgotSheet.env = env;
}
submits.forgotGo = async f => {
  const err = m => { $('#sErr').textContent = m; };
  if (f.n.value.length < 4) return err(L('পিন কমপক্ষে ৪ অক্ষর', 'PIN needs 4+ characters'));
  try {
    let env = forgotSheet.env;
    if (!env) { env = await db.get('users', userId(f.u.value)); if (!env) throw new Error('nouser'); }
    const { code } = await recoverWithCode(env, f.c.value, f.n.value, { asNew: f.as.value === '1' });
    closeSheet(); setTimeout(() => showCode(code), 400);
  } catch (e) { err(errText(e)); }
};

/* ----- who is this for? (first run, or no remembered profile) ----- */
export function createProfile(name, extra = {}) {
  const rec = put('profiles', { id: newId(), c: Date.now(), name: name.trim(), lang: getLang(), theme: 'gold', mode: 'dark', hasTin: true, ...extra });
  return rec;
}
export function pickProfile() {
  $('#app').innerHTML = '';
  const list = profiles();
  $('#authRoot').innerHTML = `<div class="auth page stg"><div class="hero2">${LOGO(72)}<h1>${esc(list.length ? L('কার হিসাব দেখবেন?', 'Whose accounts?') : L('স্বাগতম! আপনার নাম কী?', 'Welcome! What is your name?'))}</h1>
    <p class="tag">${esc(list.length ? '' : L('হিসাবের মালিকের নাম লিখুন — পরে আরেকজনের (যেমন স্ত্রী) আলাদা প্রোফাইল যোগ করা যাবে।', 'Add the account holder. You can add more people later.'))}</p></div>
    ${list.length ? `<div class="stg">${list.map(p => `<button class="acc" data-act="enterProf" data-id="${esc(p.id)}" style="--tc:var(--ac)"><div class="hd"><span class="avatar" style="box-shadow:none">${esc([...p.name][0] || '?')}</span><div class="nm"><b>${esc(p.name)}</b><small>${esc(L(`${live('accounts').filter(a => a.profileId === p.id && a.status !== 'closed').length}টি হিসাব`, `${live('accounts').filter(a => a.profileId === p.id && a.status !== 'closed').length} accounts`))}</small></div></div></button>`).join('')}</div>` : ''}
    <form class="card" data-submit="firstProf" novalidate>${fld(list.length ? L('নতুন প্রোফাইল', 'New profile') : L('নাম', 'Name'), `<input name="n" value="${esc(list.length ? '' : S.user.name)}" required autocomplete="off">`)}${profFields()}<p class="err" id="pfErr"></p>
      <button class="btn block" type="submit">${esc(L('এগিয়ে যান', 'Continue'))}</button></form></div>`;
}
acts.enterProf = el => enterProfile(el.dataset.id);
submits.firstProf = f => { const n = f.n.value.trim(); if (!n) return; const x = readProf(f); if (x.err) { const e = document.getElementById('pfErr'); if (e) e.textContent = x.err; return; } const p = createProfile(n, { sex: x.sex, dob: x.dob, pen: x.pen }); enterProfile(p.id); setTimeout(() => introOnce(), 900); };
