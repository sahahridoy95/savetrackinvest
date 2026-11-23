// Credit cards: a liability tracker kept apart from savings. Spend / payment entries, limit, rate with dated changes, annual fee, EMI plans (payable from a savings/current account), guarantors.
import { L, fmtMoney, fmtDate, fmtNum, fmtPct } from '../i18n.js';
import { esc, todayISO, normDigits, parseNum } from '../util.js';
import { icon, acts, submits, inputs, fld, sheet, closeSheet, confirmSheet, toast, kv } from '../ui.js';
import { live, put, remove, newId, settings } from '../store.js';
import { profile, walletRows, accRows } from '../data.js';
import { brandOf, brandStyle } from '../brand.js';
import { addTx } from '../flow.js';
import { outstanding, available, rateOn, nextRate, emiOf, dueInfo, feeInfo, expiring } from '../cardcalc.js';
import { nomFields, readNoms, nomList, nomText } from '../noms.js';
import { go, rerender } from '../main.js';

const mine = () => live('cards').filter(c => c.profileId === profile()?.id && c.status !== 'closed').sort((a, b) => (a.c || 0) - (b.c || 0));
const getC = id => live('cards').find(c => c.id === id);
const num = v => { const q = parseNum(normDigits(String(v ?? ''))); return Number.isFinite(q) ? q : 0; };
const tile = (k, v, cls = '') => `<div class="cst ${cls}"><small>${esc(k)}</small><b>${v}</b></div>`;
const label = c => [c.bank, c.name].filter(Boolean).join(' · ') || L('ক্রেডিট কার্ড', 'Credit card');

/* ---------- list ---------- */
export const Cards = { html() {
  const t = todayISO(), list = mine(), tot = list.reduce((s, c) => s + Math.max(0, outstanding(c)), 0);
  const row = c => { const o = Math.max(0, outstanding(c)), lim = num(c.limit), pc = lim ? Math.min(100, Math.round(o / lim * 100)) : 0, du = dueInfo(c, t);
    return `<button class="card crow" style="${brandStyle(c.bank)}" data-act="go" data-to="card/${esc(c.id)}"><span class="cdot">${icon('card')}</span><span class="cmain"><b>${esc(label(c))}</b><small>${c.last4 ? '•••• ' + esc(c.last4) + ' · ' : ''}${du && o > 0 ? esc(L(`${fmtNum(du.days)} দিনে দেয়`, `due in ${du.days} d`)) : esc(L('বকেয়া নেই', 'Nothing due'))}</small><span class="bar"><i style="width:${pc}%"></i></span></span><span class="cr"><b>${esc(fmtMoney(Math.round(o)))}</b><small>${esc(L('বকেয়া', 'owed'))}</small></span></button>`; };
  return { title: L('কার্ড', 'Cards'), body: `${list.length ? `<div class="card"><div class="chv"><b>${esc(fmtMoney(Math.round(tot)))}</b><small>${esc(L('সব কার্ডে মোট বকেয়া (সঞ্চয়ের হিসাবে ধরা হয় না)', 'Total owed on all cards (not part of your savings)'))}</small></div></div>${list.map(row).join('')}` : `<div class="empty"><p>${esc(L('এখনো কোনো ক্রেডিট কার্ড যোগ করা হয়নি।', 'No credit card yet.'))}</p></div>`}<button class="btn block" data-act="cardForm">${icon('plus')} ${esc(L('ক্রেডিট কার্ড যোগ করুন', 'Add a credit card'))}</button>` };
} };

