// Savings / current account page: balance you keep up to date, what linked accounts will take out or bring in, one-tap confirmations.
import { put, settings } from '../store.js';
import { L, fmtMoney, fmtDate, fmtNum } from '../i18n.js';
import { esc, todayISO, parseNum, normDigits } from '../util.js';
import { acts, submits, icon, kv, fld, sheet, closeSheet, toast } from '../ui.js';
import { pendingFlow, accRows, flowEvents, accTitle, bankBadge, bankShort, holders, typeUI } from '../data.js';
import { walletView, withBalance, confirmEvent, skipEvent, addTx } from '../flow.js';
import { find } from '../data.js';
import { rerender } from '../main.js';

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
  const tx = (a.tx || []).length ? `<details class="card"><summary>${esc(L('সাম্প্রতিক লেনদেন', 'Recent'))}</summary><div style="margin-top:8px">${[...a.tx].reverse().slice(0, 10).map(z => kv(fmtDate(z.d) + (z.note ? ' · ' + z.note : ''), (z.amt < 0 ? '− ' : '+ ') + esc(fmtMoney(Math.abs(z.amt))))).join('')}</div></details>` : '';
  const who = `<section class="card">${kv(L('হিসাবধারী', 'Holder'), esc(holders(a) || '—'))}${kv(L('নমিনি', 'Nominee'), esc(a.nominee || '—'))}</section>`;
  const ac = `<div class="acts"><button class="act" data-act="go" data-to="edit/${esc(a.id)}">${icon('edit')}${esc(L('সম্পাদনা', 'Edit'))}</button><button class="act" data-act="closeAcc" data-id="${esc(a.id)}">${icon('archive')}${esc(L('বন্ধ', 'Close'))}</button><button class="act bad" data-act="delAcc" data-id="${esc(a.id)}">${icon('trash')}${esc(L('মুছুন', 'Delete'))}</button></div>`;
  return { title: '', body: head + bal + pend + warn + fut + `<div class="sec"><h3>${esc(L('যুক্ত হিসাব', 'Linked accounts'))}</h3></div>` + lk + tx + who + `<button class="btn soft block" style="margin-top:10px" data-act="printStmt" data-id="${esc(a.id)}">${icon('doc')} ${esc(L('বিস্তারিত স্টেটমেন্ট', 'Detailed statement'))}</button><button class="btn soft block" style="margin-top:10px" data-act="stOpen" data-id="${esc(a.id)}">${icon('check')} ${esc(L('ব্যাংক স্টেটমেন্টের সাথে মেলান', 'Match with bank statement'))}</button>` + ac };
}
acts.wOk = el => { const a = wal(el.dataset.w), e = a && ev(a, el.dataset.k); if (!e) return; applyFlow(a, e, true); rerender(); };
acts.wNo = el => { const a = wal(el.dataset.w), e = a && ev(a, el.dataset.k); if (!e) return; applyFlow(a, e, false); rerender(); };
acts.wSet = el => { const a = wal(el.dataset.id); if (!a) return; sheet(`<form data-submit="wSetSave"><h3>${esc(L('এখন ব্যালেন্স কত?', 'Balance now'))}</h3><input type="hidden" name="id" value="${esc(a.id)}">${fld(L('ব্যাংকের অ্যাপ/স্টেটমেন্ট দেখে লিখুন (৳)', 'Copy from your bank app or statement (৳)'), `<input name="v" required inputmode="decimal" value="${esc(a.balance ?? a.principal ?? '')}">`)}<button class="btn block" type="submit">${icon('check')} ${esc(L('সংরক্ষণ', 'Save'))}</button></form>`); };
submits.wSetSave = f => { const a = wal(f.id.value), v = parseNum(normDigits(f.v.value)); if (!a || !Number.isFinite(v) || v < 0) return toast(L('সঠিক অঙ্ক দিন', 'Enter a valid amount')); put('accounts', { ...withBalance(a, v, todayISO()), tx: [...(a.tx || []), { d: todayISO(), amt: v - (Number(a.balance ?? a.principal) || 0), note: L('ব্যালেন্স আপডেট', 'Balance update') }].slice(-60) }); closeSheet(); toast(L('আপডেট হয়েছে ✓', 'Updated ✓')); rerender(); };
acts.wTx = el => { const a = wal(el.dataset.id); if (!a) return; sheet(`<form data-submit="wTxSave"><h3>${esc(L('জমা / তোলা', 'Deposit / withdraw'))}</h3><input type="hidden" name="id" value="${esc(a.id)}"><div class="seg"><button type="button" class="on" data-act="wDir" data-v="1">${esc(L('জমা', 'Deposit'))}</button><button type="button" data-act="wDir" data-v="-1">${esc(L('তোলা', 'Withdraw'))}</button></div><input type="hidden" name="dir" value="1">${fld(L('টাকা (৳)', 'Amount (৳)'), '<input name="amt" required inputmode="decimal">')}${fld(L('নোট (ঐচ্ছিক)', 'Note (optional)'), '<input name="note">')}<button class="btn block" type="submit">${icon('check')} ${esc(L('সংরক্ষণ', 'Save'))}</button></form>`); };
acts.wDir = el => { const f = el.closest('form'); f.dir.value = el.dataset.v; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); };
submits.wTxSave = f => { const a = wal(f.id.value), v = parseNum(normDigits(f.amt.value)); if (!a || !(v > 0)) return toast(L('টাকার পরিমাণ দিন', 'Enter the amount')); put('accounts', addTx(a, Number(f.dir.value) * v, f.note.value.trim(), todayISO())); closeSheet(); toast(L('সংরক্ষিত ✓', 'Saved ✓')); rerender(); };
