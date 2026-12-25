// SMS paste helper (the user pastes a bank/card/MFS message; the app never reads SMS) and savings goals.
import { matchInst } from './inst.js';
import { L, fmtMoney, fmtNum, fmtDate } from './i18n.js';
import { esc, todayISO, parseNum, normDigits, isISO } from './util.js';
import { acts, submits, icon, fld, sheet, closeSheet, toast } from './ui.js';
import { accRows, accTitle } from './data.js';
import { put, settings, saveSettings, S } from './store.js';
import { totals, activeRows, nowOf, bankShort, LIAB_TYPES } from './data.js';
import { addTx } from './flow.js';
import { rerender } from './main.js';

/** Pull amount, direction, date and account tail out of a pasted message. Returns null if no amount found. */
export function parseSms(raw) {
  const t = normDigits(String(raw || '')).replace(/,/g, '');
  const m = t.match(/(?:BDT|Tk\.?|৳|TAKA)\s*([0-9]+(?:\.[0-9]+)?)/i) || t.match(/([0-9]+(?:\.[0-9]+)?)\s*(?:BDT|Tk\b|taka)/i);
  if (!m) return null;
  const amt = Number(m[1]); if (!(amt > 0)) return null;
  const low = t.toLowerCase();
  const out = /(debited|debit|withdraw|paid|payment|purchase|sent|send money|cash out|cashout|transfer(?:red)? to|spent)/.test(low);
  const inn = /(credited|credit|deposit|received|cash in|cashin|salary|refund)/.test(low);
  const dir = out && !inn ? -1 : inn && !out ? 1 : (out ? -1 : 0);
  let d = ''; const iso = t.match(/(20\d\d)[-/](\d\d)[-/](\d\d)/), dmy = t.match(/\b(\d{1,2})[-/ .](\d{1,2}|[A-Za-z]{3})[-/ .](20\d\d|\d\d)\b/);
  if (iso) d = `${iso[1]}-${iso[2]}-${iso[3]}`;
  else if (dmy) { const MO = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' '); let mo = Number(dmy[2]); if (!mo) mo = MO.indexOf(dmy[2].toLowerCase()) + 1; let y = Number(dmy[3]); if (y < 100) y += 2000; if (mo >= 1 && mo <= 12) d = `${y}-${String(mo).padStart(2, '0')}-${String(Number(dmy[1])).padStart(2, '0')}`; }
  const ac = t.match(/(?:a\/c|acc(?:ount)?|card|ending|xx+|\*+)\D{0,6}(\d{3,4})\b/i);
  const bal = t.match(/(?:balance|bal)\D{0,12}([0-9]+(?:\.[0-9]+)?)/i);
  return { amt, dir, d: isISO(d) ? d : todayISO(), tail: ac ? ac[1] : '', bal: bal ? Number(bal[1]) : null };
}

const wallets = () => accRows().filter(x => ['savings', 'current', 'mfs'].includes(x.a.type));
const pickWallet = tail => { const ws = wallets(); return (tail && ws.find(x => String(x.a.accNo || '').replace(/\D/g, '').endsWith(tail))) || null; };

