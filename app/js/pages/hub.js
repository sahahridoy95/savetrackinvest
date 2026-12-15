// Assets and Liabilities: the two hub pages behind the bottom bar. A group card appears only once something of that group exists.
import { treeArt, wallArt } from '../art.js';
import { setUi, live } from '../store.js';
import { L, fmtMoney, fmtNum, typeName } from '../i18n.js';
import { esc } from '../util.js';
import { icon, acts, crow, delta } from '../ui.js';
import { history } from '../data.js';
import { emo } from '../faces.js';
import { GROUPS, activeRows, loanRows, nowOf, profile } from '../data.js';
import { mineP } from './people.js';
import './accounts.js';
import { balance, back } from '../loancalc.js';
import { outstanding, available } from '../cardcalc.js';
import { go } from '../main.js';
import { analyze } from '../calc.js';
import { settings } from '../store.js';
import '../util.js';

const GICON = { bank: ['bank', '#5b7cff'], scheme: ['umbrella', '#18c0d6'], fund: ['fund', '#8b6bff'] };
const groupData = () => GROUPS.map(g => { const xs = activeRows().filter(x => g.types.includes(x.a.type)), by = {}; xs.forEach(x => { by[x.a.type] = (by[x.a.type] || 0) + (nowOf(x).value || 0); }); return { g, n: xs.length, v: xs.reduce((s, x) => s + (nowOf(x).value || 0), 0), by }; }).filter(d => d.n);
/* group deck card: a coloured, differently-shaped card per group; solid deep colours so white text always reads */
const DEEP = { '#5b7cff': ['#4259c4', '#2c3b8a'], '#18c0d6': ['#12808f', '#0b5662'], '#8b6bff': ['#6a4cc2', '#46318c'], '#12b886': ['#14805f', '#0b5843'], '#7048e8': ['#5d40b4', '#3f2b7e'], '#5c7cfa': ['#4259c4', '#2c3b8a'], '#7d8aa0': ['#5f6c82', '#414c60'] };
let gi = 0;
const grp = (ic, col, title, count, total, bar, act, to, note) => { const [c1, c2] = DEEP[col] || [col, col], n = gi++ % 4, pc = typeof bar === 'number' ? Math.round(bar * 100) : null;
  return `<button class="gcd s${n}" style="--a:${c1};--b:${c2}" data-act="${esc(act || 'go')}" data-to="${esc(to)}"><span class="gi">${icon(ic)}</span><span class="gt"><b>${esc(title)}</b><small>${esc(count)}</small></span><span class="gm">${esc(fmtMoney(Math.round(total)))}</span>${pc !== null ? `<span class="gb"><i style="width:${Math.max(3, pc)}%"></i></span>` : ''}${note ? `<small class="gn">${esc(note)}</small>` : ''}</button>`; };
/* a thin bar made of coloured segments, one per type, sized by value (or a single filled bar for a ratio) */
const segBar = parts => { const t = parts.reduce((s, p) => s + Math.max(0, p.v), 0) || 1; return `<div class="gbar">${parts.filter(p => p.v > 0).map(p => `<i style="flex:${Math.max(p.v / t, .04)};background:${p.c}"></i>`).join('')}</div>`; };
const ratioBar = v => Math.min(1, Math.max(0, v || 0));
const empty = (t, p) => `<div class="card empty">${emo('think', 104)}<h3>${esc(t)}</h3><p class="mut">${esc(p)}</p></div>`;

