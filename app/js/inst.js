// ONE place that confirms (or takes back) an instalment. Home "Done", the wallet tick, the account page and "mark all paid" all come here,
// so the account's own record, the linked wallet's balance and the history can never disagree.
import { put } from './store.js';
import { L, fmtMoney, fmtNum } from './i18n.js';
import { esc, todayISO, parseNum, normDigits } from './util.js';
import { acts, submits, icon, fld, sheet, closeSheet, toast } from './ui.js';
import { accRows, accTitle, flowEvents } from './data.js';
import { confirmEvent, balanceOf } from './flow.js';
import { rerender } from './main.js';
import { receipt } from './sharedbits.js';

const r2 = v => Math.round(v * 100) / 100;
let snap = null;
export const setUndo = s => { snap = s; };
acts.flUndo = () => { if (!snap) return; for (const r of snap) put('accounts', r); snap = null; closeSheet(); toast(L('ফিরিয়ে নেওয়া হয়েছে ✓', 'Undone ✓')); rerender(); };

const rowOf = id => accRows().find(x => x.a.id === id);
export const noOfKey = k => Number(String(k).split(':i')[1]) || 0;
const walletEvent = (x, no) => x.a.payFrom ? (flowEvents().get(x.a.payFrom) || []).find(e => e.srcId === x.a.id && /:i\d+$/.test(e.key) && noOfKey(e.key) === no) : null;
export const instItem = (x, no) => x.r.prog?.items?.find(i => i.no === no);

/** Confirm instalment `no` of account `id`. Returns the receipt data, or null if it does not exist. */
export function confirmInst(id, no, o = {}) {
  const x = rowOf(id), it = x && instItem(x, no); if (!it) return null;
  const date = o.date || todayISO(), amt = Number.isFinite(o.amt) && o.amt > 0 ? o.amt : it.amt, fee = Number.isFinite(o.fee) && o.fee > 0 ? o.fee : 0, total = r2(amt + fee);
  const before = [x.a]; let wallet = null;
  const a = { ...x.a, pd: { ...(x.a.pd || {}), [no]: true }, paidInfo: { ...(x.a.paidInfo || {}), [no]: { d: date, amt, fee } } };
  const e = walletEvent(x, no), w = e && rowOf(x.a.payFrom)?.a;
  if (e && w && !(w.cleared || {})[e.key] && o.noWallet) { before.push(w); wallet = { ...w, cleared: { ...(w.cleared || {}), [e.key]: 'ok' } }; }   // bank balance already includes it
  else if (e && w && !(w.cleared || {})[e.key]) {
    before.push(w);
    const c = confirmEvent(w, { ...e, date, amt: -total, name: fee ? `${e.name} (+${fmtMoney(fee)})` : e.name });
    wallet = { ...c, tx: c.tx.map((t, i, arr) => i === arr.length - 1 ? { ...t, k: e.key } : t) };
  }
  put('accounts', a); if (wallet) put('accounts', wallet);
  snap = before;
  return { name: accTitle(a), date, amt: -total, wallet: wallet ? accTitle(wallet) : '' };
}

/** Take a confirmation back (wrong tap): the account goes back to unpaid and any wallet debit is reversed. */
export function unconfirmInst(id, no) {
  const x = rowOf(id), it = x && instItem(x, no); if (!it) return;
  const pd = { ...(x.a.pd || {}) }; if (it.auto) pd[no] = false; else delete pd[no];
  const pi = { ...(x.a.paidInfo || {}) }; delete pi[no];
  put('accounts', { ...x.a, pd, paidInfo: pi });
  const e = walletEvent(x, no), w = e && rowOf(x.a.payFrom)?.a;
  if (w && (w.cleared || {})[e.key] === 'ok') {
    const tx = (w.tx || []).slice(), i = tx.map(t => t.k).lastIndexOf(e.key), amt = i >= 0 ? tx[i].amt : e.amt; if (i >= 0) tx.splice(i, 1);
    const nb = i >= 0 ? r2(balanceOf(w) - amt) : balanceOf(w), cl = { ...w.cleared }; delete cl[e.key];
    put('accounts', { ...w, balance: nb, principal: nb, cleared: cl, tx });
  }
}

