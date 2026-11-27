// Assets and Liabilities: the two hub pages behind the bottom bar. A group card appears only once something of that group exists.
import { setUi, live } from '../store.js';
import { L, fmtMoney, fmtNum, typeName } from '../i18n.js';
import { esc } from '../util.js';
import { icon, acts } from '../ui.js';
import { emo } from '../faces.js';
import { GROUPS, activeRows, loanRows, nowOf, typeUI, profile, accTitle } from '../data.js';
import { mineP } from './people.js';
import { balance, back } from '../loancalc.js';
import { outstanding, available } from '../cardcalc.js';
import { go, rerender } from '../main.js';
import { analyze } from '../calc.js';
import { settings } from '../store.js';
import { todayISO } from '../util.js';

const GICON = { bank: ['bank', '#5b7cff'], scheme: ['umbrella', '#18c0d6'], fund: ['fund', '#8b6bff'] };
const groupData = () => GROUPS.map(g => { const xs = activeRows().filter(x => g.types.includes(x.a.type)), by = {}; xs.forEach(x => { by[x.a.type] = (by[x.a.type] || 0) + (nowOf(x).value || 0); }); return { g, n: xs.length, v: xs.reduce((s, x) => s + (nowOf(x).value || 0), 0), by }; }).filter(d => d.n);
const grp = (ic, col, title, count, total, bar, act, to, note) => `<button class="grp" style="--tc:${col}" data-act="${act}" data-to="${esc(to)}"><span class="gtop"><span class="tic" style="--c:${col}">${icon(ic)}</span><span class="gm"><b>${esc(title)}</b><small>${esc(count)}</small></span><span class="gnx">${icon('next')}</span></span><div class="gv">${esc(fmtMoney(Math.round(total)))}</div>${bar || ''}${note ? `<div class="gnote">${esc(note)}</div>` : ''}</button>`;
/* a thin bar made of coloured segments, one per type, sized by value (or a single filled bar for a ratio) */
const segBar = parts => { const t = parts.reduce((s, p) => s + Math.max(0, p.v), 0) || 1; return `<div class="gbar">${parts.filter(p => p.v > 0).map(p => `<i style="flex:${Math.max(p.v / t, .04)};background:${p.c}"></i>`).join('')}</div>`; };
const ratioBar = (v, col) => `<div class="gbar" style="background:color-mix(in srgb,${col} 18%,transparent)"><i style="flex:0 0 ${Math.round(Math.min(1, Math.max(0, v)) * 100)}%;background:${col}"></i></div>`;
const empty = (t, p) => `<div class="card empty">${emo('think', 104)}<h3>${esc(t)}</h3><p class="mut">${esc(p)}</p></div>`;

export const Assets = { html() {
  const gs = groupData(), tot = gs.reduce((s, d) => s + d.v, 0), cnt = gs.reduce((s, d) => s + d.n, 0), lends = mineP('lend').filter(l => l.status !== 'closed'), lv = lends.reduce((q, l) => q + balance(l), 0), lback = mineP('lend').reduce((q, l) => q + back(l), 0);
  if (!cnt && !lends.length) return { title: '', body: empty(L('এখনো কোনো সম্পদ নেই', 'No assets yet'), L('নিচের (+) চেপে প্রথম সম্পদ যোগ করুন।', 'Tap (+) below to add your first asset.')) };
  const hero = `<section class="hero"><div class="lab">${esc(L('মোট সম্পদ আজ', 'TOTAL ASSETS TODAY'))}</div><div class="big" data-count="${Math.round(tot)}">${esc(fmtMoney(Math.round(tot)))}</div><div class="cmeta"><span>${esc(L(`${fmtNum(cnt)}টি এন্ট্রি`, `${cnt} entries`))}</span>${lends.length ? `<span>${esc(L('ধার ছাড়া (অনিশ্চিত)', 'excl. money lent'))}</span>` : ''}</div></section>`;
  const list = gs.map(d => { const [ic, col] = GICON[d.g.id] || ['dots', '#9aa6c4']; return grp(ic, col, L(d.g.bn, d.g.en), L(`${fmtNum(d.n)}টি এন্ট্রি`, `${d.n} entries`), d.v, segBar(Object.entries(d.by).map(([k, v]) => ({ v, c: typeUI(k)[1] }))), 'assetGroup', d.g.id); }).join('') + (lends.length ? grp('user', '#12b886', L('ব্যক্তিকে ধার', 'Lent to people'), L(`${fmtNum(lends.length)}জন`, `${lends.length} person(s)`), lback, ratioBar(lback / (lback + lv || 1), '#12b886'), 'go', 'lends', L(`ফেরত পেয়েছেন · এখনো পাওনা ${fmtMoney(Math.round(lv))} (অনিশ্চিত, মোটে ধরা হয়নি)`, `received back · still owed ${fmtMoney(Math.round(lv))} (uncertain, not in the total)`)) : '');
  return { title: '', body: `${hero}<button class="btn soft block" style="margin:10px 0" data-act="go" data-to="need">${icon('coin')} ${esc(L('টাকা লাগবে? কোনটা ভাঙলে কম ক্ষতি', 'Need money? What to use first'))}</button><div class="sec"><h3>${esc(L('সম্পদের ভাগ', 'Asset groups'))}</h3></div>${list}` };
} };