export const Assets = { html() {
  gi = 0;
  const gs = groupData(), tot = gs.reduce((s, d) => s + d.v, 0), cnt = gs.reduce((s, d) => s + d.n, 0), lends = mineP('lend').filter(l => l.status !== 'closed'), lv = lends.reduce((q, l) => q + balance(l), 0), lback = mineP('lend').reduce((q, l) => q + back(l), 0);
  if (!cnt && !lends.length) return { title: '', body: empty(L('এখনো কোনো সম্পদ নেই', 'No assets yet'), L('নিচের (+) চেপে প্রথম সম্পদ যোগ করুন।', 'Tap (+) below to add your first asset.')) };
  const hp = history(2), dA = hp.length > 1 ? tot - hp[0].v : 0, hero = `<section class="hero">${treeArt(tot)}<div class="lab">${esc(L('মোট সম্পদ আজ', 'TOTAL ASSETS TODAY'))}</div><div class="big" data-count="${Math.round(tot)}">${esc(fmtMoney(Math.round(tot)))}</div><div class="cmeta">${delta(dA, fmtMoney(Math.round(Math.abs(dA))) + L(' গত মাসে', ' last month'), true)}<span>${esc(L(`${fmtNum(cnt)}টি এন্ট্রি`, `${cnt} entries`))}</span>${lends.length ? `<span>${esc(L('ধার ছাড়া (অনিশ্চিত)', 'excl. money lent'))}</span>` : ''}</div></section>`;
  const xrow = (ic, col, title, sub, amt, to) => `<button class="acc crw" style="--tc:${col}" data-act="go" data-to="${esc(to)}"><span class="tic" style="--c:${col}">${icon(ic)}</span><span class="nm"><b>${esc(title)}</b><small>${esc(sub)}</small></span><span class="am"><b>${esc(fmtMoney(Math.round(amt)))}</b></span><span class="gnx">${icon('next')}</span></button>`;
  const fund = gs.find(d => d.g.id === 'fund'), extra = (fund ? xrow('fund', '#8b6bff', L('ফান্ড ও শেয়ারের পোর্টফোলিও', 'Funds & shares portfolio'), L(`${fmtNum(fund.n)}টি এন্ট্রি · লাভ-ক্ষতি দেখুন`, `${fund.n} entries · gain / loss`), fund.v, 'funds') : '') + (lends.length ? xrow('user', '#12b886', L('ব্যক্তিকে ধার', 'Lent to people'), L(`${fmtNum(lends.length)}জন`, `${lends.length} person(s)`), lback, 'lends') : '');
  return { title: '', body: `${hero}<div class="sec"><h3>${esc(L('সম্পদের ভাগ', 'Asset groups'))}</h3></div><div class="gdeck">${gs.map(d => { const [ic, col] = GICON[d.g.id] || ['dots', '#9aa6c4']; return grp(ic, col, L(d.g.bn, d.g.en), L(`${fmtNum(d.n)}টি এন্ট্রি`, `${d.n} entries`), d.v, ratioBar(d.v / (tot || 1)), d.g.id === 'fund' ? 'go' : 'assetGroup', d.g.id === 'fund' ? 'funds' : d.g.id); }).join('')}${lends.length ? grp('user', '#12b886', L('ব্যক্তিকে ধার', 'Lent to people'), L(`${fmtNum(lends.length)}জন`, `${lends.length} person(s)`), lback, null, 'go', 'lends') : ''}</div>` };
} };

