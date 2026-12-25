// One account: where it stands today first; maturity payout details tucked into a fold; actions below.
import { confirmInst, unconfirmInst, openDone } from '../inst.js';
import { monthHeads, loanBar, navArrows, rateStep } from '../sharedbits.js';
import { xCard } from '../extrafields.js';
import { photoBtn, goalFlag } from '../smsgoals.js';
import { S, profiles, put, remove, undoRemove, settings } from '../store.js';
import { emo } from '../faces.js';
import { L, fmtMoney, fmtDate, fmtNum, fmtPct, fmtTerm, typeName } from '../i18n.js';
import { esc, todayISO, addDays, parseNum, normDigits, isISO, setHtml, diffDays } from '../util.js';
import { isOff, workDay } from '../holidays.js';
import { $, acts, inputs, submits, ring, icon, kv, fld, sheet, closeSheet, confirmSheet, toast, changes, finishMoney } from '../ui.js';
import { dev } from '../device.js';
import { printDoc } from '../printdoc.js';
import { stampMark, dayTag, instDots } from '../uiparts.js';
import { stmtPaper } from '../paper.js';
import { noShown, noBtn, find, nowOf, typeUI, accTitle, holders, rows, bankShort } from '../data.js';
import { go, rerender } from '../main.js';
import { detail as fundDetail } from './funds.js';
import { detail as walletDetail } from './wallet.js';
import { isWallet } from '../flow.js';
import { accRows, walletRows, activeRows, lienMap, completeness } from '../data.js';
import { applyFlow } from './wallet.js';
import { earlyRate, rulesOf } from '../sanchaya.js';
import { todo } from './home.js';
import { remindersOf } from '../calc.js';
import { bondDetail } from './bond.js';
import { walletOptions, walletLabel } from '../linkpick.js';
import { mileBar, celebrate } from '../mile.js';
import { similarNote, headBadge, nameEditBtn } from './extras.js';
import './homex.js';

const monthsL = n => n;
/* "matched with the bank": the date the user last checked this balance against the bank's own figure; a nudge after 30 days */
const reconRow = a => {
  if (!['savings', 'current'].includes(a.type) || a.status === 'closed') return '';
  const d = a.reconAt ? diffDays(a.reconAt, todayISO()) : null;
  return `<div class="kv"><span>${esc(L('ব্যাংকের সাথে শেষ মিলিয়েছেন', 'Last matched with the bank'))}</span><b>${a.reconAt ? esc(fmtDate(a.reconAt)) : '—'}</b></div>${d == null || d > 30 ? `<p class="mut sm" style="margin:4px 0">${esc(d == null ? L('ব্যাংকের অ্যাপের ব্যালেন্সের সাথে একবার মিলিয়ে নিন', 'Check this balance once against your bank app') : L(`${fmtNum(d)} দিন আগে মিলিয়েছেন, আবার দেখুন`, `Matched ${fmtNum(d)} days ago, check again`))}</p>` : ''}<button class="btn xs soft" data-act="reconNow" data-id="${esc(a.id)}">${icon('check')} ${esc(L('আজ মিলিয়েছি', 'Matched today'))}</button>`;
};
acts.reconNow = el => { const x = find(el.dataset.id); if (!x) return; put('accounts', { ...x.a, reconAt: todayISO() }); toast(L('মিলানোর তারিখ লেখা হলো ✓', 'Match date saved ✓')); rerender(); };
/* matured: what the same money earns elsewhere, at a rate the user types (no bank rates are guessed) */
let lastSeen = '';
addEventListener('hashchange', () => { if (lastSeen && location.hash !== '#/a/' + lastSeen) lastSeen = ''; });   // leaving the page: the next visit counts again
acts.matCompare = el => { const x = find(el.dataset.id); if (!x) return; const base = x.r.net || x.r.value || 0;
  sheet(`<h3>${esc(L('মেয়াদ শেষে কোথায় রাখবেন?', 'Where to keep it at maturity?'))}</h3><p class="mut sm">${esc(L('অন্য কোথাও কত হার পাচ্ছেন লিখুন। ১ বছরে কত বাড়ত তার তুলনা দেখুন (১০% কর ধরা হয়েছে, আন্দাজ)।', 'Type the rate offered elsewhere. See what one year would add (10% tax assumed, an estimate).'))}</p>${kv(L('হাতে পাবেন', 'You receive'), esc(fmtMoney(base)), 'tot')}${fld(L('একই শর্তে নবায়নের হার %', 'Renewal rate % (same terms)'), `<input id="mcA" type="number" inputmode="decimal" step="0.01" value="${esc(String(x.r.rate || ''))}" data-input="matCmp" data-base="${base}">`)}${fld(L('অন্য জায়গার হার %', 'Rate elsewhere %'), `<input id="mcB" type="number" inputmode="decimal" step="0.01" data-input="matCmp" data-base="${base}">`)}<div id="mcOut"></div>`); };
inputs.matCmp = el => { const base = Number(el.dataset.base) || 0, a = Number(document.getElementById('mcA')?.value) || 0, b = Number(document.getElementById('mcB')?.value) || 0, g = r => base * r / 100 * 0.9;
  const o = document.getElementById('mcOut'); if (!o) return; setHtml(o, `${kv(L('নবায়নে ১ বছরে বাড়বে', 'Renew: one year adds'), esc(fmtMoney(g(a))))}${kv(L('অন্য জায়গায় ১ বছরে বাড়বে', 'Elsewhere: one year adds'), esc(fmtMoney(g(b))))}${kv(L('পার্থক্য', 'Difference'), esc((g(b) - g(a) < 0 ? '−' : '+') + fmtMoney(Math.abs(g(b) - g(a)))), 'tot')}`); finishMoney(o); };
