// Savings / current account page: balance you keep up to date, what linked accounts will take out or bring in, one-tap confirmations.
import { put, settings } from '../store.js';
import { L, fmtMoney, fmtDate, fmtNum } from '../i18n.js';
import { esc, todayISO, parseNum, normDigits } from '../util.js';
import { acts, submits, icon, kv, fld, sheet, closeSheet, toast } from '../ui.js';
import { pendingFlow, accRows, flowEvents, accTitle, bankBadge, bankShort, holders, typeUI } from '../data.js';
import { walletView, withBalance, confirmEvent, skipEvent, addTx } from '../flow.js';
import { find } from '../data.js';
import { rerender } from '../main.js';
import { floatInterest, CYCLES, parseSlabs, slabsText } from '../float.js';

const wal = id => accRows().find(x => x.a.id === id)?.a;
const kinds_ = () => ({ open: L('শুরুর টাকা', 'Opening amount'), inst: L('কিস্তি', 'Instalment'), emi: L('কিস্তি', 'Instalment'), pay: L('সুদ জমা', 'Interest in'), mat: L('মেয়াদ শেষের টাকা', 'Maturity amount'), close: L('ক্লোজের টাকা', 'Closing amount') });
// read lazily so the labels follow the current app language (a plain object would freeze at load time)
export const KIND = new Proxy({}, { get: (_, k) => kinds_()[k], has: (_, k) => k in kinds_(), ownKeys: () => Reflect.ownKeys(kinds_()), getOwnPropertyDescriptor: (_, k) => ({ enumerable: true, configurable: true, value: kinds_()[k] }) });
/** Confirm or skip one money movement: the wallet balance moves, and the source account keeps its own history (gross, tax, net). */
export function applyFlow(wa, e, ok) {
  put('accounts', ok ? confirmEvent(wa, e) : skipEvent(wa, e));
  const src = find(e.srcId)?.a; if (!src) return;
  let s = { ...src };
  if (ok && e.gross != null) s.payHist = { ...(s.payHist || {}), [e.key]: { d: e.date, kind: e.kind, gross: e.gross, tax: e.tax || 0, net: Math.abs(e.amt) } };
  if (e.kind === 'inst') { const no = Number(e.key.split(':i')[1]); if (no) s.pd = { ...(s.pd || {}), [no]: !!ok }; }
  put('accounts', s);
}
/** Optional (Settings): instalments and interest payouts that came due are assumed done. One undo bar; the user can still correct the balance. */
let autoPrev = [];
export function autoFlow() {
  if (!settings().autoFlow) return 0;
  const list = pendingFlow().filter(x => x.e.kind === 'inst' || x.e.kind === 'pay'); if (!list.length) return 0;
  autoPrev = [];
  for (const { w, e } of list) {
    const cur = find(w.a.id)?.a, src = find(e.srcId)?.a; if (!cur) continue;
    autoPrev.push(cur, ...(src ? [src] : [])); applyFlow(cur, e, true);
  }
  return list.length;
}
acts.autoUndo = () => { const seen = new Set(); for (const a of autoPrev) if (!seen.has(a.id)) { seen.add(a.id); put('accounts', a); } autoPrev = []; document.getElementById('undoBar')?.remove(); rerender(); toast(L('ফেরত নেওয়া হয়েছে ✓', 'Undone ✓')); };
export function autoBar(n) {
  document.getElementById('undoBar')?.remove(); const b = document.createElement('div'); b.id = 'undoBar'; b.className = 'todo'; b.style.cssText = 'position:fixed;left:16px;right:16px;bottom:96px;max-width:560px;margin:auto;z-index:85';
  b.innerHTML = `<div class="tx"><b>${esc(L(`${fmtNum(n)}টি কিস্তি/সুদ ধরে নেওয়া হলো`, `${fmtNum(n)} instalments/payouts taken as done`))}</b><small>${esc(L('ভুল হলে ফেরত নিন', 'Undo if wrong'))}</small></div><button class="btn xs" data-act="autoUndo">${esc(L('ফেরত', 'Undo'))}</button>`; document.body.appendChild(b); setTimeout(() => b.remove(), 12000);
}
const ev = (a, k) => walletView(a, flowEvents().get(a.id), todayISO()).forecast.find(e => e.key === k);
const row = (a, e, pending) => `<div class="flr ${e.amt < 0 ? 'out' : 'in'}"><span class="d">${esc(fmtDate(e.date))}</span><span class="n"><b>${esc(e.name)}</b><small>${esc(KIND[e.kind] || '')}</small>${e.run != null && !pending ? `<small>${esc(L('এরপর ব্যালেন্স ', 'Balance after '))}${esc(fmtMoney(e.run))}</small>` : ''}</span><span class="a">${e.amt < 0 ? '−' : '+'} ${esc(fmtMoney(Math.abs(e.amt)))}</span>
  ${pending ? `<span class="b"><button class="btn xs" data-act="wOk" data-w="${esc(a.id)}" data-k="${esc(e.key)}">${icon('check')}</button><button class="btn xs soft" data-act="wNo" data-w="${esc(a.id)}" data-k="${esc(e.key)}">${icon('x')}</button></span>` : ''}</div>`;

