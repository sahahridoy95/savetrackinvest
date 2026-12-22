// Landing / login / sign-up / restore / forgot-PIN, first-profile setup.
import { S, signup, login, recoverWithCode, userId, profiles, put, newId, live, saveSettings } from '../store.js';
import { db } from '../db.js';
import { dev } from '../device.js';
import { L, getLang, setLang } from '../i18n.js';
import { esc, secretIssue, validEmail, normDigits, lockWait, lockMiss, lockClear } from '../util.js';
import { $, acts, inputs, submits, icon, LOGO, toast, sheet, closeSheet, fld } from '../ui.js';
import { enterProfile, introOnce } from '../main.js';
import '../demo.js';
import { cloudLogin, claimName } from '../cloud.js';
import { profFields, readProf, avatarHtml } from '../profform.js';

let mode = 'login';
const errText = e => ({
  badpin: L('পিন/পাসওয়ার্ড ঠিক নয়', 'Wrong PIN / password'), nouser: L('এই নামে কোনো ইউজার এই ডিভাইসে নেই। নতুন হলে “নতুন তৈরি” চাপুন, অথবা ব্যাকআপ ফাইল থেকে ফিরিয়ে আনুন।', 'No such user on this device. Create one, or restore from a backup file.'),
  exists: L('এই নামের ইউজার এই ডিভাইসে আগেই আছে। লগইন করুন।', 'This user already exists here. Please log in.'), badfile: L('ফাইলটি ব্যাকআপ ফাইল নয়', 'This is not a backup file'),
  badcode: L('রিকভারি কোড ঠিক নয়', 'Wrong recovery code'), norec: L('এই ইউজারের রিকভারি কোড বানানো ছিল না', 'No recovery code was made for this user'),
}[e?.message] || L('কিছু একটা ভুল হয়েছে', 'Something went wrong'));

