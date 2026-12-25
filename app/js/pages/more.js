// Menu and the pages behind it: archive, backup & security, settings, profiles, about, records.
import { toolsRows } from '../smsgoals.js';
import { segAC } from './accounts.js';
import * as PeopleP from './people.js';
import '../brand.js';
import { ui, setUi, trashList, restoreTrash, S, put, remove, profiles, profileById, live, settings, saveSettings, changePin, makeRecovery, hasRecovery, logout, hasDuress, setDuress, clearDuress, verifyPin, secretKind } from '../store.js';
import { emo } from '../faces.js';
import { dev } from '../device.js';
import '../holidays.js';
import { APP_VERSION } from '../config.js';

import { L, fmtMoney, getLang, setLang, fmtNum, fmtDate, localDigits } from '../i18n.js';
import { esc, todayISO, secretIssue, validEmail } from '../util.js';
import { $, acts, submits, changes, icon, ring, LOGO, fld, kv, sheet, closeSheet, confirmSheet, toast } from '../ui.js';
import { loadNotes, notesHtml, updatePending, checkServerBuild } from '../update.js';
import { autoBakCard, shieldCard } from '../autobak.js';
import { fyOf } from '../calc.js';
import { closedRows, profile, totals } from '../data.js';
import { card } from './accounts.js';
import { rerender, applyLook, enterProfile, lockNow } from '../main.js';
import { bioSupported, bioEnroll, bioAuth, bioOn } from './lock.js';
import { createProfile, showCode, secretMsg } from './auth.js';
import { profFields, readProf, avatarHtml } from '../profform.js';
import { shareHtml } from './extras.js';
import { cloudCard, versionsCard, versionsAfter } from '../cloud.js';
import * as TaxP from './tax.js';
import { printDoc } from '../printdoc.js';
import { allPaper } from '../paper.js';
import { installCard } from '../shellextras.js';
import * as NomP from './nominee.js';
import { addDemo, demoCount, removeDemo } from '../demo.js';

/* ---------------- Menu ---------------- */
const TILES = [
  ['backup', 'lock', '#1c7ed6', ['নিরাপত্তা ও তথ্য', 'Security & data'], ['অটো-ব্যাকআপ, পিন, আঙুলের ছাপ, ইমেইল রিকভারি', 'Backup, PIN, fingerprint, email recovery']],
  ['settings', 'sliders', '#2f9e44', ['সেটিংস', 'Settings'], ['ভাষা, থিম, রং, কর-বছর ও নিয়ম', 'Language, theme, colour, tax year & rules']],
  ['about', 'info', '#845ef7', ['অ্যাপ সম্পর্কে', 'About the app'], ['সংস্করণ, আপডেট, গোপনীয়তা', 'Version, update, privacy']],
];
export const isDev = () => S.user?.id === 'sahahridoy95';
const DEVTILE = ['dev', 'sliders', '#e03131', ['ডেভেলপার', 'Developer'], ['সংস্করণ, আকার, ডেমো ডেটা, সিঙ্ক', 'Version, size, demo data, sync']];
export const Menu = { html() {
  const tiles = isDev() ? [...TILES, DEVTILE] : TILES;
  const nb = {};
  return { title: '', body: `<div class="menu">${tiles.map(([to, ic, col, t, s], i) => `<button class="mt${i === 0 ? ' wide' : ''}" style="--c:${col}" data-act="${to.startsWith('act:') ? to.slice(4) : 'go'}" data-to="${to}">${nb[to] ? `<span class="nb">${esc(fmtNum(nb[to]))}</span>` : ''}<span class="tic" style="--c:${col}">${icon(ic)}</span><span class="mtx"><b>${esc(L(...t))}</b><small>${esc(L(...s))}</small></span></button>`).join('')}</div>` };
} };

