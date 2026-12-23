// Credit cards: a liability tracker kept apart from savings. Spend / payment entries, limit, rate with dated changes, annual fee, EMI plans (payable from a savings/current account), guarantors.
import { dial } from '../uiparts.js';
import { logoField } from '../logofield.js';
import { L, fmtMoney, fmtDate, fmtNum, fmtPct } from '../i18n.js';
import { esc, todayISO, normDigits, parseNum, diffDays } from '../util.js';
import { icon, acts, submits, inputs, fld, sheet, closeSheet, confirmSheet, toast, kv } from '../ui.js';
import { live, put, remove, newId, settings, addSugg } from '../store.js';
import { profile, walletRows, accRows } from '../data.js';
import { brandStyle, bankKey } from '../brand.js';
import { printDoc } from '../printdoc.js';
import { cardPaper } from '../paper.js';
import '../store.js';
import { addTx } from '../flow.js';
import { outstanding, available, rateOn, nextRate, emiOf, dueInfo, feeInfo, expiring } from '../cardcalc.js';
import { go, rerender } from '../main.js';

const mine = () => live('cards').filter(c => c.profileId === profile()?.id && c.status !== 'closed').sort((a, b) => (a.c || 0) - (b.c || 0));
const getC = id => live('cards').find(c => c.id === id);
const num = v => { const q = parseNum(normDigits(String(v ?? ''))); return Number.isFinite(q) ? q : 0; };
const tile = (k, v, cls = '') => `<div class="cst ${cls}"><small>${esc(k)}</small><b>${v}</b></div>`;
const NETS = () => [['visa', 'Visa'], ['mastercard', 'Mastercard'], ['amex', 'American Express'], ['unionpay', 'UnionPay'], ['other', L('অন্য নেটওয়ার্ক', 'Other network')]];
const netName = c => (NETS().find(x => x[0] === c.network) || [])[1] || '';
const label = c => [c.bank, c.ctype || c.name].filter(Boolean).join(' · ') || L('ক্রেডিট কার্ড', 'Credit card');
const logoOf = name => (settings().bankLogos || {})[bankKey(name)] || '';
/* each card gets its own colour: the issuer's logo colour (or a stable palette colour) and, for a second card of the same issuer, a shifted hue */
const vary = (c, list) => { const k = bankKey(c.bank) + '|' + (c.network || ''), same = list.filter(x => bankKey(x.bank) + '|' + (x.network || '') === k).sort((a, b) => (a.c || 0) - (b.c || 0) || (a.id < b.id ? -1 : 1)), i = Math.max(0, same.findIndex(x => x.id === c.id)), h = [...k].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7) % 6; return { hue: i * 47, br: [1, .84, 1.16, .92, 1.08, .78][i % 6], pat: (h + i) % 6 }; };
const cstyle = (c, list) => { const v = vary(c, list || mine()); return `${brandStyle(c.bank)};--hr:${v.hue}deg;--br:${v.br}`; };
/* full number grouped like the real card (Amex 4-6-5), or the masked form when only the last 4 digits are known */
const grouped = c => { const d = String(c.number || '').replace(/\D/g, ''); if (!d) return '•••• •••• •••• ' + (c.last4 || '••••'); return (d.length === 15 ? d.replace(/^(.{4})(.{6})(.{5})$/, '$1 $2 $3') : d.replace(/(.{4})(?=.)/g, '$1 ')); };
/** a card that looks like a real one: issuer logo (top-left), type (top-right), chip, number, holder, expiry, network (bottom-right) */
const face = (c, list, cls = '') => { const il = logoOf(c.bank), nl = c.network ? logoOf('net ' + c.network) : '', nn = netName(c), exp = c.expiry ? c.expiry.slice(5) + '/' + c.expiry.slice(2, 4) : '';
  return `<div class="cface p${vary(c, list || mine()).pat} ${cls}" style="${cstyle(c, list)}"><i class="cfbg"></i>
    <div class="cft"><span class="cfi">${il ? `<img src="${il}" alt="">` : ''}<b>${esc(il ? '' : c.bank || '')}</b></span><span class="cfk">${esc(c.ctype || c.name || '')}</span></div>
    <div class="cfm"><span class="chip3"></span><svg class="nfc" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 7q4 5 0 10M12 5q6 7 0 14M16 3q8 9 0 18"/></svg></div>
    <div class="cfn">${esc(grouped(c))}</div>
    <div class="cfb"><span class="cfh"><small>${esc(L('কার্ডধারী', 'CARD HOLDER'))}</small><b>${esc((c.holder || '').toUpperCase())}</b></span>${exp ? `<span class="cfe"><small>${esc(L('মেয়াদ', 'VALID THRU'))}</small><b>${esc(exp)}</b></span>` : ''}<span class="cfw">${nl ? `<img src="${nl}" alt="">` : `<b>${esc(nn)}</b>`}</span></div></div>`; };
