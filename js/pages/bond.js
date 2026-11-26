// Prize bond: you only record what you bought. If a bond wins, add the prize — the tax and excise duty taken off
// are subtracted and the net in hand is shown. No yearly interest, tax or duty is ever assumed for a bond that has not won.
import { put, settings } from '../store.js';
import { L, fmtMoney, fmtNum, fmtDate, typeName } from '../i18n.js';
import { esc, todayISO, parseNum, normDigits, isISO } from '../util.js';
import { acts, submits, icon, fld, sheet, closeSheet, toast, kv } from '../ui.js';
import { find, nowOf, accTitle, holders } from '../data.js';
import { headBadge } from './extras.js';
import { rerender } from '../main.js';
import { saveSettings } from '../store.js';
import { parseBonds, bondCount, drawDates, drawFor, parseResult, newPrizes, BOND_VALUE, PRIZES } from '../bondcalc.js';
import { live } from '../store.js';
import { checkPrizeBonds } from '../bondcheck.js';

const n$ = v => { const x = parseNum(normDigits(String(v ?? ''))); return Number.isFinite(x) ? x : NaN; };
const rate = () => { const r = (settings().prizeBond) || { taxPct: 25, excisePct: 0 }; return { tax: Number(r.taxPct ?? 25), exc: Number(r.excisePct ?? 0) }; };