/* ---------- one card ---------- */
export const Card = { html(id) {
  const c = getC(id); if (!c) return { title: L('কার্ড', 'Cards'), body: `<div class="empty"><p>${esc(L('কার্ডটি পাওয়া যায়নি।', 'Card not found.'))}</p></div>` };
  const t = todayISO(), o = outstanding(c), lim = num(c.limit), av = available(c, t), pc = lim ? Math.max(0, Math.min(100, Math.round(Math.max(0, o) / lim * 100))) : 0, rt = rateOn(c, t), nr = nextRate(c, t), du = dueInfo(c, t), fe = feeInfo(c, t), ex = expiring(c, t);
  const emis = (c.emis || []).map(e => ({ e, m: emiOf(e, t) })), wname = id => accRows().find(x => x.a.id === id)?.a;
  const nm = nomList(c);
  return { title: label(c), body: `<section class="hero" style="${brandStyle(c.bank)}"><small>${esc(L('এখন বকেয়া', 'Owed now'))}</small><div class="big">${esc(fmtMoney(Math.round(Math.max(0, o))))}</div><div class="cbar"><i style="width:${pc}%"></i></div><div class="cmeta"><span>${esc(L('ব্যবহারযোগ্য ', 'Available '))}<b>${esc(fmtMoney(Math.round(av)))}</b></span><span>${esc(L('সীমা ', 'Limit '))}<b>${esc(fmtMoney(lim))}</b></span></div></section>
  <div class="cgrid">${tile(L('সুদের হার', 'Rate'), esc(fmtPct(rt)) + '<small>' + esc(L(' বার্ষিক', ' p.a.')) + '</small>')}${tile(L('কার্ড', 'Card'), c.last4 ? '•••• ' + esc(c.last4) : '—')}${tile(L('মেয়াদ', 'Expiry'), c.expiry ? esc(c.expiry.slice(5) + '/' + c.expiry.slice(2, 4)) : '—', ex != null && ex < 60 ? 'warn' : '')}</div>
  ${du && o > 0 ? `<section class="card">${kv(L('পরের পেমেন্টের শেষ দিন', 'Next due date'), esc(fmtDate(du.date)) + ` (${esc(L(`${fmtNum(du.days)} দিন`, du.days + ' d'))})`)}${kv(L('পুরো বিল', 'Full bill'), esc(fmtMoney(Math.round(du.amt))))}${kv(L('ন্যূনতম', 'Minimum'), esc(fmtMoney(Math.round(du.min))))}<small class="mut">${esc(L(`পুরোটা না দিলে মাসে সুদ ≈ ${fmtMoney(Math.round(du.monthlyInterest))}`, `If not paid in full: interest ≈ ${fmtMoney(Math.round(du.monthlyInterest))} a month`))}</small></section>` : ''}
  ${fe ? `<section class="card">${kv(L('বার্ষিক ফি', 'Annual fee'), esc(fmtMoney(fe.amt)))}${kv(L('পরের নবায়ন', 'Next renewal'), esc(fmtDate(fe.date)) + ` (${esc(L(`${fmtNum(fe.days)} দিন`, fe.days + ' d'))})`)}</section>` : ''}
  ${nr ? `<section class="card">${kv(L('হার বদলাবে', 'Rate changes'), esc(fmtDate(nr.from)))}${kv(L('নতুন হার', 'New rate'), esc(fmtPct(nr.rate)))}</section>` : ''}
  <div class="row2"><button class="btn" data-act="cardTx" data-id="${esc(c.id)}" data-k="spend">${icon('plus')} ${esc(L('খরচ', 'Spend'))}</button><button class="btn soft" data-act="cardTx" data-id="${esc(c.id)}" data-k="pay">${icon('check')} ${esc(L('টাকা দিলাম', 'I paid'))}</button></div>
  <div class="sec"><h3>${esc(L('কিস্তি (EMI)', 'EMI plans'))}</h3></div>
  ${emis.length ? emis.map(({ e, m }) => `<section class="card"><b>${esc(e.title || 'EMI')}</b>${kv(L('মাসে', 'Monthly'), esc(fmtMoney(Math.round(m.amt))))}${kv(L('হয়েছে / মোট', 'Done / total'), esc(fmtNum(m.done) + ' / ' + fmtNum(m.N)))}${kv(L('বাকি আসল', 'Principal left'), esc(fmtMoney(Math.round(m.owed))))}${m.next ? kv(L('পরের কিস্তি', 'Next'), esc(fmtDate(m.next))) : ''}${e.wallet && wname(e.wallet) ? kv(L('যে হিসাব থেকে কাটে', 'Paid from'), esc(wname(e.wallet).bank + ' ' + (wname(e.wallet).accNo || ''))) : ''}${m.fee ? kv(L('প্রসেসিং ফি', 'Fee'), esc(fmtMoney(m.fee))) : ''}<button class="link" style="color:var(--bad)" data-act="emiDel" data-id="${esc(c.id)}" data-e="${esc(e.id)}">${esc(L('এই কিস্তি-পরিকল্পনা মুছুন', 'Remove this plan'))}</button></section>`).join('') : `<p class="mut sm">${esc(L('কোনো EMI নেই।', 'No EMI.'))}</p>`}
  <button class="btn soft block" data-act="emiForm" data-id="${esc(c.id)}">${icon('plus')} ${esc(L('EMI যোগ করুন', 'Add an EMI'))}</button>
  <div class="sec"><h3>${esc(L('লেনদেন', 'Entries'))}</h3></div>
  <section class="card">${(c.tx || []).length ? (c.tx || []).map((x, i) => ({ x, i })).reverse().slice(0, 40).map(({ x, i }) => `<button class="set" style="width:100%;border:0;background:none;text-align:left;cursor:pointer;color:inherit" data-act="cardTxDel" data-id="${esc(c.id)}" data-i="${i}"><div><b>${esc(fmtDate(x.d))}</b><small>${esc(x.note || '')}</small></div><b style="color:var(${x.amt > 0 ? '--bad' : '--ok'})">${x.amt > 0 ? '' : '− '}${esc(fmtMoney(Math.abs(x.amt)))}</b></button>`).join('') : `<p class="mut sm">${esc(L('এখনো কিছু নেই।', 'Nothing yet.'))}</p>`}${(c.tx || []).length ? `<small class="mut">${esc(L('ভুল এন্ট্রিতে চাপ দিলে মুছে ফেলা যায়।', 'Tap an entry to delete it.'))}</small>` : ''}</section>
  <section class="card"><b>${esc(L('হারের ইতিহাস', 'Rate history'))}</b>${(c.rates || []).slice().sort((a, b) => b.from.localeCompare(a.from)).map(r => kv(fmtDate(r.from), esc(fmtPct(r.rate)))).join('')}<button class="btn xs soft" style="margin-top:8px" data-act="rateForm" data-id="${esc(c.id)}">${icon('edit')} ${esc(L('হার বদলেছে', 'Rate changed'))}</button></section>
  ${nm.length ? `<section class="card">${kv(L('গ্যারান্টর', 'Guarantor'), esc(nomText(nm)))}</section>` : ''}
  <div class="row2"><button class="btn soft" data-act="cardForm" data-id="${esc(c.id)}">${icon('edit')} ${esc(L('সম্পাদনা', 'Edit'))}</button><button class="btn soft" style="color:var(--bad)" data-act="cardDel" data-id="${esc(c.id)}">${icon('trash')} ${esc(L('মুছুন', 'Delete'))}</button></div>` };
} };