/* a message shared INTO the app from the phone's Share menu (manifest share_target) */
let shared = ''; try { const q = new URLSearchParams(location.search); shared = [q.get('title'), q.get('text')].filter(Boolean).join(' ').slice(0, 2000); if (shared) history.replaceState(history.state, '', location.pathname + location.hash); } catch { /* ignore */ }
export const takeShared = () => { const t = shared; shared = ''; return t; };
acts.smsOpen = (el, pre = '') => sheet(`<form data-submit="smsGo"><h3>${esc(L('মেসেজ পেস্ট করুন', 'Paste a message'))}</h3><p class="mut sm">${esc(L('ব্যাংক/কার্ড/বিকাশের এসএমএস কপি করে এখানে বসান। অ্যাপ নিজে এসএমএস পড়ে না।', 'Copy a bank / card / MFS SMS and paste it here. The app never reads your SMS.'))}</p><textarea name="t" rows="5" required style="width:100%">${esc(typeof pre === 'string' ? pre : '')}</textarea><button class="btn block" type="submit">${esc(L('বুঝে নিন', 'Read it'))}</button></form>`);
submits.smsGo = f => {
  const r = parseSms(f.t.value); if (!r) return toast(L('টাকার অঙ্ক খুঁজে পাইনি', "Couldn't find an amount"));
  const ws = wallets(), w = pickWallet(r.tail);
  if (!ws.length) return toast(L('আগে একটি সঞ্চয়ী/চলতি/MFS হিসাব যোগ করুন', 'Add a savings / current / MFS account first'));
  const opt = ws.map(x => `<option value="${esc(x.a.id)}" ${w === x ? 'selected' : ''}>${esc((x.a.nick || x.a.bank || '') + (x.a.accNo ? ' ···' + String(x.a.accNo).slice(-4) : ''))}</option>`).join('');
  sheet(`<form data-submit="smsSave"><h3>${esc(L('এটা কি ঠিক?', 'Is this right?'))}</h3>
    ${fld(L('জমা না খরচ', 'Direction'), `<select name="dir"><option value="-1" ${r.dir < 0 ? 'selected' : ''}>${esc(L('খরচ / বের হলো', 'Money out'))}</option><option value="1" ${r.dir > 0 ? 'selected' : ''}>${esc(L('জমা / ঢুকলো', 'Money in'))}</option></select>`)}
    ${fld(L('টাকা (৳)', 'Amount (৳)'), `<input name="amt" inputmode="decimal" value="${r.amt}">`)}${fld(L('তারিখ', 'Date'), `<input type="date" name="d" value="${esc(r.d)}">`)}
    ${fld(L('কোন হিসাব', 'Account'), `<select name="w">${opt}</select>`)}${fld(L('নোট', 'Note'), `<input name="n" value="${esc(L('এসএমএস থেকে', 'From SMS'))}">`)}
    ${(() => { const m = r.dir <= 0 ? matchInst(r.amt, w?.a.id) : null; return m ? `<div class="card flat" style="margin:8px 0"><small>${esc(L('এই অঙ্কের একটি কিস্তি বাকি আছে: ', 'An instalment of this amount is pending: '))}<b>${esc(accTitle(m.x.a))}</b></small><button type="button" class="btn xs" style="margin-top:6px" data-act="smsInst" data-id="${esc(m.x.a.id)}" data-no="${m.no}" data-d="${esc(r.d)}">${icon('check')} ${esc(L('নতুন লেনদেন নয় · কিস্তি Done করুন', 'Not a new entry · mark that instalment Done'))}</button></div>` : ''; })()}
    ${r.bal != null ? `<p class="mut sm">${esc(L('মেসেজে ব্যালেন্স আছে: ', 'Message shows balance: '))}${esc(fmtMoney(r.bal))}</p>` : ''}
    <button class="btn block" type="submit">${icon('check')} ${esc(L('লেনদেন যোগ করুন', 'Add transaction'))}</button></form>`);
};
submits.smsSave = f => {
  const a = accRows().find(x => x.a.id === f.w.value)?.a, v = parseNum(normDigits(f.amt.value)), dir = Number(f.dir.value) || -1;
  if (!a || !(v > 0)) return toast(L('টাকার অঙ্ক দিন', 'Enter an amount'));
  put('accounts', addTx(a, dir * v, f.n.value, isISO(f.d.value) ? f.d.value : todayISO())); closeSheet(); toast(L('যোগ হয়েছে ✓', 'Added ✓')); rerender();
};

