// SMS paste helper (the user pastes a bank/card/MFS message; the app never reads SMS) and savings goals.
import { L, fmtMoney, fmtNum, fmtDate } from './i18n.js';
import { esc, todayISO, parseNum, normDigits, isISO } from './util.js';
import { acts, submits, icon, fld, sheet, closeSheet, toast } from './ui.js';
import { accRows } from './data.js';
import { put, settings, saveSettings } from './store.js';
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

acts.smsOpen = () => sheet(`<form data-submit="smsGo"><h3>${esc(L('মেসেজ পেস্ট করুন', 'Paste a message'))}</h3><p class="mut sm">${esc(L('ব্যাংক/কার্ড/বিকাশের এসএমএস কপি করে এখানে বসান। অ্যাপ নিজে এসএমএস পড়ে না।', 'Copy a bank / card / MFS SMS and paste it here. The app never reads your SMS.'))}</p><textarea name="t" rows="5" required style="width:100%"></textarea><button class="btn block" type="submit">${esc(L('বুঝে নিন', 'Read it'))}</button></form>`);
submits.smsGo = f => {
  const r = parseSms(f.t.value); if (!r) return toast(L('টাকার অঙ্ক খুঁজে পাইনি', "Couldn't find an amount"));
  const ws = wallets(), w = pickWallet(r.tail);
  if (!ws.length) return toast(L('আগে একটি সঞ্চয়ী/চলতি/MFS হিসাব যোগ করুন', 'Add a savings / current / MFS account first'));
  const opt = ws.map(x => `<option value="${esc(x.a.id)}" ${w === x ? 'selected' : ''}>${esc((x.a.nick || x.a.bank || '') + (x.a.accNo ? ' ···' + String(x.a.accNo).slice(-4) : ''))}</option>`).join('');
  sheet(`<form data-submit="smsSave"><h3>${esc(L('এটা কি ঠিক?', 'Is this right?'))}</h3>
    ${fld(L('জমা না খরচ', 'Direction'), `<select name="dir"><option value="-1" ${r.dir < 0 ? 'selected' : ''}>${esc(L('খরচ / বের হলো', 'Money out'))}</option><option value="1" ${r.dir > 0 ? 'selected' : ''}>${esc(L('জমা / ঢুকলো', 'Money in'))}</option></select>`)}
    ${fld(L('টাকা (৳)', 'Amount (৳)'), `<input name="amt" inputmode="decimal" value="${r.amt}">`)}${fld(L('তারিখ', 'Date'), `<input type="date" name="d" value="${esc(r.d)}">`)}
    ${fld(L('কোন হিসাব', 'Account'), `<select name="w">${opt}</select>`)}${fld(L('নোট', 'Note'), `<input name="n" value="${esc(L('এসএমএস থেকে', 'From SMS'))}">`)}
    ${r.bal != null ? `<p class="mut sm">${esc(L('মেসেজে ব্যালেন্স আছে: ', 'Message shows balance: '))}${esc(fmtMoney(r.bal))}</p>` : ''}
    <button class="btn block" type="submit">${icon('check')} ${esc(L('লেনদেন যোগ করুন', 'Add transaction'))}</button></form>`);
};
submits.smsSave = f => {
  const a = accRows().find(x => x.a.id === f.w.value)?.a, v = parseNum(normDigits(f.amt.value)), dir = Number(f.dir.value) || -1;
  if (!a || !(v > 0)) return toast(L('টাকার অঙ্ক দিন', 'Enter an amount'));
  put('accounts', addTx(a, dir * v, f.n.value, isISO(f.d.value) ? f.d.value : todayISO())); closeSheet(); toast(L('যোগ হয়েছে ✓', 'Added ✓')); rerender();
};

/* ---------- savings goals (name, target, saved so far, optional date) ---------- */
export const goals = () => settings().goals || [];
const gid = () => Math.random().toString(36).slice(2, 8);
export function goalCard() {
  const g = goals(); if (!g.length) return '';
  return `<div class="card"><b>${esc(L('আমার লক্ষ্য', 'My goals'))}</b>${g.map(x => { const p = Math.min(100, Math.round((Number(x.saved) || 0) / (Number(x.target) || 1) * 100)); return `<button class="set" style="width:100%;border:0;background:none;cursor:pointer;color:inherit;text-align:left;display:block" data-act="goalOpen" data-id="${esc(x.id)}"><div class="row" style="justify-content:space-between"><span>${esc(x.name)}</span><b>${fmtNum(p)}%</b></div><div style="height:8px;border-radius:6px;background:var(--soft);overflow:hidden;margin-top:4px"><i style="display:block;height:100%;width:${p}%;background:var(--ac)"></i></div><small class="mut">${esc(fmtMoney(x.saved || 0))} / ${esc(fmtMoney(x.target))}${x.by ? ' · ' + esc(fmtDate(x.by)) : ''}</small></button>`; }).join('')}<button class="btn xs soft" data-act="goalOpen" data-id="">${icon('plus')} ${esc(L('নতুন লক্ষ্য', 'New goal'))}</button></div>`;
}
acts.goalOpen = el => {
  const x = goals().find(y => y.id === el.dataset.id) || {};
  sheet(`<form data-submit="goalSave"><h3>${esc(x.id ? L('লক্ষ্য', 'Goal') : L('নতুন লক্ষ্য', 'New goal'))}</h3><input type="hidden" name="id" value="${esc(x.id || '')}">
  ${fld(L('নাম', 'Name'), `<input name="name" required value="${esc(x.name || '')}">`)}${fld(L('লক্ষ্যমাত্রা (৳)', 'Target (৳)'), `<input name="target" required inputmode="decimal" value="${esc(x.target ?? '')}">`)}${fld(L('এখন পর্যন্ত জমেছে (৳)', 'Saved so far (৳)'), `<input name="saved" inputmode="decimal" value="${esc(x.saved ?? '')}">`)}${fld(L('কবের মধ্যে (ঐচ্ছিক)', 'By when (optional)'), `<input type="date" name="by" value="${esc(x.by || '')}">`)}
  <div class="row2">${x.id ? `<button type="button" class="btn soft" style="color:var(--bad)" data-act="goalDel" data-id="${esc(x.id)}">${icon('trash')} ${esc(L('মুছুন', 'Delete'))}</button>` : '<span></span>'}<button class="btn" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></div></form>`);
};
submits.goalSave = f => {
  const n = v => { const q = parseNum(normDigits(String(v || ''))); return Number.isFinite(q) ? q : 0; }, target = n(f.target.value); if (!f.name.value.trim() || !(target > 0)) return toast(L('নাম ও লক্ষ্যমাত্রা দিন', 'Enter a name and target'));
  const rec = { id: f.id.value || gid(), name: f.name.value.trim(), target, saved: n(f.saved.value), by: isISO(f.by.value) ? f.by.value : '' };
  const l = goals().filter(y => y.id !== rec.id); saveSettings({ goals: [...l, rec] }); closeSheet(); rerender();
};
acts.goalDel = el => { saveSettings({ goals: goals().filter(y => y.id !== el.dataset.id) }); closeSheet(); rerender(); };