export const secretMsg = c => ({ pin6: L('পিন কমপক্ষে ৬ সংখ্যার হতে হবে', 'A PIN needs at least 6 digits'), pw8: L('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে', 'A password needs at least 8 characters'), pwmix: L('পাসওয়ার্ডে অক্ষর, সংখ্যা ও একটি বিশেষ চিহ্ন (যেমন @ # !) থাকতে হবে', 'A password needs a letter, a number and a special character (like @ # !)') }[c] || '');
let authKey = '', introStep = 0;
const seen = () => { try { return localStorage.getItem('sti_intro') === '1'; } catch { return true; } };
const INTRO = () => [['wallet', L('সব সঞ্চয় এক জায়গায়', 'All your savings in one place'), L('FDR, DPS, সঞ্চয়পত্র, শেয়ার, ঋণ · সব হিসাব সাজানো থাকবে।', 'FDR, DPS, savings certificates, shares, loans · all organised.')], ['bell', L('কিস্তি ও মেয়াদ ভুলবেন না', 'Never miss a due date'), L('সময় হলে অ্যাপ নিজেই মনে করিয়ে দেবে।', 'The app reminds you on time.')], ['lock', L('আপনার তথ্য আপনারই', 'Your data stays yours'), L('এনক্রিপ্ট করা, ইন্টারনেট ছাড়াও চলে।', 'Encrypted, and works offline.')]];
acts.introNext = () => { introStep++; if (introStep >= 3) { try { localStorage.setItem('sti_intro', '1'); } catch {} introStep = 0; } show(); };
acts.introSkip = () => { try { localStorage.setItem('sti_intro', '1'); } catch {} introStep = 0; show(); };
/* three two-colour line drawings for the intro: ink + gold, no fills except to hide what is behind */
const ART = {
  wallet: '<rect class="a" x="38" y="26" width="84" height="104" rx="10"/><path class="a" d="M56 56h48M56 74h48M56 92h30"/><g><ellipse class="b f" cx="148" cy="118" rx="28" ry="8"/><path class="b f" d="M120 118v8a28 8 0 0 0 56 0v-8"/><ellipse class="b f" cx="148" cy="102" rx="28" ry="8"/><path class="b f" d="M120 102v8a28 8 0 0 0 56 0v-8"/><ellipse class="b f" cx="148" cy="86" rx="28" ry="8"/></g>',
  bell: '<rect class="a" x="30" y="34" width="116" height="96" rx="12"/><path class="a" d="M30 62h116M60 24v18M116 24v18M54 82h12M82 82h12M110 82h12M54 104h12M82 104h12"/><g><path class="b f" d="M152 38c-14 0-22 10-22 24v14l-8 12h60l-8-12V62c0-14-8-24-22-24z"/><path class="b" d="M145 92a7 7 0 0 0 14 0M152 38v-6"/></g>',
  lock: '<rect class="a f" x="62" y="68" width="76" height="62" rx="12"/><path class="a" d="M76 68V54a24 24 0 0 1 48 0v14"/><circle class="b" cx="100" cy="92" r="7"/><path class="b" d="M100 99v12"/><path class="b" d="M42 40v12M36 46h12M160 98v10M155 103h10"/>',
};
const illus = k => `<svg class="il" viewBox="0 0 200 150" aria-hidden="true">${ART[k] || ART.wallet}</svg>`;
/* password strength: PIN of digits only, or a mixed password; four steps */
function strength(p) {
  if (!p) return [0, ''];
  const digits = /^\d+$/.test(p), mix = /[A-Za-z\u0980-\u09FF]/.test(p) && /\d/.test(p) && /[^A-Za-z0-9\u0980-\u09FF]/.test(p);
  const n = p.length, st = digits ? (n < 6 ? 1 : n < 8 ? 2 : 3) : (n < 8 || !mix ? 1 : n < 12 ? 3 : 4);
  return [st, [L('দুর্বল', 'Weak'), L('মোটামুটি', 'Fair'), L('ভালো', 'Good'), L('শক্ত', 'Strong')][st - 1]];
}
inputs.pwstr = el => { const [n, t] = strength(el.value), m = $('#pwm'); if (!m) return; m.dataset.n = n; $('#pwt').textContent = t; };
export function show() {
  $('#app').innerHTML = '';
  if (!seen()) { const [ic, t, d] = INTRO()[introStep]; $('#authRoot').innerHTML = `<div class="auth page intro"><div class="hero2 tall"><button class="chip langsw" data-act="introSkip">${esc(L('এড়িয়ে যান', 'Skip'))}</button>${illus(ic)}</div><div class="itext"><h1>${esc(t)}</h1><p>${esc(d)}</p></div><div class="dots">${[0, 1, 2].map(i => `<i class="${i === introStep ? 'on' : ''}"></i>`).join('')}</div><button class="btn block" data-act="introNext">${esc(introStep === 2 ? L('শুরু করুন', 'Get started') : L('পরের', 'Next'))}</button></div>`; return; }
  const fresh = authKey !== 'login' + mode; authKey = 'login' + mode;
  const signup_ = mode === 'signup';
  $('#authRoot').innerHTML = `<div class="auth page${fresh ? ' stg' : ''}">
    <div class="hero2"><button class="chip langsw" data-act="authLang">${getLang() === 'bn' ? 'English' : 'বাংলা'}</button>${LOGO(76)}<h1>Save, Track,<br>&amp; Invest</h1><p class="tag">${esc(L('আপনার সঞ্চয় আর বিনিয়োগ, এক জায়গায়', 'Your savings and investments, in one place'))}</p></div>
    <div class="card"><div class="seg" style="margin-bottom:16px"><button data-act="authMode" data-m="login" class="${signup_ ? '' : 'on'}">${esc(L('লগইন', 'Log in'))}</button><button data-act="authMode" data-m="signup" class="${signup_ ? 'on' : ''}">${esc(L('নতুন তৈরি', 'Create'))}</button></div>
      <form data-submit="auth" autocomplete="on">
        ${fld(L('ইউজারনেম', 'Username'), `<input name="u" autocomplete="username" autocapitalize="none" required>`)}
        ${signup_ ? fld(L('ই-মেইল', 'Email'), `<input name="e" type="email" autocomplete="email" autocapitalize="none" required>`, L('ইউজারনেম বা পাসওয়ার্ড ভুলে গেলে এখানে ফেরত আনা যাবে · রিকভারি কোড এনক্রিপ্ট করে সার্ভারে থাকে, ই-মেইলের কোডে ফেরত আসে', 'Used to get back your username or password · the recovery code is kept encrypted on the server and returned by a code sent to this email')) : ''}
        ${fld(L('পিন / পাসওয়ার্ড', 'PIN / password'), `<input name="p" type="password" autocomplete="${signup_ ? 'new-password' : 'current-password'}" ${signup_ ? 'data-input="pwstr" ' : ''}required>`, signup_ ? '' : '')}
        ${signup_ ? `<div class="pwm" id="pwm" data-n="0"><span class="pwb"><i></i><i></i><i></i><i></i></span><small id="pwt"></small></div><p class="mut sm pwh">${esc(L('৬+ সংখ্যার পিন, অথবা ৮+ অক্ষরের পাসওয়ার্ড (অক্ষর, সংখ্যা ও চিহ্ন মিলিয়ে)। এটি দিয়েই আপনার তথ্য তালাবদ্ধ থাকে।', '6+ digit PIN, or 8+ characters mixing letters, numbers and a symbol. It locks your data.'))}</p>` : ''}
        ${signup_ ? fld(L('আবার লিখুন', 'Repeat'), `<input name="p2" type="password" autocomplete="new-password" required>`) : ''}
        <p class="err" id="authErr" role="alert"></p>
        <button class="btn block" type="submit">${esc(signup_ ? L('শুরু করুন', 'Get started') : L('ভেতরে যান', 'Enter'))}</button></form>
      <div class="row2" style="margin-top:14px"><button class="link" data-act="forgot">${esc(L('পিন ভুলে গেছেন?', 'Forgot PIN?'))}</button></div></div>
    <p class="mut sm" style="text-align:center">${icon('lock', '')} ${esc(L('আপনার তথ্য আগে ডিভাইসে এনক্রিপ্ট হয়, তারপরই ক্লাউড ব্যাকআপে যায়। পিন ছাড়া কেউ পড়তে পারে না।', 'Your data is encrypted on this device before any cloud backup. Nobody can read it without your PIN.'))}</p></div>`;
}
acts.authLang = () => { const l = getLang() === 'bn' ? 'en' : 'bn'; dev.set({ lang: l }); setLang(l); show(); };
acts.authMode = el => { mode = el.dataset.m; show(); };