export function bondDetail(x) {
  const { a, r } = x, p = r.prog || {}, n = nowOf(x), allPz = (a.prizes || []).slice().sort((u, v) => String(v.d).localeCompare(String(u.d))), prizes = allPz.filter(q => !q.cand), cands = allPz.filter(q => q.cand);
  const head = `<div class="dhead">${headBadge(a)}<div style="min-width:0"><h2>${esc(accTitle(a))}</h2><div class="ac">${esc(a.bank || typeName(a.type))}</div></div></div>`;
  const today = `<section class="today"><div class="lab">${esc(L('কেনা (মোট)', 'Bought (total)'))}</div><div class="big">${esc(fmtMoney(Math.round(n.invested)))}</div><p class="mut sm" style="margin:6px 0 0">${esc(prizes.length ? L('বন্ডে বছর বছর সুদ বা কর কাটে না; শুধু জিতলে কর-শুল্ক কাটে।', 'A bond pays no yearly interest; tax and duty apply only to a prize.') : L('এখনো কিছু জেতেননি। বন্ডে বছর বছর সুদ, কর বা শুল্ক কাটে না।', 'No prize yet. A bond pays no yearly interest, tax or duty.'))}</p></section>`;
  const bs = parseBonds(a.bondNos), td = todayISO(), dd = drawDates(td), draws = settings().prizeDraws || [], lastRes = drawFor(draws, dd.last);
  const nos = `<section class="card"><div class="kv"><span>${esc(L('বন্ড', 'Bonds'))}</span><b>${esc(fmtNum(bs.length))} × ${esc(fmtMoney(BOND_VALUE))}</b></div>${bs.length ? `<div class="chips" style="margin-top:8px">${bs.map(q => `<span class="chip">${esc((q.ser ? q.ser + ' ' : '') + q.no)}</span>`).join('')}</div>` : ''}
    <div class="kv" style="margin-top:8px"><span>${esc(L('পরের ড্র', 'Next draw'))}</span><b>${esc(fmtDate(dd.next))}</b></div>
    ${lastRes ? '' : `<div class="kv"><span>${esc(L('সর্বশেষ ড্র (', 'Last draw ('))}${esc(fmtDate(dd.last))})</span><button class="btn xs" data-act="bondCheck">${esc(L('ওয়েবসাইটে মেলান', 'Check on site'))}</button> <button class="btn xs soft" data-act="drawSheet" data-d="${esc(dd.last)}">${esc(L('ফলাফল দিন', 'Add result'))}</button></div>`}
    <p class="mut sm" style="margin:8px 0 0">${esc(L('১০০ টাকার বন্ড কারো নামে ইস্যু হয় না; সুদ ও মেয়াদ নেই। ড্রের অন্তত ৬০ দিন আগে কেনা বন্ড ড্রে অংশ নেয়; জিতলে সেই বন্ড আর ড্রে থাকে না। বন্ডের মূল্য সবসময় ১০০ টাকাই।', 'A ৳100 bond is issued to no one; no interest or term. A bond bought 60+ days before a draw takes part; a winner leaves later draws. The bond itself is always worth ৳100.'))}</p></section>`;
  const candCard = cands.length ? `<section class="card" style="border:1px solid var(--warn,#e9b82f)"><b>${esc(L('সম্ভাব্য জয় — সিরিজ মিলিয়ে নিন', 'Possible win — confirm the series'))}</b><p class="mut sm" style="margin:4px 0 8px">${esc(L('ওয়েবসাইটে আপনার নম্বর মিলেছে। সিরিজ ফলাফলের PDF-এ থাকে; আপনার বন্ডের সিরিজ সেখানে থাকলে "মিলেছে" চাপুন।', 'Your number matched on the site. The series list is in the result PDF — tap "Matches" if your bond series is listed.'))}</p>${cands.map(q => { const i = (a.prizes || []).indexOf(q); return `<div class="kv"><span>${esc(q.no)}<small class="mut" style="display:block">${esc(fmtDate(q.d))} · ${esc(fmtMoney(q.amt))}${q.pdf ? ` · <a href="${esc(q.pdf)}" target="_blank" rel="noopener">${esc(L('সিরিজ তালিকা (PDF)', 'Series list (PDF)'))}</a>` : ''}</small></span><span style="display:flex;gap:6px"><button class="btn xs" data-act="bondCand" data-id="${esc(a.id)}" data-i="${i}" data-v="1">${esc(L('মিলেছে', 'Matches'))}</button><button class="btn xs soft" data-act="bondCand" data-id="${esc(a.id)}" data-i="${i}" data-v="0">${esc(L('মেলেনি', 'No'))}</button></span></div>`; }).join('')}</section>` : '';
  const win = prizes.length ? `<section class="card"><div class="kv"><span>${esc(L('মোট পুরস্কার', 'Total prizes'))}</span><b>${esc(fmtMoney(Math.round(p.win || 0)))}</b></div>${p.tax ? kv(L('আয়কর কাটা', 'Income tax deducted'), '− ' + esc(fmtMoney(Math.round(p.tax)))) : ''}${p.exc ? kv(L('আবগারি শুল্ক কাটা', 'Excise duty deducted'), '− ' + esc(fmtMoney(Math.round(p.exc)))) : ''}<div class="kv" style="border-top:1px solid var(--line);margin-top:6px;padding-top:6px"><span><b>${esc(L('হাতে পেয়েছেন (নিট)', 'Received (net)'))}</b></span><b style="color:var(--ok)">${esc(fmtMoney(Math.round(p.net || 0)))}</b></div></section>
    <details class="card" open><summary>${esc(L('পুরস্কারের তালিকা', 'Prizes'))}<span class="badge" style="margin-left:8px">${esc(fmtNum(prizes.length))}</span></summary><div style="margin-top:8px">${prizes.map((q, i) => `<div class="kv"><span>${esc(fmtDate(q.d))}${q.no ? ' · ' + esc(q.no) : ''}<small class="mut" style="display:block">${q.auto && q.got === false ? esc(q.by < td ? L('⚠ তোলার সময় পেরিয়েছে — ', '⚠ collection window over — ') : L('তুলতে হবে ', 'collect by ') + fmtDate(q.by) + ' — ') : ''}${esc(L('কর ', 'tax ') + fmtMoney(Math.round(Number(q.tax) || 0)) + (Number(q.excise) ? L(' · শুল্ক ', ' · duty ') + fmtMoney(Math.round(Number(q.excise))) : ''))}</small></span><span style="display:flex;gap:8px;align-items:center">${q.auto && q.got === false && q.by >= td ? `<button class="btn xs" data-act="bondGot" data-id="${esc(a.id)}" data-i="${(a.prizes || []).indexOf(q)}">${esc(L('পেয়েছি', 'Got it'))}</button>` : ''}<b>${esc(fmtMoney(Math.round((Number(q.amt) || 0) - (Number(q.tax) || 0) - (Number(q.excise) || 0))))}</b><button class="btn xs soft" data-act="bondWinDel" data-id="${esc(a.id)}" data-i="${(a.prizes || []).indexOf(q)}" aria-label="delete">${icon('trash')}</button></span></div>`).join('')}</div></details>` : '';
  const ac = `<div class="acts" style="grid-template-columns:repeat(3,1fr)"><button class="act" data-act="bondWin" data-id="${esc(a.id)}">${icon('plus')}${esc(L('জিতেছে', 'A prize'))}</button><button class="act" data-act="go" data-to="edit/${esc(a.id)}">${icon('edit')}${esc(L('সম্পাদনা', 'Edit'))}</button><button class="act bad" data-act="delAcc" data-id="${esc(a.id)}">${icon('trash')}${esc(L('মুছুন', 'Delete'))}</button></div>`;
  return { title: '', body: head + today + nos + candCard + win + ac };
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