/* ---------- savings goals (name, target, saved so far, optional date) ---------- */
export const goals = () => (settings().goals || []).map(g => { const x = g.acc && activeRows().find(y => y.a.id === g.acc); return x ? { ...g, saved: Math.round(nowOf(x).value * 100) / 100 } : g; });   // a linked goal fills itself
export const goalFlag = id => goals().filter(g => g.acc === id).map(g => `<button class="gflag" data-act="goalOpen" data-id="${esc(g.id)}">${icon('flag')} ${esc(g.name)} · ${esc(fmtNum(Math.min(100, Math.round(g.saved / (g.target || 1) * 100))))}%</button>`).join('');
const gid = () => Math.random().toString(36).slice(2, 8);
/* goals live INSIDE the wealth ladder card now (one place, no separate goal card) */
const perMonth = x => { const left = (Number(x.target) || 0) - (Number(x.saved) || 0); if (!x.by || left <= 0) return ''; const t = todayISO(), m = (+x.by.slice(0, 4) - +t.slice(0, 4)) * 12 + (+x.by.slice(5, 7) - +t.slice(5, 7)); return x.by <= t ? ' · ' + esc(L('সময় পেরিয়ে গেছে', 'past the date')) : ' · ' + esc(L(`মাসে ${fmtMoney(left / Math.max(1, m))} লাগবে`, `needs ${fmtMoney(left / Math.max(1, m))} a month`)); };
export function goalRows() {
  const g = goals(); if (!g.length) return '';
  return `<div class="lgoals"><b>${esc(L('আমার লক্ষ্য', 'My goals'))}</b>${g.map(x => { const p = Math.min(100, Math.round((Number(x.saved) || 0) / (Number(x.target) || 1) * 100)); return `<button class="set" style="width:100%;border:0;background:none;cursor:pointer;color:inherit;text-align:left;display:block" data-act="goalOpen" data-id="${esc(x.id)}"><div class="row" style="justify-content:space-between"><span>${esc(x.name)}</span><b>${fmtNum(p)}%</b></div><div style="height:8px;border-radius:6px;background:var(--soft);overflow:hidden;margin-top:4px"><i style="display:block;height:100%;width:${p}%;background:var(--ac)"></i></div><small class="mut">${esc(fmtMoney(x.saved || 0))} / ${esc(fmtMoney(x.target))}${x.by ? ' · ' + esc(fmtDate(x.by)) : ''}${perMonth(x)}</small></button>`; }).join('')}<button class="btn xs soft" data-act="goalOpen" data-id="">${icon('plus')} ${esc(L('নতুন লক্ষ্য', 'New goal'))}</button></div>`;
}
acts.goalOpen = el => {
  const x = goals().find(y => y.id === el.dataset.id) || {};
  sheet(`<form data-submit="goalSave"><h3>${esc(x.id ? L('লক্ষ্য', 'Goal') : L('নতুন লক্ষ্য', 'New goal'))}</h3><input type="hidden" name="id" value="${esc(x.id || '')}">
  ${fld(L('নাম', 'Name'), `<input name="name" required value="${esc(x.name || '')}">`)}${fld(L('লক্ষ্যমাত্রা (৳)', 'Target (৳)'), `<input name="target" required inputmode="decimal" value="${esc(x.target ?? '')}">`)}${fld(L('এখন পর্যন্ত জমেছে (৳)', 'Saved so far (৳)'), `<input name="saved" inputmode="decimal" value="${esc(x.saved ?? '')}">`)}${fld(L('কোন হিসাবে জমছে (ঐচ্ছিক)', 'Which account is it in (optional)'), `<select name="acc"><option value="">${esc(L('নিজে লিখব', 'I will type it'))}</option>${activeRows().filter(y => !LIAB_TYPES.includes(y.a.type)).map(y => `<option value="${esc(y.a.id)}"${x.acc === y.a.id ? ' selected' : ''}>${esc([accTitle(y.a), bankShort(y.a.bank)].filter(Boolean).join(' · '))}</option>`).join('')}</select>`, L('বেছে নিলে জমার ঘর নিজে ভরবে', 'If chosen, the saved amount follows that account'))}${fld(L('কবের মধ্যে (ঐচ্ছিক)', 'By when (optional)'), `<input type="date" name="by" value="${esc(x.by || '')}">`)}
  <div class="row2">${x.id ? `<button type="button" class="btn soft" style="color:var(--bad)" data-act="goalDel" data-id="${esc(x.id)}">${icon('trash')} ${esc(L('মুছুন', 'Delete'))}</button>` : '<span></span>'}<button class="btn" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></div></form>`);
};
submits.goalSave = f => {
  const n = v => { const q = parseNum(normDigits(String(v || ''))); return Number.isFinite(q) ? q : 0; }, target = n(f.target.value); if (!f.name.value.trim() || !(target > 0)) return toast(L('নাম ও লক্ষ্যমাত্রা দিন', 'Enter a name and target'));
  const rec = { id: f.id.value || gid(), name: f.name.value.trim(), target, saved: n(f.saved.value), by: isISO(f.by.value) ? f.by.value : '', acc: f.acc?.value || '' };
  const l = goals().filter(y => y.id !== rec.id); saveSettings({ goals: [...l, rec] }); closeSheet(); rerender();
};
acts.goalDel = el => { saveSettings({ goals: goals().filter(y => y.id !== el.dataset.id) }); closeSheet(); rerender(); };

