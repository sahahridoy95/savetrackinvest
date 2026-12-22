// Month calendar: a dot on every day something happens (maturity, instalment due, interest paid out); bank holidays are tinted.
import { L, fmtNum, fmtDate, fmtMoney } from '../i18n.js';
import { esc, todayISO } from '../util.js';
import { acts, sheet } from '../ui.js';
import { accRows, accTitle, typeUI, bankShort } from '../data.js';
import { remindersOf } from '../calc.js';
import { rerender } from '../main.js';
import { inflow, MN } from './homex.js';
import { isOff, offName, holName } from '../holidays.js';
import { dayTag } from '../uiparts.js';
import { icon } from '../ui.js';

let ym = null; // 'YYYY-MM'
const pad = n => String(n).padStart(2, '0');
const WD = [['শ', 'S'], ['র', 'S'], ['সো', 'M'], ['ম', 'T'], ['বু', 'W'], ['বৃ', 'T'], ['শু', 'F']];   // week starts on Saturday
const KIND = () => ({ maturity: ['var(--ac)', L('মেয়াদ শেষ', 'Matures')], decision: ['var(--bad)', L('মেয়াদ পেরিয়েছে', 'Matured')], installment: ['var(--warn)', L('কিস্তি', 'Instalment')], emi: ['var(--warn)', L('কিস্তি', 'EMI')], payout: ['var(--ok)', L('সুদ আসবে', 'Interest due')], interest: ['var(--ok)', L('সুদ জমা', 'Interest credit')] });

function events() {
  const m = new Map(), put = (d, e) => { if (!m.has(d)) m.set(d, []); m.get(d).push(e); };
  try { for (const i of remindersOf(accRows(), todayISO(), 800)) put(i.date, { kind: i.kind, a: i.a }); } catch { /* none */ }
  try { for (const mo of inflow()) for (const it of mo.items) put(it.d, { kind: it.kind === 'maturity' ? 'maturity' : 'payout', a: it.x.a, amt: it.amt }); } catch { /* none */ }
  for (const [d, l] of m) { const seen = new Set(); m.set(d, l.filter(e => { const k = e.a.id + e.kind; if (seen.has(k)) return false; seen.add(k); return true; })); }
  return m;
}