submits.auth = async f => {
  const err = m => { $('#authErr').textContent = m; };
  const u = f.u.value.trim(), p = f.p.value; err('');
  { const w = lockWait(); if (w) return err(L(`অনেকবার ভুল হয়েছে। ${w} সেকেন্ড পরে চেষ্টা করুন`, `Too many wrong tries. Try again in ${w}s`)); }
  if (u.length < 3) return err(L('ইউজারনেম কমপক্ষে ৩ অক্ষরের হতে হবে', 'Username needs 3+ characters'));
  if (p.length < 4) return err(L('পিন কমপক্ষে ৪ অক্ষরের হতে হবে', 'PIN needs 4+ characters'));
  const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
  try {
    if (mode === 'signup') {
      if (!validEmail(f.e.value)) { err(L('সঠিক ই-মেইল দিন', 'Enter a valid email')); return; }
      const bad = secretIssue(p); if (bad) { err(secretMsg(bad)); return; }
      if (p !== f.p2.value) { err(L('দুটি পিন মেলেনি', 'The two PINs differ')); return; }
      if ((await claimName(u, p)) === 'taken') { err(L('এই ইউজারনেম আগেই কেউ নিয়েছে · অন্য একটি বেছে নিন', 'This username is already taken · choose another')); return; }
      const code = await signup(u, p), em = f.e.value.trim().toLowerCase(); saveSettings({ email: em }); import('../cloud.js').then(m => m.escrowCode(p, em, code)); setTimeout(() => showCode(code), 500);
    } else { try { await login(u, p); } catch (e) { if (e.message !== 'nouser') throw e; await cloudLogin(u, p); } lockClear(); }
  } catch (e) { if (e.message === 'badpin') lockMiss(); err(errText(e)); }
  finally { btn.disabled = false; }
};

export function showCode(code) {
  sheet(`<h3>${esc(L('রিকভারি কোড', 'Recovery code'))}</h3><p class="mut sm">${esc(L('পিন ভুলে গেলে এই কোড দিয়ে তথ্য ফেরত পাবেন। কাগজে লিখে বা ছবি তুলে নিরাপদে রাখুন। এটি আর দেখানো হবে না।', 'If you forget the PIN, this code gets your data back. Write it down; it will not be shown again.'))}</p>
    <div class="card" style="text-align:center;margin:14px 0"><b dir="ltr" style="font-size:1.05rem;letter-spacing:.08em;word-break:break-all">${esc(code)}</b></div>
    <div class="row2"><button class="btn soft" data-act="copyCode" data-c="${esc(code)}">${icon('copy')} ${esc(L('কপি', 'Copy'))}</button><button class="btn" data-act="closeSheet">${esc(L('লিখে রেখেছি', 'I saved it'))}</button></div>`);
}
acts.copyCode = async el => { try { await navigator.clipboard.writeText(el.dataset.c); toast(L('কপি হয়েছে', 'Copied')); } catch { toast(L('কপি করা গেল না', 'Could not copy')); } };