/* ---------- list: a wallet stack of real-looking cards; tap one to open its page ---------- */
export const Cards = { html() {
  const t = todayISO(), list = mine(), tot = list.reduce((s, c) => s + Math.max(0, outstanding(c)), 0);
  const stack = c => `<button class="wc" data-act="go" data-to="card/${esc(c.id)}" aria-label="${esc(label(c))}">${face(c, list)}</button>`;
  return { title: L('কার্ড', 'Cards'), body: `${list.length ? `<div class="card dual"><div class="dt"><small>${esc(L('সব কার্ডে মোট বকেয়া', 'Total owed on all cards'))}</small><b>${esc(fmtMoney(tot))}</b><small>${esc(L('সঞ্চয়ের হিসাবে ধরা হয় না', 'Not part of your savings'))}</small></div></div><div class="wstack">${list.map(stack).join('')}</div><small class="mut" style="display:block;text-align:center;margin:8px 0 12px">${esc(L('কার্ডে চাপ দিলে বিস্তারিত', 'Tap a card for details'))}</small>` : `<div class="empty"><p>${esc(L('এখনো কোনো ক্রেডিট কার্ড যোগ করা হয়নি।', 'No credit card yet.'))}</p></div>`}<p class="pluspt">${esc(L('নিচের (+) বাটন চাপুন', 'Tap the (+) below'))}</p>` };
} };