export function detail(x) {
  const a = x.a, t = todayISO(), all = accRows(), v = walletView(a, flowEvents().get(a.id), t), links = all.filter(y => y.a.payFrom === a.id || y.a.payTo === a.id);
  const head = `<div class="dhead">${bankBadge(a, 'lg')}<div style="min-width:0"><h2>${esc(accTitle(a))}</h2><div class="ac">${esc([bankShort(a.bank), a.branch, a.accNo].filter(Boolean).join(' · '))}</div></div></div>`;
  const bal = `<section class="today"><div class="lab">${esc(L('এখন ব্যালেন্স', 'Balance now'))}</div><div class="big" data-count="${Math.round(v.bal)}">${esc(fmtMoney(Math.round(v.bal)))}</div>
    ${v.pending.length ? `<div class="mut sm" style="margin-top:6px">${esc(L('নিশ্চিত হলে হবে: ', 'After confirming: '))}<b>${esc(fmtMoney(v.expected))}</b></div>` : ''}
    <div class="row2" style="margin-top:14px"><button class="btn xs" data-act="wSet" data-id="${esc(a.id)}">${icon('edit')} ${esc(L('ব্যালেন্স দিন', 'Set balance'))}</button><button class="btn xs soft" data-act="wTx" data-id="${esc(a.id)}">${icon('plus')} ${esc(L('জমা / তোলা', 'Deposit / withdraw'))}</button></div></section>`;
  const pend = v.pending.length ? `<div class="sec"><h3>${esc(L('নিশ্চিত করুন', 'Please confirm'))}</h3></div><div class="card">${v.pending.map(e => row(a, e, true)).join('')}</div>` : '';
  const warn = v.short ? `<div class="todo hot"><span class="dot" style="--c:var(--bad)">${icon('warn')}</span><div class="tx"><b>${esc(L('ব্যালেন্স কম পড়বে', 'Balance will run short'))}</b><small>${esc(fmtDate(v.short.date))} · ${esc(fmtMoney(v.short.run))}</small></div></div>` : '';
  const fut = v.future.length ? `<details class="card"><summary>${esc(L('সামনের আসা-যাওয়া', 'Upcoming ins & outs'))}</summary><div style="margin-top:8px">${v.forecast.filter(e => !e.isPending).slice(0, 12).map(e => row(a, e, false)).join('')}</div></details>` : '';
  const lk = `<section class="card">${links.length ? links.map(y => `<button class="set" style="width:100%;border:0;background:none;text-align:left;cursor:pointer;color:inherit" data-act="go" data-to="a/${esc(y.a.id)}"><div><b>${esc(accTitle(y.a))}</b><small>${y.a.payFrom === a.id ? esc(L('এই হিসাব থেকে কাটে', 'paid from here')) : esc(L('এই হিসাবে জমা হয়', 'pays into here'))}</small></div>${icon('next')}</button>`).join('') : `<p class="mut sm">${esc(L('কোনো হিসাব এর সাথে যুক্ত নেই। FDR/DPS যোগ করার সময় এই হিসাব বেছে নিন।', 'Nothing linked yet. Choose this account when adding an FDR/DPS.'))}</p>`}</section>`;
  const tx = (a.tx || []).length ? `<details class="card"><summary>${esc(L('লেনদেনের ইতিহাস (ঠিক করা যায়)', 'Transactions (tap to correct)'))}</summary><div style="margin-top:8px">${a.tx.map((z, i) => ({ z, i })).reverse().slice(0, 40).map(({ z, i }) => `<button class="set" style="width:100%;border:0;background:none;text-align:left;cursor:pointer;color:inherit" data-act="wTxEdit" data-id="${esc(a.id)}" data-i="${i}"><div><b>${esc(fmtDate(z.d))}</b><small>${esc(z.note || '')}</small></div><b>${z.amt < 0 ? '− ' : '+ '}${esc(fmtMoney(Math.abs(z.amt)))}</b></button>`).join('')}</div></details>` : '';
  const hasInt = Number(a.rate) > 0 || (a.slabs || []).length, fl = hasInt ? floatInterest(a, t, x.r.taxRate || 0) : null, CY = { monthly: L('মাসিক', 'monthly'), quarterly: L('ত্রৈমাসিক', 'quarterly'), halfyearly: L('ষান্মাসিক', 'half-yearly'), yearly: L('বার্ষিক', 'yearly') }, lastI = (a.intLog || []).slice(-1)[0];
  const flcI = `<section class="card"><b>${esc(L('সুদের হিসাব (ভাসমান)', 'Interest (floating)'))}</b><small class="mut" style="display:block;margin:2px 0 8px">${esc(L('প্রতিদিনের শেষ ব্যালেন্সের উপর, ', 'On each day’s closing balance, '))}${esc(CY[a.freq || 'halfyearly'])}${esc(L(' জমা — আনুমানিক, ব্যাংকের অংক কয়েক টাকা আলাদা হতে পারে', ' payout — an estimate; the bank’s figure may differ slightly'))}</small>
    ${fl ? `${kv(L('এই সময়', 'This period'), esc(fmtDate(fl.start) + ' – ' + fmtDate(fl.end)))}${kv(L('এখন পর্যন্ত সুদ', 'Interest so far'), '≈ ' + esc(fmtMoney(Math.round(fl.soFar))))}${kv(L('এই ব্যালেন্স থাকলে শেষে', 'If the balance stays'), '≈ ' + esc(fmtMoney(Math.round(fl.projected))))}${kv(L('কর বাদে হাতে', 'After tax'), '≈ ' + esc(fmtMoney(Math.round(fl.netProjected))))}${kv(L('জমা হবে', 'Credited about'), esc(fmtDate(fl.end)))}
    ${fl.below ? `<p class="mut sm" style="color:var(--bad);margin-top:6px">${esc(L(`ব্যালেন্স ন্যূনতম ${fmtMoney(fl.minBal)}-এর নিচে — এখন সুদ ধরা হচ্ছে না।`, `Balance is under the minimum of ${fmtMoney(fl.minBal)} — no interest counted now.`))}</p>` : ''}
    <details style="margin-top:6px"><summary class="mut sm">${esc(L('কোন দিন কত ব্যালেন্সে কত সুদ', 'Day-by-day working'))}</summary>${fl.seg.map(g => kv(`${fmtDate(g.from)}${g.days > 1 ? ' – ' + fmtDate(g.to) : ''} · ${fmtMoney(Math.round(g.bal))} · ${fmtNum(g.rate)}%`, esc(fmtNum(g.days)) + L(' দিন · ', ' d · ') + esc(fmtMoney(Math.round(g.int))))).join('')}</details>` : `<p class="mut sm">${esc(a.type === 'current' ? L('চলতি হিসাবে সাধারণত সুদ নেই। ব্যাংক টাকা হোল্ড করলে নিচের বোতামে লিখে রাখুন।', 'Current accounts usually pay no interest. If the bank holds some money, note it below.') : L('সুদের হার দিলে এখানে সুদ দেখাবে।', 'Add the interest rate to see interest here.'))}</p>`}
    ${lastI ? `<p class="mut sm" style="margin-top:6px">${esc(L('শেষ সুদ জমা: ', 'Last interest: '))}${esc(fmtDate(lastI.d))} · ${esc(fmtMoney(lastI.gross))}${lastI.est != null ? ' · ' + esc(L('আমার হিসাব ছিল ', 'I had ')) + esc(fmtMoney(Math.round(lastI.est))) : ''}</p>` : ''}
    <div class="row2" style="margin-top:10px">${hasInt ? `<button class="btn xs" data-act="wInt" data-id="${esc(a.id)}">${icon('check')} ${esc(L('ব্যাংক সুদ জমা দিল', 'Bank paid interest'))}</button>` : ''}<button class="btn xs soft" data-act="wRule" data-id="${esc(a.id)}">${icon('edit')} ${esc(L('সুদ ও হোল্ডের নিয়ম', 'Interest & hold rules'))}</button></div></section>`;
  const hold = `${Number(a.hold) > 0 ? `<section class="card">${kv(L('ব্যাংকে ধরা টাকা (হোল্ড)', 'Held by the bank'), esc(fmtMoney(a.hold)))}${Number(a.closeFee) > 0 ? kv(L('বন্ধ করার চার্জ', 'Closing charge'), '− ' + esc(fmtMoney(a.closeFee))) : ''}${kv(L('বন্ধ করলে ফেরত', 'Back when closed'), esc(fmtMoney(Math.max(0, a.hold - (Number(a.closeFee) || 0)))))}<small class="mut">${esc(L('এটা এখন ব্যালেন্সে ধরা হয়নি, তবে মোট সম্পদে আছে।', 'Not in the balance above, but counted in your total wealth.'))}</small></section>` : ''}`;
  const flc = (a.noInt || (a.type === 'mfs' && !hasInt) ? '' : flcI) + (a.type === 'mfs' ? '' : hold);
  const who = `<section class="card">${kv(L('হিসাবধারী', 'Holder'), esc(holders(a) || '—'))}${kv(L('নমিনি', 'Nominee'), esc(a.nominee || '—'))}</section>`;
  const ac = `<div class="acts"><button class="act" data-act="go" data-to="edit/${esc(a.id)}">${icon('edit')}${esc(L('সম্পাদনা', 'Edit'))}</button><button class="act" data-act="closeAcc" data-id="${esc(a.id)}">${icon('archive')}${esc(L('বন্ধ', 'Close'))}</button><button class="act bad" data-act="delAcc" data-id="${esc(a.id)}">${icon('trash')}${esc(L('মুছুন', 'Delete'))}</button></div>`;
  return { title: '', body: head + bal + flc + pend + warn + fut + `<div class="sec"><h3>${esc(L('যুক্ত হিসাব', 'Linked accounts'))}</h3></div>` + lk + tx + who + `<button class="btn soft block" style="margin-top:10px" data-act="printStmt" data-id="${esc(a.id)}">${icon('doc')} ${esc(L('বিস্তারিত স্টেটমেন্ট', 'Detailed statement'))}</button>` + ac };
}
acts.wOk = el => { const a = wal(el.dataset.w), e = a && ev(a, el.dataset.k); if (!e) return; applyFlow(a, e, true); rerender(); };
acts.wNo = el => { const a = wal(el.dataset.w), e = a && ev(a, el.dataset.k); if (!e) return; applyFlow(a, e, false); rerender(); };
acts.wSet = el => { const a = wal(el.dataset.id); if (!a) return; sheet(`<form data-submit="wSetSave"><h3>${esc(L('এখন ব্যালেন্স কত?', 'Balance now'))}</h3><input type="hidden" name="id" value="${esc(a.id)}">${fld(L('ব্যাংকের অ্যাপ/স্টেটমেন্ট দেখে লিখুন (৳)', 'Copy from your bank app or statement (৳)'), `<input name="v" required inputmode="decimal" value="${esc(a.balance ?? a.principal ?? '')}">`)}<button class="btn block" type="submit">${icon('check')} ${esc(L('সংরক্ষণ', 'Save'))}</button></form>`); };
submits.wSetSave = f => { const a = wal(f.id.value), v = parseNum(normDigits(f.v.value)); if (!a || !Number.isFinite(v) || v < 0) return toast(L('সঠিক অঙ্ক দিন', 'Enter a valid amount')); put('accounts', { ...withBalance(a, v, todayISO()), tx: [...(a.tx || []), { d: todayISO(), amt: v - (Number(a.balance ?? a.principal) || 0), note: L('ব্যালেন্স আপডেট', 'Balance update') }].slice(-800) }); closeSheet(); toast(L('আপডেট হয়েছে ✓', 'Updated ✓')); rerender(); };
acts.wTx = el => { const a = wal(el.dataset.id); if (!a) return; sheet(`<form data-submit="wTxSave"><h3>${esc(L('জমা / তোলা', 'Deposit / withdraw'))}</h3><input type="hidden" name="id" value="${esc(a.id)}"><div class="seg"><button type="button" class="on" data-act="wDir" data-v="1">${esc(L('জমা', 'Deposit'))}</button><button type="button" data-act="wDir" data-v="-1">${esc(L('তোলা', 'Withdraw'))}</button></div><input type="hidden" name="dir" value="1">${fld(L('টাকা (৳)', 'Amount (৳)'), '<input name="amt" required inputmode="decimal">')}${fld(L('নোট (ঐচ্ছিক)', 'Note (optional)'), '<input name="note">')}<button class="btn block" type="submit">${icon('check')} ${esc(L('সংরক্ষণ', 'Save'))}</button></form>`); };
acts.wDir = el => { const f = el.closest('form'); f.dir.value = el.dataset.v; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); };
submits.wTxSave = f => { const a = wal(f.id.value), v = parseNum(normDigits(f.amt.value)); if (!a || !(v > 0)) return toast(L('টাকার পরিমাণ দিন', 'Enter the amount')); put('accounts', addTx(a, Number(f.dir.value) * v, f.note.value.trim(), todayISO())); closeSheet(); toast(L('সংরক্ষিত ✓', 'Saved ✓')); rerender(); };

