// Prize bond: you only record what you bought. If a bond wins, add the prize — the tax and excise duty taken off
// are subtracted and the net in hand is shown. No yearly interest, tax or duty is ever assumed for a bond that has not won.
import { put, settings } from '../store.js';
import { L, fmtMoney, fmtNum, fmtDate, typeName } from '../i18n.js';
import { esc, todayISO, parseNum, normDigits, isISO } from '../util.js';
import { acts, submits, icon, fld, sheet, closeSheet, toast, kv } from '../ui.js';
import { find, nowOf, accTitle, holders } from '../data.js';
import { headBadge } from './extras.js';
import { rerender } from '../main.js';

const n$ = v => { const x = parseNum(normDigits(String(v ?? ''))); return Number.isFinite(x) ? x : NaN; };
const rate = () => { const r = (settings().prizeBond) || { taxPct: 20, excisePct: 0 }; return { tax: Number(r.taxPct ?? 20), exc: Number(r.excisePct ?? 0) }; };

export function bondDetail(x) {
  const { a, r } = x, p = r.prog || {}, n = nowOf(x), prizes = (a.prizes || []).slice().sort((u, v) => String(v.d).localeCompare(String(u.d)));
  const head = `<div class="dhead">${headBadge(a)}<div style="min-width:0"><h2>${esc(accTitle(a))}</h2><div class="ac">${esc(typeName(a.type))}${a.holder1 ? ' · ' + esc(holders(a)) : ''}</div></div></div>`;
  const today = `<section class="today"><div class="lab">${esc(L('কেনা (মোট)', 'Bought (total)'))}</div><div class="big">${esc(fmtMoney(Math.round(n.invested)))}</div><p class="mut sm" style="margin:6px 0 0">${esc(prizes.length ? L('বন্ডে বছর বছর সুদ বা কর কাটে না; শুধু জিতলে কর-শুল্ক কাটে।', 'A bond pays no yearly interest; tax and duty apply only to a prize.') : L('এখনো কিছু জেতেননি। বন্ডে বছর বছর সুদ, কর বা শুল্ক কাটে না।', 'No prize yet. A bond pays no yearly interest, tax or duty.'))}</p></section>`;
  const nos = a.bondNos ? `<section class="card"><div class="kv"><span>${esc(L('সিরিজ ও নম্বর', 'Series and numbers'))}</span><b style="white-space:pre-line;text-align:right">${esc(a.bondNos)}</b></div></section>` : '';
  const win = prizes.length ? `<section class="card"><div class="kv"><span>${esc(L('মোট পুরস্কার', 'Total prizes'))}</span><b>${esc(fmtMoney(Math.round(p.win || 0)))}</b></div>${p.tax ? kv(L('আয়কর কাটা', 'Income tax deducted'), '− ' + esc(fmtMoney(Math.round(p.tax)))) : ''}${p.exc ? kv(L('আবগারি শুল্ক কাটা', 'Excise duty deducted'), '− ' + esc(fmtMoney(Math.round(p.exc)))) : ''}<div class="kv" style="border-top:1px solid var(--line);margin-top:6px;padding-top:6px"><span><b>${esc(L('হাতে পেয়েছেন (নিট)', 'Received (net)'))}</b></span><b style="color:var(--ok)">${esc(fmtMoney(Math.round(p.net || 0)))}</b></div></section>
    <details class="card" open><summary>${esc(L('পুরস্কারের তালিকা', 'Prizes'))}<span class="badge" style="margin-left:8px">${esc(fmtNum(prizes.length))}</span></summary><div style="margin-top:8px">${prizes.map((q, i) => `<div class="kv"><span>${esc(fmtDate(q.d))}${q.no ? ' · ' + esc(q.no) : ''}<small class="mut" style="display:block">${esc(L('কর ', 'tax ') + fmtMoney(Math.round(Number(q.tax) || 0)) + (Number(q.excise) ? L(' · শুল্ক ', ' · duty ') + fmtMoney(Math.round(Number(q.excise))) : ''))}</small></span><span style="display:flex;gap:8px;align-items:center"><b>${esc(fmtMoney(Math.round((Number(q.amt) || 0) - (Number(q.tax) || 0) - (Number(q.excise) || 0))))}</b><button class="btn xs soft" data-act="bondWinDel" data-id="${esc(a.id)}" data-i="${(a.prizes || []).indexOf(q)}" aria-label="delete">${icon('trash')}</button></span></div>`).join('')}</div></details>` : '';
  const ac = `<div class="acts" style="grid-template-columns:repeat(3,1fr)"><button class="act" data-act="bondWin" data-id="${esc(a.id)}">${icon('plus')}${esc(L('জিতেছে', 'A prize'))}</button><button class="act" data-act="go" data-to="edit/${esc(a.id)}">${icon('edit')}${esc(L('সম্পাদনা', 'Edit'))}</button><button class="act bad" data-act="delAcc" data-id="${esc(a.id)}">${icon('trash')}${esc(L('মুছুন', 'Delete'))}</button></div>`;
  return { title: '', body: head + today + nos + win + ac };
}
acts.bondWin = el => {
  const x = find(el.dataset.id); if (!x) return; const q = rate();
  sheet(`<form data-submit="bondWinSave"><h3>${esc(L('বন্ডে পুরস্কার', 'Prize on a bond'))}</h3><input type="hidden" name="id" value="${esc(x.a.id)}">
    ${fld(L('তারিখ', 'Date'), `<input type="date" name="d" value="${esc(todayISO())}" required>`)}
    ${fld(L('যে বন্ডটি জিতেছে (সিরিজ ও নম্বর)', 'Winning bond (series and number)'), `<input name="no" placeholder="${esc(L('যেমন: ঘ ০৩৪৫৬৭৮', 'e.g. A 0345678'))}">`)}
    ${fld(L('পুরস্কারের টাকা (৳)', 'Prize amount (৳)'), `<input name="amt" inputmode="decimal" required data-input="bondCalc">`)}
    <div class="row2">${fld(L('আয়কর কাটা (৳)', 'Tax deducted (৳)'), `<input name="tax" inputmode="decimal" data-input="bondTax" placeholder="${esc(fmtNum(q.tax))}%">`)}${fld(L('আবগারি শুল্ক (৳)', 'Excise duty (৳)'), `<input name="excise" inputmode="decimal" data-input="bondTax" placeholder="${esc(fmtNum(q.exc))}%">`)}</div>
    <p class="mut sm" id="bondNet">${esc(L(`কর ${fmtNum(q.tax)}% ধরে নিট দেখাবে; আসল কাটা টাকা জানলে ঘরে লিখে দিন।`, `Net is shown at ${fmtNum(q.tax)}% tax; type the real deducted amounts if you know them.`))}</p>
    <p class="err" id="bwErr"></p><button class="btn block" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></form>`);
};
const calc = f => { const q = rate(), amt = n$(f.amt.value); if (!(amt > 0)) return; const t = f.tax.value.trim() === '' ? amt * q.tax / 100 : n$(f.tax.value), e = f.excise.value.trim() === '' ? amt * q.exc / 100 : n$(f.excise.value); const b = document.getElementById('bondNet'); if (b) b.textContent = L(`হাতে পাবেন ≈ ${fmtMoney(Math.round(amt - (t || 0) - (e || 0)))} (কর ${fmtMoney(Math.round(t || 0))}${e ? ', শুল্ক ' + fmtMoney(Math.round(e)) : ''} বাদে)`, `You receive ≈ ${fmtMoney(Math.round(amt - (t || 0) - (e || 0)))} (after tax ${fmtMoney(Math.round(t || 0))}${e ? ', duty ' + fmtMoney(Math.round(e)) : ''})`); };
import { inputs } from '../ui.js';
inputs.bondCalc = el => calc(el.form); inputs.bondTax = el => calc(el.form);
submits.bondWinSave = f => {
  const x = find(f.id.value); if (!x) return closeSheet(); const q = rate(), amt = n$(f.amt.value), err = m => { const e = document.getElementById('bwErr'); if (e) e.textContent = m; };
  if (!(amt > 0) || !isISO(f.d.value)) return err(L('তারিখ ও টাকা ঠিক করুন', 'Check the date and amount'));
  const tax = f.tax.value.trim() === '' ? Math.round(amt * q.tax) / 100 : n$(f.tax.value), exc = f.excise.value.trim() === '' ? Math.round(amt * q.exc) / 100 : n$(f.excise.value);
  if (!(tax >= 0) || !(exc >= 0) || tax + exc > amt) return err(L('কর-শুল্ক ঠিক করুন', 'Check the tax and duty'));
  put('accounts', { ...x.a, prizes: [...(x.a.prizes || []), { d: f.d.value, no: f.no.value.trim() || undefined, amt, tax: Math.round(tax * 100) / 100, excise: Math.round(exc * 100) / 100 }] });
  closeSheet(); toast(L('পুরস্কার যোগ হয়েছে ✓', 'Prize added ✓')); rerender();
};
acts.bondWinDel = el => { const x = find(el.dataset.id); if (!x) return; const i = Number(el.dataset.i); put('accounts', { ...x.a, prizes: (x.a.prizes || []).filter((_, k) => k !== i) }); toast(L('মুছেছে', 'Removed')); rerender(); };