/* ---------- forms ---------- */
acts.cardForm = el => {
  const c = el?.dataset?.id ? getC(el.dataset.id) : null, banks = [...new Set(accRows().map(x => x.a.bank).filter(Boolean))];
  sheet(`<form data-submit="cardSave"><h3>${esc(c ? L('কার্ড সম্পাদনা', 'Edit card') : L('ক্রেডিট কার্ড যোগ', 'Add credit card'))}</h3><input type="hidden" name="id" value="${esc(c?.id || '')}">
  ${fld(L('ব্যাংক', 'Bank'), `<input name="bank" required list="dlBankC" value="${esc(c?.bank || '')}">`)}<datalist id="dlBankC">${banks.map(b => `<option value="${esc(b)}">`).join('')}</datalist>
  ${fld(L('কার্ডের নাম (যেমন Visa Platinum)', 'Card name'), `<input name="name" value="${esc(c?.name || '')}">`)}
  <div class="row2">${fld(L('শেষ ৪ সংখ্যা', 'Last 4 digits'), `<input name="last4" inputmode="numeric" maxlength="4" value="${esc(c?.last4 || '')}">`, L('পুরো নম্বর রাখছি না — নিরাপত্তার জন্য', 'Full number is not stored, for safety'))}${fld(L('মেয়াদ শেষ', 'Expiry'), `<input type="month" name="expiry" value="${esc(c?.expiry || '')}">`)}</div>
  <div class="row2">${fld(L('ক্রেডিট লিমিট (৳)', 'Credit limit (৳)'), `<input name="limit" inputmode="decimal" required value="${esc(c?.limit || '')}">`)}${fld(L('বার্ষিক ফি (৳)', 'Annual fee (৳)'), `<input name="annualFee" inputmode="decimal" value="${esc(c?.annualFee || '')}">`)}</div>
  ${fld(L('কার্ড নেওয়ার / শেষ নবায়নের তারিখ', 'Card issued / last renewed'), `<input type="date" name="opened" value="${esc(c?.opened || '')}">`, L('এর বার্ষিকীতে ফি ধরা হবে', 'The fee falls on its anniversary'))}
  ${c ? '' : fld(L('সুদের হার (বার্ষিক %)', 'Interest rate (% p.a.)'), `<input name="rate" inputmode="decimal" required>`)}
  <div class="row2">${fld(L('স্টেটমেন্টের তারিখ (মাসের)', 'Statement day'), `<input name="billDay" inputmode="numeric" value="${esc(c?.billDay || '')}">`)}${fld(L('পেমেন্টের শেষ তারিখ (মাসের)', 'Payment due day'), `<input name="dueDay" inputmode="numeric" value="${esc(c?.dueDay || '')}">`)}</div>
  ${fld(L('ন্যূনতম পেমেন্ট %', 'Minimum payment %'), `<input name="minPct" inputmode="decimal" value="${esc(c?.minPct || 5)}">`)}
  ${nomFields(c, L('গ্যারান্টর', 'Guarantor'))}
  <button class="btn block" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></form>`);
};
submits.cardSave = f => {
  const old = f.id.value ? getC(f.id.value) : null, nm = readNoms(f.nominee.value, f.nominee2.value, f.nomPct.value); if (nm.err) return toast(nm.err);
  const l4 = normDigits(f.last4.value).replace(/\D/g, '').slice(-4), lim = num(f.limit.value); if (!(lim > 0)) return toast(L('লিমিট দিন', 'Enter the limit'));
  const day = v => { const q = Math.round(num(v)); return q >= 1 && q <= 31 ? q : undefined; };
  const rec = { ...(old || { id: newId(), profileId: profile()?.id, c: Date.now(), tx: [], emis: [] }), bank: f.bank.value.trim(), name: f.name.value.trim(), last4: l4, expiry: f.expiry.value, limit: lim, annualFee: num(f.annualFee.value), opened: f.opened.value, billDay: day(f.billDay.value), dueDay: day(f.dueDay.value), minPct: num(f.minPct.value) || 5, noms: nm.noms, nominee: nm.nominee };
  if (!old) rec.rates = [{ from: f.opened.value || todayISO(), rate: num(f.rate.value) }];
  put('cards', rec); closeSheet(); toast(L('সংরক্ষিত ✓', 'Saved ✓')); if (!old) go('card/' + rec.id); else rerender();
};
acts.cardDel = async el => { const c = getC(el.dataset.id); if (!c || !await confirmSheet({ title: L('কার্ডটি মুছবেন?', 'Delete this card?'), text: L('এর সব এন্ট্রি ও EMI মুছে যাবে।', 'All its entries and EMI plans go too.'), ok: L('মুছুন', 'Delete') })) return; remove('cards', c.id); go('cards'); };