/* ---------- gentle reminders on home: real bank balance at month end, income-tax return window ---------- */
import { dev } from './device.js';
import { APP_VERSION } from './config.js';
export function reminderRows() {
  const t = todayISO(), d = new Date(t + 'T00:00:00'), day = d.getDate(), last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), out = [];
  const seen = dev.get().remSeen || {}, card = (k, ic, bn, en, act, lb) => out.push(`<div class="nrow">${icon(ic)}<div style="flex:1;min-width:0"><b>${esc(L(bn, en))}</b>${act ? `<div style="margin-top:6px"><button class="btn xs soft" data-act="${act[0]}" data-to="${act[1] || ''}">${esc(L(lb[0], lb[1]))}</button></div>` : ''}</div><button class="x" data-act="remHide" data-k="${k}" aria-label="x">${icon('x')}</button></div>`);
  const monthKey = t.slice(0, 7);
  if ((day >= last - 2 || day <= 2) && wallets().length && seen.bal !== monthKey) card('bal', 'bank', 'মাস শেষ · ব্যাংকের অ্যাপ দেখে আসল ব্যালেন্সটা একবার মিলিয়ে নিন', 'Month end · compare the real balance in your bank app', ['go', 'assets'], ['হিসাব দেখুন', 'Open accounts']);
  const md = t.slice(5);
  if (md >= '10-15' && md <= '11-30' && seen.tax !== t.slice(0, 4)) card('tax', 'doc', 'আয়কর রিটার্নের সময় · সাধারণত ৩০ নভেম্বরের মধ্যে (এনবিআর বাড়াতেও পারে, তাই এনবিআরের ঘোষণা দেখে নিন)', 'Income-tax return season · normally due by 30 Nov (NBR may extend; check its notice)', ['go', 'tax'], ['কর-বছরের হিসাব', 'Tax-year summary']);
  // a bank account nobody has touched for ~6+ months: banks differ (6 months to 1 year), so this only says "check", never "it is dormant"
  for (const x of wallets().slice(0, 40)) {
    const a = x.a, last = [a.balDate, a.start, ...(a.tx || []).slice(-1).map(q => q.d)].filter(Boolean).sort().pop();
    if (last && (Date.parse(t) - Date.parse(last)) / 864e5 >= 183 && seen['d' + a.id] !== t.slice(0, 4) && out.length < 4) card('d' + a.id, 'bank', `${accTitle(a)} · অনেকদিন কোনো লেনদেন লেখা নেই। ব্যাংকভেদে ৬ মাস থেকে ১ বছর লেনদেন না থাকলে অ্যাকাউন্ট নিষ্ক্রিয় হতে পারে · আপনার ব্যাংকের নিয়ম দেখে নিন`, `${accTitle(a)} · no activity noted for a long while. Many banks mark an account inactive after 6–12 months without a transaction (rules differ) · check your bank's rule`, ['go', 'a/' + a.id], ['হিসাব দেখুন', 'Open account']);
  }
  return out.join('');
}
acts.remHide = el => { const k = el.dataset.k, s = { ...(dev.get().remSeen || {}) }; s[k] = k === 'bal' ? todayISO().slice(0, 7) : todayISO().slice(0, 4); dev.set({ remSeen: s }); rerender(); };