acts.forgot = async () => forgotSheet(null, false);

function forgotSheet(env, asNew) {
  sheet(`<button class="btn soft block" type="button" data-act="forgotMail" style="margin-bottom:12px">${icon('mail')} ${esc(L('ই-মেইলে কোড পাঠান (সহজ)', 'Email me a code (easiest)'))}</button><form data-submit="forgotGo"><h3>${esc(L('পিন ফিরিয়ে আনুন', 'Reset PIN'))}</h3>
    ${env ? '' : fld(L('ইউজারনেম', 'Username'), '<input name="u" autocapitalize="none" required>')}
    ${fld(L('রিকভারি কোড', 'Recovery code'), '<input name="c" autocapitalize="characters" dir="ltr" required>')}
    ${fld(L('নতুন পিন', 'New PIN'), '<input name="n" type="password" autocomplete="new-password" required>')}<p class="err" id="sErr"></p>
    <input type="hidden" name="as" value="${asNew ? 1 : 0}"><button class="btn block" type="submit">${esc(L('নতুন পিন দিন', 'Set new PIN'))}</button></form>`);
  forgotSheet.env = env;
}
submits.forgotGo = async f => {
  const err = m => { $('#sErr').textContent = m; };
  { const bad = secretIssue(f.n.value); if (bad) return err(secretMsg(bad)); }
  try {
    let env = forgotSheet.env;
    if (!env) { env = await db.get('users', userId(f.u.value)); if (!env) throw new Error('nouser'); }
    const { code } = await recoverWithCode(env, f.c.value, f.n.value, { asNew: f.as.value === '1' });
    closeSheet(); setTimeout(() => showCode(code), 400);
  } catch (e) { err(errText(e)); }
};

/* ----- who is this for? (first run, or no remembered profile) ----- */
export function createProfile(name, extra = {}) {
  const rec = put('profiles', { id: newId(), c: Date.now(), name: name.trim(), lang: getLang(), theme: 'sapphire', mode: 'light', hasTin: true, ...extra });
  return rec;
}
export function pickProfile() {
  $('#app').innerHTML = '';
  const list = profiles();
  $('#authRoot').innerHTML = `<div class="auth page stg"><div class="hero2">${LOGO(72)}<h1>${esc(list.length ? L('কার হিসাব দেখবেন?', 'Whose accounts?') : L('স্বাগতম! আপনার নাম কী?', 'Welcome! What is your name?'))}</h1>
    <p class="tag">${esc(list.length ? '' : L('হিসাবের মালিকের নাম লিখুন · পরে আরেকজনের (যেমন স্ত্রী) আলাদা প্রোফাইল যোগ করা যাবে।', 'Add the account holder. You can add more people later.'))}</p></div>
    ${list.length ? `<div class="stg ucards">${list.map(p => `<button class="acc" data-act="enterProf" data-id="${esc(p.id)}" style="--tc:var(--ac)"><div class="hd">${avatarHtml(p, 'avatar', 'box-shadow:none')}<div class="nm"><b>${esc(p.name)}</b><small>${esc(L(`${live('accounts').filter(a => a.profileId === p.id && a.status !== 'closed').length}টি হিসাব`, `${live('accounts').filter(a => a.profileId === p.id && a.status !== 'closed').length} accounts`))}</small></div></div></button>`).join('')}</div>` : ''}
    <form class="card" data-submit="firstProf" novalidate>${fld(list.length ? L('নতুন প্রোফাইল', 'New profile') : L('নাম', 'Name'), `<input name="n" value="${esc(list.length ? '' : S.user.name)}" required autocomplete="off">`)}${profFields()}<p class="err" id="pfErr"></p>
      <button class="btn block" type="submit">${esc(L('এগিয়ে যান', 'Continue'))}</button></form></div>`;
}
acts.enterProf = el => enterProfile(el.dataset.id);
submits.firstProf = f => { const n = f.n.value.trim(); if (!n) return; const x = readProf(f); if (x.err) { const e = document.getElementById('pfErr'); if (e) e.textContent = x.err; return; } const p = createProfile(n, { sex: x.sex, dob: x.dob, pen: x.pen, photo: x.photo }); enterProfile(p.id); setTimeout(() => introOnce(), 900); };