export function html(id) {
  const x = find(id);
  if (x && !S.decoy && lastSeen !== id) { lastSeen = id; const d = dev.get(), seen = { ...(d.seen || {}) }; seen[id] = (seen[id] || 0) + 1; dev.set({ seen }); }
  if (!x) return { title: '', body: `<div class="card empty">${emo('sad', 104)}<h3>${esc(L('হিসাবটি পাওয়া যায়নি', 'Account not found'))}</h3><button class="btn" data-act="go" data-to="accounts">${esc(L('হিসাবে ফিরুন', 'Back to accounts'))}</button></div>` };
  if (x.a.type === 'mfund' || x.a.type === 'share') return fundDetail(x);
  if (x.a.type === 'prizebond') return bondDetail(x);
  if (isWallet(x.a) && x.a.status !== 'closed') return walletDetail(x);
  const { a, r } = x, n = nowOf(x), p = r.prog, closed = a.status === 'closed', [, col] = typeUI(a.type), today = todayISO();
  const pct = p?.pct, late = p?.overdue > 0;
  const cp = completeness(a), cpCard = !closed && cp.pct < 100 ? `<section class="card cpl">${ring(cp.pct / 100, { size: 48 })}<div><b>${esc(L(`তথ্য ${fmtNum(cp.pct)}% সম্পূর্ণ`, `Details ${cp.pct}% complete`))}</b><small class="mut">${esc(L('বাকি: ', 'Missing: ') + cp.missing.join(', '))}</small></div><button class="btn xs soft" data-act="go" data-to="edit/${esc(a.id)}">${esc(L('যোগ করুন', 'Add'))}</button></section>` : '';
  const head = `<div class="dhead" style="--tc:${typeUI(a.type)[1]}">${headBadge(a)}<div style="min-width:0"><h2>${esc(accTitle(a))}${nameEditBtn(a)}</h2><div class="ac">${esc([bankShort(a.bank), a.branch].filter(Boolean).join(' · '))}${a.accNo ? ` · ${noBtn(a)}` : ''}</div></div></div>`;
  const NOREN = ['mis', 'dps', 'double', 'triple'].includes(a.type);   // these cannot auto-renew: at maturity they are broken and opened again
  const near = !r.matured && r.maturity && diffDays(today, r.maturity) >= 0 && diffDays(today, r.maturity) <= 30;
  const quick = (r.matured || near) && !closed ? `<button class="btn xs soft" style="margin:10px 8px 0 0" data-act="matCompare" data-id="${esc(a.id)}">${icon('trend')} ${esc(L('কোথায় রাখবেন?', 'Where to keep it?'))}</button>` + (r.matured && NOREN ? `<button class="btn xs" style="margin-top:10px" data-act="closeNew" data-id="${esc(a.id)}">${icon('split')} ${esc(L('মেয়াদ শেষ · ভেঙে নতুন করে খুলুন', 'Matured · close and open a new one'))}</button>` : `<button class="btn xs" style="margin-top:10px" data-act="renewQuick" data-id="${esc(a.id)}">${icon('refresh')} ${esc(L('একই শর্তে নবায়ন (এক ট্যাপ)', 'Renew on same terms (one tap)'))}</button>`) : '';
  const state = closed ? `${stampMark('closed')} <span class="badge">${esc(L('বন্ধ · ', 'Closed · '))}${esc(fmtDate(a.closedAt))}</span>` : r.matured ? `${stampMark('matured')} <span class="badge bad">${esc(L('মেয়াদ শেষ · নবায়ন বা বন্ধ করুন', 'Matured · renew or close'))}</span>` : late ? `<span class="badge bad">${esc(L('কিস্তি বাকি আছে', 'Instalment overdue'))}</span>` : '';
  const left = r.kind === 'inst' && p ? L(`${fmtNum(p.done)} / ${fmtNum(p.total)} কিস্তি জমা`, `${fmtNum(p.done)} / ${fmtNum(p.total)} paid`) : pct != null ? L(`${fmtNum(Math.round(pct * 100))}% সময় পার`, `${fmtNum(Math.round(pct * 100))}% of the term`) : '';
  const rh = (a.rateHist || []).slice().sort((x, y) => x.from.localeCompare(y.from)), rateCard = a.type === 'loan' && !closed ? `<section class="card"><div class="rtop"><div class="chv"><b>${esc(fmtPct(rh.length ? rh[rh.length - 1].rate : a.rate))}</b><small>${esc(L('এখনকার সুদের হার (ভাসমান হারের ইতিহাস)', 'Current rate (floating-rate history)'))}</small></div><div class="rbtn"><button class="btn xs soft" data-act="rateChg" data-id="${esc(a.id)}">${icon('edit')} ${esc(L('হার বদল', 'Rate change'))}</button>${rh.length ? `<button class="btn xs soft" data-act="rateUndo" data-id="${esc(a.id)}">${icon('refresh')} ${esc(L('শেষটি সরান', 'Undo last'))}</button>` : ''}</div></div>${rh.length ? `<div class="mut sm" style="margin:6px 0">${esc(L('শুরুতে ', 'Start ') + fmtPct(a.rate))}${rh.map(h => ` → ${esc(fmtDate(h.from))}: ${esc(fmtPct(h.rate))}`).join('')}</div>${rateStep(a)}` : ''}</section>` : '';
  const todayCard = rateCard + `<section class="today" data-mini-t="${esc(accTitle(a))}" data-mini-v="${esc(fmtMoney(n.value))}"><div class="tph"><div><div class="lab">${esc(L('বর্তমান পরিমাণ', 'Current amount'))}</div><div class="big ser" data-count="${Math.round(n.value)}">${esc(fmtMoney(n.value))}</div></div>${pct != null ? ring(pct, { size: 92, color: '#fff', label: fmtNum(Math.round(pct * 100)) + '%' }) : ''}</div>
    ${pct != null ? `${mileBar(x, late)}${r.kind === 'inst' && p && p.total <= 120 ? instDots(p.total, p.done) : ''}<div class="tl2"><span>${esc(fmtDate(r.start))}${r.maturity ? ' → ' + esc(fmtDate(r.maturity)) : ''}</span><span>${esc(left)}</span></div>` : ''}${state ? `<div class="st">${state}${quick}</div>` : ''}</section>
    <section class="card">${kv(r.kind === 'inst' ? L('এ পর্যন্ত জমা দিয়েছেন', 'Paid in so far') : L('জমা', 'Deposited'), esc(fmtMoney(n.invested)))}
      ${r.kind === 'lump' && p?.type === 'payout' ? kv(L('এ পর্যন্ত সুদ পেয়েছেন', 'Interest received so far'), esc(fmtMoney(p.paidAmt))) : kv(L('আজ পর্যন্ত সুদ', 'Interest so far'), '+ ' + esc(fmtMoney(n.earned)))}
      ${r.kind === 'open' ? '' : kv(L('সুদের হার', 'Rate'), esc(r.mult ? L(`${fmtNum(r.mult)} গুণ`, `${fmtNum(r.mult)}×`) : fmtPct(r.rate)))}</section>`;
  const lkRow = x.r.kind === 'open' ? '' : (() => { const nm = id => { const w = walletRows().find(y => y.a.id === id); return w ? esc(walletLabel(w.a)) : ''; }; const t = [a.payFrom ? L('থেকে: ', 'From: ') + nm(a.payFrom) : '', a.payTo ? L('এখানে আসে: ', 'Into: ') + nm(a.payTo) : ''].filter(Boolean).join(' · '); return `<button class="set" style="width:100%;border:0;background:none;text-align:left;cursor:pointer;color:inherit" data-act="linkEdit" data-id="${esc(a.id)}"><div><b>${esc(L('সেভিংস/চলতি হিসাবের সাথে যুক্ত', 'Linked savings/current account'))}</b><small>${t || esc(L('এখনো যুক্ত নয় · বেছে নিতে চাপুন', 'Not linked · tap to choose'))}</small></div>${icon('next')}</button>`; })();
  const who = `<section class="card">${lkRow}${reconRow(a)}${similarNote(x)}${kv(L('হিসাবধারী', 'Holder'), esc(holders(a) || '—'))}${kv(L('নমিনি', 'Nominee'), a.nominee ? esc(a.nominee) : `<button class="link" data-act="go" data-to="edit/${esc(a.id)}" style="color:var(--bad)">${esc(L('যোগ করুন', 'Add'))}</button>`)}${a.bo ? kv(L('BO নম্বর', 'BO number'), esc(a.bo)) + kv(L('ব্রোকার', 'Broker'), esc(a.broker || '—')) : ''}${a.payFrom ? kv(L('কিস্তি কাটে', 'Paid from'), esc(accTitle(accRows().find(y => y.a.id === a.payFrom)?.a || {}) || '—')) : ''}${a.payTo ? kv(L('সুদ/মেয়াদের টাকা যায়', 'Pays into'), esc(accTitle(accRows().find(y => y.a.id === a.payTo)?.a || {}) || '—')) : ''}${kv(L('ধরন', 'Kind'), esc(typeName(a.type)))}${r.term !== undefined || a.term ? kv(L('মেয়াদ', 'Term'), esc(fmtTerm(a.term))) : ''}</section>`;
  /* instalments / payouts that are due or done (no look-ahead) */
  let list = '';
  const pun = (() => { const pi = a.paidInfo || {}, its = (p?.items || []).filter(i => i.paid && pi[i.no]); if (its.length < 2) return ''; const late = its.filter(i => pi[i.no].d > i.date), fee = its.reduce((t, i) => t + (Number(pi[i.no].fee) || 0), 0);
    return `<p class="mut sm" style="margin:0 0 8px">${esc(L(`${fmtNum(its.length - late.length)}/${fmtNum(its.length)}টি সময়মতো`, `${fmtNum(its.length - late.length)} of ${fmtNum(its.length)} on time`))}${fee > 0 ? esc(L(` · দেরির ফি ${fmtMoney(fee)}`, ` · late fees ${fmtMoney(fee)}`)) : ''}</p>`; })();
  if (p?.items) {
    const done = p.items.filter(i => i.date <= today || i.paid), rest = p.items.length - done.length;
    list = `<details class="card" ${late ? 'open' : ''}><summary>${esc(r.kind === 'inst' ? L('কিস্তির হিসাব', 'Instalments') : L('সুদ পাওয়ার হিসাব', 'Interest payouts'))}${late ? ` <span class="badge bad" style="margin-left:8px">${esc(L(`${fmtNum(p.overdue)} বাকি`, `${fmtNum(p.overdue)} due`))}</span>` : ''}</summary><div style="margin-top:8px">${pun}
      ${p.overdue ? `<button class="btn xs soft" data-act="allPaid" data-id="${esc(a.id)}" style="margin-bottom:8px">${icon('check')} ${esc(L('সব দিয়েছি', 'Mark all paid'))}</button>` : ''}
      ${done.length ? done.slice().reverse().map(i => `<div class="instw"><button class="inst ${i.paid ? 'paid' : i.overdue ? 'late' : ''}" data-act="togglePaid" data-id="${esc(a.id)}" data-no="${i.no}"><span class="no">${esc(fmtNum(i.no))}</span><span class="d">${esc(fmtDate(i.sd || i.date))}${dayTag(i.sd || i.date)}<br><small class="mut">${esc(fmtMoney(i.amt))}${a.pi && a.pi[i.no] != null ? ' · ' + esc(L('ঠিক করা', 'corrected')) : ''}</small></span><span class="ck">${i.paid ? icon('check') : ''}</span></button>${r.kind === 'inst' ? `<button class="ib instedit" data-act="instEdit" data-id="${esc(a.id)}" data-no="${i.no}" aria-label="${esc(L('ঠিক করুন', 'Correct'))}">${icon('edit')}</button>` : ''}</div>`).join('') : `<p class="mut sm">${esc(L('এখনো কোনো কিস্তির দিন আসেনি', 'No instalment date has come yet'))}</p>`}
      ${rest ? `<p class="mut sm" style="margin-top:8px">${esc(L(`আরও ${fmtNum(rest)}টি পরে আসবে`, `${fmtNum(rest)} more to come`))}</p>` : ''}</div></details>`;
  }
  /* payouts already sent to a linked account: gross, tax, net (principal is unchanged) */
  const hist = Object.values(a.payHist || {}).filter(h => (p?.type !== 'payout' && h.kind === 'pay') || h.kind === 'mat' || h.kind === 'close')   /* payout types already list every payout in "Interest payouts" · one place, not two */.sort((u, v) => v.d.localeCompare(u.d));
  const histCard = hist.length ? `<details class="card"><summary>${esc(L('সুদ ও মেয়াদের টাকা জমা', 'Interest & maturity received'))}<span class="badge" style="margin-left:8px">${esc(fmtNum(hist.length))}</span></summary><div style="margin-top:8px">${(mh => hist.map(h => mh(h.d) + `<div class="kv"><span>${esc(fmtDate(h.d))}<br><small class="mut">${esc(L('সুদ ', 'Interest '))}${esc(fmtMoney(h.gross))} · ${esc(L('কর ', 'Tax '))}${esc(fmtMoney(h.tax))}</small></span><b>+ ${esc(fmtMoney(h.net))}</b></div>`).join(''))(monthHeads())}<p class="mut sm" style="margin-top:8px">${esc(L('এই টাকা লিংক করা হিসাবে গেছে, তাই এখানের মূল টাকা বদলায়নি। কর-বছরের হিসাবে এগুলো গোনা হয়।', 'This money went to the linked account, so the principal here is unchanged. It counts in the tax-year report.'))}</p></div></details>` : '';
  /* what it pays at the end: only here */
  let fold = '';
  if (r.maturity) {
    const ex = (r.exciseYears || []).filter(y => y.duty > 0);
    fold = `<details class="card"><summary>${esc(L('মেয়াদ শেষে কত পাবেন', 'What it pays at maturity'))}</summary><div style="margin-top:8px">
      ${kv(L('মেয়াদ শেষ', 'Matures on'), esc(fmtDate(r.maturity)))}${isOff(r.maturity || '') ? `<p class="mut sm" style="margin:0 0 6px">${icon('bank')} ${esc(L('ছুটি · টাকা পাবেন ', 'Holiday · available ') + fmtDate(workDay(r.maturity)))}</p>` : ''}${kv(L('মোট জমা', 'Total deposit'), esc(fmtMoney(r.deposit)))}${kv(L('মোট সুদ', 'Total interest'), esc(fmtMoney(r.interest)))}
      ${kv(L(`কর (${fmtPct(r.taxRate)})`, `Tax (${fmtPct(r.taxRate)})`), '− ' + esc(fmtMoney(r.tax)))}${r.excise ? kv(L('সরকারি চার্জ (আবগারি)', 'Excise duty'), '− ' + esc(fmtMoney(r.excise))) : ''}
      ${ex.length > 1 ? ex.map(y => kv(`  ${fmtNum(y.year, 0).replace(/,/g, '')}`, esc(fmtMoney(y.duty)), 'sm')).join('') : ''}
      ${kv(L('হাতে পাবেন', 'You receive'), esc(fmtMoney(r.net)), 'tot')}<div class="row2" style="margin-top:10px">${closed || r.matured ? '' : `<button class="btn xs soft" data-act="earlyBreak" data-id="${esc(a.id)}">${icon('cal')} ${esc(L('এখন ভাঙলে?', 'Break today?'))}</button>`}</div>
      ${r.payoutGross != null ? `<p class="mut sm" style="margin-top:8px">${esc(L('সুদ নিয়মিত তোলা হলে প্রতিবার ≈ ', 'Each regular interest payout ≈ '))}${esc(fmtMoney(r.payoutNet ?? r.payoutGross))}${esc(L(' (কর কাটার পর)', ' after tax'))}</p>` : ''}</div></details>`;
  } else if (r.kind === 'open') {
    const ex = (r.exciseYears || [])[0];
    fold = `<details class="card"><summary>${esc(L('সুদ ও শুল্ক', 'Interest & duty'))}</summary><div style="margin-top:8px">${kv(L('এক বছরে আনুমানিক সুদ', 'Interest over a year'), esc(fmtMoney(r.interest)))}${kv(L(`কর (${fmtPct(r.taxRate)})`, `Tax (${fmtPct(r.taxRate)})`), '− ' + esc(fmtMoney(r.tax)))}${ex?.duty ? kv(L('সরকারি চার্জ (আবগারি)', 'Excise duty'), '− ' + esc(fmtMoney(ex.duty))) : ''}</div></details>`;
  }
  const acts_ = `<div class="acts" ${closed ? 'style="grid-template-columns:repeat(3,1fr)"' : ''}><button class="act" data-act="go" data-to="edit/${esc(a.id)}">${icon('edit')}${esc(L('সম্পাদনা', 'Edit'))}</button>
    ${r.kind === 'open' ? `<button class="act" data-act="setBal" data-id="${esc(a.id)}">${icon('coin')}${esc(L('ব্যালেন্স', 'Balance'))}</button>` : closed ? `<button class="act" data-act="reopen" data-id="${esc(a.id)}">${icon('play')}${esc(L('আবার চালু', 'Reopen'))}</button>` : NOREN ? `<button class="act" data-act="closeNew" data-id="${esc(a.id)}">${icon('split')}${esc(L('ভেঙে নতুন', 'Close & new'))}</button>` : `<button class="act" data-act="renew" data-id="${esc(a.id)}">${icon('refresh')}${esc(L('নবায়ন', 'Renew'))}</button>`}
    ${closed ? '' : `<button class="act" data-act="closeAcc" data-id="${esc(a.id)}">${icon('archive')}${esc(L('বন্ধ করুন', 'Close'))}</button>`}<button class="act bad" data-act="delAcc" data-id="${esc(a.id)}">${icon('trash')}${esc(L('মুছুন', 'Delete'))}</button></div>`;
  const lienL = lienMap()[a.id], lienNote = lienL ? `<div class="card" style="border-left:4px solid var(--warn,#f08c00)"><b>${icon('lock')} ${esc(L('লিয়েনে আছে', 'Under lien'))}</b><p class="mut sm" style="margin:4px 0 0">${esc(L(`এই হিসাব ${lienL.bank || ''} ঋণের জামানত হিসেবে আটকে আছে · ঋণ শোধ না হওয়া পর্যন্ত ভাঙা বা তোলা যাবে না। “টাকা লাগবে” পরামর্শেও এটি ধরা হয় না। মোট সম্পদে এটি গোনা হয়, আর ঋণটি আলাদা “দায়” হিসেবে বাদ যায় · তাই নিট সম্পদ ঠিক থাকে।`, `This account is held as security for the ${lienL.bank || ''} loan · it cannot be broken or withdrawn until the loan is cleared. It is also left out of the “need money” advice. It counts in total wealth while the loan is deducted as a liability, so net wealth stays correct.`))}</p></div>` : '';
  const simBtn = a.type === 'loan' && a.status !== 'closed' ? `<button class="btn soft xs" data-act="emiSim" data-id="${esc(a.id)}">${icon('trend')} ${esc(L('বাড়তি কিস্তি সিমুলেটর', 'Extra-payment simulator'))}</button>` : '';
  const hv = (histCard + journey(a) + logCard(a)).replace(/<details class="card"/g, '<details class="card" open');
  const links = `${lienNote}<div class="row2" style="margin-top:10px">${simBtn}<button class="btn soft xs" data-act="copyAcc" data-id="${esc(a.id)}">${icon('copy')} ${esc(L('এর মতো আরেকটি', 'Add one like this'))}</button>${profiles().length > 1 ? `<button class="btn soft xs" data-act="moveAcc" data-id="${esc(a.id)}">${icon('user')} ${esc(L('অন্য প্রোফাইলে সরান', 'Move to another profile'))}</button>` : ''}<button class="btn soft xs" data-act="printStmt" data-id="${esc(a.id)}">${icon('print')} ${esc(L('ডকুমেন্ট', 'Document'))}</button><button class="btn soft xs" data-act="cmpOpen" data-id="${esc(a.id)}">${icon('trend')} ${esc(L('অন্য হিসাবের সাথে তুলনা', 'Compare with another'))}</button>${hv ? `<button class="btn soft xs" data-act="dTab" data-v="h">${icon('cal')} ${esc(L('ইতিহাস', 'History'))}</button>` : ''}</div>`;
  /* most urgent first: this account's next reminder (overdue or within 14 days) sits right under the header with its day-dial */
  const urg = closed ? '' : remindersOf([x], today, 14).filter(i => i.kind !== 'maturity' || i.days <= 14).slice(0, 2).map(i => todo(i, true)).join('');
  return { title: '', after: () => celebrate(dev), body: head + (urg ? `<section class="card urg">${urg}</section>` : '') + goalFlag(a.id) + photoBtn(a) + navArrows(a) + `<div class="dtabs">${[['s', L('সারাংশ', 'Summary')], ['m', L('আরও', 'More')]].map(([k, t]) => `<button class="${dTab === k || (k === 'm' && dTab === 'h') ? 'on' : ''}" data-act="dTab" data-v="${k}">${esc(t)}</button>`).join('')}</div>` + (dTab === 'h' && hv ? `<button class="card set tapcard" style="width:100%;text-align:left;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px" data-act="dTab" data-v="m"><div><b>${esc(L('ইতিহাস', 'History'))}</b><small>${esc(L('← আরও-তে ফিরুন', '← Back to More'))}</small></div></button>` + histCard + journey(a) + logCard(a) : dTab === 'm' ? '' + xCard(a, r) + certCard(a, r) + fold + links : todayCard + loanBar(x) + (late ? list : '') + who + (late ? '' : list) + cpCard) + acts_ };   // overdue first · facts next · "details complete" nudge last
}
/* certificate check: compare the maturity amount printed on the bank's certificate/SMS with what the app works out */
const certCard = (a, r) => {
  if (a.status === 'closed' || r.kind !== 'lump' || !r.maturity || r.payoutGross != null || !(r.net > 0)) return '';
  const c = a.cert, my = Math.round(r.net), diff = c ? Math.round(c.amt - my) : 0, ok = c && Math.abs(diff) <= 1;
  const body = !c ? `<small class="mut">${esc(L('সার্টিফিকেট বা এসএমএসে মেয়াদশেষে যত টাকা পাওয়ার কথা লেখা আছে, সেটা লিখলে এপ নিজের হিসাবের সাথে মিলিয়ে দেখবে।', 'Enter the maturity amount printed on the certificate or SMS and the app will compare it with its own working.'))}</small>`
    : ok ? `<b>${icon('check')} ${esc(L('মিলে গেছে', 'Matches'))} · ${esc(fmtMoney(c.amt))}</b>`
    : `<b>${esc(L(`সার্টিফিকেট ${fmtMoney(c.amt)}, এপের হিসাব ${fmtMoney(my)}`, `Certificate ${fmtMoney(c.amt)}, app ${fmtMoney(my)}`))}</b><small class="mut">${esc(L(`পার্থক্য ${fmtMoney(Math.abs(diff))} (${diff > 0 ? 'সার্টিফিকেটে বেশি' : 'সার্টিফিকেটে কম'}) · সুদের হার, কর বা আবগারি শুল্ক একবার মিলিয়ে দেখুন।`, `Difference ${fmtMoney(Math.abs(diff))} (${diff > 0 ? 'certificate is higher' : 'certificate is lower'}) · check the rate, tax and excise duty.`))}</small>`;
  return `<section class="card"><div class="set" style="border:0;padding:0"><div><b>${esc(L('সার্টিফিকেটের অঙ্ক মেলান', 'Match the certificate'))}</b>${body}</div></div><div class="row2" style="margin-top:10px"><button class="btn xs ${c ? 'soft' : ''}" data-act="certOpen" data-id="${esc(a.id)}">${esc(c ? L('আবার লিখুন', 'Enter again') : L('লিখুন', 'Enter'))}</button>${c ? `<button class="btn xs soft" data-act="certClear" data-id="${esc(a.id)}">${esc(L('মুছুন', 'Clear'))}</button>` : ''}</div></section>`;
};
acts.certOpen = el => { const x = find(el.dataset.id); if (!x) return; sheet(`<h3>${esc(L('সার্টিফিকেটের অঙ্ক', 'Certificate amount'))}</h3><form data-submit="certSave"><input type="hidden" name="id" value="${esc(x.a.id)}">${fld(L('মেয়াদশেষে পাওয়ার অঙ্ক (৳)', 'Amount payable at maturity (৳)'), `<input name="amt" inputmode="decimal" required autofocus value="${esc(x.a.cert?.amt || '')}">`)}<button class="btn block" type="submit">${icon('check')} ${esc(L('মেলান', 'Compare'))}</button></form>`); };
submits.certSave = f => { const x = find(f.id.value); if (!x) return closeSheet(); const amt = parseNum(normDigits(f.amt.value)); if (!(amt > 0)) return; put('accounts', { ...x.a, cert: { amt, d: todayISO() } }); closeSheet(); rerender(); };
acts.certClear = el => { const x = find(el.dataset.id); if (!x) return; put('accounts', { ...x.a, cert: null }); rerender(); };
acts.revNo = el => { const id = el.dataset.v; if (noShown.has(id)) { noShown.delete(id); rerender(); } else { noShown.add(id); rerender(); } };
acts.copyNo = async el => { try { await navigator.clipboard.writeText(el.dataset.v); toast(L('কপি হয়েছে', 'Copied')); } catch { toast(el.dataset.v); } };