/* ---- floating-interest helpers: rules, bank's real interest, correcting past entries ---- */
acts.wRule = el => { const a = wal(el.dataset.id); if (!a) return; sheet(`<form data-submit="wRuleSave"><h3>${esc(L('সুদ ও হোল্ডের নিয়ম', 'Interest & hold rules'))}</h3><input type="hidden" name="id" value="${esc(a.id)}">
  ${fld(L('সুদ কতদিন পরপর জমা হয়', 'Interest is credited'), `<select name="freq">${CYCLES.map(c => `<option value="${c}" ${(a.freq || 'halfyearly') === c ? 'selected' : ''}>${esc({ monthly: L('প্রতি মাসে', 'Monthly'), quarterly: L('প্রতি ৩ মাসে', 'Quarterly'), halfyearly: L('প্রতি ৬ মাসে', 'Half-yearly'), yearly: L('বছরে একবার', 'Yearly') }[c])}</option>`).join('')}</select>`)}
  ${fld(L('ন্যূনতম ব্যালেন্স (এর নিচে সুদ নেই; না থাকলে ফাঁকা)', 'Minimum balance for interest (blank = none)'), `<input name="minBal" inputmode="decimal" value="${esc(a.minBal || '')}">`)}
  ${fld(L('ব্যালেন্সের ধাপ ও হার (ঐচ্ছিক) — প্রতি লাইনে "টাকা হার"', 'Balance slabs (optional) — one per line: "amount rate"'), `<textarea name="slabs" rows="4" placeholder="0 0&#10;10000 3&#10;100000 3.5&#10;200000 4">${esc(slabsText(a))}</textarea>`, L('পুরো ব্যালেন্স ওই ধাপের হারে সুদ পায়। ধাপ না দিলে হিসাবের সাধারণ হার চলবে।', 'The whole balance earns the rate of its slab. Without slabs the account’s normal rate is used.'))}
  ${fld(L('ব্যাংকের হোল্ড-করা টাকা (ঐচ্ছিক)', 'Amount the bank holds (optional)'), `<input name="hold" inputmode="decimal" value="${esc(a.hold || '')}">`, L('ব্যালেন্সে দেখায় না, কিন্তু হিসাব বন্ধ করলে ফেরত পাওয়া যায়।', 'Not shown in the balance, but returned when the account is closed.'))}
  ${fld(L('বন্ধ করার চার্জ (ঐচ্ছিক)', 'Closing charge (optional)'), `<input name="closeFee" inputmode="decimal" value="${esc(a.closeFee || '')}">`)}
  <button class="btn block" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></form>`); };