const myCards = () => live('cards').filter(c => c.profileId === profile()?.id && c.status !== 'closed');
/** what is owed today, by kind — also used by the charts so liabilities sit beside assets */
export function liabParts() {
  const cs = myCards(), ls = loanRows(), bs = mineP('borrow').filter(l => l.status !== 'closed');
  const parts = [
    { k: 'card', col: '#7048e8', bn: 'ক্রেডিট কার্ড', en: 'Credit cards', v: cs.reduce((q, c) => q + Math.max(0, outstanding(c)), 0) },
    { k: 'loan', col: '#e8590c', bn: 'ঋণ (ব্যাংক/প্রতিষ্ঠান)', en: 'Loans (banks)', v: ls.reduce((q, x) => q + (x.r.prog?.outstanding || 0), 0) },
    { k: 'borrow', col: '#f08c00', bn: 'ব্যক্তির কাছ থেকে ধার', en: 'Borrowed from people', v: bs.reduce((q, l) => q + Math.max(0, balance(l)), 0) },
  ].filter(x => x.v > 0);
  return { parts, total: parts.reduce((q, x) => q + x.v, 0) };
}
/** what was owed at each month-end (same dates as the wealth line): cards by entry date, bank loans by schedule, people by entry date */
export function liabHistory(dates) {
  const cs = myCards(), ls = loanRows(), bs = mineP('borrow'), st = settings();
  return dates.map(e => {
    let v = 0;
    for (const c of cs) v += Math.max(0, (c.tx || []).filter(t => t.d <= e).reduce((q, t) => q + (Number(t.amt) || 0), 0));
    for (const x of ls) { if ((x.a.start || '9999') > e) continue; try { v += analyze(x.a, { settings: st, today: e }).prog?.outstanding || 0; } catch { /* skip */ } }
    for (const l of bs) { if ((l.date || '9999') > e) continue; v += Math.max(0, balance(l, e)); }
    return v;
  });
}
let lkf = 'all', lks = 'amt';
const allLiabs = () => {
  const cs = myCards().map(c => ({ k: 'card', t: [c.bank, c.name || c.ctype].filter(Boolean).join(' · ') || L('ক্রেডিট কার্ড', 'Credit card'), v: Math.max(0, outstanding(c)), to: 'card/' + c.id, d: c.c || 0, due: '' }));
  const ls = loanRows().map(x => ({ k: 'loan', t: accTitle(x.a), v: x.r.prog?.outstanding || 0, to: 'a/' + x.a.id, d: Date.parse(x.a.start) || 0, due: x.r.maturity || '' }));
  const bs = mineP('borrow').filter(l => l.status !== 'closed').map(l => ({ k: 'borrow', t: l.person, v: Math.max(0, balance(l)), to: 'person/' + l.id, d: Date.parse(l.date) || 0, due: l.due || '' }));
  return [...cs, ...ls, ...bs];
};
const KL = { card: ['#7048e8', 'কার্ড', 'Card'], loan: ['#e8590c', 'ঋণ', 'Loan'], borrow: ['#f08c00', 'ধার', 'Borrowed'] };
const liabList = () => {
  let xs = allLiabs(); if (xs.length < 2) return '';
  xs = xs.filter(x => lkf === 'all' || x.k === lkf).sort((a, b) => lks === 'name' ? a.t.localeCompare(b.t) : lks === 'due' ? (a.due || '9999').localeCompare(b.due || '9999') : lks === 'new' ? b.d - a.d : b.v - a.v);
  const ch = (cur, list, act) => `<div class="chips" style="margin:6px 0 10px">${list.map(([k, t]) => `<button class="chip ${cur === k ? 'on' : ''}" data-act="${act}" data-k="${k}">${esc(t)}</button>`).join('')}</div>`;
  return `<div class="sec"><h3>${esc(L('সব দায় একসাথে', 'All liabilities'))}</h3></div>${ch(lkf, [['all', L('সব', 'All')], ['card', L('কার্ড', 'Cards')], ['loan', L('ঋণ', 'Loans')], ['borrow', L('ধার', 'Borrowed')]], 'lbF')}${ch(lks, [['amt', L('বেশি বকেয়া', 'Largest')], ['due', L('মেয়াদ কাছে', 'Due soon')], ['new', L('নতুন আগে', 'Newest')], ['name', L('নাম', 'Name')]], 'lbS')}`
    + `<div class="card">${xs.map(x => `<button class="arow lr" data-act="go" data-to="${esc(x.to)}"><span class="tn"><i style="--c:${KL[x.k][0]}"></i>${esc(x.t)} <small class="mut">${esc(L(KL[x.k][1], KL[x.k][2]))}${x.due ? ' · ' + esc(x.due) : ''}</small></span><b>${esc(fmtMoney(Math.round(x.v)))}</b></button>`).join('') || `<p class="mut sm">${esc(L('কিছু নেই', 'Nothing'))}</p>`}</div>`;
};
acts.lbF = el => { lkf = el.dataset.k; rerender(); };
acts.lbS = el => { lks = el.dataset.k; rerender(); };
export const Liabs = { html() {
  const cs = myCards(), owedC = cs.reduce((s, c) => s + Math.max(0, outstanding(c)), 0), ls = loanRows(), owedL = ls.reduce((s, x) => s + (x.r.prog?.outstanding || 0), 0), bs = mineP('borrow').filter(l => l.status !== 'closed'), owedB = bs.reduce((s, l) => s + balance(l), 0), tot = owedC + owedL + owedB;
  if (!cs.length && !ls.length && !bs.length) return { title: '', body: empty(L('এখনো কোনো দায় নেই', 'No liabilities yet'), L('(+) চেপে ক্রেডিট কার্ড বা লোন যোগ করুন।', 'Tap (+) to add a credit card or a loan.')) };
  const hero = `<section class="hero"><div class="lab">${esc(L('মোট দায় আজ', 'TOTAL LIABILITIES TODAY'))}</div><div class="big">${esc(fmtMoney(Math.round(tot)))}</div><div class="cmeta"><span>${esc(L('সম্পদের হিসাব থেকে আলাদা', 'Kept apart from the asset total'))}</span></div></section>`;
  const t = new Date().toISOString().slice(0, 10), avail = cs.reduce((s, c) => s + Math.max(0, available(c, t)), 0);
  const list = (cs.length ? grp('card', '#7048e8', L('কার্ড', 'Cards'), L(`${fmtNum(cs.length)}টি ক্রেডিট কার্ড`, `${cs.length} credit card(s)`), owedC, ratioBar(owedC / (cs.reduce((q, c) => q + (Number(c.limit) || 0), 0) || 1), '#7048e8'), 'go', 'cards', L(`ব্যবহারযোগ্য ${fmtMoney(Math.round(avail))}`, `available ${fmtMoney(Math.round(avail))}`)) : '')
    + (ls.length ? grp('coin', '#e8590c', L('ঋণ — ব্যাংক ও প্রতিষ্ঠান', 'Loans — banks & institutions'), L(`${fmtNum(ls.length)}টি ঋণ`, `${ls.length} loan(s)`), owedL, ratioBar(1 - owedL / (ls.reduce((q, x) => q + (Number(x.a.principal) || 0), 0) || 1), '#e8590c'), 'go', 'loans', L('বার = এ পর্যন্ত শোধ', 'bar = repaid so far')) : '')
    + (bs.length ? grp('user', '#f08c00', L('ঋণ — ব্যক্তির কাছ থেকে', 'Loans — from people'), L(`${fmtNum(bs.length)}জন`, `${bs.length} person(s)`), owedB, '', 'go', 'borrows') : '');
  return { title: '', body: `${hero}<div class="sec"><h3>${esc(L('দায়ের ভাগ', 'Liability groups'))}</h3></div>${list}<button class="btn soft block" style="margin:10px 0" data-act="go" data-to="pstmt">${icon('receipt')} ${esc(L('ধার/দেনার বিবরণী (কাটাকুটিসহ)', 'Lend / borrow statement (netted)'))}</button>${liabList()}` };
} };