const myCards = () => live('cards').filter(c => c.profileId === profile()?.id && c.status !== 'closed');
/** what is owed today, by kind — also used by the charts so liabilities sit beside assets */
export function liabParts() {
  const cs = myCards(), ls = loanRows(), bs = mineP('borrow').filter(l => l.status !== 'closed');
  const parts = [
    { k: 'card', col: '#7048e8', bn: 'ক্রেডিট কার্ড', en: 'Credit cards', v: cs.reduce((q, c) => q + Math.max(0, outstanding(c)), 0) },
    { k: 'loan', col: '#5c7cfa', bn: 'ঋণ (ব্যাংক/প্রতিষ্ঠান)', en: 'Loans (banks)', v: ls.reduce((q, x) => q + (x.r.prog?.outstanding || 0), 0) },
    { k: 'borrow', col: '#7d8aa0', bn: 'ব্যক্তির কাছ থেকে ধার', en: 'Borrowed from people', v: bs.reduce((q, l) => q + Math.max(0, balance(l)), 0) },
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
export const Liabs = { html() {
  gi = 0;
  const cs = myCards(), owedC = cs.reduce((s, c) => s + Math.max(0, outstanding(c)), 0), ls = loanRows(), owedL = ls.reduce((s, x) => s + (x.r.prog?.outstanding || 0), 0), bs = mineP('borrow').filter(l => l.status !== 'closed'), owedB = bs.reduce((s, l) => s + balance(l), 0), tot = owedC + owedL + owedB;
  if (!cs.length && !ls.length && !bs.length) return { title: '', body: empty(L('এখনো কোনো দায় নেই', 'No liabilities yet'), L('(+) চেপে ক্রেডিট কার্ড বা লোন যোগ করুন।', 'Tap (+) to add a credit card or a loan.')) };
  const hq = history(2), dL = hq.length > 1 ? tot - liabHistory([hq[0].d])[0] : 0, hero = `<section class="hero">${wallArt(tot)}<div class="lab">${esc(L('মোট দায় আজ', 'TOTAL LIABILITIES TODAY'))}</div><div class="big">${esc(fmtMoney(Math.round(tot)))}</div><div class="cmeta">${delta(dL, fmtMoney(Math.round(Math.abs(dL))) + L(' গত মাসে', ' last month'), false)}<span>${esc(L('সম্পদের হিসাব থেকে আলাদা', 'Kept apart from the asset total'))}</span></div></section>`;
  const t = new Date().toISOString().slice(0, 10), avail = cs.reduce((s, c) => s + Math.max(0, available(c, t)), 0);
  const list = (cs.length ? grp('card', '#7048e8', L('কার্ড', 'Cards'), L(`${fmtNum(cs.length)}টি ক্রেডিট কার্ড`, `${cs.length} credit card(s)`), owedC, ratioBar(owedC / (cs.reduce((q, c) => q + (Number(c.limit) || 0), 0) || 1), '#7048e8'), 'go', 'cards', L(`ব্যবহারযোগ্য ${fmtMoney(Math.round(avail))}`, `available ${fmtMoney(Math.round(avail))}`)) : '')
    + (ls.length ? grp('coin', '#5c7cfa', L('ঋণ — ব্যাংক ও প্রতিষ্ঠান', 'Loans — banks & institutions'), L(`${fmtNum(ls.length)}টি ঋণ`, `${ls.length} loan(s)`), owedL, ratioBar(1 - owedL / (ls.reduce((q, x) => q + (Number(x.a.principal) || 0), 0) || 1), '#5c7cfa'), 'go', 'loans', L('বার = এ পর্যন্ত শোধ', 'bar = repaid so far')) : '')
    + (bs.length ? grp('user', '#7d8aa0', L('ঋণ — ব্যক্তির কাছ থেকে', 'Loans — from people'), L(`${fmtNum(bs.length)}জন`, `${bs.length} person(s)`), owedB, '', 'go', 'borrows') : '');
  return { title: '', body: `${hero}<div class="sec"><h3>${esc(L('দায়ের ভাগ', 'Liability groups'))}</h3></div><div class="gdeck">${list}</div>` };
} };

/** bank / institution loans: outstanding principal, next instalment, progress; tap for the full schedule */
export const Loans = { html() {
  const ls = loanRows(); if (!ls.length) return { title: '', body: empty(L('কোনো ঋণ নেই', 'No loans'), L('(+) চেপে ঋণ যোগ করুন।', 'Tap (+) to add a loan.')) };
  const tot = ls.reduce((s, x) => s + (x.r.prog?.outstanding || 0), 0);
  return { title: L('ঋণ', 'Loans'), body: `<section class="hero"><div class="lab">${esc(L('বাকি আসল', 'PRINCIPAL OUTSTANDING'))}</div><div class="big">${esc(fmtMoney(Math.round(tot)))}</div></section><div style="height:12px"></div>` + ls.map(x => { const p = x.r.prog || {}; return grp('coin', '#5c7cfa', [x.a.bank, x.a.nick].filter(Boolean).join(' · ') || typeName('loan'), L(`কিস্তি ${fmtMoney(Math.round(x.r.emi || 0))}${x.r.nextDue ? ' · পরের ' + x.r.nextDue : ''} · ${fmtNum(p.done || 0)}/${fmtNum(p.total || 0)}`, `EMI ${fmtMoney(Math.round(x.r.emi || 0))}${x.r.nextDue ? ' · next ' + x.r.nextDue : ''} · ${p.done || 0}/${p.total || 0}`), p.outstanding || 0, ratioBar((p.done || 0) / (p.total || 1), '#5c7cfa'), 'go', 'a/' + x.a.id); }).join('') };
} };

acts.assetGroup = el => { const id = el.dataset.to; if (id === 'fund') return go('funds'); setUi({ filter: { cat: id } }); go('accounts'); };