/* ---------------- Archive ---------------- */
/** closed accounts are kept for the current tax year and the two before it; older ones leave the archive (badges are separate and never affected) */
export function purgeArchive() {
  try { const sm = settings().fyStartMonth || 7, cur = fyOf(todayISO(), sm); let n = 0;
    for (const x of closedRows()) { if (x.a.demo || !/^\d{4}-\d{2}-\d{2}/.test(x.a.closedAt || '')) continue; if (fyOf(x.a.closedAt, sm) < cur - 2) { remove('accounts', x.a.id); n++; } }
    for (const a of live('accounts')) if (a.docs) { const { docs, ...rest } = a; put('accounts', rest); }   // receipt photos were removed to keep the app small
    return n; } catch { return 0; }
}
const binBox = () => { const l = trashList(); return l.length ? `<div class="sec"><h3>${esc(L('সম্প্রতি মোছা (৩ দিন)', 'Recently deleted (3 days)'))}</h3></div><div class="card">${l.map(x => (() => { const left = Math.max(1, Math.min(3, Math.ceil((x.t + 3 * 864e5 - Date.now()) / 864e5))); return `<div class="binr"><span class="ring3" style="background:conic-gradient(var(--ac) ${Math.round(left / 3 * 100)}%,var(--soft) 0)" title="${esc(L(`${fmtNum(left)} দিন বাকি`, `${left} days left`))}"><b>${esc(fmtNum(left))}</b></span><span class="bnm"><b>${esc(x.rec.bank || x.rec.person || x.rec.name || x.rec.nick || x.c)}</b><small class="mut">${esc(L(`${fmtNum(left)} দিন বাকি`, `${left} days left`))} · ${esc(fmtDate(new Date(x.t).toISOString().slice(0, 10)))}</small></span><button class="btn soft xs" data-act="binBack" data-id="${esc(x.rec.id)}">${esc(L('ফেরত আনুন', 'Restore'))}</button></div>`; })()).join('')}</div>` : ''; };
acts.binBack = el => { restoreTrash(el.dataset.id); rerender(); toast(L('ফেরত এসেছে ✓', 'Restored ✓')); };
/* the file drawer: closed entries filed by year; tabs on the front edge, a result card per drawer, the stamp on every file */
export const Archive = { html() {
  const list = closedRows(), sm = settings().fyStartMonth || 7, by = {};
  for (const x of list) (by[fyOf(x.a.closedAt || todayISO(), sm)] ||= []).push(x);
  const ys = Object.keys(by).sort((p, q) => q - p), cur = ys.includes(String(ui.archYear)) ? String(ui.archYear) : ys[0];
  const lab = y => sm === 1 ? fmtNum(y) : `${fmtNum(y)}–${fmtNum(+y + 1)}`;
  const body = !list.length ? `<div class="card empty">${emo('sleep', 104)}<h3>${esc(L('আর্কাইভ খালি', 'Archive is empty'))}</h3><p class="mut">${esc(L('বন্ধ করা হিসাব এখানে জমা হবে।', 'Closed accounts will appear here.'))}</p></div>` : (() => {
    const xs = by[cur], t = totals(xs);
    return `<div class="drawer">${ys.map(y => `<button class="dtab${y === cur ? ' on' : ''}" data-act="archYear" data-y="${esc(y)}">${esc(lab(y))}<small>${esc(fmtNum(by[y].length))}</small></button>`).join('')}</div>
    <section class="card dres"><div class="row2"><div><small class="mut">${esc(L('জমা দিয়েছিলেন', 'You put in'))}</small><b>${esc(fmtMoney(t.invested))}</b></div><div><small class="mut">${esc(L('মোট আয়', 'Total earned'))}</small><b>${esc(fmtMoney(t.earned))}</b></div></div><small class="mut">${esc(L(`${fmtNum(xs.length)}টি হিসাব বন্ধ`, `${fmtNum(xs.length)} accounts closed`))}</small></section>${xs.map(card).join('')}`;
  })();
  return { title: L('আর্কাইভ', 'Archive'), body: segAC('c') + body + binBox() };
} };
acts.archYear = el => { setUi({ archYear: el.dataset.y }); rerender(); };