/* instalments */
acts.togglePaid = el => {
  const x = find(el.dataset.id); if (!x) return; const no = Number(el.dataset.no), it = x.r.prog?.items?.find(i => i.no === no); if (!it) return;
  if (!it.paid) return openDone(x.a.id, no);
  unconfirmInst(x.a.id, no); rerender(); document.querySelectorAll('details.card')[0] && (document.querySelectorAll('details.card')[0].open = true);
};
acts.allPaid = el => {
  const x = find(el.dataset.id); if (!x) return;
  for (const it of x.r.prog?.items || []) if (it.date <= todayISO() && !it.paid) confirmInst(x.a.id, it.no, { date: it.date });
  toast(L('সব কিস্তি জমা ধরা হয়েছে ✓', 'All marked paid ✓')); rerender();
};

/* balance (savings / current) */
acts.setBal = el => {
  const x = find(el.dataset.id); if (!x) return;
  sheet(`<form data-submit="balSave"><h3>${esc(L('ব্যালেন্স আপডেট', 'Update balance'))}</h3><input type="hidden" name="id" value="${esc(x.a.id)}">${fld(L('এখন ব্যালেন্স কত?', 'Balance now'), `<input name="v" value="${esc(x.a.balance ?? x.a.principal)}" inputmode="decimal" required>`)}<button class="btn block" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></form>`);
};
submits.balSave = f => { const x = find(f.id.value), v = parseNum(normDigits(f.v.value)); if (!x || !Number.isFinite(v) || v < 0) return; put('accounts', { ...x.a, balance: v, principal: v, balDate: todayISO() }); closeSheet(); toast(L('আপডেট হয়েছে ✓', 'Updated ✓')); rerender(); };