const lbtn = (t, name) => `<label class="btn soft xs" style="margin:0 8px 8px 0;cursor:pointer;display:inline-flex">${icon('upload')} ${esc(t)}<input type="file" accept="image/*" hidden data-change="logoFile" data-bank="${esc(name)}"></label>`;
acts.cardPrint = el => { const c = getC(el.dataset.id); if (c) printDoc(() => cardPaper(c), L('কার্ডের স্টেটমেন্ট', 'Card statement')); };
/* ---------- one card ---------- */
export const Card = { html(id) {
  const c = getC(id); if (!c) return { title: L('কার্ড', 'Cards'), body: `<div class="empty"><p>${esc(L('কার্ডটি পাওয়া যায়নি।', 'Card not found.'))}</p></div>` };
  const t = todayISO(), o = outstanding(c), lim = num(c.limit), av = available(c, t), pc = lim ? Math.max(0, Math.min(100, Math.round(Math.max(0, o) / lim * 100))) : 0, rt = rateOn(c, t), nr = nextRate(c, t), du = dueInfo(c, t), fe = feeInfo(c, t), ex = expiring(c, t);
  const emis = (c.emis || []).map(e => ({ e, m: emiOf(e, t) })), wname = id => accRows().find(x => x.a.id === id)?.a;
  return { title: label(c), body: `<section class="hero" style="${cstyle(c, mine())}"><div class="hring"><b>${esc(fmtNum(pc))}%</b><small>${esc(L('সীমা ব্যবহৃত', 'of limit'))}</small></div><small>${esc(L('এখন বকেয়া', 'Owed now'))}</small><div class="big">${esc(fmtMoney(Math.max(0, o)))}</div><div class="cbar"><i style="width:${pc}%"></i></div><div class="cmeta"><span>${esc(L('ব্যবহারযোগ্য ', 'Available '))}<b>${esc(fmtMoney(av))}</b></span><span>${esc(L('সীমা ', 'Limit '))}<b>${esc(fmtMoney(lim))}</b></span></div></section>${c.points ? `<section class="card">${kv(L('রিওয়ার্ড পয়েন্ট', 'Reward points'), esc(fmtNum(c.points)))}${c.pointsExp ? `<div class="row" style="gap:12px;align-items:center">${dial(diffDays(t, c.pointsExp), { span: 60 })}<small class="mut">${esc(diffDays(t, c.pointsExp) < 0 ? L('পয়েন্টের মেয়াদ শেষ', 'Points expired') : L(`মেয়াদ ${fmtDate(c.pointsExp)} পর্যন্ত। আগেই ভাঙিয়ে নিন`, `Valid until ${fmtDate(c.pointsExp)}. Use them before then`))}</small></div>` : ''}</section>` : ''}
  <div class="cgrid">${tile(L('সুদের হার', 'Rate'), esc(fmtPct(rt)) + '<small>' + esc(L(' বার্ষিক', ' p.a.')) + '</small>')}${tile(L('কার্ড', 'Card'), c.number ? esc(grouped(c)) : c.last4 ? '•••• ' + esc(c.last4) : '—')}${tile(L('মেয়াদ', 'Expiry'), c.expiry ? esc(c.expiry.slice(5) + '/' + c.expiry.slice(2, 4)) : '—', ex != null && ex < 60 ? 'warn' : '')}</div>
  ${du && o > 0 ? `<section class="card">${kv(L('পরের পেমেন্টের শেষ দিন', 'Next due date'), esc(fmtDate(du.date)) + ` (${esc(L(`${fmtNum(du.days)} দিন`, du.days + ' d'))})`)}${kv(L('পুরো বিল', 'Full bill'), esc(fmtMoney(du.amt)))}${kv(L('ন্যূনতম', 'Minimum'), esc(fmtMoney(du.min)))}<small class="mut">${esc(L(`পুরোটা না দিলে মাসে সুদ ≈ ${fmtMoney(du.monthlyInterest)}`, `If not paid in full: interest ≈ ${fmtMoney(du.monthlyInterest)} a month`))}</small></section>` : ''}
  ${fe ? `<section class="card">${kv(L('বার্ষিক ফি', 'Annual fee'), esc(fmtMoney(fe.amt)))}${kv(L('পরের নবায়ন', 'Next renewal'), esc(fmtDate(fe.date)) + ` (${esc(L(`${fmtNum(fe.days)} দিন`, fe.days + ' d'))})`)}</section>` : ''}
  ${nr ? `<section class="card">${kv(L('হার বদলাবে', 'Rate changes'), esc(fmtDate(nr.from)))}${kv(L('নতুন হার', 'New rate'), esc(fmtPct(nr.rate)))}</section>` : ''}
  <div class="row2"><button class="btn" data-act="cardTx" data-id="${esc(c.id)}" data-k="spend">${icon('plus')} ${esc(L('খরচ', 'Spend'))}</button><button class="btn soft" data-act="cardTx" data-id="${esc(c.id)}" data-k="pay">${icon('check')} ${esc(L('টাকা দিলাম', 'I paid'))}</button></div>
  <div class="sec"><h3>${esc(L('কিস্তি (EMI)', 'EMI plans'))}</h3></div>
  ${emis.length ? emis.map(({ e, m }) => `<section class="card"><b>${esc(e.title || 'EMI')}</b>${kv(L('মাসে', 'Monthly'), esc(fmtMoney(m.amt)))}${kv(L('হয়েছে / মোট', 'Done / total'), esc(fmtNum(m.done) + ' / ' + fmtNum(m.N)))}${kv(L('বাকি আসল', 'Principal left'), esc(fmtMoney(m.owed)))}${m.next ? kv(L('পরের কিস্তি', 'Next'), esc(fmtDate(m.next))) : ''}${e.wallet && wname(e.wallet) ? kv(L('যে হিসাব থেকে কাটে', 'Paid from'), esc(wname(e.wallet).bank + ' ' + (wname(e.wallet).accNo || ''))) : ''}${m.fee ? kv(L('প্রসেসিং ফি', 'Fee'), esc(fmtMoney(m.fee))) : ''} <button class="link" data-act="emiForm" data-id="${esc(c.id)}" data-e="${esc(e.id)}">${esc(L('সম্পাদনা', 'Edit'))}</button> <button class="link" style="color:var(--bad)" data-act="emiDel" data-id="${esc(c.id)}" data-e="${esc(e.id)}">${esc(L('এই কিস্তি-পরিকল্পনা মুছুন', 'Remove this plan'))}</button></section>`).join('') : `<p class="mut sm">${esc(L('কোনো EMI নেই।', 'No EMI.'))}</p>`}
  <button class="btn soft block" data-act="emiForm" data-id="${esc(c.id)}">${icon('plus')} ${esc(L('EMI যোগ করুন', 'Add an EMI'))}</button>
  <div class="sec"><h3>${esc(L('লেনদেন', 'Entries'))}</h3></div>
  <section class="card">${(c.tx || []).length ? (c.tx || []).map((x, i) => ({ x, i })).reverse().slice(0, 40).map(({ x, i }) => `<button class="set" style="width:100%;border:0;background:none;text-align:left;cursor:pointer;color:inherit" data-act="cardTxDel" data-id="${esc(c.id)}" data-i="${i}"><div><b>${esc(fmtDate(x.d))}</b><small>${esc(x.note || '')}</small></div><b style="color:var(${x.amt > 0 ? '--bad' : '--ok'})">${x.amt > 0 ? '' : '− '}${esc(fmtMoney(Math.abs(x.amt)))}</b></button>`).join('') : `<p class="mut sm">${esc(L('এখনো কিছু নেই।', 'Nothing yet.'))}</p>`}${(c.tx || []).length ? `<small class="mut">${esc(L('ভুল এন্ট্রিতে চাপ দিলে মুছে ফেলা যায়।', 'Tap an entry to delete it.'))}</small>` : ''}</section>
  <section class="card"><b>${esc(L('হারের ইতিহাস', 'Rate history'))}</b>${(c.rates || []).slice().sort((a, b) => b.from.localeCompare(a.from)).map(r => `<button class="set" style="width:100%;border:0;background:none;text-align:left;cursor:pointer;color:inherit" data-act="rateForm" data-id="${esc(c.id)}" data-from="${esc(r.from)}"><div><b>${esc(fmtDate(r.from))}</b></div><b>${esc(fmtPct(r.rate))}</b></button>`).join('')}<button class="btn xs soft" style="margin-top:8px" data-act="rateForm" data-id="${esc(c.id)}">${icon('edit')} ${esc(L('হার বদলেছে', 'Rate changed'))}</button></section>
  ${c.guarantor ? `<section class="card">${kv(L('গ্যারান্টর', 'Guarantor'), esc(c.guarantor))}</section>` : ''}
  <section class="card"><b>${esc(L('লোগো', 'Logos'))}</b><small class="mut" style="display:block;margin:4px 0 8px">${esc(L('একবার দিলে ওই নামে মনে থাকে; লোগোর প্রধান রং কার্ডে আসে।', 'Saved once per name; the logo’s main colour colours the card.'))}</small>${c.bank ? lbtn(L('প্রতিষ্ঠানের লোগো: ', 'Issuer logo: ') + c.bank, c.bank) : ''}${c.network ? lbtn(L('নেটওয়ার্কের লোগো: ', 'Network logo: ') + netName(c), 'net ' + c.network) : ''}</section>
  <button class="btn soft block" data-act="cardPrint" data-id="${esc(c.id)}">${icon('doc')} ${esc(L('কার্ডের স্টেটমেন্ট', 'Card statement'))}</button>
  <div class="row2"><button class="btn soft" data-act="cardForm" data-id="${esc(c.id)}">${icon('edit')} ${esc(L('সম্পাদনা', 'Edit'))}</button><button class="btn soft" style="color:var(--bad)" data-act="cardDel" data-id="${esc(c.id)}">${icon('trash')} ${esc(L('মুছুন', 'Delete'))}</button></div>` };
} };