submits.wRuleSave = f => { const a = wal(f.id.value); if (!a) return; const n = v => { const q = parseNum(normDigits(String(v || ''))); return Number.isFinite(q) && q > 0 ? q : undefined; };
  put('accounts', { ...a, freq: f.freq.value, minBal: n(f.minBal.value), slabs: parseSlabs(normDigits(f.slabs.value)), hold: n(f.hold.value), closeFee: n(f.closeFee.value) }); closeSheet(); toast(L('সংরক্ষিত ✓', 'Saved ✓')); rerender(); };
acts.wInt = el => { const x = accRows().find(y => y.a.id === el.dataset.id); if (!x) return; const a = x.a, fl = floatInterest(a, todayISO(), x.r.taxRate || 0);
  sheet(`<form data-submit="wIntSave"><h3>${esc(L('ব্যাংক সুদ জমা দিল', 'Interest the bank paid'))}</h3><input type="hidden" name="id" value="${esc(a.id)}"><input type="hidden" name="est" value="${fl.projected}">
  <p class="mut sm">${esc(L('ব্যাংকের স্টেটমেন্ট/অ্যাপ দেখে আসল অংক লিখুন — তাহলে আমার হিসাবের সাথে মিলে যাবে। আগের লেনদেন ভুল থাকলে সেগুলোও ঠিক করতে পারবেন।', 'Copy the real figures from your bank. Wrong past entries can be corrected too.'))}</p>
  ${fld(L('জমার তারিখ', 'Date'), `<input type="date" name="d" value="${esc(todayISO())}" required>`)}${fld(L('সুদ (কর কাটার আগে, ৳)', 'Interest before tax (৳)'), `<input name="g" inputmode="decimal" value="${esc(Math.round(fl.projected))}" required>`)}${fld(L('কাটা কর/শুল্ক (৳)', 'Tax / duty taken (৳)'), `<input name="t" inputmode="decimal" value="${esc(Math.round(fl.tax))}">`)}
  <button class="btn block" type="submit">${esc(L('জমা করুন', 'Add'))}</button></form>`); };