/* close / reopen / delete */
acts.closeAcc = el => {
  const x = find(el.dataset.id); if (!x) return;
  sheet(`<form data-submit="closeSave"><h3>${esc(L('হিসাব বন্ধ করবেন?', 'Close this account?'))}</h3><p class="mut sm">${esc(L('এটি আর্কাইভে চলে যাবে। কর-বছরের হিসাবে আগের মতোই গোনা হবে।', 'It moves to the archive and still counts in tax-year reports.'))}</p><input type="hidden" name="id" value="${esc(x.a.id)}">${fld(L('বন্ধের তারিখ', 'Closing date'), `<input type="date" name="d" value="${esc(todayISO())}" required>`)}<button class="btn block" type="submit">${esc(L('বন্ধ করুন', 'Close it'))}</button></form>`);
};
submits.closeSave = f => { const x = find(f.id.value); if (!x) return closeSheet(); put('accounts', { ...x.a, status: 'closed', closedAt: isISO(f.d.value) ? f.d.value : todayISO() }); closeSheet(); toast(L('আর্কাইভে গেছে ✓', 'Archived ✓')); go('accounts', { replace: true }); };
acts.closeNew = el => { const x = find(el.dataset.id); if (!x) return; put('accounts', { ...x.a, status: 'closed', closedAt: x.r.matured && x.r.maturity ? x.r.maturity : todayISO() }); toast(L('পুরোনোটি বন্ধ হয়েছে · নতুনটির তথ্য দিন', 'Old one closed · enter the new one')); acts.copyAcc(el); };
acts.reopen = el => { const x = find(el.dataset.id); if (!x) return; put('accounts', { ...x.a, status: 'active', closedAt: undefined }); toast(L('আবার চালু হয়েছে', 'Reopened')); rerender(); };
acts.delAcc = async el => {
  const x = find(el.dataset.id); if (!x) return;
  if (!await confirmSheet({ title: L('মুছে ফেলবেন?', 'Delete it?'), text: L('হিসাবটি সম্পূর্ণ মুছে যাবে। (মুছে ফেলার পরপরই ফেরত আনার সুযোগ পাবেন)', 'It will be removed. You can undo right after.'), ok: L('মুছুন', 'Delete'), danger: true, item: accTitle(x.a), amt: fmtMoney(nowOf(x).value), days: 3 })) return;
  remove('accounts', x.a.id); go('accounts', { replace: true }); undoBar();
};
export function undoBar() {
  document.getElementById('undoBar')?.remove();
  const b = document.createElement('div'); b.id = 'undoBar'; b.className = 'todo'; b.style.cssText = 'position:fixed;left:16px;right:16px;bottom:96px;max-width:560px;margin:auto;z-index:85';
  b.innerHTML = `<div class="tx"><b>${esc(L('মুছে ফেলা হয়েছে', 'Deleted'))}</b></div><button class="btn xs" data-act="undoDel">${esc(L('ফেরত আনুন', 'Undo'))}</button>`; document.body.appendChild(b); setTimeout(() => b.remove(), 8000);
}
acts.undoDel = () => { undoRemove(); document.getElementById('undoBar')?.remove(); rerender(); toast(L('ফেরত এসেছে ✓', 'Restored ✓')); };