/* ---------- one-tap error report (no money data): version, screen, last errors, counts only ---------- */
const errLog = []; const keep = m => { errLog.push(new Date().toISOString().slice(0, 19) + ' ' + String(m).slice(0, 300)); if (errLog.length > 20) errLog.shift(); };
if (typeof window !== 'undefined') { window.addEventListener('error', e => keep(e.message + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno)); window.addEventListener('unhandledrejection', e => keep('promise: ' + (e.reason?.message || e.reason))); }
acts.errReport = async () => {
  const types = {}; for (const x of accRows()) types[x.a.type] = (types[x.a.type] || 0) + 1;
  const txt = ['Save, Track, & Invest · error report (no amounts, names or numbers included)', 'version: ' + APP_VERSION, 'time: ' + new Date().toISOString(), 'screen: ' + location.hash, 'lang: ' + document.documentElement.lang, 'viewport: ' + innerWidth + 'x' + innerHeight, 'device: ' + (matchMedia('(pointer:coarse)').matches ? 'phone/tablet' : 'desktop') + ', ' + (navigator.userAgent.match(/(Firefox|Edg|Chrome|Safari)\/[\d.]+/) || ['?'])[0] + ', lang ' + navigator.language + ', ' + (navigator.onLine ? 'online' : 'offline') + (matchMedia('(display-mode: standalone)').matches ? ', installed' : ''),
    'data version: ' + (S.vault?.v ?? '?') + ', last self-checks: ' + (dev.get().selfChk || 'ok'), 'last error kinds: ' + ([...new Set(errLog.slice(-5).map(x => x.slice(20).replace(/[0-9]+/g, '#').slice(0, 40)))].join(' | ') || '(none)'),
    'agent: ' + navigator.userAgent, 'accounts by type: ' + JSON.stringify(types), '', 'recent errors:', ...(errLog.length ? errLog : ['(none)'])].join('\n');
  const blob = new Blob([txt], { type: 'text/plain' }), file = new File([blob], 'sti-error-report.txt', { type: 'text/plain' });
  try { if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Save, Track, & Invest · ' + APP_VERSION, text: 'sahahridoy95@gmail.com' }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'sti-error-report.txt'; a.click(); location.href = 'mailto:sahahridoy95@gmail.com?subject=' + encodeURIComponent('Save, Track, & Invest · ' + APP_VERSION) + '&body=' + encodeURIComponent(txt.slice(0, 1500)); } } catch { /* cancelled */ }
};

/* ---------- photo / slip attached to an account (kept on this phone only; not in cloud backup) ---------- */
import { db } from './db.js';
export const photoBtn = a => `<button class="link" style="padding:0 0 8px;font-size:.85rem" data-act="photoOpen" data-id="${esc(a.id)}">${icon('doc')} ${esc(L('ছবি / স্লিপ', 'Photo / slip'))}</button>`;
const shrink = file => new Promise((res, rej) => { const im = new Image(), u = URL.createObjectURL(file); im.onload = () => { const k = Math.min(1, 1400 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', .8)); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('img')); }; im.src = u; });
acts.photoOpen = async el => {
  const id = el.dataset.id, cur = await db.get('kv', 'photo:' + id).catch(() => null);
  sheet(`<h3>${esc(L('ছবি / স্লিপ', 'Photo / slip'))}</h3>${cur ? `<img src="${cur}" alt="" style="width:100%;border-radius:12px;margin-bottom:10px">` : `<p class="mut">${esc(L('এখনো কোনো ছবি নেই।', 'No photo yet.'))}</p>`}<p class="mut sm">${esc(L('ছবিটি শুধু এই ফোনে থাকে · ব্যাকআপ বা ক্লাউডে যায় না।', 'The photo stays on this phone only · it is not in backups or cloud.'))}</p>
  <input type="file" accept="image/*" id="phFile" hidden><div class="row2"><button class="btn" data-act="photoPick" data-id="${esc(id)}">${icon('plus')} ${esc(cur ? L('বদলান', 'Replace') : L('ছবি যোগ', 'Add photo'))}</button>${cur ? `<button class="btn soft" style="color:var(--bad)" data-act="photoDel" data-id="${esc(id)}">${icon('trash')} ${esc(L('মুছুন', 'Delete'))}</button>` : '<span></span>'}</div>`);
};
acts.photoPick = el => { const f = document.getElementById('phFile'); if (!f) return; const id = el.dataset.id; f.onchange = async () => { const file = f.files?.[0]; if (!file) return; try { await db.put('kv', await shrink(file), 'photo:' + id); toast(L('সংরক্ষিত ✓', 'Saved ✓')); acts.photoOpen({ dataset: { id } }); } catch { toast(L('ছবিটি পড়া যায়নি', "Couldn't read that image")); } }; f.click(); };
acts.photoDel = async el => { await db.del('kv', 'photo:' + el.dataset.id).catch(() => {}); closeSheet(); toast(L('মুছে ফেলা হয়েছে ✓', 'Deleted ✓')); };
acts.goalList = () => sheet(`<h3>${esc(L('সঞ্চয়ের লক্ষ্য', 'Savings goals'))}</h3>${goals().length ? goals().map(x => `<button class="set" style="width:100%;border:0;background:none;cursor:pointer;color:inherit;text-align:left" data-act="goalOpen" data-id="${esc(x.id)}"><div><b>${esc(x.name)}</b><small class="mut">${esc(fmtMoney(x.saved || 0))} / ${esc(fmtMoney(x.target))}</small></div>${icon('next')}</button>`).join('') : `<p class="mut">${esc(L('এখনো কোনো লক্ষ্য নেই · কত জমাতে চান ঠিক করুন, হোমে কতটা হলো দেখাবে।', 'No goals yet · set one and home will show the progress.'))}</p>`}<button class="btn block" style="margin-top:10px" data-act="goalOpen" data-id="">${icon('plus')} ${esc(L('নতুন লক্ষ্য', 'New goal'))}</button>`);
const toolRow = (act, to, ic, bn, en, sb, se) => `<button class="set" style="width:100%;border:0;background:none;cursor:pointer;color:inherit;text-align:left" data-act="${act}" ${to ? `data-to="${to}"` : ''}><div style="display:flex;align-items:center;gap:12px;min-width:0"><span class="shi">${icon(ic)}</span><div style="min-width:0"><b>${esc(L(bn, en))}</b><small class="mut" style="display:block">${esc(L(sb, se))}</small></div></div>${icon('next')}</button>`;
export const toolsRows = () => { const row = toolRow;
  return row('sysInfo', '', 'shield', 'ফোনের অনুমতি ও জায়গা', 'Permissions & storage', 'নোটিফিকেশন, লোকেশন, কতটুকু জায়গা নিচ্ছে', 'Notifications, location, how much space it uses'); };

/* ---------- phone clock sanity: every figure here depends on today's date, so warn once a day if the clock is far off ---------- */
export async function dateCheck() {
  { const t = takeShared(); if (t) acts.smsOpen(null, t); }
  selfCheck(); sweepOrphans();
  { const t = todayISO(), fy = t.slice(0, 4); if (t.slice(5, 7) === '07' && Number(t.slice(8)) <= 15 && dev.get().fyNote !== fy) { dev.set({ fyNote: fy }); setTimeout(() => { if (!document.getElementById('sheet')) sheet(`<h3>${esc(L('নতুন অর্থবছর শুরু', 'A new financial year'))}</h3><p class="mut">${esc(L(`${fmtNum(Number(fy) - 1, 0).replace(/,/g, '')}–${fmtNum(Number(fy), 0).replace(/,/g, '')} অর্থবছরের সুদ ও কর এখন হিসাব করা যাবে।`, `Last year's (${Number(fy) - 1}–${fy}) interest and tax can now be reviewed.`))}</p><button class="btn block" data-act="go" data-to="tax">${esc(L('কর ও বছরের হিসাব দেখুন', 'Open tax & year summary'))}</button>`); }, 1500); } }
  try {
    if (!navigator.onLine || dev.get().dateWarn === todayISO()) return;
    const r = await fetch('./whatsnew.json?sti-time=' + Date.now(), { method: 'HEAD', cache: 'no-store' }), h = r.ok && r.headers.get('date'); if (!h) return;
    const days = (Date.now() - Date.parse(h)) / 864e5;
    if (Math.abs(days) >= 1.5) { dev.set({ dateWarn: todayISO() }); toast(L(`ফোনের তারিখ ${Math.round(Math.abs(days))} দিন ${days > 0 ? 'এগিয়ে' : 'পিছিয়ে'} মনে হচ্ছে · কিস্তি/মেয়াদের হিসাব ভুল আসতে পারে, ফোনের তারিখ ঠিক করুন`, `Your phone's date looks ${Math.round(Math.abs(days))} day(s) ${days > 0 ? 'ahead' : 'behind'} · instalment and maturity dates may be off; fix the phone date`)); }
  } catch { /* offline */ }
}

/* ---------- self-check at open (B1) and orphan sweeper (B2): silent, never shows amounts ---------- */
export async function selfCheck() {
  const bad = [];
  try {
    const list = activeRows(), t = totals(list), sum = Object.values(t.byType).reduce((n, b) => n + b.value, 0);
    if (![t.value, t.invested, t.earned].every(Number.isFinite)) bad.push('totals-not-finite');
    if (Math.abs(sum - t.value) > 1) bad.push('parts-differ-from-total');
    const ids = new Set(Object.keys(S.vault?.accounts || {}));
    for (const x of list) {
      if (x.a.payFrom && !ids.has(x.a.payFrom)) bad.push('missing-wallet-link');
      if (x.a.boWallet && !ids.has(x.a.boWallet)) bad.push('missing-bo-link');
    }
  } catch (e) { bad.push('check-crashed'); }
  const kinds = [...new Set(bad)];
  if (kinds.length) { keep('self-check: ' + kinds.join(',')); dev.set({ selfChk: kinds.join(',') }); } else if (dev.get().selfChk) dev.set({ selfChk: '' });
  return kinds;
}
export async function sweepOrphans() {
  try {
    if (dev.get().sweptOn === todayISO()) return 0;
    const live = new Set(Object.values(S.vault?.accounts || {}).filter(a => a && !a.del).map(a => a.id)); let n = 0;
    for (const k of await db.keys('kv')) if (typeof k === 'string' && k.startsWith('photo:') && !live.has(k.slice(6))) { await db.del('kv', k); n++; }
    dev.set({ sweptOn: todayISO() }); return n;
  } catch { return 0; }
}

/* ---------- permissions status + storage use (B22 + B23): looks only, no switches ---------- */
const mb = n => fmtNum(Math.round(n / 1048576 * 10) / 10, 1) + ' MB';
acts.sysInfo = async () => {
  const q = async n => { try { return (await navigator.permissions.query({ name: n })).state; } catch { return 'unknown'; } };
  const st = { granted: [L('চালু ✓', 'Allowed ✓'), 'ok'], denied: [L('বন্ধ', 'Blocked'), 'bad'], prompt: [L('এখনো জিজ্ঞেস করা হয়নি', 'Not asked yet'), 'mut'], unknown: [L('জানা যায়নি', 'Unknown'), 'mut'] };
  const n = 'Notification' in window ? ({ granted: 'granted', denied: 'denied', default: 'prompt' })[Notification.permission] : 'unknown', loc = await q('geolocation');
  let persisted = 'unknown'; try { persisted = (await navigator.storage.persisted()) ? 'granted' : 'prompt'; } catch { /* ignore */ }
  let use = 0, quota = 0; try { const e = await navigator.storage.estimate(); use = e.usage || 0; quota = e.quota || 0; } catch { /* ignore */ }
  let photos = 0, snaps = 0; try { for (const k of await db.keys('kv')) { if (typeof k !== 'string') continue; const v = await db.get('kv', k); const sz = typeof v === 'string' ? v.length : JSON.stringify(v ?? '').length; if (k.startsWith('photo:')) photos += sz; else if (/snap|^sn:/.test(k)) snaps += sz; } } catch { /* ignore */ }
  const row = (t, v, how) => `<div class="kv"><span>${esc(t)}</span><b class="${v[1]}">${esc(v[0])}</b></div>${v[1] === 'ok' || !how ? '' : `<p class="mut sm" style="margin:-2px 0 8px">${esc(how)}</p>`}`;
  sheet(`<h3>${esc(L('ফোনের অনুমতি ও জায়গা', 'Permissions & storage'))}</h3>
    ${row(L('নোটিফিকেশন', 'Notifications'), st[n], L('ফোনের সেটিংস → অ্যাপ → এই অ্যাপ → নোটিফিকেশন থেকে চালু করুন।', 'Phone Settings → Apps → this app → Notifications.'))}
    ${row(L('লোকেশন (আবহাওয়ার জন্য)', 'Location (for weather)'), st[loc], L('ব্রাউজার/অ্যাপের সাইট সেটিংস থেকে লোকেশন অনুমতি দিন।', 'Allow location in the browser / app site settings.'))}
    ${row(L('ডেটা সুরক্ষিত রাখা', 'Protected storage'), persisted === 'granted' ? [L('সুরক্ষিত ✓', 'Protected ✓'), 'ok'] : [L('ফোন জায়গা কম হলে মুছতে পারে', 'Phone may clear it if space is low'), 'mut'], L('অ্যাপটি হোম স্ক্রিনে ইনস্টল করলে ডেটা বেশি সুরক্ষিত থাকে।', 'Installing to the home screen keeps data safer.'))}
    <div class="sec" style="margin-top:12px"><h3>${esc(L('কতটুকু জায়গা নিচ্ছে', 'Space used'))}</h3></div>
    <div class="kv"><span>${esc(L('মোট', 'Total'))}</span><b>${esc(mb(use))}${quota ? ` <small class="mut">/ ${esc(mb(quota))}</small>` : ''}</b></div>
    <div class="kv"><span>${esc(L('ছবি / স্লিপ', 'Photos / slips'))}</span><b>${esc(mb(photos))}</b></div>
    <div class="kv"><span>${esc(L('স্বয়ংক্রিয় সংরক্ষণ-কপি', 'Automatic safety copies'))}</span><b>${esc(mb(snaps))}</b></div>
    <button class="btn soft block" style="margin-top:10px" data-act="sysClean">${esc(L('অপ্রয়োজনীয় জমা পরিষ্কার', 'Clean leftovers'))}</button>`);
};
acts.sysClean = async () => { dev.set({ sweptOn: '' }); const n = await sweepOrphans(); closeSheet(); toast(n ? L(`${fmtNum(n)}টি অপ্রয়োজনীয় ছবি মুছেছে ✓`, `Removed ${n} leftover photo(s) ✓`) : L('পরিষ্কার করার মতো কিছু নেই ✓', 'Nothing to clean ✓')); };

export const addShortcuts = () => toolRow('goalList', '', 'piggy', 'সঞ্চয়ের লক্ষ্য', 'Savings goals', 'লক্ষ্য ঠিক করুন, কত জমল দেখুন', 'Set a goal and track progress') + toolRow('smsOpen', '', 'receipt', 'মেসেজ পেস্ট', 'Paste a message', 'ব্যাংক/কার্ড/বিকাশের এসএমএস থেকে লেনদেন', 'Add a transaction from a bank / card / MFS SMS');
