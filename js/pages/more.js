// Menu and the pages behind it: archive, backup & security, settings, profiles, about, records.
import { brandOf } from '../brand.js';
import { S, ui, put, remove, profiles, profileById, live, settings, saveSettings, changePin, makeRecovery, hasRecovery, logout, forgetDevice, mergeBackup, newId } from '../store.js';
import { mascot } from '../mascot.js';
import { exportBackup, shareBackup, parseBackup, backupAgeDays, dirSupported, rp, dirLink, dirResume, dirUnlink, dirReadLatest, dirWrite, dirInit } from '../backup.js';
import { dev } from '../device.js';
import { setHolidays } from '../holidays.js';
import { APP_VERSION } from '../config.js';

import { L, getLang, setLang, fmtNum, fmtDate, localDigits, fmtMoney } from '../i18n.js';
import { esc, todayISO } from '../util.js';
import { $, acts, submits, changes, icon, LOGO, fld, kv, sheet, closeSheet, confirmSheet, toast } from '../ui.js';
import { closedRows, profile, hiddenCount, rows } from '../data.js';
import { card } from './accounts.js';
import { go, rerender, applyLook, enterProfile, lockNow } from '../main.js';
import { bioSupported, bioEnroll, bioAuth, bioOn } from './lock.js';
import { createProfile, showCode } from './auth.js';
import { profFields, readProf } from '../profform.js';
import { shareHtml, drawQr } from './extras.js';
import * as TaxP from './tax.js';
import { printDoc } from '../printdoc.js';
import { allPaper } from '../paper.js';
import { importCard } from '../csvimport.js';
import { installCard } from '../extras2.js';
import * as NomP from './nominee.js';
import { addDemo, demoCount, removeDemo } from '../demo.js';

/* ---------------- Menu ---------------- */
const TILES = [
  ['records', 'receipt', '#e8590c', ['রেকর্ড ও স্টেটমেন্ট', 'Records & statements'], ['আর্থিক তথ্যপত্র ও কর-বছর', 'Financial & tax record']],
  ['need', 'coin', '#d9480f', ['টাকা লাগবে?', 'Need money?'], ['কোনটা ভাঙলে কম ক্ষতি', 'What to use first']],
  ['backup', 'lock', '#1c7ed6', ['ব্যাকআপ ও নিরাপত্তা', 'Backup & security'], ['ডেটা নিরাপদ, পিন, আঙুলের ছাপ', 'Data, PIN, fingerprint']],
  ['settings', 'sliders', '#f08c00', ['সেটিংস', 'Settings'], ['ভাষা, রং, কর-বছর', 'Language, colour, tax year']],
];
export const Menu = { html() {
  const age = backupAgeDays(), badge = age === null || age > 14 ? '!' : '', tiles = TILES;
  return { title: '', body: `<div class="menu">${tiles.map(([to, ic, col, t, s]) => `<button class="mt" data-act="go" data-to="${to}"><span class="tic" style="--c:${col}">${icon(ic)}</span><b>${esc(L(...t))}</b><small>${esc(L(...s))}</small>${to === 'backup' && badge ? `<span class="nb">!</span>` : ''}</button>`).join('')}</div>` };
} };

/* ---------------- Archive ---------------- */
export const Archive = { html() {
  const list = closedRows();
  return { title: L('আর্কাইভ', 'Archive'), body: `<div class="seg" style="margin-bottom:12px"><button class="" data-act="go" data-to="accounts">${esc(L('চালু হিসাব', 'Active'))}</button><button class="on" data-act="go" data-to="archive">${esc(L('বন্ধ হওয়া', 'Closed'))}</button></div>` + (list.length ? list.map(card).join('') : `<div class="card empty">${mascot('sleep', 104)}<h3>${esc(L('আর্কাইভ খালি', 'Archive is empty'))}</h3><p class="mut">${esc(L('বন্ধ করা হিসাব এখানে জমা হবে।', 'Closed accounts will appear here.'))}</p></div>`) };
} };