acts.cardTx = el => { const c = getC(el.dataset.id), pay = el.dataset.k === 'pay'; if (!c) return; const ws = walletRows();
  sheet(`<form data-submit="cardTxSave"><h3>${esc(pay ? L('কার্ডের বিল দিলাম', 'Card payment') : L('কার্ডে খরচ', 'Card spend'))}</h3><input type="hidden" name="id" value="${esc(c.id)}"><input type="hidden" name="k" value="${pay ? 'pay' : 'spend'}">
  ${fld(L('টাকা (৳)', 'Amount (৳)'), `<input name="amt" inputmode="decimal" required value="${pay ? esc(Math.max(0, Math.round(outstanding(c)))) : ''}">`)}${fld(L('তারিখ', 'Date'), `<input type="date" name="d" value="${esc(todayISO())}" required>`)}${fld(L('নোট', 'Note'), `<input name="note">`)}
  ${pay && ws.length ? `<div class="fld"><span class="lb">${esc(L('যে হিসাব থেকে দিলাম (ঐচ্ছিক)', 'Paid from (optional)'))}</span><select name="from"><option value="">—</option>${ws.map(w => `<option value="${esc(w.a.id)}">${esc((w.a.bank || '') + ' ' + (w.a.accNo || ''))} · ${esc(fmtMoney(Math.round(w.a.balance ?? w.a.principal ?? 0)))}</option>`).join('')}</select></div>` : ''}
  <button class="btn block" type="submit">${esc(L('যোগ করুন', 'Add'))}</button></form>`); };
submits.cardTxSave = f => { const c = getC(f.id.value), v = num(f.amt.value); if (!c || !(v > 0)) return toast(L('অংক দিন', 'Enter an amount')); const pay = f.k.value === 'pay';
  put('cards', { ...c, tx: [...(c.tx || []), { d: f.d.value, amt: pay ? -v : v, note: f.note.value.trim() }].slice(-800) });
  if (pay && f.from?.value) { const w = accRows().find(x => x.a.id === f.from.value)?.a; if (w) put('accounts', addTx(w, -v, L('ক্রেডিট কার্ড বিল', 'Credit card bill'), f.d.value)); }
  closeSheet(); toast(L('যোগ হয়েছে ✓', 'Added ✓')); rerender(); };