/* "What if I break it today?" · an estimate; the early-close rate is the user's to set */
export const earlyCalc = (x, rate, tdy) => {
  const { a, r } = x, today = tdy || todayISO(), n = nowOf(x), days = d => Math.max(0, Math.round((Date.parse(today) - Date.parse(d)) / 864e5)), tr = (r.taxRate || 0) / 100;
  let paid = n.invested, gross = 0;
  const S = settings(), er = a.type === 'sanchaya' && a.scheme && r.maturity && today < r.maturity ? earlyRate(a, rows().map(q => q.a), rulesOf(S), S, today) : null;
  if (er) {                                   // certificate: slab rate of the year it is broken in; interest already paid out is taken back from principal if it was too much
    paid = Number(a.principal) || 0; const due = paid * er.rate / 100 * days(a.start) / 365;
    const got = (r.prog?.type === 'payout' ? r.prog.items.filter(i => i.paid && i.date <= today).reduce((s, i) => s + i.amt, 0) : 0), diff = due - got;
    const net = paid + (diff >= 0 ? diff * (1 - tr) : diff * (1 - tr)), full = r.net;
    return { paid, gross: due, got, diff, tax: Math.max(0, diff) * tr, net, full, lose: Math.max(0, full - net), er };
  }
  if (r.kind === 'inst' && r.prog?.items) { paid = 0; for (const i of r.prog.items) if (i.paid) { paid += i.amt; gross += i.amt * rate / 100 * days(i.sd || i.date) / 365; } }
  else if (r.kind === 'lump' && r.prog?.type === 'payout') { paid = Number(r.principal) || 0; gross = 0; }
  else gross = paid * rate / 100 * days(r.start) / 365;
  const tax = gross * tr, net = paid + gross - tax, full = r.net;
  return { paid, gross, tax, net, full, lose: Math.max(0, full - net) };
};
const earlyBody = (x, rate) => { const e = earlyCalc(x, rate), k = (t, v, c) => `<div class="kv ${c || ''}"><span>${esc(t)}</span><b>${v}</b></div>`;
  if (e.er) return `${k(L('জমা দিয়েছেন', 'You put in'), esc(fmtMoney(e.paid)))}${k(L(`প্রাপ্য সুদ (${e.er.years ? e.er.years + ' বছরান্তে, ' + fmtPct(e.er.rate) + ' হারে' : '১ বছরের আগে · সুদ নেই'})`, `Interest due (${e.er.years ? 'year ' + e.er.years + ' rate ' + fmtPct(e.er.rate) : 'under 1 year · none'})`), '+ ' + esc(fmtMoney(e.gross)))}${e.got > 0 ? k(L('আগে তুলে নেওয়া সুদ', 'Interest already taken'), '− ' + esc(fmtMoney(e.got))) : ''}${k(L('কর', 'Tax'), '− ' + esc(fmtMoney(e.tax)))}${e.diff < 0 ? `<p class="mut sm" style="margin:6px 0">${esc(L('আগে প্রাপ্যের চেয়ে বেশি সুদ নিয়েছেন · বাড়তিটা আসল থেকে কাটা হয়েছে।', 'You had taken more interest than is due · the excess is cut from principal.'))}</p>` : ''}${k(L('আজ ভাঙলে হাতে পাবেন', 'You get if closed today'), esc(fmtMoney(e.net)), 'tot')}
   <p class="mut sm" style="margin-top:10px">${esc(L('মেয়াদ শেষে আসল ফেরত ', 'At maturity principal back '))}<b>${esc(fmtMoney(e.full))}</b></p>`;
  return `${k(L('জমা দিয়েছেন', 'You put in'), esc(fmtMoney(e.paid)))}${k(L('আজ পর্যন্ত সুদ', 'Interest till today'), '+ ' + esc(fmtMoney(e.gross)))}${k(L('কর', 'Tax'), '− ' + esc(fmtMoney(e.tax)))}${k(L('আজ ভাঙলে হাতে পাবেন', 'You get if closed today'), esc(fmtMoney(e.net)), 'tot')}
   <p class="mut sm" style="margin-top:10px">${esc(L('মেয়াদ শেষে পেতেন ', 'At maturity you would get '))}<b>${esc(fmtMoney(e.full))}</b>${esc(L(' · আগে ভাঙলে কম পাবেন ', ' · breaking early costs you '))}<b>${esc(fmtMoney(e.lose))}</b></p>${cheaper(x, rate, e)}`; };
/* the loss shrinks as days pass: when does it fall to half of today's? */
function cheaper(x, rate, e0) {
  const mat = x.r.maturity; if (!mat || !(e0.lose > 0)) return '';
  for (let d = 7; ; d += 7) { const t = addDays(todayISO(), d); if (t >= mat) return ''; const e = earlyCalc(x, rate, t); if (e.lose <= e0.lose / 2) return `<p class="mut sm" style="margin-top:6px">${esc(L('ক্ষতি আজকের অর্ধেকে নামবে ≈ ', 'The loss halves around '))}<b>${esc(fmtDate(t))}</b>${esc(L(' (তখন ক্ষতি ≈ ', ' (loss ≈ '))}${esc(fmtMoney(e.lose))})</p>`; }
}
acts.earlyBreak = el => {
  const x = find(el.dataset.id); if (!x) return; const rate = Number(settings().earlyRate ?? 4);
  const cert = earlyCalc(x, rate).er, noTable = x.a.type === 'sanchaya' && x.a.scheme && !cert && x.r.maturity && todayISO() < x.r.maturity;
  sheet(`<h3>${esc(L('এখন ভাঙলে কত পাবেন?', 'What if I break it today?'))}</h3>${noTable ? `<p class="mut sm" style="margin-bottom:8px">${esc(L('এই সঞ্চয়পত্রের আগে-ভাঙার সরকারি হার যাচাই করা যায়নি; নিচের হার আপনি দিন।', 'The official early-encashment rates for this certificate are not verified · enter the rate.'))}</p>` : ''}
   ${cert ? '' : fld(L('আগে ভাঙলে ব্যাংক কত % সুদ দেয়?', 'Early-close rate the bank gives (%)'), `<input id="erate" data-input="earlyRate" value="${esc(rate)}" inputmode="decimal">`, L('সাধারণত সেভিংস হিসাবের হার। ব্যাংকের নিয়ম দেখে বদলান।', 'Usually the savings-account rate. Change it to match your bank.'))}
   <div id="ebody">${earlyBody(x, rate)}</div><p class="mut sm" style="margin-top:8px">${esc(L('এটি আনুমানিক হিসাব · ব্যাংকের চূড়ান্ত অঙ্ক সামান্য আলাদা হতে পারে (সরকারি চার্জ (আবগারি) ধরা নেই)।', 'An estimate · the bank\'s final figure may differ a little (excise duty not included).'))}</p><input type="hidden" id="eid" value="${esc(x.a.id)}">`);
};
inputs.earlyRate = el => { const x = find($('#eid')?.value); const v = parseNum(normDigits(el.value)); if (!x || !Number.isFinite(v)) return; setHtml($('#ebody'), earlyBody(x, v)); };