/* ---------------- Backup ---------------- */
export const Backup = { html() {
  snapList().then(l => { const e = document.getElementById('snaps'); if (e) e.innerHTML = snapHtml(l); });
  const age = backupAgeDays(), last = dev.get().lastBackup;
  return { title: L('ব্যাকআপ', 'Backup'), body: `<div class="card"><div class="row"><span class="tic" style="width:46px;height:46px;border-radius:15px;--c:${age === null || age > 14 ? 'var(--bad)' : 'var(--ok)'};color:#fff;display:grid;place-items:center">${icon('shield')}</span><div><b>${esc(last ? L('শেষ ব্যাকআপ: ', 'Last backup: ') + fmtDate(new Date(last).toISOString().slice(0, 10)) : L('এখনো ব্যাকআপ নেওয়া হয়নি', 'No backup yet'))}</b><div class="mut sm">${esc(L('ফোন হারালে বা বদলালে এই ফাইল দিয়ে সব ফিরে পাবেন।', 'Lets you recover everything on a new phone.'))}</div></div></div></div>
    <div class="row2"><button class="btn" data-act="bkSave">${icon('download')} ${esc(L('ফাইল নামান', 'Download'))}</button><button class="btn soft" data-act="bkShare">${icon('share')} ${esc(L('পাঠান', 'Send'))}</button></div>
    ${/iphone|ipad/i.test(navigator.userAgent) && !navigator.standalone ? `<div class="card flat"><p class="mut sm">${esc(L('আইফোনে: সাফারি থেকে “Add to Home Screen” না করলে ৭ দিন না খুললে তথ্য মুছে যেতে পারে। হোম স্ক্রিনে যোগ করুন ও ব্যাকআপ রাখুন।', 'iPhone: unless added to the Home Screen, Safari may clear data after 7 days of not opening it. Add it and keep a backup.'))}</p></div>` : ''}
    ${folderCard()}
    <div class="sec"><h3>${esc(L('রিস্টোর পয়েন্ট', 'Restore points'))}</h3></div><div class="card" id="snaps"><p class="mut sm">…</p></div>
    <div class="sec"><h3>${esc(L('অন্য ডিভাইসের ব্যাকআপ মেলান', 'Merge another backup'))}</h3></div><div class="card"><p class="mut sm" style="margin-bottom:12px">${esc(L('একই ইউজারের আরেকটি ব্যাকআপ ফাইল থেকে নতুন তথ্য এখানে যোগ হবে।', 'Adds newer data from a backup of the same user.'))}</p><button class="btn soft block" data-act="bkMergePick">${icon('upload')} ${esc(L('ফাইল বাছুন', 'Choose file'))}</button><input type="file" id="bkMerge" accept=".bdbackup,.json,application/json" hidden data-change="bkMerge"></div>
    <div class="sec"><h3>${esc(L('নতুন ফোনে নেওয়ার নিয়ম', 'Moving to a new phone'))}</h3></div><div class="card flat"><ol class="mut sm" style="margin:0;padding-left:20px;line-height:1.9"><li>${esc(L('এখানে “ফাইল নামান” চাপুন', 'Tap “Download” here'))}</li><li>${esc(L('ফাইলটি নতুন ফোনে পাঠান (WhatsApp, ইমেইল, Drive)', 'Send the file to the new phone'))}</li><li>${esc(L('নতুন ফোনে অ্যাপ খুলে “ব্যাকআপ থেকে ফেরান” চাপুন', 'Open the app there and tap “Restore backup”'))}</li></ol></div>` };
} };
acts.bkSave = async () => { await exportBackup(); toast(L('ফাইল নামানো হয়েছে ✓', 'Backup saved ✓')); rerender(); };
acts.bkShare = async () => { const r = await shareBackup(); if (r !== 'cancelled') toast(r === 'shared' ? L('পাঠানো হয়েছে ✓', 'Sent ✓') : L('ফাইল নামানো হয়েছে ✓', 'Saved ✓')); rerender(); };
acts.bkMergePick = () => $('#bkMerge').click();
let mergeEnv = null;
changes.bkMerge = async el => {
  const f = el.files[0]; el.value = ''; if (!f) return;
  try { mergeEnv = await parseBackup(f); } catch { return toast(L('ফাইলটি ব্যাকআপ ফাইল নয়', 'Not a backup file')); }
  sheet(`<form data-submit="mergeGo"><h3>${esc(L('ব্যাকআপ মেলান', 'Merge backup'))}</h3>${fld(L('ব্যাকআপের পিন', 'PIN of that backup'), '<input name="p" type="password" required>')}<p class="err" id="sErr"></p><button class="btn block" type="submit">${esc(L('মেলান', 'Merge'))}</button></form>`);
};
submits.mergeGo = async f => { try { await mergeBackup(mergeEnv, f.p.value); closeSheet(); toast(L('মেলানো হয়েছে ✓', 'Merged ✓')); rerender(); } catch (e) { $('#sErr').textContent = e.message === 'otheruser' ? L('এটি অন্য ইউজারের ব্যাকআপ', 'This belongs to another user') : e.message === 'badpin' ? L('পিন ঠিক নয়', 'Wrong PIN') : L('মেলানো যায়নি', 'Could not merge'); } };