submits.wIntSave = f => { const a = wal(f.id.value), n = v => { const q = parseNum(normDigits(String(v || ''))); return Number.isFinite(q) ? q : 0; }, g = n(f.g.value), t = n(f.t.value); if (!a || !(g > 0) || !f.d.value) return toast(L('সুদের অংক দিন', 'Enter the interest')); const net = Math.round((g - t) * 100) / 100;
  const nb = Math.round(((Number(a.balance ?? a.principal) || 0) + net) * 100) / 100;
  put('accounts', { ...a, balance: nb, principal: nb, tx: [...(a.tx || []), { d: f.d.value, amt: net, note: L('সুদ জমা (ব্যাংক)', 'Interest (bank)') }].slice(-800), intLog: [...(a.intLog || []), { d: f.d.value, gross: g, tax: t, net, est: Number(f.est.value) || undefined }].slice(-40) }); closeSheet(); toast(L('জমা হয়েছে ✓', 'Added ✓')); rerender(); };
acts.wTxEdit = el => { const a = wal(el.dataset.id), z = a?.tx?.[Number(el.dataset.i)]; if (!z) return; sheet(`<form data-submit="wTxEditSave"><h3>${esc(L('লেনদেন ঠিক করুন', 'Correct this entry'))}</h3><input type="hidden" name="id" value="${esc(a.id)}"><input type="hidden" name="i" value="${esc(el.dataset.i)}">
  ${fld(L('তারিখ', 'Date'), `<input type="date" name="d" value="${esc(z.d)}" required>`)}${fld(L('ধরন', 'Kind'), `<select name="dir"><option value="1" ${z.amt >= 0 ? 'selected' : ''}>${esc(L('জমা', 'Deposit'))}</option><option value="-1" ${z.amt < 0 ? 'selected' : ''}>${esc(L('তোলা', 'Withdraw'))}</option></select>`)}${fld(L('টাকা (৳)', 'Amount (৳)'), `<input name="amt" inputmode="decimal" value="${esc(Math.abs(z.amt))}" required>`)}${fld(L('নোট', 'Note'), `<input name="note" value="${esc(z.note || '')}">`)}
  <button class="btn block" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button><button type="button" class="link" style="color:var(--bad);margin-top:8px" data-act="wTxDel" data-id="${esc(a.id)}" data-i="${esc(el.dataset.i)}">${esc(L('এই এন্ট্রি মুছুন', 'Delete this entry'))}</button></form>`); };