/* ---------- forms ---------- */
acts.cardForm = el => {
  const c = el?.dataset?.id ? getC(el.dataset.id) : null, banks = [...new Set(accRows().map(x => x.a.bank).filter(Boolean))];
  sheet(`<form data-submit="cardSave"><h3>${esc(c ? L('কার্ড সম্পাদনা', 'Edit card') : L('ক্রেডিট কার্ড যোগ', 'Add credit card'))}</h3><input type="hidden" name="id" value="${esc(c?.id || '')}">
  ${fld(L('কার্ড ইস্যুকারী প্রতিষ্ঠান', 'Card issuer'), `<input name="bank" required list="dlBankC" value="${esc(c?.bank || '')}">`, L('ব্যাংক, নন-ব্যাংক আর্থিক প্রতিষ্ঠান বা অন্য কেউ হতে পারে', 'A bank, a non-bank lender or anyone else who issues cards'))}${logoField('bank', c?.bank || '')}<datalist id="dlBankC">${banks.map(b => `<option value="${esc(b)}">`).join('')}</datalist>
  <div class="row2">${fld(L('কার্ডের নেটওয়ার্ক', 'Card network'), `<select name="network">${NETS().map(([k, n]) => `<option value="${k}" ${(c?.network || 'visa') === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`)}${fld(L('কার্ডের ধরন (যেমন Platinum)', 'Card type (e.g. Platinum)'), `<input name="ctype" value="${esc(c?.ctype || c?.name || '')}">`)}</div>
  ${fld(L('কার্ডধারীর নাম', 'Cardholder name'), `<input name="holder" required value="${esc(c?.holder || profile()?.name || '')}">`)}
  <div>${fld(L('কার্ড নম্বর', 'Card number'), `<input name="number" data-input="cardNo" inputmode="numeric" autocomplete="off" maxlength="23" placeholder="0000 0000 0000 0000" value="${esc(c?.number ? grouped(c) : '')}">`, L('CVV রাখা হয় না · শুধু নম্বর দেখে নেওয়ার জন্য', 'CVV is never stored · the number is only here so you can look it up'))}${fld(L('মেয়াদ শেষ', 'Expiry'), `<input type="month" name="expiry" value="${esc(c?.expiry || '')}">`)}</div>
  <div class="row2">${fld(L('ক্রেডিট লিমিট (৳)', 'Credit limit (৳)'), `<input name="limit" inputmode="decimal" required value="${esc(c?.limit || '')}">`)}${fld(L('বার্ষিক ফি (৳)', 'Annual fee (৳)'), `<input name="annualFee" inputmode="decimal" value="${esc(c?.annualFee || '')}">`)}</div>
  <div class="row2">${fld(L('রিওয়ার্ড পয়েন্ট (ঐচ্ছিক)', 'Reward points (optional)'), `<input name="points" inputmode="numeric" value="${esc(c?.points || '')}">`)}${fld(L('পয়েন্টের মেয়াদ (ঐচ্ছিক)', 'Points expire (optional)'), `<input name="pointsExp" type="date" value="${esc(c?.pointsExp || '')}">`)}</div>
  ${fld(L('কার্ড নেওয়ার / শেষ নবায়নের তারিখ', 'Card issued / last renewed'), `<input type="date" name="opened" value="${esc(c?.opened || '')}">`, L('এর বার্ষিকীতে ফি ধরা হবে', 'The fee falls on its anniversary'))}
  ${c ? '' : fld(L('সুদের হার (বার্ষিক %)', 'Interest rate (% p.a.)'), `<input name="rate" inputmode="decimal" required>`)}
  <div class="row2">${fld(L('স্টেটমেন্টের তারিখ (মাসের)', 'Statement day'), `<input name="billDay" inputmode="numeric" value="${esc(c?.billDay || '')}">`)}${fld(L('পেমেন্টের শেষ তারিখ (মাসের)', 'Payment due day'), `<input name="dueDay" inputmode="numeric" value="${esc(c?.dueDay || '')}">`)}</div>
  ${fld(L('ন্যূনতম পেমেন্ট %', 'Minimum payment %'), `<input name="minPct" inputmode="decimal" value="${esc(c?.minPct || 5)}">`)}
  ${fld(L('গ্যারান্টর (থাকলে)', 'Guarantor (if any)'), `<input name="guarantor" value="${esc(c?.guarantor || '')}" list="dlPerson">`)}
  <button class="btn block" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></form>`);
};
inputs.cardNo = el => { const d = el.value.replace(/\D/g, '').slice(0, 19); el.value = d.length === 15 ? d.replace(/^(.{4})(.{0,6})(.{0,5})$/, (m, a, b, c) => [a, b, c].filter(Boolean).join(' ')) : d.replace(/(.{4})(?=.)/g, '$1 '); };
submits.cardSave = f => {
  const old = f.id.value ? getC(f.id.value) : null;
  const num16 = normDigits(f.number.value).replace(/\D/g, '').slice(0, 19); if (num16 && num16.length < 12) return toast(L('কার্ড নম্বর অন্তত ১২ সংখ্যার হতে হবে', 'Card number needs at least 12 digits')); const l4 = num16 ? num16.slice(-4) : (old?.last4 || ''), lim = num(f.limit.value); if (!(lim > 0)) return toast(L('লিমিট দিন', 'Enter the limit'));
  const day = v => { const q = Math.round(num(v)); return q >= 1 && q <= 31 ? q : undefined; };
  const rec = { ...(old || { id: newId(), profileId: profile()?.id, c: Date.now(), tx: [], emis: [] }), bank: f.bank.value.trim(), ctype: f.ctype.value.trim(), name: undefined, network: f.network.value, holder: f.holder.value.trim(), number: num16 || undefined, last4: l4, expiry: f.expiry.value, limit: lim, annualFee: num(f.annualFee.value), points: num(f.points.value) || undefined, pointsExp: f.pointsExp.value || undefined, opened: f.opened.value, billDay: day(f.billDay.value), dueDay: day(f.dueDay.value), minPct: num(f.minPct.value) || 5, guarantor: f.guarantor.value.trim(), noms: undefined, nominee: undefined };
  addSugg('bank', rec.bank); addSugg('person', rec.holder); addSugg('person', rec.guarantor);
  if (!old) rec.rates = [{ from: f.opened.value || todayISO(), rate: num(f.rate.value) }];
  put('cards', rec); closeSheet(); toast(L('সংরক্ষিত ✓', 'Saved ✓')); if (!old) go('card/' + rec.id); else rerender();
};
acts.cardDel = async el => { const c = getC(el.dataset.id); if (!c || !await confirmSheet({ title: L('কার্ডটি মুছবেন?', 'Delete this card?'), text: L('এর সব এন্ট্রি ও EMI মুছে যাবে।', 'All its entries and EMI plans go too.'), ok: L('মুছুন', 'Delete') })) return; remove('cards', c.id); go('cards'); };

acts.cardTx = el => { const c = getC(el.dataset.id), pay = el.dataset.k === 'pay'; if (!c) return; const ws = walletRows();
  sheet(`<form data-submit="cardTxSave"><h3>${esc(pay ? L('কার্ডের বিল দিলাম', 'Card payment') : L('কার্ডে খরচ', 'Card spend'))}</h3><input type="hidden" name="id" value="${esc(c.id)}"><input type="hidden" name="k" value="${pay ? 'pay' : 'spend'}">
  ${fld(L('টাকা (৳)', 'Amount (৳)'), `<input name="amt" inputmode="decimal" required value="${pay ? esc(Math.max(0, Math.round(outstanding(c)))) : ''}">`)}${fld(L('তারিখ', 'Date'), `<input type="date" name="d" value="${esc(todayISO())}" required>`)}${fld(L('নোট', 'Note'), `<input name="note">`)}
  ${pay && ws.length ? `<div class="fld"><span class="lb">${esc(L('যে হিসাব থেকে দিলাম (ঐচ্ছিক)', 'Paid from (optional)'))}</span><select name="from"><option value="">—</option>${ws.map(w => `<option value="${esc(w.a.id)}">${esc((w.a.bank || '') + ' ' + (w.a.accNo || ''))} · ${esc(fmtMoney(w.a.balance ?? w.a.principal ?? 0))}</option>`).join('')}</select></div>` : ''}
  <button class="btn block" type="submit">${esc(L('যোগ করুন', 'Add'))}</button></form>`); };
submits.cardTxSave = f => { const c = getC(f.id.value), v = num(f.amt.value); if (!c || !(v > 0)) return toast(L('অংক দিন', 'Enter an amount')); const pay = f.k.value === 'pay';
  put('cards', { ...c, tx: [...(c.tx || []), { d: f.d.value, amt: pay ? -v : v, note: f.note.value.trim() }].slice(-800) });
  if (pay && f.from?.value) { const w = accRows().find(x => x.a.id === f.from.value)?.a; if (w) put('accounts', addTx(w, -v, L('ক্রেডিট কার্ড বিল', 'Credit card bill'), f.d.value)); }
  closeSheet(); toast(L('যোগ হয়েছে ✓', 'Added ✓')); rerender(); };
acts.cardTxDel = el => { const c = getC(el.dataset.id), i = Number(el.dataset.i), x = c?.tx?.[i]; if (!x) return; const pay = x.amt < 0;
  sheet(`<form data-submit="cardTxUpd"><h3>${esc(L('এন্ট্রি', 'Entry'))}</h3><input type="hidden" name="id" value="${esc(c.id)}"><input type="hidden" name="i" value="${i}">
  <div class="fld"><span class="lb">${esc(L('ধরন', 'Type'))}</span><div class="seg"><button type="button" class="${pay ? '' : 'on'}" data-act="txKind" data-v="spend">${esc(L('খরচ', 'Spend'))}</button><button type="button" class="${pay ? 'on' : ''}" data-act="txKind" data-v="pay">${esc(L('পেমেন্ট', 'Payment'))}</button></div><input type="hidden" name="k" value="${pay ? 'pay' : 'spend'}"></div>
  ${fld(L('টাকা (৳)', 'Amount (৳)'), `<input name="amt" inputmode="decimal" required value="${esc(Math.abs(x.amt))}">`)}${fld(L('তারিখ', 'Date'), `<input type="date" name="d" value="${esc(x.d)}" required>`)}${fld(L('নোট', 'Note'), `<input name="note" value="${esc(x.note || '')}">`)}
  <div class="row2"><button type="button" class="btn soft" style="color:var(--bad)" data-act="cardTxRm" data-id="${esc(c.id)}" data-i="${i}">${icon('trash')} ${esc(L('মুছুন', 'Delete'))}</button><button class="btn" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></div></form>`); };
acts.txKind = el => { const f = el.closest('form'); f.k.value = el.dataset.v; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); };
submits.cardTxUpd = f => { const c = getC(f.id.value), i = Number(f.i.value), v = num(f.amt.value); if (!c || !(v > 0)) return toast(L('অংক দিন', 'Enter an amount'));
  const tx = (c.tx || []).slice(); tx[i] = { d: f.d.value, amt: f.k.value === 'pay' ? -v : v, note: f.note.value.trim() }; put('cards', { ...c, tx }); closeSheet(); toast(L('সংরক্ষিত ✓', 'Saved ✓')); rerender(); };
acts.cardTxRm = async el => { const c = getC(el.dataset.id), i = Number(el.dataset.i), x = c?.tx?.[i]; if (!x || !await confirmSheet({ title: L('এই এন্ট্রি মুছবেন?', 'Delete this entry?'), text: `${fmtDate(x.d)} · ${fmtMoney(Math.abs(x.amt))}`, ok: L('মুছুন', 'Delete') })) return; put('cards', { ...c, tx: c.tx.filter((_, k) => k !== i) }); closeSheet(); rerender(); };

acts.rateForm = el => { const c = getC(el.dataset.id), old = el.dataset.from ? (c?.rates || []).find(r => r.from === el.dataset.from) : null;
  sheet(`<form data-submit="rateSave"><h3>${esc(old ? L('হারের এন্ট্রি', 'Rate entry') : L('সুদের হার বদলেছে', 'Rate changed'))}</h3><input type="hidden" name="id" value="${esc(el.dataset.id)}"><input type="hidden" name="old" value="${esc(old?.from || '')}">${fld(L('হার (বার্ষিক %)', 'Rate (% p.a.)'), `<input name="rate" inputmode="decimal" required value="${esc(old?.rate ?? '')}">`)}${fld(L('যে তারিখ থেকে কার্যকর', 'Effective from'), `<input type="date" name="from" value="${esc(old?.from || todayISO())}" required>`, L('এর পর থেকে নতুন হারে হিসাব হবে; আগেরটা আগের হারেই থাকবে।', 'Counted at the new rate from that date; earlier days keep the old rate.'))}<div class="row2">${old && (c.rates || []).length > 1 ? `<button type="button" class="btn soft" style="color:var(--bad)" data-act="rateDel" data-id="${esc(el.dataset.id)}" data-from="${esc(old.from)}">${icon('trash')} ${esc(L('মুছুন', 'Delete'))}</button>` : '<span></span>'}<button class="btn" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></div></form>`); };
submits.rateSave = f => { const c = getC(f.id.value); if (!c) return; put('cards', { ...c, rates: [...(c.rates || []).filter(r => r.from !== f.from.value && r.from !== f.old.value), { from: f.from.value, rate: num(f.rate.value) }] }); closeSheet(); rerender(); };
acts.rateDel = el => { const c = getC(el.dataset.id); if (!c) return; put('cards', { ...c, rates: (c.rates || []).filter(r => r.from !== el.dataset.from) }); closeSheet(); rerender(); };

acts.emiForm = el => { const ws = walletRows(), ec = getC(el.dataset.id), e0 = el.dataset.e ? (ec?.emis || []).find(e => e.id === el.dataset.e) : null; sheet(`<form data-submit="emiSave"><h3>${esc(e0 ? L('EMI সম্পাদনা', 'Edit EMI') : L('EMI যোগ', 'Add EMI'))}</h3><input type="hidden" name="id" value="${esc(el.dataset.id)}"><input type="hidden" name="eid" value="${esc(e0?.id || '')}">
  ${fld(L('কিসের জন্য', 'What for'), `<input name="title" required value="${esc(e0?.title || '')}" placeholder="${esc(L('যেমন: ফোন কেনা', 'e.g. Phone'))}">`)}
  <div class="row2">${fld(L('মোট টাকা (৳)', 'Total (৳)'), `<input name="total" inputmode="decimal" required value="${esc(e0?.total ?? '')}">`)}${fld(L('কত মাস', 'Months'), `<input name="months" inputmode="numeric" required value="${esc(e0?.months ?? '')}">`)}</div>
  <div class="row2">${fld(L('সুদ (বার্ষিক %, ০ হলে ০)', 'Rate % p.a. (0 if none)'), `<input name="rate" inputmode="decimal" value="${esc(e0?.rate ?? 0)}">`)}${fld(L('প্রসেসিং ফি (৳)', 'Fee (৳)'), `<input name="fee" inputmode="decimal" value="${esc(e0?.fee || '')}">`)}</div>
  ${fld(L('প্রথম কিস্তির তারিখ', 'First instalment'), `<input type="date" name="start" value="${esc(e0?.start || todayISO())}" required>`)}
  ${ws.length ? `<div class="fld"><span class="lb">${esc(L('যে সঞ্চয়ী/চলতি হিসাব থেকে কাটবে (ঐচ্ছিক)', 'Paid from savings/current (optional)'))}</span><select name="wallet"><option value="">—</option>${ws.map(w => `<option value="${esc(w.a.id)}" ${e0?.wallet === w.a.id ? 'selected' : ''}>${esc((w.a.bank || '') + ' ' + (w.a.accNo || ''))}</option>`).join('')}</select></div>` : ''}
  <button class="btn block" type="submit">${esc(L('যোগ করুন', 'Add'))}</button></form>`); };
submits.emiSave = f => { const c = getC(f.id.value), total = num(f.total.value), months = Math.round(num(f.months.value)); if (!c || !(total > 0) || !(months > 0)) return toast(L('টাকা ও মাস দিন', 'Enter amount and months'));
  put('cards', { ...c, emis: [...(c.emis || []).filter(e => e.id !== f.eid.value), { id: f.eid.value || newId(), title: f.title.value.trim(), total, months, rate: num(f.rate.value), fee: num(f.fee.value), start: f.start.value, wallet: f.wallet?.value || '' }] }); closeSheet(); rerender(); };
acts.emiDel = async el => { const c = getC(el.dataset.id); if (!c || !await confirmSheet({ title: L('এই EMI মুছবেন?', 'Remove this EMI?'), text: L('লিংক করা হিসাবের আগের কাটা টাকা ফেরত হবে না।', 'Amounts already taken from the linked account stay as they are.'), ok: L('মুছুন', 'Remove') })) return; put('cards', { ...c, emis: (c.emis || []).filter(e => e.id !== el.dataset.e) }); rerender(); };