/* ---------------- Security ---------------- */
let bioCan = false;
export const Security = { html() {
  const on = bioOn(), m = Number(dev.get().lockMinutes) || 0;
  bioSupported().then(v => { bioCan = v; const b = $('#bioRow'); if (b) b.hidden = !v; });
  return { title: L('নিরাপত্তা', 'Security'), body: `<div class="card">
    <div class="set" id="bioRow" hidden><div><b>${esc(L('ফিঙ্গারপ্রিন্ট / ফেস দিয়ে খোলা', 'Fingerprint / Face unlock'))}</b><small>${esc(L('পিন সবসময় বিকল্প থাকবে', 'PIN always works too'))}</small></div><button class="sw ${on ? 'on' : ''}" data-act="bioToggle" aria-label="bio"></button></div>
    <div class="set"><div><b>${esc(L('স্বয়ংক্রিয় তালা', 'Auto-lock'))}</b><small>${esc(L('না ব্যবহারে এত পরে তালা পড়বে', 'Locks after being idle'))}</small></div><select data-change="lockMin" style="width:auto">${[[0, L('বন্ধ', 'Off')], [1, L('১ মিনিট', '1 min')], [5, L('৫ মিনিট', '5 min')], [15, L('১৫ মিনিট', '15 min')]].map(([v, t]) => `<option value="${v}" ${m === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
    <div class="set"><div><b>${esc(L('রিকভারি কোড', 'Recovery code'))}</b><small>${esc(hasRecovery() ? L('বানানো আছে', 'Made') : L('বানানো হয়নি — পিন ভুললে ডেটা ফেরত পাবেন না', 'Not made — you could lose data if you forget the PIN'))}</small></div><button class="btn xs soft" data-act="recMake">${esc(hasRecovery() ? L('নতুন', 'Renew') : L('বানান', 'Make'))}</button></div>
    <div class="set"><div><b>${esc(L('পিন বদলান', 'Change PIN'))}</b></div><button class="btn xs soft" data-act="pinChange">${icon('key')}</button></div>
    <div class="set"><div><b>${esc(L('সব হিসাব মুছুন', 'Delete all accounts'))}</b><small>${esc(L('আগে রিস্টোর পয়েন্ট রাখা হয়', 'A restore point is kept first'))}</small></div><button class="btn xs soft" style="color:var(--bad)" data-act="deleteAll">${icon('trash')}</button></div></div>
    <div class="row2"><button class="btn soft" data-act="lockNow">${icon('lock')} ${esc(L('এখনই তালা', 'Lock now'))}</button><button class="btn soft" data-act="doLogout">${icon('out')} ${esc(L('লগআউট', 'Log out'))}</button></div>`, after: () => bioSupported().then(v => { const b = $('#bioRow'); if (b) b.hidden = !v; }) };
} };
acts.bioToggle = async el => {
  if (bioOn()) { dev.set({ bio: '', bioUser: '' }); saveSettings({ bio: false }); toast(L('বন্ধ হয়েছে', 'Off')); return rerender(); }
  try { await bioEnroll(); if (!await bioAuth()) { dev.set({ bio: '', bioUser: '' }); toast(L('চালু করা গেল না। ফোনে স্ক্রিন-লক ও ফিঙ্গারপ্রিন্ট সেট আছে কিনা দেখুন', 'Could not enable. Check your phone has a screen lock and fingerprint set.')); } else toast(L('চালু হয়েছে ✓', 'Enabled ✓')); }
  catch { dev.set({ bio: '', bioUser: '' }); toast(L('চালু করা গেল না। ফোনে স্ক্রিন-লক ও ফিঙ্গারপ্রিন্ট সেট আছে কিনা দেখুন', 'Could not enable. Check your phone has a screen lock and fingerprint set.')); }
  closeSheet(); rerender();
};
changes.lockMin = el => { dev.set({ lockMinutes: Number(el.value) }); toast(L('সংরক্ষিত ✓', 'Saved ✓')); };
acts.recMake = () => sheet(`<form data-submit="recGo"><h3>${esc(L('রিকভারি কোড বানান', 'Make recovery code'))}</h3>${fld(L('এখনকার পিন', 'Current PIN'), '<input name="p" type="password" required>')}<p class="err" id="sErr"></p><button class="btn block" type="submit">${esc(L('বানান', 'Make'))}</button></form>`);
submits.recGo = async f => { try { const c = await makeRecovery(f.p.value); closeSheet(); setTimeout(() => showCode(c), 300); } catch { $('#sErr').textContent = L('পিন ঠিক নয়', 'Wrong PIN'); } };
acts.pinChange = () => sheet(`<form data-submit="pinGo"><h3>${esc(L('পিন বদলান', 'Change PIN'))}</h3>${fld(L('এখনকার পিন', 'Current PIN'), '<input name="o" type="password" required>')}${fld(L('নতুন পিন', 'New PIN'), '<input name="n" type="password" autocomplete="new-password" required>')}<p class="err" id="sErr"></p><button class="btn block" type="submit">${esc(L('বদলান', 'Change'))}</button></form>`);
submits.pinGo = async f => {
  if (f.n.value.length < 4) return void ($('#sErr').textContent = L('পিন কমপক্ষে ৪ অক্ষর', 'PIN needs 4+ characters'));
  try { const code = await changePin(f.o.value, f.n.value); closeSheet(); toast(L('পিন বদলেছে ✓', 'PIN changed ✓')); if (code) setTimeout(() => showCode(code), 400); } catch { $('#sErr').textContent = L('এখনকার পিন ঠিক নয়', 'Current PIN is wrong'); }
};
acts.doLogout = async () => { if (await confirmSheet({ title: L('লগআউট করবেন?', 'Log out?'), text: L('তথ্য মুছবে না। আবার পিন দিয়ে ঢুকতে হবে।', 'Data stays. You will need your PIN again.'), ok: L('লগআউট', 'Log out') })) logout(); };

/* ---------------- Settings ---------------- */
const ACC = { gold: 'linear-gradient(135deg,#f8e2a0,#c8921f)', emerald: 'linear-gradient(135deg,#9bf5d3,#0fa578)', sapphire: 'linear-gradient(135deg,#b4c6ff,#3d62e8)', rose: 'linear-gradient(135deg,#ffc0cf,#e0456f)', violet: 'linear-gradient(135deg,#d9ccff,#6d3fe0)', slate: 'linear-gradient(135deg,#e6eaf4,#6f7a94)' };
export const Settings = { html() {
  const p = profile(), st = settings(), fm = st.fyStartMonth || 7, MN = L(['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'].join('|'), 'Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec').split('|');
  return { title: L('সেটিংস', 'Settings'), body: `<div class="sec"><h3>${esc(L('দেখতে', 'Look & feel'))}</h3></div><div class="card">
    <div class="set"><b>${esc(L('ভাষা', 'Language'))}</b><div class="seg" style="min-width:150px"><button data-act="setLang" data-v="bn" class="${getLang() === 'bn' ? 'on' : ''}">বাংলা</button><button data-act="setLang" data-v="en" class="${getLang() === 'en' ? 'on' : ''}">English</button></div></div>
    <div class="set"><b>${esc(L('থিম', 'Theme'))}</b><div class="seg" style="min-width:230px">${[['auto', L('অটো', 'Auto')], ['light', icon('sun')], ['dark', icon('moon')]].map(([v, t]) => `<button data-act="setMode" data-v="${v}" class="${(p?.mode || 'dark') === v ? 'on' : ''}">${v === 'auto' || v === 'black' ? esc(t) : t}</button>`).join('')}</div></div>
    <div class="set"><b>${esc(L('রং', 'Colour'))}</b><div class="row">${Object.entries(ACC).map(([k, c]) => `<button class="swatch ${(p?.theme || 'gold') === k ? 'on' : ''}" style="--g:${c}" data-act="setAccent" data-v="${k}" aria-label="${k}"></button>`).join('')}</div></div>
  </div>${installCard()}<div class="sec"><h3>${esc(L('কাজ ও নিয়ম', 'Work & rules'))}</h3></div><div class="card">
    <div class="set"><div><b>${esc(L('পরিশোধ হয়েছে ধরে নিন', 'Assume payments are done'))}</b><small>${esc(L('লিংক করা হিসাবে তারিখ এলে নিজে নিশ্চিত হবে, ফেরত নেওয়া যাবে', 'On the due date, linked accounts update by themselves; undo is offered'))}</small></div><button class="sw ${st.autoFlow ? 'on' : ''}" data-act="setAuto" aria-label="auto"></button></div>
    <div class="set"><div><b>${esc(L('টিআইএন সার্টিফিকেট আছে', 'TIN certificate'))}</b><small>${esc(L('নতুন হিসাবে ডিফল্ট: কর ১০% / নেই হলে ১৫%', 'Default for new accounts: tax 10% / 15% if none'))}</small></div><button class="sw ${p?.hasTin !== false ? 'on' : ''}" data-act="setTin" aria-label="tin"></button></div>
    <div class="set"><div><b>${esc(L('কর-বছর শুরু', 'Tax year starts'))}</b><small>${esc(L('নিয়ম বদলালে এখানে মাস বদলে নিন (জুলাই–জুন বা এপ্রিল–মার্চ)', 'Change the month if the rule changes (Jul–Jun or Apr–Mar)'))}</small></div><select data-change="fyStart" style="min-width:96px">${MN.map((m, i) => `<option value="${i + 1}" ${fm === i + 1 ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></div></div>
  <div class="card"><div class="set"><div><b>${esc(L('অ্যাপ সম্পর্কে', 'About the app'))}</b><small>${esc(L('সংস্করণ, আপডেট, গোপনীয়তা', 'Version, update, privacy'))}</small></div><button class="btn xs soft" data-act="go" data-to="about">${icon('info')}</button></div>
    ${demoCount(p?.id) ? `<div class="set"><div><b>${esc(L('ডেমো হিসাব', 'Demo accounts'))}</b></div><button class="btn xs soft" data-act="demoOff">${esc(L('মুছুন', 'Remove'))}</button></div>` : ''}</div>`
  };
} };
changes.fyStart = el => { TaxP.resetFy(); saveSettings({ fyStartMonth: Number(el.value) || 7 }); toast(L('কর-বছর বদলেছে ✓', 'Tax year updated ✓')); };
const upd = patch => { const p = profile(); put('profiles', { ...p, ...patch }); applyLook(); rerender(); };
acts.setLang = el => { const l = el.dataset.v; setLang(l); dev.set({ lang: l }); upd({ lang: l });  };
acts.setMode = el => upd({ mode: el.dataset.v });
acts.setAccent = el => upd({ theme: el.dataset.v });
acts.setTin = () => upd({ hasTin: profile().hasTin === false });
acts.setAuto = () => { saveSettings({ autoFlow: !settings().autoFlow }); toast(settings().autoFlow ? L('চালু ✓', 'On ✓') : L('বন্ধ', 'Off')); rerender(); };
acts.demoOff = () => { removeDemo(profile().id); rerender(); };
acts.rulesUpdate = async () => {
  if (!navigator.onLine) return toast(L('ইন্টারনেট নেই', 'You are offline'));
  let rules; try { const r = await fetch('rules.json?x=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw 0; rules = await r.json(); } catch { return toast(L('আনা যায়নি', 'Could not fetch')); }
  const old = settings(), ch = [];
  if (rules.tax) for (const [k, v] of Object.entries(rules.tax)) if (old.tax?.[k] !== undefined && old.tax[k] !== v) ch.push(`${k}: ${old.tax[k]} → ${v}`);
  if (rules.slabs && JSON.stringify(rules.slabs) !== JSON.stringify(old.slabs)) ch.push(L('আবগারি শুল্কের স্ল্যাব বদলেছে', 'Excise duty slabs changed'));
  const patch = { rulesVer: rules.version }; if (rules.tax) patch.tax = { ...settings().tax, ...rules.tax }; if (rules.slabs) patch.slabs = rules.slabs; if (rules.sanchaya) patch.sanchaya = rules.sanchaya;
  if (Array.isArray(rules.holidays)) { patch.holidays = rules.holidays; setHolidays(rules.holidays); }
  saveSettings(patch); toast(L('নিয়ম আপডেট হয়েছে ✓', 'Rules updated ✓')); rerender();
  if (ch.length) sheet(`<h3>${esc(L('কী বদলেছে', 'What changed'))}</h3><p class="mut sm" style="margin:6px 0 10px">${esc(L('আপনার সব হিসাব এখন নতুন নিয়মে নিজে নতুন করে গোনা হয়েছে।', 'All your accounts were recalculated with the new rules.'))}</p>${ch.map(c => `<div class="kv"><span>${esc(c)}</span></div>`).join('')}`);
};

/* ---------------- Profiles ---------------- */
export const Profiles = { html() {
  const list = profiles(), cur = S.profileId;
  return { title: L('কার হিসাব?', 'Whose accounts?'), body: `${list.map(p => `<div class="acc" style="--tc:${p.id === cur ? 'var(--ok)' : 'var(--line)'};cursor:default"><div class="hd"><span class="avatar" style="box-shadow:none;background:${p.id === cur ? 'var(--sun)' : 'var(--soft)'}">${esc([...p.name][0] || '?')}</span><div class="nm"><b>${esc(p.name)}</b><small>${esc(L(`${live('accounts').filter(a => a.profileId === p.id && a.status !== 'closed').length}টি হিসাব`, `${live('accounts').filter(a => a.profileId === p.id && a.status !== 'closed').length} accounts`))}</small></div>
      ${p.id === cur ? `<span class="badge ok">${esc(L('চালু', 'Active'))}</span>` : `<button class="btn xs" data-act="enterProf2" data-id="${esc(p.id)}">${esc(L('খুলুন', 'Open'))}</button>`}<button class="ib bare" data-act="profEdit" data-id="${esc(p.id)}" aria-label="edit">${icon('edit')}</button></div></div>`).join('')}
    <form class="card" data-submit="profAdd" novalidate>${fld(L('নতুন প্রোফাইল (যেমন স্ত্রীর নাম)', 'New profile (e.g. spouse)'), '<input name="n" required autocomplete="off">')}${profFields()}<p class="err" id="pfErr"></p><button class="btn block" type="submit">${icon('plus')} ${esc(L('যোগ করুন', 'Add'))}</button></form>` };
} };
acts.enterProf2 = el => enterProfile(el.dataset.id);
submits.profAdd = f => { const n = f.n.value.trim(); if (!n) return; const x = readProf(f); if (x.err) { const e = document.getElementById('pfErr'); if (e) e.textContent = x.err; return; } const p = createProfile(n, { sex: x.sex, dob: x.dob, pen: x.pen }); toast(L('যোগ হয়েছে ✓', 'Added ✓')); enterProfile(p.id); };
acts.profEdit = el => { const p = profileById(el.dataset.id); sheet(`<form data-submit="profSave" novalidate><h3>${esc(L('প্রোফাইল', 'Profile'))}</h3><input type="hidden" name="id" value="${esc(p.id)}">${fld(L('নাম', 'Name'), `<input name="n" value="${esc(p.name)}" required>`)}${profFields(p)}<p class="err" id="pfErr"></p><button class="btn block" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button><button type="button" class="link" style="color:var(--bad);margin-top:8px" data-act="profDel" data-id="${esc(p.id)}">${esc(L('এই প্রোফাইল মুছুন', 'Delete this profile'))}</button></form>`); };
submits.profSave = f => { const p = profileById(f.id.value); if (!p || !f.n.value.trim()) return; const x = readProf(f); if (x.err) { const e = document.getElementById('pfErr'); if (e) e.textContent = x.err; return; } put('profiles', { ...p, name: f.n.value.trim(), sex: x.sex, dob: x.dob, pen: x.pen }); closeSheet(); rerender(); };
acts.profDel = async el => {
  const id = el.dataset.id; closeSheet();
  if (profiles().length < 2) return toast(L('শেষ প্রোফাইল মোছা যাবে না', 'Cannot delete the last profile'));
  if (!await confirmSheet({ title: L('প্রোফাইল মুছবেন?', 'Delete profile?'), text: L('এর সব হিসাবও মুছে যাবে।', 'All its accounts go too.'), ok: L('মুছুন', 'Delete'), danger: true })) return;
  remove('profiles', id); if (id === S.profileId) enterProfile(profiles()[0].id); else rerender();
};

/* ---------------- About ---------------- */
export const About = { html() {
  return { title: L('অ্যাপ সম্পর্কে', 'About'), after: drawQr, body: `<div class="card" style="text-align:center">${LOGO(84)}<h2 style="margin-top:12px">Save, Track, &amp; Invest</h2><p class="mut">${esc(L('সংস্করণ ', 'Version '))}${esc(localDigits(APP_VERSION))}</p><button class="btn soft" style="margin-top:14px" data-act="checkUpdate">${icon('refresh')} ${esc(L('আপডেট আছে কিনা দেখুন', 'Check for update'))}</button></div>
    <div class="card">${kv(L('ডেভেলপার', 'Developer'), 'Hridoy Saha')}${kv(L('টিম', 'Team'), 'The Agency')}${kv(L('তৈরি', 'Built with'), 'Claude · Vercel')}${kv(L('ঠিকানা', 'Place'), L('ঢাকা, বাংলাদেশ', 'Dhaka, Bangladesh'))}</div>
    ${shareHtml()}
    <div class="card"><p class="mut sm">${esc(L('গোপনীয়তা: আপনার সব তথ্য শুধু এই ফোন/কম্পিউটারে, পিন দিয়ে এনক্রিপ্ট করা থাকে। কোথাও পাঠানো হয় না। ছবি ও PDF এই ডিভাইসেই পড়া হয়।', 'Privacy: all your data stays on this device, encrypted with your PIN. Nothing is sent anywhere. Photos and PDFs are read on the device.'))}</p><a class="btn soft block" style="margin-top:10px" href="mailto:sahahridoy95@gmail.com?subject=${encodeURIComponent('Save, Track, & Invest — ' + APP_VERSION)}">${icon('mail')} ${esc(L('সমস্যা জানান', 'Report a problem'))}</a></div>
    <p class="mut sm" style="text-align:center">${esc(L('এই অ্যাপের হিসাব আনুমানিক। ব্যাংকের আসল কর্তনের সাথে মিলিয়ে নিন। এটি আর্থিক বা কর পরামর্শ নয়।', 'Figures are estimates. Check with your bank. Not financial or tax advice.'))}</p>` };
} };

/* restore points: a snapshot of every day is kept on this device (last 7) */
import { snapList, snapRestore, snapNow } from '../snap.js';
const snapHtml = l => l.length ? `<p class="mut sm" style="margin-bottom:8px">${esc(L('প্রতিদিন নিজে নিজে জমা হয়। ভুল হলে একটি দিনে ফিরে যান।', 'Saved every day automatically. Go back to a day if something goes wrong.'))}</p>` + l.map(x => `<div class="set"><div><b>${/^\d/.test(x.tag) ? esc(fmtDate(x.tag)) : esc(L('ফেরার আগের অবস্থা', 'Before last restore'))}</b></div><button class="btn xs soft" data-act="snapGo" data-k="${esc(x.key)}">${icon('refresh')} ${esc(L('ফিরুন', 'Restore'))}</button></div>`).join('') : `<p class="mut sm">${esc(L('আজকের প্রথম রিস্টোর পয়েন্ট কিছুক্ষণের মধ্যেই তৈরি হবে।', "Today's first restore point will appear shortly."))}</p><button class="btn xs soft" data-act="snapMake">${esc(L('এখনই তৈরি করুন', 'Make one now'))}</button>`;
acts.snapMake = async () => { await snapNow(); toast(L('তৈরি হয়েছে ✓', 'Created ✓')); rerender(); };
acts.snapGo = async el => {
  if (!(await confirmSheet({ title: L('এই দিনে ফিরবেন?', 'Go back to this day?'), text: L('এখনকার অবস্থাও আলাদা করে রাখা হবে, দরকার হলে ফিরে আসতে পারবেন।', 'Your current data is kept as a restore point too.'), ok: L('ফিরুন', 'Restore') }))) return;
  try { await snapRestore(el.dataset.k); toast(L('ফিরে এসেছে ✓', 'Restored ✓')); rerender(); } catch { toast(L('ফেরা গেল না', 'Could not restore')); }
};

/* ---------- backup folder (desktop) ---------- */
function folderCard() {
  if (!dirSupported()) return `<div class="card flat"><p class="mut sm">${esc(L('ফোনের ব্রাউজার নিজে ফোল্ডারে লিখতে পারে না। তাই প্রতিবার আপডেটের সময় অ্যাপ একটি ব্যাকআপ ফাইল ডাউনলোডে রেখে দেবে। কম্পিউটারে (Chrome/Edge) নিজের নামের ফোল্ডারে নিজে নিজে ব্যাকআপ হয়।', 'Phone browsers cannot write to a folder by themselves, so before each update the app saves a backup file to Downloads. On a computer (Chrome/Edge) it keeps a folder with your name up to date.'))}</p></div>`;
  const st = rp.state;
  return `<div class="sec"><h3>${esc(L('ব্যাকআপ ফোল্ডার', 'Backup folder'))}</h3></div><div class="card"><div class="set"><div><b>${esc(st === 'none' ? L('এখনো বানানো হয়নি', 'Not set up') : rp.name)}</b><small>${esc(st === 'ok' ? L('প্রতিটি পরিবর্তনের পর নিজে নিজে সংরক্ষণ হচ্ছে ✓', 'Saved automatically after every change ✓') : st === 'needs-permission' ? L('অনুমতি দিন, তারপর নিজে চলবে', 'Allow access and it runs by itself') : st === 'error' ? L('লেখা যায়নি — ফোল্ডার আবার বেছে নিন', 'Could not write — choose the folder again') : L('নিজের নামে একটি ফোল্ডার বানাবে', 'Makes a folder with your name'))}</small></div>
    ${st === 'none' || st === 'error' ? `<button class="btn xs" data-act="dirLink">${icon('plus')}</button>` : st === 'needs-permission' ? `<button class="btn xs" data-act="dirResume">${icon('check')}</button>` : `<span class="badge ok">${icon('check')}</span>`}</div>
    <div class="row2" style="margin-top:8px"><button class="btn xs soft" data-act="dirRestore">${icon('refresh')} ${esc(L('ফোল্ডার থেকে ফিরুন', 'Restore from folder'))}</button>${st !== 'none' ? `<button class="btn xs soft" data-act="dirOff">${esc(L('বন্ধ করুন', 'Turn off'))}</button>` : '<span></span>'}</div></div>`;
}
acts.dirLink = async () => { try { await dirLink(); toast(L('ফোল্ডার তৈরি ✓', 'Folder ready ✓')); closeSheet(); rerender(); } catch (e) { if (e?.name !== 'AbortError') toast(L('ফোল্ডার বানানো যায়নি', 'Could not set up the folder')); } };
acts.dirResume = async () => { try { await dirResume(); } catch { /* ignore */ } rerender(); };
acts.dirOff = async () => { await dirUnlink(); rerender(); };
acts.dirRestore = async () => {
  try { const env = await dirReadLatest(); await mergeBackup(env); toast(L('ফোল্ডারের সর্বশেষ ব্যাকআপ মেলানো হয়েছে ✓', 'Latest folder backup merged ✓')); rerender(); }
  catch (e) { if (e?.name === 'AbortError') return; toast(e?.message === 'otheruser' ? L('এটি অন্য ইউজারের ব্যাকআপ', 'This belongs to another user') : L('ফোল্ডারে ব্যাকআপ পাওয়া যায়নি', 'No backup found in the folder')); }
};
/** First sign-in on a computer: offer the backup folder once. */
/** After a restore / cleared browser data: fingerprint was on before, ask once to switch it on again (needs one tap). */
export async function bioOffer() {
  if (!settings().bio || bioOn() || sessionStorage.getItem('bioAsked')) return;
  if (!await bioSupported()) return; try { sessionStorage.setItem('bioAsked', '1'); } catch { /* ignore */ }
  sheet(`<div style="text-align:center"><div class="tic" style="--c:#5b7cff;width:64px;height:64px;margin:0 auto 12px">${icon('lock')}</div><h3>${esc(L('ফিঙ্গারপ্রিন্ট আবার চালু করবেন?', 'Turn fingerprint on again?'))}</h3><p class="mut" style="margin:8px 0 16px">${esc(L('এই ফোনে আগে চালু ছিল। এক ট্যাপে আবার চালু হবে।', 'It was on before. One tap to switch it on again.'))}</p><button class="btn" style="width:100%" data-act="bioToggle" data-after="close">${esc(L('চালু করুন', 'Turn on'))}</button></div>`);
}
export async function dirOffer() {
  if (!dirSupported() || dev.get().dirAsked) return;
  await dirInit(); if (rp.state !== 'none') return; dev.set({ dirAsked: true });
  sheet(`<div style="text-align:center"><div class="tic" style="--c:#5b7cff;width:64px;height:64px;margin:0 auto 12px">${icon('download')}</div><h3>${esc(L('আপনার তথ্যের জন্য নিরাপদ ঠাঁই', 'A safe place for your data'))}</h3><p class="mut sm" style="margin:8px 0 16px">${esc(L('একবার একটা জায়গা বেছে দিন — অ্যাপ সেখানে আপনার নামে ফোল্ডার বানিয়ে নিজে নিজে ব্যাকআপ রাখবে।', 'Pick a place once — the app creates a folder with your name and keeps the backup there by itself.'))}</p><button class="btn block" data-act="dirLink">${icon('plus')} ${esc(L('জায়গা বেছে নিন', 'Choose a place'))}</button><button class="link" data-act="closeSheet" style="margin-top:10px">${esc(L('পরে', 'Later'))}</button></div>`);
}

/* ---------- Records: financial record + tax year under one menu button ---------- */
let recTab = 'tax';
acts.recTab = el => { recTab = el.dataset.v; rerender(); };
export const Records = { html() {
  const t = recTab === 'all' ? { body: allBox(), after: null } : recTab === 'nom' ? NomP.html() : TaxP.html();
  const seg = `<div class="seg" style="margin-bottom:14px">${[['tax', L('কর-বছর', 'Tax year')], ['nom', L('আর্থিক তথ্যপত্র', 'Financial record')], ['all', L('সব হিসাব', 'All accounts')]].map(([v, n]) => `<button data-act="recTab" data-v="${v}" class="${recTab === v ? 'on' : ''}">${esc(n)}</button>`).join('')}</div>`;
  return { title: L('রেকর্ড ও স্টেটমেন্ট', 'Records & statements'), body: seg + t.body, after: t.after };
} };

/* ---------- Backup page also carries Security ---------- */
{
  const _b = Backup.html, _s = Security.html;
  Backup.html = () => {
    const s = _s(), b = _b(); let bb = b.body, ss = s.body;
    const cut = bb.indexOf('<div class="sec"><h3>${'), mk = '<div class="sec"><h3>' + esc(L('রিস্টোর পয়েন্ট', 'Restore points'));
    const i = bb.indexOf(mk), backupPart = i > 0 ? bb.slice(0, i) : bb, restorePart = i > 0 ? bb.slice(i) : '';
    const dm = ss.match(/<div class="set"><div><b>[^<]*(সব হিসাব মুছুন|Delete all accounts)[\s\S]*?<\/div><button[^>]*>[\s\S]*?<\/button><\/div>/);
    const danger = dm ? dm[0] : ''; if (dm) ss = ss.replace(dm[0], '');
    const age = backupAgeDays(), pill = age === null ? L('এখনো ব্যাকআপ হয়নি', 'No backup yet') : age === 0 ? L('আজ ব্যাকআপ নেওয়া হয়েছে', 'Backed up today') : L(`শেষ ব্যাকআপ ${fmtNum(age)} দিন আগে`, `Last backup ${fmtNum(age)} days ago`);
    const sec = (n, title, why, inner, open) => `<details class="bks card" ${open ? 'open' : ''}><summary><span class="bkn">${n}</span><span><b>${esc(title)}</b><small>${esc(why)}</small></span></summary><div class="bkb">${inner}</div></details>`;
    return { title: L('ব্যাকআপ ও নিরাপত্তা', 'Backup & security'), body: `<div class="card flat" style="text-align:center"><b>${esc(pill)}</b></div>
      ${sec(1, L('ব্যাকআপ নিন', 'Take a backup'), L('ফোন হারালে বা বদলালে তথ্য ফিরে পেতে', 'To get your data back if the phone is lost or changed'), backupPart, true)}
      ${sec(2, L('তথ্য ফেরত আনুন বা অন্য ফোনে নিন', 'Restore or move to another phone'), L('পুরোনো ব্যাকআপ থেকে ফেরা, দুই ফোনের তথ্য মেলানো', 'Go back to an older state, or merge two phones'), restorePart.replace(/<div class="sec">/g, '<div class="sec" style="margin-top:6px">'), false)}
      ${sec(3, L('নিরাপত্তা', 'Security'), L('পিন, আঙুলের ছাপ ও অটো-তালা — অন্যে যাতে না খুলতে পারে', 'PIN, fingerprint and auto-lock — so nobody else can open it'), ss, false)}
      ${sec(4, L('অন্য কাজ', 'Other'), L('আমদানি ও বিপজ্জনক কাজ', 'Import and risky actions'), importCard() + (danger ? `<div class="sec"><h3 style="color:var(--bad)">${esc(L('বিপজ্জনক', 'Risky'))}</h3></div>${danger}` : ''), false)}`, after: s.after };
  };
}

let asOf = todayISO();
const allBox = () => `<div class="card"><p class="mut sm" style="margin:0 0 10px">${esc(L('যেকোনো তারিখে কোন হিসাবে কত ছিল (বা থাকবে) — ব্যাংক ধরে সাজানো।', 'What every account held (or will hold) on any date, grouped by institution.'))}</p>${fld(L('তারিখ পর্যন্ত', 'As of'), `<input type="date" name="asof" value="${esc(asOf)}" data-change="asOfSet">`)}<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:6px"><button class="btn soft xs" data-act="asOfPick" data-v="today">${esc(L('আজ', 'Today'))}</button><button class="btn soft xs" data-act="asOfPick" data-v="fy">${esc(L('গত কর-বছরের শেষ দিন', 'Last tax-year end'))}</button></div><button class="btn block" style="margin-top:12px" data-act="allPrint">${icon('print')} ${esc(L('বিবরণী দেখুন / PDF', 'View / PDF'))}</button></div>`;
changes.asOfSet = el => { if (el.value) asOf = el.value; };
acts.asOfPick = el => { const t = todayISO(), sm = settings().fyStartMonth || 7; if (el.dataset.v === 'today') asOf = t; else { const y = +t.slice(0, 4), m = +t.slice(5, 7); const ey = m >= sm ? y : y - 1; const d = new Date(Date.UTC(ey, sm - 1, 0)); asOf = d.toISOString().slice(0, 10); } rerender(); };
acts.allPrint = () => { const f = document.querySelector('[name=asof]'); if (f?.value) asOf = f.value; printDoc(() => allPaper(asOf), L('সব হিসাবের বিবরণী', 'Portfolio statement')); };
