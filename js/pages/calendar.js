// Calendar: a month grid with a dot on every day something is due (instalments, maturities, EMIs); tap a day to list them.
import { L, fmtNum, fmtMoney, fmtDate } from '../i18n.js';
import { esc, todayISO } from '../util.js';
import { icon, acts, triTabs } from '../ui.js';
import { accRows, accTitle } from '../data.js';
import { remindersOf } from '../calc.js';
import { rerender, go } from '../main.js';

const MN = [['জানুয়ারি', 'January'], ['ফেব্রুয়ারি', 'February'], ['মার্চ', 'March'], ['এপ্রিল', 'April'], ['মে', 'May'], ['জুন', 'June'], ['জুলাই', 'July'], ['আগস্ট', 'August'], ['সেপ্টেম্বর', 'September'], ['অক্টোবর', 'October'], ['নভেম্বর', 'November'], ['ডিসেম্বর', 'December']];
const COL = { maturity: '#e8590c', installment: '#1c7ed6', emi: '#7048e8', decision: '#e03131' };
const KN = () => ({ maturity: L('মেয়াদ শেষ', 'Matures'), installment: L('কিস্তি', 'Instalment'), emi: L('ঋণের কিস্তি', 'Loan EMI'), decision: L('সিদ্ধান্ত বাকি', 'Decision due') });
let ym = '', sel = '';
const pad = n => String(n).padStart(2, '0');
acts.calMove = el => { const [y, m] = ym.split('-').map(Number), d = new Date(y, m - 1 + Number(el.dataset.d), 1); ym = d.getFullYear() + '-' + pad(d.getMonth() + 1); sel = ''; rerender(); };
acts.calDay = el => { sel = sel === el.dataset.d ? '' : el.dataset.d; rerender(); };

export const Calendar = { html() {
  const t = todayISO(); if (!ym) ym = t.slice(0, 7);
  const [y, m] = ym.split('-').map(Number), first = new Date(y, m - 1, 1).getDay(), days = new Date(y, m, 0).getDate();
  const items = remindersOf(accRows(), t, 800).filter(i => i.date && i.date.slice(0, 7) === ym), by = {};
  items.forEach(i => (by[i.date] = by[i.date] || []).push(i));
  const cells = [...Array(first).fill('<i></i>'), ...Array.from({ length: days }, (_, k) => { const d = ym + '-' + pad(k + 1), its = by[d] || [];
    return `<button class="cd${d === t ? ' today' : ''}${d === sel ? ' sel' : ''}" data-act="calDay" data-d="${d}"><b>${fmtNum(k + 1)}</b><span>${its.slice(0, 3).map(i => `<u style="background:${COL[i.kind] || '#888'}"></u>`).join('')}</span></button>`; })];
  const list = sel ? (by[sel] || []) : items;
  const kn = KN();
  return { title: L('ক্যালেন্ডার', 'Calendar'), body: triTabs('calendar') + `<div class="card"><div class="calh"><button class="ib" data-act="calMove" data-d="-1" aria-label="prev">${icon('back')}</button><b>${esc(L(MN[m - 1][0], MN[m - 1][1]))} ${fmtNum(y)}</b><button class="ib" data-act="calMove" data-d="1" aria-label="next" style="transform:scaleX(-1)">${icon('back')}</button></div>
    <div class="calg">${L('রবি|সোম|মঙ্গল|বুধ|বৃহ|শুক্র|শনি', 'Sun|Mon|Tue|Wed|Thu|Fri|Sat').split('|').map(w => `<small>${esc(w)}</small>`).join('')}${cells.join('')}</div></div>
    <div class="sec"><h3>${esc(sel ? fmtDate(sel) : L('এই মাসে', 'This month'))}</h3></div>
    ${list.length ? list.map(i => `<button class="acc crw" style="--tc:${COL[i.kind] || '#888'}" data-act="go" data-to="a/${esc(i.a.id)}"><span class="tic" style="--c:${COL[i.kind] || '#888'}">${icon('cal')}</span><span class="nm"><b>${esc(accTitle(i.a))}</b><small>${esc(kn[i.kind] || '')} · ${esc(fmtDate(i.date))}</small></span><span class="am"><b></b></span><span class="gnx">${icon('next')}</span></button>`).join('') : `<div class="card empty"><p class="mut">${esc(L('এই দিনে বা মাসে কিছু নেই।', 'Nothing here.'))}</p></div>`}` };
} };