submits.wTxEditSave = f => { const a = wal(f.id.value), i = Number(f.i.value), z = a?.tx?.[i], v = parseNum(normDigits(f.amt.value)); if (!z || !(v >= 0)) return toast(L('সঠিক অংক দিন', 'Enter a valid amount')); const na = Number(f.dir.value) * v, nb = Math.round(((Number(a.balance ?? a.principal) || 0) + na - z.amt) * 100) / 100, tx = a.tx.slice(); tx[i] = { ...z, d: f.d.value, amt: na, note: f.note.value.trim() };
  put('accounts', { ...a, tx, balance: nb, principal: nb }); closeSheet(); toast(L('ঠিক হয়েছে — ব্যালেন্স ও সুদের হিসাব নতুন করে হয়েছে ✓', 'Corrected — balance and interest recalculated ✓')); rerender(); };
acts.wTxDel = el => { const a = wal(el.dataset.id), i = Number(el.dataset.i), z = a?.tx?.[i]; if (!z) return; const nb = Math.round(((Number(a.balance ?? a.principal) || 0) - z.amt) * 100) / 100;
  put('accounts', { ...a, tx: a.tx.filter((_, k) => k !== i), balance: nb, principal: nb }); closeSheet(); toast(L('মুছে গেছে, ব্যালেন্স ঠিক করা হয়েছে', 'Deleted, balance adjusted')); rerender(); };