/** bank / institution loans: outstanding principal, next instalment, progress; tap for the full schedule */
export const Loans = { html() {
  const ls = loanRows(); if (!ls.length) return { title: '', body: empty(L('কোনো ঋণ নেই', 'No loans'), L('(+) চেপে ঋণ যোগ করুন।', 'Tap (+) to add a loan.')) };
  const tot = ls.reduce((s, x) => s + (x.r.prog?.outstanding || 0), 0);
  return { title: L('ঋণ', 'Loans'), body: `<section class="hero"><div class="lab">${esc(L('বাকি আসল', 'PRINCIPAL OUTSTANDING'))}</div><div class="big">${esc(fmtMoney(Math.round(tot)))}</div></section><div style="height:12px"></div>` + ls.map(x => { const p = x.r.prog || {}; return grp('coin', '#e8590c', [x.a.bank, x.a.nick].filter(Boolean).join(' · ') || typeName('loan'), L(`কিস্তি ${fmtMoney(Math.round(x.r.emi || 0))}${x.r.nextDue ? ' · পরের ' + x.r.nextDue : ''} · ${fmtNum(p.done || 0)}/${fmtNum(p.total || 0)}`, `EMI ${fmtMoney(Math.round(x.r.emi || 0))}${x.r.nextDue ? ' · next ' + x.r.nextDue : ''} · ${p.done || 0}/${p.total || 0}`), p.outstanding || 0, ratioBar((p.done || 0) / (p.total || 1), '#e8590c'), 'go', 'a/' + x.a.id); }).join('') };
} };

acts.assetGroup = el => { const id = el.dataset.to; if (id === 'fund') return go('funds'); setUi({ filter: { cat: id } }); go('accounts'); };