const who = a => { const s = [bankShort(a.bank), a.accNo ? '…' + String(a.accNo).slice(-4) : ''].filter(Boolean).join(' '); return s ? ` <span class="mut sm" style="font-weight:400">· ${esc(s)}</span>` : ''; };
export const Calendar = { html() {
  const today = todayISO(); if (!ym) ym = today.slice(0, 7);
  const [Y, M] = ym.split('-').map(Number), first = `${Y}-${pad(M)}-01`, dim = new Date(Date.UTC(Y, M, 0)).getUTCDate(), lead = (new Date(Date.UTC(Y, M - 1, 1)).getUTCDay() + 1) % 7, ev = events();
  let hol = ''; for (let d = 1; d <= dim; d++) { const iso = `${Y}-${pad(M)}-${pad(d)}`;  if (holName(iso)) hol += `<div class="ifr"><span class="ifn"><b>${esc(offName(iso))}</b><small>${esc(fmtDate(iso))}</small></span></div>`; }
  let cells = ''; for (let i = 0; i < lead; i++) cells += '<i class="cal-e"></i>';
  for (let d = 1; d <= dim; d++) {
    const iso = `${Y}-${pad(M)}-${pad(d)}`, l = ev.get(iso) || [], off = isOff(iso), kinds = [...new Set(l.map(e => e.kind))].slice(0, 3);
    cells += `<button class="cal-d${off ? ' off' : ''}${iso === today ? ' now' : ''}${l.length ? ' has' : ''}" data-act="calDay" data-d="${iso}"><span>${esc(fmtNum(d))}</span><u>${kinds.map(k => `<i style="background:${KIND()[k]?.[0] || 'var(--ac)'}"></i>`).join('')}</u></button>`;
  }
  const upcoming = [...ev.entries()].filter(([d]) => d.startsWith(ym) && d >= today).sort((a, b) => a[0].localeCompare(b[0])).flatMap(([d, l]) => l.map(e => ({ d, ...e }))).slice(0, 8);
  const list = upcoming.length ? `<div class="card">${upcoming.map(e => { const [ic, col] = typeUI(e.a.type); return `<div class="ifr"><span class="tic" style="--c:${col}">${icon(ic)}</span><span class="ifn"><b>${esc(accTitle(e.a))}${who(e.a)}</b><small>${esc(fmtDate(e.d))}${dayTag(e.d)} · ${esc(KIND()[e.kind]?.[1] || '')}</small></span>${e.amt ? `<b class="ifa">${esc(fmtMoney(Math.round(e.amt)))}</b>` : ''}</div>`; }).join('')}</div>` : `<div class="card"><p class="mut" style="text-align:center;margin:6px 0">${esc(L('এই মাসে আর কিছু বাকি নেই', 'Nothing more this month'))}</p></div>`;
  return { title: L('ক্যালেন্ডার', 'Calendar'), body: `<div class="card calc"><div class="cal-h"><button class="ib" data-act="calNav" data-n="-1" aria-label="${esc(L('আগেরটি', 'Previous'))}">${icon('back')}</button><b>${esc(L(MN[M - 1][0], MN[M - 1][1]))} ${esc(L(String(Y).replace(/\d/g, c => '০১২৩৪৫৬৭৮৯'[c]), String(Y)))}</b><button class="ib" data-act="calNav" data-n="1" aria-label="${esc(L('পরেরটি', 'Next'))}">${icon('next')}</button></div>
    <div class="cal-w">${WD.map(w => `<span>${esc(L(w[0], w[1]))}</span>`).join('')}</div><div class="cal-g">${cells}</div>
    <div class="cal-l"><span><i style="background:var(--ac)"></i>${esc(L('মেয়াদ', 'Maturity'))}</span><span><i style="background:var(--warn)"></i>${esc(L('কিস্তি', 'Instalment'))}</span><span><i style="background:var(--ok)"></i>${esc(L('সুদ', 'Interest'))}</span><span><i class="hb"></i>${esc(L('ছুটি/সপ্তাহান্ত', 'Holiday / weekend'))}</span></div></div>
    ${hol ? `<div class="sec"><h3>${esc(L('এই মাসের ছুটি', 'Holidays this month'))}</h3></div><div class="card">${hol}</div>` : ''}
    <div class="sec"><h3>${esc(L('এই মাসের বাকি কাজ', 'Still to come this month'))}</h3></div>${list}` };
} };
acts.calNav = el => { const [y, m] = ym.split('-').map(Number), d = new Date(Date.UTC(y, m - 1 + Number(el.dataset.n), 1)); ym = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`; rerender(); };
acts.calDay = el => {
  const d = el.dataset.d, l = events().get(d) || [];
  sheet(`<h3>${esc(fmtDate(d))}${dayTag(d)}</h3>${isOff(d) ? `<p class="mut sm">${esc(L('ব্যাংক বন্ধ · ', 'Bank closed · '))}<b>${esc(offName(d))}</b></p>` : ''}${l.length ? l.map(e => { const [ic, col] = typeUI(e.a.type); return `<div class="ifr"><span class="tic" style="--c:${col}">${icon(ic)}</span><span class="ifn"><b>${esc(accTitle(e.a))}${who(e.a)}</b><small>${esc(KIND()[e.kind]?.[1] || '')}</small></span>${e.amt ? `<b class="ifa">${esc(fmtMoney(Math.round(e.amt)))}</b>` : ''}</div>`; }).join('') : `<p class="mut">${esc(L('এই দিনে কিছু নেই', 'Nothing on this day'))}</p>`}`);
};
export const html = () => Calendar.html();