/* ----- forgot password: a one-time code goes to the email given at sign-up; then a new password is set ----- */
const mailErr = e => ({ mail_not_configured: L('ই-মেইল পাঠানোর সেবা এখনো চালু হয়নি।', 'Email sending is not switched on yet.'), too_many: L('অনেকবার চেষ্টা হয়েছে, এক ঘণ্টা পরে আবার দিন।', 'Too many tries · wait an hour.'), bad_code: L('কোড ঠিক নয় বা সময় শেষ।', 'Wrong or expired code.') }[e] || L('এখন করা গেল না · ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'Could not do it now · check the internet and retry.'));
acts.forgotMail = () => {
  sheet(`<form data-submit="fmStart"><h3>${esc(L('ই-মেইলে কোড', 'Code by email'))}</h3><p class="mut sm">${esc(L('সাইন-আপের সময় যে ই-মেইল দিয়েছিলেন, সেটাই লিখুন।', 'Use the email you gave when signing up.'))}</p>${fld(L('ইউজারনেম', 'Username'), '<input name="u" autocapitalize="none" required>')}${fld(L('ই-মেইল', 'Email'), '<input name="e" type="email" autocapitalize="none" required>')}<p class="err" id="sErr"></p><button class="btn block" type="submit">${esc(L('কোড পাঠান', 'Send code'))}</button></form>`);
};
submits.fmStart = async f => {
  const err = m => { $('#sErr').textContent = m; }, u = f.u.value.trim(), e = f.e.value.trim().toLowerCase(); if (!validEmail(e)) return err(L('সঠিক ই-মেইল দিন', 'Enter a valid email'));
  err(L('পাঠাচ্ছি…', 'Sending…')); const { recoveryCall } = await import('../cloud.js'); const r = await recoveryCall({ action: 'start', user: u, email: e });
  if (!r.ok) return err(mailErr(r.error));
  acts.forgotMail.st = { u, e };
  sheet(`<form data-submit="fmFinish"><h3>${esc(L('কোড ও নতুন পাসওয়ার্ড', 'Code and new password'))}</h3><p class="mut sm">${esc(L('ইউজারনেম ও ই-মেইল মিললে ১৫ মিনিটের একটি ৮-সংখ্যার কোড গেছে। না এলে স্প্যাম দেখুন।', 'If the username and email match, an 8-digit code (valid 15 min) was sent. Check spam too.'))}</p>${fld(L('৮-সংখ্যার কোড', '8-digit code'), '<input name="o" inputmode="numeric" maxlength="8" required>')}${fld(L('নতুন পাসওয়ার্ড / পিন', 'New password / PIN'), '<input name="n" type="password" autocomplete="new-password" required>')}<p class="err" id="sErr"></p><button class="btn block" type="submit">${esc(L('নতুন পাসওয়ার্ড দিন', 'Set new password'))}</button></form>`);
};
submits.fmFinish = async f => {
  const err = m => { $('#sErr').textContent = m; }, { u, e } = acts.forgotMail.st || {}, bad = secretIssue(f.n.value); if (bad) return err(secretMsg(bad));
  err(L('যাচাই করছি…', 'Checking…'));
  try {
    const m = await import('../cloud.js'), newAuth = await m.authKeyFor(u, f.n.value), r = await m.recoveryCall({ action: 'finish', user: u, otp: normDigits(f.o.value), newAuth });
    if (!r.ok) return err(mailErr(r.error)); if (!r.env?.rec) return err(L('এই ইউজারের তথ্য সার্ভারে পাওয়া যায়নি।', 'No saved copy found on the server.'));
    const have = await db.get('users', userId(u)), { code } = await recoverWithCode(r.env, r.code, f.n.value, { asNew: !have ? true : false });
    saveSettings({ email: e }); closeSheet(); setTimeout(() => showCode(code), 400);
  } catch { err(L('কোড দিয়ে খোলা গেল না · কোড ঠিক আছে তো?', 'Could not open with that code.')); }
};