acts.cardTxDel = async el => { const c = getC(el.dataset.id), i = Number(el.dataset.i), x = c?.tx?.[i]; if (!x || !await confirmSheet({ title: L('এই এন্ট্রি মুছবেন?', 'Delete this entry?'), text: `${fmtDate(x.d)} · ${fmtMoney(Math.abs(x.amt))}`, ok: L('মুছুন', 'Delete') })) return; put('cards', { ...c, tx: c.tx.filter((_, k) => k !== i) }); rerender(); };

acts.rateForm = el => sheet(`<form data-submit="rateSave"><h3>${esc(L('সুদের হার বদলেছে', 'Rate changed'))}</h3><input type="hidden" name="id" value="${esc(el.dataset.id)}">${fld(L('নতুন হার (বার্ষিক %)', 'New rate (% p.a.)'), `<input name="rate" inputmode="decimal" required>`)}${fld(L('যে তারিখ থেকে কার্যকর', 'Effective from'), `<input type="date" name="from" value="${esc(todayISO())}" required>`, L('এর পর থেকে নতুন হারে হিসাব হবে; আগেরটা আগের হারেই থাকবে।', 'Counted at the new rate from that date; earlier days keep the old rate.'))}<button class="btn block" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></form>`);
submits.rateSave = f => { const c = getC(f.id.value); if (!c) return; put('cards', { ...c, rates: [...(c.rates || []).filter(r => r.from !== f.from.value), { from: f.from.value, rate: num(f.rate.value) }] }); closeSheet(); rerender(); };

acts.emiForm = el => { const ws = walletRows(); sheet(`<form data-submit="emiSave"><h3>${esc(L('EMI যোগ', 'Add EMI'))}</h3><input type="hidden" name="id" value="${esc(el.dataset.id)}">
  ${fld(L('কিসের জন্য', 'What for'), `<input name="title" required placeholder="${esc(L('যেমন: ফোন কেনা', 'e.g. Phone'))}">`)}
  <div class="row2">${fld(L('মোট টাকা (৳)', 'Total (৳)'), `<input name="total" inputmode="decimal" required>`)}${fld(L('কত মাস', 'Months'), `<input name="months" inputmode="numeric" required>`)}</div>
  <div class="row2">${fld(L('সুদ (বার্ষিক %, ০ হলে ০)', 'Rate % p.a. (0 if none)'), `<input name="rate" inputmode="decimal" value="0">`)}${fld(L('প্রসেসিং ফি (৳)', 'Fee (৳)'), `<input name="fee" inputmode="decimal">`)}</div>
  ${fld(L('প্রথম কিস্তির তারিখ', 'First instalment'), `<input type="date" name="start" value="${esc(todayISO())}" required>`)}
  ${ws.length ? `<div class="fld"><span class="lb">${esc(L('যে সঞ্চয়ী/চলতি হিসাব থেকে কাটবে (ঐচ্ছিক)', 'Paid from savings/current (optional)'))}</span><select name="wallet"><option value="">—</option>${ws.map(w => `<option value="${esc(w.a.id)}">${esc((w.a.bank || '') + ' ' + (w.a.accNo || ''))}</option>`).join('')}</select></div>` : ''}
  <button class="btn block" type="submit">${esc(L('যোগ করুন', 'Add'))}</button></form>`); };
submits.emiSave = f => { const c = getC(f.id.value), total = num(f.total.value), months = Math.round(num(f.months.value)); if (!c || !(total > 0) || !(months > 0)) return toast(L('টাকা ও মাস দিন', 'Enter amount and months'));
  put('cards', { ...c, emis: [...(c.emis || []), { id: newId(), title: f.title.value.trim(), total, months, rate: num(f.rate.value), fee: num(f.fee.value), start: f.start.value, wallet: f.wallet?.value || '' }] }); closeSheet(); rerender(); };
acts.emiDel = async el => { const c = getC(el.dataset.id); if (!c || !await confirmSheet({ title: L('এই EMI মুছবেন?', 'Remove this EMI?'), text: L('লিংক করা হিসাবের আগের কাটা টাকা ফেরত হবে না।', 'Amounts already taken from the linked account stay as they are.'), ok: L('মুছুন', 'Remove') })) return; put('cards', { ...c, emis: (c.emis || []).filter(e => e.id !== el.dataset.e) }); rerender(); };