/** The "Done" sheet: paid date, amount actually paid, optional late fee. */
export function openDone(id, no) {
  const x = rowOf(id), it = x && instItem(x, no); if (!it) return;
  const e = walletEvent(x, no), w = e && rowOf(x.a.payFrom)?.a, hasW = !!(w && !(w.cleared || {})[e.key]);
  const per = Number(x.a.x?.late?.per100) || 0, est = per && it.overdue ? r2(it.amt * per / 100) : 0;
  sheet(`<form data-submit="instDoneSave"><h3>${esc(L('কিস্তি দেওয়া হয়েছে', 'Instalment paid'))}</h3><input type="hidden" name="id" value="${esc(id)}"><input type="hidden" name="no" value="${no}">
    <p class="mut sm" style="margin:0 0 12px">${esc(accTitle(x.a))} · ${esc(L(`${fmtNum(no)} নম্বর কিস্তি`, `Instalment ${no}`))}${hasW ? ' · ' + esc(L('টাকা কাটবে: ', 'Debited from: ')) + esc(accTitle(w)) : ''}</p>
    ${fld(L('কবে দিয়েছেন', 'Paid on'), `<input type="date" name="d" value="${esc(todayISO())}" required>`)}
    ${fld(L('কত টাকা দিয়েছেন (৳)', 'Amount paid (৳)'), `<input name="amt" inputmode="decimal" value="${esc(Math.round(it.amt * 100) / 100)}" required>`)}
    ${fld(L('দেরির জরিমানা (ঐচ্ছিক, ৳)', 'Late fee (optional, ৳)'), `<input name="fee" inputmode="decimal" placeholder="0">`, est ? L(`আপনার দেওয়া শর্তে আনুমানিক ${fmtMoney(est)}`, `About ${fmtMoney(est)} by the terms you entered`) : '')}
    <button class="btn block" type="submit">${icon('check')} ${esc(L('নিশ্চিত করুন', 'Confirm'))}</button></form>`);
}
submits.instDoneSave = f => {
  const n = v => { const q = parseNum(normDigits(String(v || ''))); return Number.isFinite(q) ? q : 0; };
  const amt = n(f.amt.value); if (!(amt > 0) || !f.d.value) return toast(L('টাকার অঙ্ক দিন', 'Enter the amount'));
  const r = confirmInst(f.id.value, Number(f.no.value), { date: f.d.value, amt, fee: n(f.fee.value) }); closeSheet(); if (!r) return; rerender();
  receipt({ name: L('কিস্তি', 'Instalment'), date: r.date, amt: r.amt }, r.wallet || r.name);
};
acts.paidNext = el => { const no = Number(el.dataset.no); if (el.dataset.id && no) openDone(el.dataset.id, no); };
acts.openDone = acts.paidNext;

/** A pending/next instalment whose amount equals `amt` (bank message or balance gap). Prefers ones paid from wallet `wid`. */
export function matchInst(amt, wid = '') {
  const hits = [];
  for (const x of accRows()) {
    if (!(x.r.kind === 'inst' || x.r.kind === 'loan') || !x.r.nextNo) continue;
    const it = instItem(x, x.r.nextNo); if (it && Math.abs(it.amt - amt) < 1 && !it.paid) hits.push({ x, no: x.r.nextNo, it });
  }
  return hits.sort((p, q) => (q.x.a.payFrom === wid) - (p.x.a.payFrom === wid))[0] || null;
}
acts.smsInst = el => { const r = confirmInst(el.dataset.id, Number(el.dataset.no), { date: el.dataset.d || todayISO() }); closeSheet(); if (!r) return; rerender(); receipt({ name: L('কিস্তি', 'Instalment'), date: r.date, amt: r.amt }, r.wallet || r.name); };
acts.gapDone = el => { confirmInst(el.dataset.id, Number(el.dataset.no), { date: todayISO(), noWallet: true }); closeSheet(); toast(L('কিস্তি হয়েছে ধরা হলো ✓', 'Instalment marked done ✓')); rerender(); };

/** From the notification's "Done" button: the first instalment that is due today (or late) gets its confirm sheet. */
export async function openDue() {
  const { alerts } = await import('./data.js');
  const i = alerts().filter(x => x.kind === 'installment' && x.r.nextNo && x.days <= 0).sort((p, q) => p.days - q.days)[0];
  if (i) openDone(i.a.id, i.r.nextNo); else toast(L('আজ কোনো কিস্তি বাকি নেই ✓', 'No instalment due today ✓'));
}
if (typeof navigator !== 'undefined' && navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', m => { if (m.data?.sti === 'due') openDue(); });
try { if (typeof location !== 'undefined' && /[?&]due=1/.test(location.search)) { history.replaceState(history.state, '', location.pathname + location.hash); setTimeout(openDue, 1200); } } catch { /* ignore */ }