/* ---------------- Security ---------------- */
export const Security = { html() {
  const on = bioOn(), m = Number(dev.get().lockMinutes) || 0;
  bioSupported().then(v => { const b = $('#bioRow'); if (b) b.hidden = !v; });
  const kind = S.user ? secretKind(S.user.id) : '', bakAt = Math.max(Number(dev.get().lastBackup) || 0, Number(settings().lastBackupAt) || 0), bakDays = bakAt ? Math.floor((Date.now() - bakAt) / 864e5) : null;
  const checks = [
    [kind !== 'pin', L('পাসওয়ার্ড দিয়ে সুরক্ষা', 'Protected by a password'), L('শুধু অংকের পিন ফোন চুরি হলে ভাঙা সহজ। "পিন বদলান"-এ লম্বা পাসওয়ার্ড দিন', 'A digits-only PIN is easy to break if the phone is stolen. Use a long password in "Change PIN"')],
    [bakDays != null && bakDays <= 14, L('ব্যাকআপ নতুন (১৪ দিনের মধ্যে)', 'Recent backup (within 14 days)'), bakDays == null ? L('এখনও ব্যাকআপ হয়নি', 'No backup yet') : L(`শেষ ব্যাকআপ ${bakDays} দিন আগে`, `Last backup ${bakDays} days ago`)],
    [hasRecovery(), L('রিকভারি কোড বানানো', 'Recovery code made'), L('পিন ভুলে গেলে এটাই ভরসা। বানিয়ে নিন', 'Your only way back if you forget the PIN. Make one')],
    [m > 0, L('স্বয়ংক্রিয় তালা চালু', 'Auto-lock on'), L('তালা বন্ধ আছে, কেউ ফোন ধরলেই সব দেখতে পাবে', 'Lock is off, anyone holding the phone sees everything')],
  ], good = checks.filter(c => c[0]).length;
  const chk = `<div class="card" id="chkCard"><div class="row" style="gap:12px;align-items:center">${ring(good / checks.length, { size: 64, label: `${good}/${checks.length}`, late: good < 3 })}<div><b>${esc(L('নিরাপত্তা চেক-আপ', 'Security check-up'))}</b><small class="mut" style="display:block">${esc(good === checks.length ? L('সব ঠিক আছে', 'All good') : L(`${checks.length - good}টা ঠিক করা দরকার`, `${checks.length - good} to fix`))}</small></div></div>${checks.map(([ok, t, h]) => `<div class="set"><div><b>${esc(t)}</b>${ok ? '' : `<small class="mut">${esc(h)}</small>`}</div><span class="chip ${ok ? 'on' : ''}">${ok ? '✓' : '!'}</span></div>`).join('')}${(dev.get().opens || []).length ? `<div class="set"><div><b>${esc(L('এই ফোনে শেষ খোলা', 'Last opened on this phone'))}</b><small class="mut">${esc(dev.get().opens.map(t => new Date(t).toLocaleString(getLang() === 'en' ? 'en-GB' : 'bn-BD', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })).join(' · '))}</small></div></div>` : ''}</div>`;
  const ow = dev.get().owner || {}, owner = `<form class="card" data-submit="ownerSave"><b>${esc(L('হারানো ফোনের কার্ড', 'Lost-phone card'))}</b><p class="mut sm">${esc(L('লক স্ক্রিনে যে কেউ দেখতে পাবে। খালি রাখলে কিছু দেখাবে না।', 'Anyone can see this on the lock screen. Leave empty to show nothing.'))}</p>${fld(L('নাম', 'Name'), `<input name="nm" value="${esc(ow.name || '')}">`)}${fld(L('ফোন নম্বর', 'Phone'), `<input name="ph" type="tel" value="${esc(ow.phone || '')}">`)}<button class="btn soft" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></form>`;
  const dur = `<div class="set"><div><b>${esc(L('জরুরি (ডিউরেস) কোড', 'Duress code'))}</b><small>${esc(hasDuress() ? L('চালু: এই কোডে খুললে আলাদা নকল প্রোফাইল দেখায়', 'On: unlocking with it shows a separate decoy profile') : L('কেউ জোর করে খুলতে বললে এই কোড দিলে নকল ডেটা দেখাবে, আসল ডেটা লুকানো থাকবে', 'If someone forces you to open the app, this code shows fake data and hides the real data'))}</small></div><button class="btn xs soft" data-act="${hasDuress() ? 'duressOff' : 'duressSet'}">${icon(hasDuress() ? 'trash' : 'key')}</button></div>`;
  return { title: L('নিরাপত্তা', 'Security'), body: chk + owner + `<div class="card">
    <div class="set" id="bioRow" hidden><div><b>${esc(L('ফিঙ্গারপ্রিন্ট / ফেস দিয়ে খোলা', 'Fingerprint / Face unlock'))}</b><small>${esc(L('পিন সবসময় বিকল্প থাকবে', 'PIN always works too'))}</small></div><button class="sw ${on ? 'on' : ''}" data-act="bioToggle" aria-label="bio"></button></div>
    <div class="set"><div><b>${esc(L('স্বয়ংক্রিয় তালা', 'Auto-lock'))}</b><small>${esc(L('না ব্যবহারে এত পরে তালা পড়বে', 'Locks after being idle'))}</small></div><select data-change="lockMin" style="width:auto">${[[0, L('বন্ধ', 'Off')], [1, L('১ মিনিট', '1 min')], [5, L('৫ মিনিট', '5 min')], [15, L('১৫ মিনিট', '15 min')]].map(([v, t]) => `<option value="${v}" ${m === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
    <div class="set"><div><b>${esc(L('রিকভারি কোড', 'Recovery code'))}</b><small>${esc(hasRecovery() ? L('বানানো আছে', 'Made') : L('বানানো হয়নি · পিন ভুললে ডেটা ফেরত পাবেন না', 'Not made · you could lose data if you forget the PIN'))}</small></div><button class="btn xs soft" data-act="recMake">${esc(hasRecovery() ? L('নতুন', 'Renew') : L('বানান', 'Make'))}</button></div>
    <div class="set"><div><b>${esc(L('পিন বদলান', 'Change PIN'))}</b></div><button class="btn xs soft" data-act="pinChange">${icon('key')}</button></div>
    ${dur}
    <div class="set"><div><b>${esc(L('সব হিসাব মুছুন', 'Delete all accounts'))}</b><small>${esc(L('আগে রিস্টোর পয়েন্ট রাখা হয়', 'A restore point is kept first'))}</small></div><button class="btn xs soft" style="color:var(--bad)" data-act="deleteAll">${icon('trash')}</button></div></div>
    `, after: () => bioSupported().then(v => { const b = $('#bioRow'); if (b) b.hidden = !v; }) };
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
acts.duressSet = () => sheet(`<form data-submit="duressGo"><h3>${esc(L('জরুরি (ডিউরেস) কোড', 'Duress code'))}</h3><p class="mut sm">${esc(L('আসল পিন/পাসওয়ার্ড থেকে আলাদা একটা কোড দিন। লক-স্ক্রিনে এটা দিলে নকল ডেটা সহ আলাদা একটা প্রোফাইল খুলবে, আসল তথ্য দেখা যাবে না। আসল পিনে আবার খুললে সব ঠিক।', 'Pick a code different from your real PIN / password. Typing it on the lock screen opens a separate profile with fake data; the real data stays hidden. Unlock with your real PIN and all is normal.'))}</p>${fld(L('জরুরি কোড', 'Duress code'), '<input name="c" type="password" inputmode="numeric" autocomplete="off" required minlength="4">')}<p class="err" id="duErr"></p><button class="btn block" type="submit">${esc(L('চালু করুন', 'Turn on'))}</button></form>`);
submits.ownerSave = f => { dev.set({ owner: { name: f.nm.value.trim().slice(0, 40), phone: f.ph.value.trim().slice(0, 20) } }); toast(L('সংরক্ষিত', 'Saved')); };
submits.duressGo = async f => {
  const c = f.c.value, e = document.getElementById('duErr');
  if (c.length < 4) { e.textContent = L('কমপক্ষে ৪টা অংক', 'At least 4 characters'); return; }
  if (await verifyPin(c)) { e.textContent = L('এটা আসল পিনের সাথে একই। অন্য কোড দিন', 'Same as your real PIN. Pick another'); return; }
  const { addDemo } = await import('../demo.js'); await setDuress(c, addDemo); closeSheet(); toast(L('জরুরি কোড চালু ✓', 'Duress code on ✓')); rerender();
};
acts.duressOff = () => { clearDuress(); toast(L('বন্ধ হয়েছে', 'Off')); rerender(); };
acts.pinChange = () => sheet(`<form data-submit="pinGo"><h3>${esc(L('পিন বদলান', 'Change PIN'))}</h3>${fld(L('এখনকার পিন', 'Current PIN'), '<input name="o" type="password" required>')}${fld(L('নতুন পিন', 'New PIN'), '<input name="n" type="password" autocomplete="new-password" required>')}<p class="err" id="sErr"></p><button class="btn block" type="submit">${esc(L('বদলান', 'Change'))}</button></form>`);
submits.pinGo = async f => {
  { const bad = secretIssue(f.n.value); if (bad) return void ($('#sErr').textContent = secretMsg(bad)); }
  try { const code = await changePin(f.o.value, f.n.value); closeSheet(); toast(L('পিন বদলেছে ✓', 'PIN changed ✓')); if (code) setTimeout(() => showCode(code), 400); } catch { $('#sErr').textContent = L('এখনকার পিন ঠিক নয়', 'Current PIN is wrong'); }
};
acts.doLock = () => lockNow();
acts.doLogout = async () => { if (await confirmSheet({ title: L('লগআউট করবেন?', 'Log out?'), text: L('তথ্য মুছবে না। আবার পিন দিয়ে ঢুকতে হবে।', 'Data stays. You will need your PIN again.'), ok: L('লগআউট', 'Log out') })) logout(); };

/* ---------------- Settings ---------------- */
const ACC = { emerald: ['সবুজ বাংলা', 'Green Bangla', 'linear-gradient(135deg,#bfe9d9,#13795c)'], sapphire: ['সাগর', 'Ocean', 'linear-gradient(135deg,#c9d1ff,#3b4fc9)'], violet: ['বেগুনি', 'Violet', 'linear-gradient(135deg,#dcd3fb,#5d3fc7)'], ash: ['সুরমা', 'Surma', 'linear-gradient(135deg,#d3d9e3,#3b4a63)'], sand: ['বালুকা', 'Sand', 'linear-gradient(135deg,#f3e0b0,#9a6a12)'], ruby: ['চুনি', 'Ruby', 'linear-gradient(135deg,#f6c6d4,#b8305d)'] };
/* give each section heading of a page a small round icon (grouped look) */
const ICS = [[/টুলস|Tools/, 'check'], [/দেখতে|Look & feel/, 'sliders'], [/কাজ ও নিয়ম|Work & rules/, 'check'], [/নিরাপত্তা|Security/, 'shield'], [/তথ্য|Data/, 'doc'], [/সহায়তা|Help/, 'bell'], [/ইনস্টল|Install/, 'upload']];
const iconHeads = html => html.replace(/<div class="sec"><h3>([^<]*)<\/h3><\/div>/g, (m, t) => { const h = ICS.find(([r]) => r.test(t)); return h ? `<div class="sec"><h3><span class="shi">${icon(h[1])}</span>${t}</h3></div>` : m; });
export const Settings = { html() {
  const p = profile(), st = settings(), fm = st.fyStartMonth || 7, MN = L(['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'].join('|'), 'Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec').split('|');
  return { title: '', body: `<div class="sec"><h3>${esc(L('দেখতে', 'Look & feel'))}</h3></div><div class="card">
    <div class="set"><b>${esc(L('ভাষা', 'Language'))}</b><div class="seg" style="min-width:150px"><button data-act="setLang" data-v="bn" class="${getLang() === 'bn' ? 'on' : ''}">বাংলা</button><button data-act="setLang" data-v="en" class="${getLang() === 'en' ? 'on' : ''}">English</button></div></div>
    <div class="set"><b>${esc(L('মোড', 'Mode'))}</b><div class="seg pill" style="min-width:230px">${[['light', L('দিন', 'Light')], ['dark', L('রাত', 'Dark')], ['auto', L('অটো', 'Auto')]].map(([v, t]) => `<button data-act="setMode" data-v="${v}" class="${(p?.mode || 'light') === v ? 'on' : ''}">${esc(t)}</button>`).join('')}</div></div>
    <div class="set"><b>${esc(L('রং', 'Colour'))}</b><div class="thm">${Object.entries(ACC).map(([k, c]) => `<button class="thb ${(p?.theme || 'sapphire') === k ? 'on' : ''}" data-act="setAccent" data-v="${k}" aria-label="${esc(L(c[0], c[1]))}"><span class="swatch" style="--g:${c[2]}"></span></button>`).join('')}</div></div>
  </div>${installCard()}<div class="sec"><h3>${esc(L('টুলস', 'Tools'))}</h3></div><div class="card">${toolsRows()}</div><div class="sec"><h3>${esc(L('আপডেট', 'Updates'))}</h3></div><div class="card"><div class="set"><div><b>${esc(L('নতুন সংস্করণ আছে কিনা', 'Check for updates'))}</b><small>${esc(L('আপডেটে আবার ডাউনলোড লাগে না', 'No re-download needed'))}</small></div><button class="btn xs soft" data-act="chkUpd">${esc(L('দেখুন', 'Check'))}</button></div></div>
  <div class="card">
    <div class="set"><div><b>${esc(L('মনে রাখা নামের তালিকা', 'Remembered names'))}</b><small>${esc(L('ভুল বা এলোমেলো নাম সাজেশন থেকে বাদ দিন', 'Remove wrong or random names from suggestions'))}</small></div><button class="btn xs soft" data-act="suggSheet">${esc(L('দেখুন', 'Manage'))}</button></div></div>`
  };
} };
/* Settings as filing tabs: Look / Security / Tools - each part appears once, only the chosen tab is drawn */
let sTab = 'look';
const STABS = [['look', 'দেখতে', 'Look', /দেখতে|Look & feel|ইনস্টল|Install/], ['sec', 'নিরাপত্তা', 'Security', /নিরাপত্তা|Security|তথ্য|Data/], ['tools', 'টুলস', 'Tools', /.*/]];
{ const h0 = Settings.html; Settings.html = () => { const r = h0(); const parts = iconHeads(r.body).split('<div class="sec">'), g = { look: [], sec: [], tools: [] }; let cur = 'look';
  parts.forEach((x, i) => { if (i) { const t = ((x.match(/<h3>(?:<span[^>]*>.*?<\/span>)?([^<]*)<\/h3>/) || [])[1] || '').replace(/&amp;/g, '&'); cur = STABS.find(b => b[3].test(t))[0]; x = '<div class="sec">' + x; } g[cur].push(x); });
  const on = g[sTab].length ? sTab : 'look';
  r.body = `<div class="seg light stb">${STABS.filter(b => g[b[0]].length).map(b => `<button data-act="settingsTab" data-v="${b[0]}" class="${on === b[0] ? 'on' : ''}">${esc(L(b[1], b[2]))}</button>`).join('')}</div>` + g[on].join('');
  return r; }; }
acts.settingsTab = el => { sTab = el.dataset.v; rerender(); };
changes.fyStart = el => { TaxP.resetFy(); saveSettings({ fyStartMonth: Number(el.value) || 7 }); toast(L('কর-বছর বদলেছে ✓', 'Tax year updated ✓')); };
const upd = patch => { const p = profile(); put('profiles', { ...p, ...patch }); applyLook(); rerender(); };
acts.setLang = el => { const l = el.dataset.v; setLang(l); dev.set({ lang: l }); upd({ lang: l });  };
acts.setMode = el => upd({ mode: el.dataset.v });
acts.setAccent = el => upd({ theme: el.dataset.v });

/* ---------------- Profiles ---------------- */
let profOpen = false;
const SEXL = () => ({ m: L('ছেলে', 'Male'), f: L('মেয়ে', 'Female'), '': L('বলতে চাই না', 'Prefer not to say') });
export const Profiles = { html() {
  const list = profiles(), cur = S.profileId, me = profileById(cur) || list[0], others = list.filter(p => p.id !== me?.id), st = settings();
  const cnt = id => live('accounts').filter(a => a.profileId === id && a.status !== 'closed').length;
  const detail = me ? `<div class="pdet">${kv(L('জন্মতারিখ', 'Date of birth'), me.dob ? esc(fmtDate(me.dob)) : '—')}${kv(L('লিঙ্গ', 'Gender'), esc(SEXL()[me.sex || ''] || '—'))}${kv(L('সরকারি পেনশনভোগী', 'Government pensioner'), esc(me.pen ? L('হ্যাঁ', 'Yes') : L('না', 'No')))}${kv(L('ই-মেইল', 'Email'), st.email ? esc(st.email) : `<span style="color:var(--bad)">${esc(L('দেওয়া হয়নি', 'Not added'))}</span>`)}
      </div>` : '';
  return { title: L('কার হিসাব?', 'Whose accounts?'), body: `${me ? `<section class="acc pmain" style="--tc:var(--ok)"><div class="phd" role="button" tabindex="0" data-act="profToggle" aria-expanded="${profOpen}">${avatarHtml(me, 'avatar big')}<span class="nm"><b>${esc(me.name)}</b><small>${esc(L(`${fmtNum(cnt(me.id))}টি হিসাব`, `${cnt(me.id)} accounts`))}</small></span><span class="badge ok">${esc(L('চালু', 'Active'))}</span><button class="ib sm" data-act="profEdit" data-id="${esc(me.id)}" aria-label="${esc(L('সম্পাদনা', 'Edit'))}">${icon('edit')}</button><span class="chv2 ${profOpen ? 'up' : ''}">${icon('next')}</span></div>${profOpen ? detail : ''}</section>` : ''}
    ${others.length ? `<div class="sec"><h3>${esc(L('অন্যান্য প্রোফাইল', 'Other profiles'))}</h3></div><div class="card plist">${others.map(p => `<button class="prow" data-act="enterProf2" data-id="${esc(p.id)}">${avatarHtml(p)}<span class="nm"><b>${esc(p.name)}</b><small>${esc(L(`${fmtNum(cnt(p.id))}টি হিসাব`, `${cnt(p.id)} accounts`))}</small></span><span class="go">${icon('next')}</span></button>`).join('')}</div>` : ''}
    <button class="btn block" data-act="profNew">${icon('plus')} ${esc(L('নতুন প্রোফাইল', 'New profile'))}</button><div class="row2" style="margin-top:10px"><button class="btn soft xs" data-act="doLock">${icon('lock')} ${esc(L('লক', 'Lock'))}</button><button class="btn soft xs" data-act="doLogout">${icon('out')} ${esc(L('লগআউট', 'Log out'))}</button></div>` };
} };
acts.chkUpd = async () => { try { localStorage.removeItem('updLater'); } catch { /* ignore */ } toast(L('দেখা হচ্ছে…', 'Checking…')); const r = await checkServerBuild(); if (!r) toast(navigator.onLine ? L('আপনি সর্বশেষ সংস্করণে আছেন ✓', 'You are up to date ✓') : L('ইন্টারনেট নেই', 'You are offline')); };
acts.profToggle = () => { profOpen = !profOpen; rerender(); };
acts.profNew = () => sheet(`<form data-submit="profAdd" novalidate><h3>${esc(L('নতুন প্রোফাইল', 'New profile'))}</h3>${fld(L('নাম (যেমন স্ত্রীর নাম)', 'Name (e.g. spouse)'), '<input name="n" required autocomplete="off">')}${profFields()}<p class="err" id="pfErr"></p><button class="btn block" type="submit">${icon('plus')} ${esc(L('যোগ করুন', 'Add'))}</button></form>`);
acts.enterProf2 = el => enterProfile(el.dataset.id);
submits.profAdd = f => { const n = f.n.value.trim(); if (!n) return; const x = readProf(f); if (x.err) { const e = document.getElementById('pfErr'); if (e) e.textContent = x.err; return; } const p = createProfile(n, { sex: x.sex, dob: x.dob, pen: x.pen, photo: x.photo }); closeSheet(); toast(L('যোগ হয়েছে ✓', 'Added ✓')); enterProfile(p.id); };
acts.profEdit = el => { const p = profileById(el.dataset.id); sheet(`<form data-submit="profSave" novalidate><h3>${esc(L('প্রোফাইল', 'Profile'))}</h3><input type="hidden" name="id" value="${esc(p.id)}">${fld(L('নাম', 'Name'), `<input name="n" value="${esc(p.name)}" required>`)}${profFields(p)}${p.id === profile()?.id ? fld(L('ই-মেইল (অ্যাকাউন্ট ফিরে পেতে)', 'Email (to recover your account)'), `<input name="email" type="email" autocapitalize="none" value="${esc(settings().email || '')}">`, L('ইউজারনেম বা পাসওয়ার্ড ভুলে গেলে এই ঠিকানায় ফেরত আনার উপায় যাবে।', 'Used to recover your username or password.')) : ''}<p class="err" id="pfErr"></p><button class="btn block" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button><button type="button" class="link" style="color:var(--bad);margin-top:8px" data-act="profDel" data-id="${esc(p.id)}">${esc(L('এই প্রোফাইল মুছুন', 'Delete this profile'))}</button></form>`); };
submits.profSave = f => { const p = profileById(f.id.value); if (!p || !f.n.value.trim()) return; const x = readProf(f); if (x.err) { const e = document.getElementById('pfErr'); if (e) e.textContent = x.err; return; } if (f.email) { const e = f.email.value.trim().toLowerCase(); if (e && !validEmail(e)) return void ($('#pfErr').textContent = L('সঠিক ই-মেইল দিন', 'Enter a valid email')); if (e !== (settings().email || '')) { saveSettings({ email: e }); if (e) import('../cloud.js').then(m => m.refreshEscrow()); } } put('profiles', { ...p, name: f.n.value.trim(), sex: x.sex, dob: x.dob, pen: x.pen, photo: x.photo }); closeSheet(); rerender(); };
acts.profDel = async el => {
  const id = el.dataset.id; closeSheet();
  if (profiles().length < 2) return toast(L('শেষ প্রোফাইল মোছা যাবে না', 'Cannot delete the last profile'));
  if (!await confirmSheet({ title: L('প্রোফাইল মুছবেন?', 'Delete profile?'), text: L('এর সব হিসাবও মুছে যাবে।', 'All its accounts go too.'), ok: L('মুছুন', 'Delete'), danger: true })) return;
  remove('profiles', id); if (id === S.profileId) enterProfile(profiles()[0].id); else rerender();
};

/* ---------------- About ---------------- */
export const About = { html() {
  return { title: L('অ্যাপ সম্পর্কে', 'About'), body: `<div class="card" style="text-align:center">${LOGO(84)}<h2 style="margin-top:12px">Save, Track, &amp; Invest</h2><p class="mut">${esc(L('সংস্করণ ', 'Version '))}${esc(localDigits(APP_VERSION))}</p></div>
    <div class="card">${kv(L('ডেভেলপার', 'Developer'), 'Hridoy Saha')}${kv(L('ডেভেলপড উইথ', 'Developed with'), 'Claude · Vercel')}</div>
    <div id="wnBox"></div>
    ${(dev.get().errs || []).length ? `<details class="card"><summary>${esc(L('সমস্যার খাতা (এই ফোনে)', 'Problem log (this phone)'))}</summary>${dev.get().errs.map(e => `<p class="mut sm" style="overflow-wrap:anywhere">${esc(e.d)} · ${esc(e.m)}</p>`).join('')}</details>` : ''}
    ${shareHtml()}
    <div class="card"><p class="mut sm">${esc(L('গোপনীয়তা: আপনার তথ্য ফোনেই পাসওয়ার্ড দিয়ে এনক্রিপ্ট হয়, তারপর নিরাপদ ক্লাউডে ব্যাকআপ হয় · পাসওয়ার্ড ছাড়া কেউ পড়তে পারে না। ছবি ও PDF এই ডিভাইসেই পড়া হয়।', 'Privacy: your data is encrypted on the phone with your password, then backed up to a secure cloud · nobody can read it without the password. Photos and PDFs are read on the device.'))}</p><button class="btn soft block" style="margin-top:10px" data-act="errReport">${icon('mail')} ${esc(L('সমস্যা জানান', 'Report a problem'))}</button></div>
    <p class="mut sm" style="text-align:center">${esc(L('এই অ্যাপের হিসাব আনুমানিক। ব্যাংকের আসল কর্তনের সাথে মিলিয়ে নিন। এটি আর্থিক বা কর পরামর্শ নয়।', 'Figures are estimates. Check with your bank. Not financial or tax advice.'))}</p>`, after: async () => { const n = await loadNotes(false), up = updatePending(), box = document.getElementById('wnBox'); if (!box) return; box.innerHTML = `<div class="card"><details class="wnd"${up ? ' open' : ''}><summary><b>${esc(L('এই সংস্করণে যা আছে', 'What is in this version'))}</b></summary>${notesHtml(n)}</details>${up ? `<button class="btn block" data-act="applyUpdate" style="margin-top:10px">${icon('refresh')} ${esc(L('নতুন সংস্করণ আছে · আপডেট করুন', 'A newer version is ready · update'))}</button>` : ''}</div>`; } };
} };

/** After a restore / cleared browser data: fingerprint was on before, ask once to switch it on again (needs one tap). */
export async function bioOffer() {
  if (!settings().bio || bioOn() || sessionStorage.getItem('bioAsked')) return;
  if (!await bioSupported()) return; try { sessionStorage.setItem('bioAsked', '1'); } catch { /* ignore */ }
  sheet(`<div style="text-align:center"><div class="tic" style="--c:#5b7cff;width:64px;height:64px;margin:0 auto 12px">${icon('lock')}</div><h3>${esc(L('ফিঙ্গারপ্রিন্ট আবার চালু করবেন?', 'Turn fingerprint on again?'))}</h3><p class="mut" style="margin:8px 0 16px">${esc(L('এই ফোনে আগে চালু ছিল। এক ট্যাপে আবার চালু হবে।', 'It was on before. One tap to switch it on again.'))}</p><button class="btn" style="width:100%" data-act="bioToggle" data-after="close">${esc(L('চালু করুন', 'Turn on'))}</button></div>`);
}

/* ---------- Records: financial record + tax year under one menu button ---------- */
let recTab = 'tax';
acts.recTab = el => { recTab = el.dataset.v; rerender(); };
export const Records = { html() {
  const t = recTab === 'all' ? { body: allBox(), after: null } : recTab === 'lb' ? PeopleP.Pstmt.html() : recTab === 'nom' ? NomP.html() : TaxP.html();
  const seg = `<div class="seg" style="margin-bottom:14px">${[['tax', L('কর-বছর', 'Tax year')], ['nom', L('আর্থিক তথ্যপত্র', 'Financial record')], ['all', L('সব হিসাব', 'All accounts')], ['lb', L('ধার/দেনা', 'Lend / borrow')]].map(([v, n]) => `<button data-act="recTab" data-v="${v}" class="${recTab === v ? 'on' : ''}">${esc(n)}</button>`).join('')}</div>`;
  const sm = settings().fyStartMonth || 7, MN = L('জানু|ফেব্রু|মার্চ|এপ্রিল|মে|জুন|জুলাই|আগস্ট|সেপ্টে|অক্টো|নভে|ডিসে', 'Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec').split('|');
  const fy = `<div class="fyrow"><span>${esc(L('কর-বছর শুরু', 'Tax year starts'))}</span><select data-change="fyStart">${MN.map((m, i) => `<option value="${i + 1}" ${sm === i + 1 ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></div>`;
  return { title: L('রেকর্ড ও স্টেটমেন্ট', 'Records & statements'), body: fy + seg + t.body, after: t.after };
} };

/* ---------- Security & data page: cloud sync is automatic, so only a status line is shown ---------- */
export const Backup = { html() {
  const s = Security.html(); let ss = s.body;
  const dm = ss.match(/<div class="set"><div><b>[^<]*(সব হিসাব মুছুন|Delete all accounts)[\s\S]*?<\/div><button[^>]*>[\s\S]*?<\/button><\/div>/);
  const danger = dm ? dm[0] : ''; if (dm) ss = ss.replace(dm[0], '');
  return { title: L('নিরাপত্তা ও তথ্য', 'Security & data'), body: `${shieldCard()}<div class="card">${cloudCard()}</div>
    ${ss}${versionsCard()}${autoBakCard()}
    ${danger ? `<div class="card" style="margin-top:12px">${danger}</div>` : ''}`, after: () => { s.after?.(); versionsAfter(); } };
} };

let asOf = todayISO();
const allBox = () => `<div class="card"><p class="mut sm" style="margin:0 0 10px">${esc(L('যেকোনো তারিখে কোন হিসাবে কত ছিল (বা থাকবে) · ব্যাংক ধরে সাজানো।', 'What every account held (or will hold) on any date, grouped by institution.'))}</p>${fld(L('তারিখ পর্যন্ত', 'As of'), `<input type="date" name="asof" value="${esc(asOf)}" data-change="asOfSet">`)}<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:6px"><button class="btn soft xs" data-act="asOfPick" data-v="today">${esc(L('আজ', 'Today'))}</button><button class="btn soft xs" data-act="asOfPick" data-v="fy">${esc(L('গত কর-বছরের শেষ দিন', 'Last tax-year end'))}</button></div><button class="btn block" style="margin-top:12px" data-act="allPrint">${icon('print')} ${esc(L('বিবরণী দেখুন / PDF', 'View / PDF'))}</button></div>`;
changes.asOfSet = el => { if (el.value) asOf = el.value; };
acts.asOfPick = el => { const t = todayISO(), sm = settings().fyStartMonth || 7; if (el.dataset.v === 'today') asOf = t; else { const y = +t.slice(0, 4), m = +t.slice(5, 7); const ey = m >= sm ? y : y - 1; const d = new Date(Date.UTC(ey, sm - 1, 0)); asOf = d.toISOString().slice(0, 10); } rerender(); };
acts.allPrint = () => { const f = document.querySelector('[name=asof]'); if (f?.value) asOf = f.value; printDoc(() => allPaper(asOf), L('সব হিসাবের বিবরণী', 'Portfolio statement')); };

/* ---------- remembered names (the suggestion lists): remove wrong / random ones ---------- */
const SK_ = () => ({ bank: L('ব্যাংক / প্রতিষ্ঠান', 'Banks / institutions'), amc: L('অ্যাসেট ম্যানেজার', 'Asset managers'), person: L('ব্যক্তি (ধারী / নমিনি)', 'People'), org: L('কোম্পানি', 'Companies') });
const suggBody = () => { const SK = SK_(), all = live('sugg'); if (!all.length) return `<p class="mut sm">${esc(L('কোনো নাম জমা নেই।', 'Nothing remembered.'))}</p>`;
  return Object.keys(SK).concat([...new Set(all.map(x => x.kind))].filter(k => !SK[k])).map(k => { const l = all.filter(x => x.kind === k).sort((a, b) => a.name.localeCompare(b.name)); return l.length ? `<div class="sec"><h3 style="font-size:.9rem">${esc(SK[k] || k)}</h3></div><div class="chips">${l.map(x => `<button class="chip" data-act="suggDel" data-id="${esc(x.id)}">${esc(x.name)} ✕</button>`).join('')}</div>` : ''; }).join(''); };
acts.suggSheet = () => sheet(`<h3>${esc(L('মনে রাখা নাম', 'Remembered names'))}</h3><p class="mut sm" style="margin:6px 0 10px">${esc(L('নামে চাপ দিলে সাজেশন থেকে মুছে যাবে। হিসাবের তথ্য বদলায় না।', 'Tap a name to drop it from suggestions. Your accounts are not changed.'))}</p><div id="suggBox">${suggBody()}</div><button class="btn soft block" style="margin-top:12px" data-act="suggClear">${icon('trash')} ${esc(L('সব মুছুন', 'Clear all'))}</button>`);
acts.suggDel = el => { remove('sugg', el.dataset.id); const b = document.getElementById('suggBox'); if (b) b.innerHTML = suggBody(); };
acts.suggClear = async () => { if (!await confirmSheet({ title: L('সব সাজেশন মুছবেন?', 'Clear all suggestions?'), text: L('আবার লিখলে নাম আবার জমা হবে।', 'Names are remembered again when you type them.'), ok: L('মুছুন', 'Clear') })) return; for (const x of live('sugg')) remove('sugg', x.id); const b = document.getElementById('suggBox'); if (b) b.innerHTML = suggBody(); };

/* ---------------- Developer (only the sahahridoy95 account) ---------------- */
export const Dev = { html() {
  if (!isDev()) return { title: '', body: '' };
  const p = profile(), n = live('accounts').length, sz = (() => { try { return new Blob([JSON.stringify(S.vault)]).size; } catch { return 0; } })();
  return { title: L('ডেভেলপার', 'Developer'), body: `<div class="card">${kv(L('সংস্করণ', 'Version'), esc(APP_VERSION))}${kv(L('ভল্টের আকার', 'Vault size'), esc((sz / 1024).toFixed(0) + ' KB'))}${kv(L('হিসাব', 'Accounts'), esc(fmtNum(n)))}${kv(L('ভাষা', 'Language'), esc(getLang()))}</div>
    <div class="card"><div class="set"><div><b>${esc(L('ডেমো হিসাব', 'Demo accounts'))}</b><small>${esc(L('শুধু পরীক্ষার জন্য; ব্যাজ অর্জনে গোনা হবে না', 'For testing only; never counts for badges'))}</small></div><span style="display:flex;gap:6px"><button class="btn xs" data-act="demoOn2">${esc(L('যোগ', 'Add'))}</button>${demoCount(p?.id) ? `<button class="btn xs soft" data-act="demoOff2">${esc(L('মুছুন', 'Remove'))}</button>` : ''}</span></div></div>` };
} };
acts.demoOn2 = () => { addDemo(profile().id); toast(L('ডেমো যোগ হয়েছে', 'Demo added')); rerender(); };
acts.demoOff2 = () => { removeDemo(profile().id); rerender(); };