acts.bondCand = el => { const x = find(el.dataset.id), i = Number(el.dataset.i); if (!x) return; const yes = el.dataset.v === '1';
  put('accounts', { ...x.a, prizes: (x.a.prizes || []).map((q, k) => k === i ? { ...q, cand: undefined, ...(yes ? {} : { no: q.no, dismissed: true }) } : q).filter((q, k) => !(k === i && !yes)) , ...(yes ? {} : { skipKeys: [...(x.a.skipKeys || []), x.a.prizes[i].key] }) });
  toast(yes ? L('🎉 অভিনন্দন! পুরস্কারের তালিকায় যোগ হয়েছে', '🎉 Congratulations! Added to prizes') : L('ঠিক আছে, বাদ দেওয়া হয়েছে', 'OK, dismissed')); rerender(); };
acts.bondCheck = async el => { el.disabled = true; const r = await checkPrizeBonds(); el.disabled = false; toast(r.error ? L('এখন ওয়েবসাইট দেখা গেল না — ইন্টারনেট দেখে আবার চেষ্টা করুন', 'Could not reach the site — check the internet and retry') : r.found ? L(`${r.found}টি নম্বর মিলেছে`, `${r.found} number(s) matched`) : L('কোনো নতুন জয় নেই', 'No new wins')); rerender(); };
acts.bondGot = el => { const x = find(el.dataset.id), i = Number(el.dataset.i); if (!x) return; put('accounts', { ...x.a, prizes: (x.a.prizes || []).map((q, k) => k === i ? { ...q, got: true } : q) }); toast(L('সংগ্রহ হয়েছে ✓', 'Collected ✓')); rerender(); };
/* a draw result: paste the official list; every prize bond (all profiles) is matched at once */
acts.drawSheet = el => {
  const d = el?.dataset?.d || drawDates(todayISO()).last;
  sheet(`<form data-submit="drawSave"><h3>${esc(L('ড্রের ফলাফল', 'Draw result'))}</h3>
    ${fld(L('ড্রের তারিখ', 'Draw date'), `<input type="date" name="date" value="${esc(d)}" required>`)}
    ${fld(L('ফলাফলের লেখা পেস্ট করুন', 'Paste the result text'), `<textarea name="txt" rows="7" required data-input="drawPrev" placeholder="${esc(L('বাংলাদেশ ব্যাংকের ফলাফলের নোটিশ থেকে কপি করে এখানে দিন', 'Copy from the Bangladesh Bank / National Savings result notice'))}"></textarea>`, L('১ম থেকে ৫ম পুরস্কারের ৭ সংখ্যার নম্বর নিজে খুঁজে নেবে', 'The 7-digit numbers of the 1st–5th prizes are picked out for you'))}
    <p class="mut sm" id="drawPv"></p><button class="btn block" type="submit">${esc(L('সংরক্ষণ ও মিলিয়ে দেখুন', 'Save & match my bonds'))}</button></form>`); };
const count = w => PRIZES.map(([c]) => (w[c] || []).length);
inputs.drawPrev = el => { const w = parseResult(el.value), n = count(w), tot = n.reduce((a, b) => a + b, 0), b = document.getElementById('drawPv'); if (b) b.textContent = tot ? L(`পাওয়া গেছে: ১ম ${n[0]}, ২য় ${n[1]}, ৩য় ${n[2]}, ৪র্থ ${n[3]}, ৫ম ${n[4]} (মোট ${tot})`, `Found: 1st ${n[0]}, 2nd ${n[1]}, 3rd ${n[2]}, 4th ${n[3]}, 5th ${n[4]} (total ${tot})`) : L('কোনো নম্বর পাওয়া যায়নি', 'No numbers found'); };
submits.drawSave = f => { const w = parseResult(f.txt.value), tot = count(w).reduce((a, b) => a + b, 0), date = f.date.value; if (!tot || !isISO(date)) return toast(L('তারিখ ও ফলাফল ঠিক করুন', 'Check the date and the result'));
  const draws = [...(settings().prizeDraws || []).filter(x => x.date !== date), { id: 'd' + date, date, win: w }].sort((a, b) => a.date.localeCompare(b.date));
  saveSettings({ prizeDraws: draws }); let hits = 0;
  for (const a of live('accounts')) if (a.type === 'prizebond') { const np = newPrizes(a, draws, rate().tax); if (np.length) { hits += np.length; put('accounts', { ...a, prizes: [...(a.prizes || []), ...np] }); } }
  closeSheet(); toast(hits ? L(`🎉 ${fmtNum(hits)}টি বন্ড জিতেছে!`, `🎉 ${hits} bond(s) won!`) : L('ফলাফল সংরক্ষিত; আপনার কোনো বন্ড মেলেনি', 'Result saved; none of your bonds matched')); rerender(); };