/* link / change the savings or current account from the account page itself */
acts.linkEdit = el => {
  const x = find(el.dataset.id); if (!x) return; const { a } = x;
  sheet(`<form data-submit="linkSave"><h3>${esc(L('সেভিংস/চলতি হিসাবের সাথে যুক্ত', 'Linked savings/current account'))}</h3><input type="hidden" name="id" value="${esc(a.id)}">
   ${fld(a.type === 'sip' || x.r.kind === 'inst' ? L('কিস্তি কোন হিসাব থেকে কাটে?', 'Instalments paid from') : L('শুরুর টাকা কোন হিসাব থেকে গেছে?', 'Opening amount paid from'), `<select name="payFrom">${walletOptions(a.payFrom)}</select>`)}
   ${fld(L('সুদ/মেয়াদের টাকা কোন হিসাবে আসবে?', 'Interest / maturity goes into'), `<select name="payTo">${walletOptions(a.payTo)}</select>`)}
   ${fld(L('মেয়াদ শেষে কী আসবে?', 'At maturity'), `<select name="matPay">${[['both', L('আসল + সুদ', 'Principal + interest')], ['interest', L('শুধু সুদ', 'Interest only')], ['principal', L('শুধু আসল', 'Principal only')]].map(([v, t]) => `<option value="${v}" ${(a.matPay || 'both') === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`)}
   <button class="btn block" type="submit">${icon('check')} ${esc(L('সংরক্ষণ', 'Save'))}</button></form>`);
};
submits.linkSave = f => { const x = find(f.id.value); if (!x) return; const a = x.a; put('accounts', { ...a, payFrom: f.payFrom.value || undefined, payTo: f.payTo.value || undefined, matPay: f.payTo.value ? f.matPay.value : undefined }); closeSheet(); toast(L('লিংক সংরক্ষিত ✓', 'Link saved ✓')); rerender(); };

/* renew on the same terms: ask whether interest rolls in too, or only the principal renews (interest, after tax, goes to the linked savings) */
const intNetOf = ({ a, r }) => Math.max(0, Math.round((r.gross - r.tax - (r.excise || 0) - (Number(a.principal) || 0)) * 100) / 100);
const modePick = (x, name = 'mode') => { const { a, r } = x; if (r.kind === 'inst' || r.kind === 'multiple' || !(intNetOf(x) > 0)) return ''; const w = a.payTo ? find(a.payTo) : null;
  return `<div class="fld"><span class="lb">${esc(L('নবায়নে কী যাবে?', 'What renews?'))}</span><div class="seg" style="display:grid;gap:6px">${[['both', L(`আসল + সুদ · ${fmtMoney(r.gross - r.tax)}`, `Principal + interest · ${fmtMoney(r.gross - r.tax)}`)], ['principal', L(`শুধু আসল · ${fmtMoney(a.principal)}`, `Principal only · ${fmtMoney(a.principal)}`)]].map(([v, t], i) => `<label class="segl"><input type="radio" name="${name}" value="${v}" ${i ? '' : 'checked'} hidden data-change="rnMode"><span>${esc(t)}</span></label>`).join('')}</div><small class="mut" id="rnNote">${esc(w ? L(`শুধু আসল বেছে নিলে ${fmtMoney(intNetOf(x))} (কর-শুল্কের পর সুদ) “${accTitle(w.a)}”-এ যাবে`, `Principal only: ${fmtMoney(intNetOf(x))} interest after tax goes to “${accTitle(w.a)}”`) : L('সুদ কোথায় যাবে সেই সেভিংস লিংক করা নেই; শুধু আসল নবায়ন হবে, সুদ আপনি নিজে নেবেন', 'No savings account is linked for the interest; only principal renews and you keep the interest'))}</small></div>`; };
changes.rnMode = el => { const f = el.form; if (!f?.principal) return; const x = find(f.id.value); if (!x) return; f.principal.value = el.value === 'principal' ? x.a.principal : Math.round((x.r.gross - x.r.tax) * 100) / 100; };
const credit = (x0, mode) => { // interest (after tax) into the linked savings; the old term is closed out in the wallet history
  const { a, r } = x0, amt = intNetOf(x0), w = a.payTo ? find(a.payTo) : null; if (mode !== 'principal' || !w || !(amt > 0)) return;
  applyFlow(w.a, { key: `${a.id}@${r.start}:m${r.maturity}`, date: r.maturity, amt, gross: Math.round((r.gross - (Number(a.principal) || 0)) * 100) / 100, tax: Math.round(((r.tax || 0) + (r.excise || 0)) * 100) / 100, srcId: a.id, name: accTitle(a), kind: 'mat' }, true);
};
acts.rateChg = el => { const x = find(el.dataset.id); if (!x) return; sheet(`<form data-submit="rateChgGo"><h3>${esc(L('সুদের হার বদলেছে', 'Interest rate changed'))}</h3><input type="hidden" name="id" value="${esc(x.a.id)}"><p class="mut sm">${esc(L('ব্যাংক হার বদলালে তারিখ ও নতুন হার দিন। মেয়াদ একই থাকবে, বাকি মাসের কিস্তি নতুন করে হিসাব হবে।', 'Enter the date and the new rate. The end date stays; the instalment is re-worked for the remaining months.'))}</p>${fld(L('কোন তারিখ থেকে', 'From date'), `<input type="date" name="from" value="${esc(todayISO())}" required>`)}${fld(L('নতুন হার (% বার্ষিক)', 'New rate (% a year)'), `<input name="rate" inputmode="decimal" required>`)}<button class="btn block" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></form>`); };
submits.rateChgGo = f => { const x = find(f.id.value); if (!x) return closeSheet(); const rate = Number(String(f.rate.value).replace(',', '.')); if (!(rate >= 0) || !f.from.value) return toast(L('তারিখ ও হার দিন', 'Enter date and rate')); put('accounts', { ...x.a, rateHist: [...(x.a.rateHist || []).filter(h => h.from !== f.from.value), { from: f.from.value, rate }] }); closeSheet(); toast(L('হার বদল সংরক্ষিত ✓', 'Rate change saved ✓')); rerender(); };
acts.rateUndo = el => { const x = find(el.dataset.id); if (!x) return; const h = (x.a.rateHist || []).slice().sort((p, q) => p.from.localeCompare(q.from)); h.pop(); put('accounts', { ...x.a, rateHist: h }); rerender(); };
acts.renewQuick = el => {
  const x = find(el.dataset.id); if (!x || x.r.kind === 'multiple') return acts.renew(el); const { a, r } = x, t = a.term || {};
  sheet(`<form data-submit="renewQuickGo"><h3>${esc(L('একই শর্তে নবায়ন?', 'Renew on the same terms?'))}</h3><input type="hidden" name="id" value="${esc(a.id)}"><p class="mut sm">${esc(L(`হার ${fmtPct(a.rate)}, মেয়াদ ${fmtTerm(t)}, শুরু ${fmtDate(r.maturity || todayISO())}। পুরোনো মেয়াদ ইতিহাসে থাকবে, আর পুরোনো হারে মেয়াদ পর্যন্ত সুদ গোনা হবে।`, `Rate ${fmtPct(a.rate)}, term ${fmtTerm(t)}, from ${fmtDate(r.maturity || todayISO())}. The old term keeps its own rate until maturity.`))}</p>${modePick(x)}${a.rate ? `<div class="fld"><span class="lb">${esc(L('ব্যাংক এখন কত হার দিচ্ছে? (ঐচ্ছিক, তুলনার জন্য)', 'Rate the bank offers now (optional, to compare)'))}</span><input name="nr" inputmode="decimal" data-input="renewCmp" data-old="${esc(a.rate)}" data-p="${Math.round(r.kind === 'inst' ? a.principal : (r.gross - r.tax) || a.principal)}" data-y="${esc(((t.y || 0) + (t.m || 0) / 12 + (t.d || 0) / 365) || 1)}"></div><div id="rcmp" class="mut sm"></div>` : ''}<button class="btn block" type="submit">${esc(L('নবায়ন করুন', 'Renew'))}</button></form>`);
};
inputs.renewCmp = el => { const n = Number(String(el.value).replace(',', '.')), o = Number(el.dataset.old), P = Number(el.dataset.p), y = Number(el.dataset.y) || 1, e = document.getElementById('rcmp'); if (!e) return; if (!n) { e.textContent = ''; return; } const diff = Math.round(P * (n - o) / 100 * y); e.textContent = diff === 0 ? L('পুরোনো হারের সমান', 'Same as the old rate') : diff > 0 ? L(`পুরোনো হারের চেয়ে মেয়াদে প্রায় ${fmtMoney(diff)} বেশি সুদ (করের আগে)`, `About ${fmtMoney(diff)} more interest over the term than the old rate (before tax)`) : L(`পুরোনো হারের চেয়ে মেয়াদে প্রায় ${fmtMoney(-diff)} কম সুদ (করের আগে)`, `About ${fmtMoney(-diff)} less interest over the term than the old rate (before tax)`); };
submits.renewQuickGo = f => {
  const x = find(f.id.value); if (!x) return closeSheet(); const { a, r } = x, mode = f.mode?.value || 'both', principal = r.kind === 'inst' ? a.principal : mode === 'principal' ? a.principal : Math.round((r.gross - r.tax) * 100) / 100;
  const nr = Number(String(f.nr?.value || '').replace(',', '.')) || 0; put('accounts', { ...a, ...(nr > 0 ? { rate: nr } : {}), principal, start: r.maturity || todayISO(), status: 'active', pd: undefined, renewals: [...(a.renewals || []), { prev: { start: a.start, principal: a.principal, rate: a.rate, term: a.term, mult: a.mult, pd: a.pd }, date: r.maturity, start: r.start, rate: r.rate, principal: a.principal, deposit: r.deposit, gross: r.gross, interest: r.interest, tax: r.tax, excise: r.excise, net: r.net, kept: mode === 'principal' ? 'principal' : 'both' }] });
  credit(x, mode); closeSheet(); toast(L('নবায়ন হয়েছে ✓', 'Renewed ✓')); rerender();
};

/* renew */
acts.renew = el => {
  const x = find(el.dataset.id); if (!x) return; const { a, r } = x, after = Math.round((r.gross - r.tax) * 100) / 100, t = a.term || {};
  sheet(`<form data-submit="renewSave"><h3>${esc(L('নবায়ন', 'Renew'))}</h3><input type="hidden" name="id" value="${esc(a.id)}"><p class="mut sm">${esc(r.kind === 'inst' ? L('নতুন মেয়াদের তথ্য দিন।', 'Enter the new term.') : L(`কর কাটার পর ${fmtMoney(after)} নতুন মেয়াদে যাবে ধরা হয়েছে · বদলাতে পারেন।`, `${fmtMoney(after)} after tax carries over · change if needed.`))}</p>${modePick(x)}
    ${fld(r.kind === 'inst' ? L('মাসিক কিস্তি', 'Instalment') : L('নতুন জমা', 'New deposit'), `<input name="principal" value="${esc(r.kind === 'inst' ? a.principal : after)}" inputmode="decimal" required>`)}
    ${r.kind === 'multiple' ? fld(L('কত গুণ', 'Multiple'), `<input name="mult" value="${esc(r.mult)}" inputmode="decimal">`) : fld(L('নতুন সুদের হার (%)', 'New rate (%)'), `<input name="rate" value="${esc(a.rate)}" inputmode="decimal" required>`)}
    <div class="fld"><span class="lb">${esc(L('নতুন মেয়াদ', 'New term'))}</span><div class="trio">${[['ty', t.y, L('বছর', 'yr')], ['tm', t.m, L('মাস', 'mo')], ['td', t.d, L('দিন', 'd')]].map(([n, v, u]) => `<label><input name="${n}" value="${esc(v || '')}" inputmode="decimal" placeholder="0"><span>${u}</span></label>`).join('')}</div></div>
    ${fld(L('শুরুর তারিখ', 'Start'), `<input type="date" name="start" value="${esc(r.maturity || todayISO())}" required>`)}<p class="err" id="sErr"></p><button class="btn block" type="submit">${esc(L('নবায়ন করুন', 'Renew'))}</button></form>`);
};
submits.renewSave = f => {
  const x = find(f.id.value); if (!x) return closeSheet(); const { a, r } = x, err = m => { $('#sErr').textContent = m; }, num = v => parseNum(normDigits(String(v)));
  const principal = num(f.principal.value), n0 = v => { const q = num(v); return Number.isFinite(q) ? q : 0; }, term = { y: n0(f.ty.value), m: n0(f.tm.value), d: n0(f.td.value) };
  if (!(principal > 0) || term.y + term.m + term.d <= 0 || !isISO(f.start.value)) return err(L('তথ্য ঠিক করুন', 'Please check the details'));
  const upd = { ...a, principal, term, start: f.start.value, status: 'active', pd: undefined, renewals: [...(a.renewals || []), { prev: { start: a.start, principal: a.principal, rate: a.rate, term: a.term, mult: a.mult, pd: a.pd }, date: r.maturity, start: r.start, rate: r.rate, principal: a.principal, deposit: r.deposit, gross: r.gross, interest: r.interest, tax: r.tax, excise: r.excise, net: r.net, kept: f.mode?.value === 'principal' ? 'principal' : 'both' }] };
  if (r.kind === 'multiple') { const m = num(f.mult.value); if (!(m > 1)) return err(L('গুণ ঠিক করুন', 'Check the multiple')); upd.mult = m; } else { const rt = num(f.rate.value); if (!Number.isFinite(rt) || rt < 0) return err(L('হার ঠিক করুন', 'Check the rate')); upd.rate = rt; }
  put('accounts', upd); credit(x, f.mode?.value); closeSheet(); toast(L('নবায়ন হয়েছে ✓', 'Renewed ✓')); rerender();
};

acts.printStmt = el => { const x = find(el.dataset.id); if (x) printDoc(() => stmtPaper(x), L('হিসাব বিবরণী', 'Account statement')); };


/* ---------- compare two accounts ---------- */
acts.cmpOpen = el => {
  const x = find(el.dataset.id); if (!x) return; const others = activeRows().filter(y => y.a.id !== x.a.id);
  if (!others.length) return toast(L('তুলনার জন্য আরেকটি হিসাব লাগবে', 'Add another account to compare'));
  sheet(`<h3>${esc(L('কার সাথে তুলনা?', 'Compare with?'))}</h3><div style="display:grid;gap:8px;margin-top:10px">${others.map(y => `<button class="btn soft" style="justify-content:flex-start;text-align:left" data-act="cmpGo" data-id="${esc(x.a.id)}" data-b="${esc(y.a.id)}">${esc(accTitle(y.a))} · ${esc(fmtMoney(nowOf(y).value))}</button>`).join('')}</div>`);
};
acts.cmpGo = el => {
  const x = find(el.dataset.id), y = find(el.dataset.b); if (!x || !y) return;
  const col = z => { const n = nowOf(z), r = z.r; return [accTitle(z.a), typeName(z.a.type), fmtMoney(n.invested), r.rate ? fmtPct(r.rate) : '—', r.taxRate != null ? fmtPct(r.taxRate) : '—', fmtMoney(n.value), r.maturity ? fmtMoney(r.net) : '—', r.maturity ? fmtDate(r.maturity) : '—', r.daysLeft != null ? fmtNum(Math.max(0, r.daysLeft)) : '—']; };
  const A = col(x), B = col(y), lb = [L('হিসাব', 'Account'), L('ধরন', 'Type'), L('আসল', 'Principal'), L('হার', 'Rate'), L('কর', 'Tax'), L('আজকের মূল্য', 'Value today'), L('মেয়াদে পাবেন (নিট)', 'At maturity (net)'), L('মেয়াদ', 'Matures'), L('বাকি দিন', 'Days left')];
  sheet(`<h3>${esc(L('তুলনা', 'Compare'))}</h3><div class="tw" style="overflow-x:auto"><table class="cmp"><tbody>${lb.map((k, i) => `<tr><th>${esc(k)}</th><td>${esc(A[i])}</td><td>${esc(B[i])}</td></tr>`).join('')}</tbody></table></div>`);
};
/* ---------- the path of a renewed account ---------- */
const journey = a => {
  const rn = (a.renewals || []).slice().sort((p, q) => String(p.date).localeCompare(String(q.date))); if (!rn.length) return '';
  return `<details class="card"><summary>${esc(L('নবায়নের যাত্রাপথ', 'Renewal path'))}<span class="badge" style="margin-left:8px">${esc(fmtNum(rn.length))}</span></summary><div style="margin-top:8px">${rn.map(q => kv(`${fmtDate(q.date)}${q.rate ? ' · ' + fmtPct(q.rate) : ''}`, esc(fmtMoney(Number(q.gross) || Number(q.principal) || 0)))).join('')}<p class="mut sm" style="margin:8px 0 4px">${esc(L('ভুল তথ্য দিয়ে নবায়ন হয়ে গেলে শেষটা ফিরিয়ে নিয়ে আবার ঠিকভাবে করুন।', 'If the last renewal was entered wrongly, undo it and renew again correctly.'))}</p><button class="btn xs soft" data-act="undoRenew" data-id="${esc(a.id)}">${icon('back')} ${esc(L('শেষ নবায়ন ফিরিয়ে নিন', 'Undo last renewal'))}</button></div></details>`;
};
/* ---------- change log (what was edited, with a one-tap restore) ---------- */
const FL = { bank: ['ব্যাংক', 'Bank'], branch: ['শাখা', 'Branch'], principal: ['আসল', 'Principal'], rate: ['হার', 'Rate'], start: ['শুরু', 'Start'], holder1: ['হিসাবধারী', 'Holder'], holder2: ['দ্বিতীয় ধারী', '2nd holder'], nominee: ['নমিনি', 'Nominee'], accNo: ['হিসাব নম্বর', 'Account no.'], nick: ['নাম', 'Name'], taxRate: ['কর', 'Tax'] };
const logCard = a => {
  const lg = (a.log || []).slice().reverse(); if (!lg.length) return '';
  return `<details class="card"><summary>${esc(L('পরিবর্তনের খাতা', 'Change log'))}<span class="badge" style="margin-left:8px">${esc(fmtNum(lg.length))}</span></summary><div style="margin-top:8px">${lg.map((e, i) => `<div class="kv"><span>${esc(fmtDate(e.t))} · ${esc(Object.keys(e.c).map(k => L(...(FL[k] || [k, k]))).join(', '))}<small class="mut" style="display:block">${esc(Object.entries(e.c).map(([k, v]) => `${v[0] === '' || v[0] == null ? '—' : v[0]} → ${v[1] === '' || v[1] == null ? '—' : v[1]}`).join(' · '))}</small></span><button class="btn xs soft" data-act="logBack" data-id="${esc(a.id)}" data-i="${lg.length - 1 - i}">${esc(L('ফিরুন', 'Restore'))}</button></div>`).join('')}</div></details>`;
};
acts.logBack = el => {
  const x = find(el.dataset.id), e = x?.a.log?.[Number(el.dataset.i)]; if (!x || !e) return;
  const patch = {}; for (const [k, v] of Object.entries(e.c)) patch[k] = v[0] === '' ? undefined : v[0];
  const log = x.a.log.filter((_, i) => i !== Number(el.dataset.i));
  put('accounts', { ...x.a, ...patch, log }); toast(L('আগের অবস্থায় ফিরেছে ✓', 'Restored ✓')); rerender();
};

/* ---- correct a wrong renewal: back to how the account was, and take back the interest that went into the linked account ---- */
acts.undoRenew = async el => {
  const x = find(el.dataset.id); if (!x) return; const a = x.a, rn = (a.renewals || []).slice().sort((p, q) => String(p.date).localeCompare(String(q.date))), last = rn[rn.length - 1]; if (!last) return;
  if (!await confirmSheet({ title: L('শেষ নবায়ন ফিরিয়ে নেবেন?', 'Undo the last renewal?'), text: L(`হিসাবটা আবার ${fmtDate(last.start)} থেকে শুরু হওয়া আগের মেয়াদে ফিরবে। লিংক করা হিসাবে জমা হওয়া সুদও ফেরত নেওয়া হবে। এরপর ঠিক তথ্য দিয়ে নতুন করে নবায়ন করুন।`, `The account goes back to the earlier term that started ${fmtDate(last.start)}; interest credited to the linked account is taken back. Then renew again with the right details.`), ok: L('ফিরিয়ে নিন', 'Undo') })) return;
  const pv = last.prev || { start: last.start, principal: last.principal, rate: last.rate };
  const key = `${a.id}@${last.start}:m${last.date}`, w = a.payTo ? find(a.payTo)?.a : null;
  if (w && w.cleared?.[key]) { const i = (w.tx || []).map(t => t.ev === 'mat' && t.d === last.date ? 1 : 0).lastIndexOf(1), amt = i >= 0 ? w.tx[i].amt : 0, nb = Math.round(((Number(w.balance ?? w.principal) || 0) - amt) * 100) / 100, cl = { ...w.cleared }; delete cl[key]; put('accounts', { ...w, cleared: cl, balance: nb, principal: nb, tx: (w.tx || []).filter((_, k) => k !== i) }); }
  const ph = { ...(a.payHist || {}) }; delete ph[key];
  const back = { ...a, start: pv.start, principal: pv.principal, rate: pv.rate, payHist: ph, renewals: (a.renewals || []).filter(q => q !== (a.renewals || []).find(z => z.date === last.date && z.start === last.start)), status: 'active' };
  if (pv.term) back.term = pv.term; if (pv.mult != null) back.mult = pv.mult; back.pd = pv.pd;
  put('accounts', back); toast(L('ফিরিয়ে নেওয়া হয়েছে ✓', 'Undone ✓')); rerender();
};

/* ---- a wrong instalment amount: correct just this one, or this and every later one (like a SIP step-up / step-down) ---- */
acts.instEdit = el => {
  const x = find(el.dataset.id); if (!x) return; const no = Number(el.dataset.no), it = x.r.prog?.items?.find(i => i.no === no); if (!it) return;
  sheet(`<form data-submit="instSave"><h3>${esc(L(`${fmtNum(no)} নম্বর কিস্তি ঠিক করুন`, `Correct instalment ${fmtNum(no)}`))}</h3><input type="hidden" name="id" value="${esc(x.a.id)}"><input type="hidden" name="no" value="${no}">
  ${fld(L('কিস্তির টাকা (৳)', 'Amount (৳)'), `<input name="amt" inputmode="decimal" value="${esc(it.amt)}" required>`)}
  <div class="fld"><span class="lb">${esc(L('কতগুলোতে খাটবে', 'Applies to'))}</span><div class="seg"><button type="button" class="on" data-act="instScope" data-v="one">${esc(L('শুধু এটা', 'Only this'))}</button><button type="button" data-act="instScope" data-v="from">${esc(L('এটা ও পরের সব', 'This and all after'))}</button></div></div><input type="hidden" name="scope" value="one">
  <p class="mut sm">${esc(L('হিসাব, সুদ, স্টেটমেন্ট · সব জায়গায় নতুন অংকে মিলে যাবে।', 'Balance, interest and statements all follow the corrected amount.'))}</p>
  <button class="btn block" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button>${x.a.pi && x.a.pi[no] != null ? `<button type="button" class="link" style="margin-top:8px" data-act="instReset" data-id="${esc(x.a.id)}" data-no="${no}">${esc(L('আগের অংকে ফেরান', 'Back to the normal amount'))}</button>` : ''}</form>`);
};
acts.instScope = el => { const f = el.closest('form'); f.scope.value = el.dataset.v; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); };
submits.instSave = f => {
  const x = find(f.id.value); if (!x) return closeSheet(); const no = Number(f.no.value), v = parseNum(normDigits(f.amt.value)), it = x.r.prog?.items?.find(i => i.no === no); if (!it || !(v >= 0)) return toast(L('সঠিক অংক দিন', 'Enter a valid amount'));
  const a = { ...x.a }, pi = { ...(a.pi || {}) };
  if (f.scope.value === 'from') { a.sched = [...(a.sched || []).filter(c => c.from !== it.date), { from: it.date, amt: v }]; for (const k of Object.keys(pi)) if (Number(k) >= no) delete pi[k]; } else pi[no] = v;
  a.pi = Object.keys(pi).length ? pi : undefined; put('accounts', a); closeSheet(); toast(L('ঠিক হয়েছে ✓', 'Corrected ✓')); rerender(); const d = document.querySelectorAll('details.card')[0]; if (d) d.open = true;
};
acts.instReset = el => { const x = find(el.dataset.id); if (!x) return; const pi = { ...(x.a.pi || {}) }; delete pi[el.dataset.no]; put('accounts', { ...x.a, pi: Object.keys(pi).length ? pi : undefined }); closeSheet(); rerender(); };

/* loan: what if I pay a little extra every month? (reducing-balance, same rate) */
function simCalc(x, extra) {
  const p = x.r.prog, i = (Number(x.a.rate) || 0) / 1200, emi = x.r.emi, O = p.outstanding, left = p.total - p.done, base = emi * left - O;
  if (!(O > 0) || !(emi > 0)) return null;
  const pay = emi + extra; if (i > 0 && pay <= O * i) return null;
  const n = i === 0 ? O / pay : -Math.log(1 - O * i / pay) / Math.log(1 + i), mo = Math.ceil(n - 1e-9);
  let bal = O, paid = 0, m = 0; while (bal > 0.5 && m < 600) { const it = bal * i; const pm = Math.min(pay, bal + it); bal = bal + it - pm; paid += pm; m++; }
  return { months: m, saveM: Math.max(0, left - m), interest: paid - O, saveI: Math.max(0, base - (paid - O)) };
}
const simOut = (x, v) => { const e = parseNum(normDigits(String(v || ''))), r = Number.isFinite(e) && e > 0 ? simCalc(x, e) : null; return r ? `<div class="card"><div class="kv"><span>${esc(L('ঋণ শেষ হবে', 'Loan ends in'))}</span><b>${esc(fmtNum(r.months))} ${esc(L('মাসে', 'months'))}</b></div><div class="kv"><span>${esc(L('সময় বাঁচবে', 'Time saved'))}</span><b>${esc(fmtNum(r.saveM))} ${esc(L('মাস', 'months'))}</b></div><div class="kv"><span>${esc(L('সুদ বাঁচবে (আনুমানিক)', 'Interest saved (approx.)'))}</span><b style="color:var(--ok,#12b76a)">${esc(fmtMoney(r.saveI))}</b></div></div><p class="mut sm">${esc(L('ব্যাংকের প্রি-পেমেন্ট ফি/শর্ত ধরা হয়নি।', 'Bank prepayment fees/terms are not counted.'))}</p>` : `<p class="mut sm">${esc(L('প্রতি মাসে কত বাড়তি দেবেন সেই অঙ্ক লিখুন।', 'Type how much extra you would pay each month.'))}</p>`; };
acts.emiSim = el => { const x = find(el.dataset.id); if (!x || x.r.prog?.type !== 'loan') return; sheet(`<h3>${esc(L('বাড়তি কিস্তি সিমুলেটর', 'Extra-payment simulator'))}</h3><p class="mut sm">${esc(L(`বর্তমান কিস্তি ${fmtMoney(x.r.emi)} · বাকি আসল ${fmtMoney(x.r.prog.outstanding)}`, `EMI ${fmtMoney(x.r.emi)} · principal left ${fmtMoney(x.r.prog.outstanding)}`))}</p>${fld(L('প্রতি মাসে বাড়তি (৳)', 'Extra per month (৳)'), `<input id="simIn" inputmode="decimal" data-input="simIn" data-id="${esc(x.a.id)}" autofocus>`)}<div id="simOut">${simOut(x, '')}</div><h3>${esc(L('একবারে বাড়তি জমা দিলে?', 'Pay a lump sum?'))}</h3>${fld(L('একবারে কত (৳)', 'Lump sum (৳)'), `<input inputmode="decimal" data-input="lumpIn" data-id="${esc(x.a.id)}">`)}<div id="lumpOut"></div><p class="mut sm">${esc(L('ব্যাংকের আগাম-শোধ ফি থাকলে আলাদা ধরবেন।', 'Any early-repayment fee is extra.'))}</p>`); };
function lumpCalc(x, lump) {
  const p = x.r.prog, i = (Number(x.a.rate) || 0) / 1200, emi = x.r.emi, O = p.outstanding, left = p.total - p.done;
  if (!(O > 0) || !(emi > 0) || !(left > 0) || lump >= O) return null;
  const P = O - lump, base = emi * left - O;
  if (i > 0 && emi <= P * i) return null;
  const n = Math.ceil((i === 0 ? P / emi : -Math.log(1 - P * i / emi) / Math.log(1 + i)) - 1e-9), low = i === 0 ? P / left : P * i / (1 - Math.pow(1 + i, -left));
  const run = (pay, max) => { let b = P, paid = 0; for (let m = 0; m < max && b > 0.005; m++) { const it = b * i, pm = Math.min(pay, b + it); b = b + it - pm; paid += pm; } return paid - P; };
  return { n, saveM: Math.max(0, left - n), saveShort: Math.max(0, base - run(emi, 600)), low, saveLow: Math.max(0, base - run(low, left)), left };
}
inputs.lumpIn = el => { const x = find(el.dataset.id), o = document.getElementById('lumpOut'), v = parseNum(normDigits(el.value || '')), r = x && Number.isFinite(v) && v > 0 ? lumpCalc(x, v) : null; if (!o) return;
  setHtml(o, r ? `<div class="row2 cmp"><div class="card"><b>${esc(L('মেয়াদ কমান', 'Shorter term'))}</b><div class="big2">${esc(fmtNum(r.n))} ${esc(L('মাস', 'months'))}</div><small>${esc(L(`${fmtNum(r.saveM)} মাস আগে শেষ`, `${r.saveM} months sooner`))}</small><small>${esc(L('সুদ বাঁচে', 'Interest saved'))} ${esc(fmtMoney(r.saveShort))}</small></div><div class="card"><b>${esc(L('কিস্তি কমান', 'Lower instalment'))}</b><div class="big2">${esc(fmtMoney(r.low))}</div><small>${esc(L(`${fmtNum(r.left)} মাসই থাকবে`, `same ${r.left} months`))}</small><small>${esc(L('সুদ বাঁচে', 'Interest saved'))} ${esc(fmtMoney(r.saveLow))}</small></div></div>` : ''); };
inputs.simIn = el => { const x = find(el.dataset.id), o = document.getElementById('simOut'); if (x && o) setHtml(o, simOut(x, el.value)); };

let dTab = 's';
acts.dTab = el => { dTab = el.dataset.v; rerender(); };

/* move an account (with all its history) to another profile of this person's vault */
acts.moveAcc = el => { const x = find(el.dataset.id); if (!x) return; const others = profiles().filter(p => p.id !== x.a.profileId);
  sheet(`<h3>${esc(L('কোন প্রোফাইলে সরাবেন?', 'Move to which profile?'))}</h3><p class="mut sm">${esc(L('হিসাব, ইতিহাস ও লিংক একই থাকবে · শুধু প্রোফাইল বদলাবে।', 'Account, history and links stay the same · only the profile changes.'))}</p>${others.map(p => `<button class="btn soft block" style="margin-bottom:8px" data-act="moveTo" data-id="${esc(x.a.id)}" data-p="${esc(p.id)}">${esc(p.name || '—')}</button>`).join('')}`); };
acts.moveTo = el => { const x = find(el.dataset.id); if (!x) return closeSheet(); put('accounts', { ...x.a, profileId: el.dataset.p }); closeSheet(); toast(L('সরানো হয়েছে ✓', 'Moved ✓')); go('home'); };

