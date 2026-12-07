// New home cards (health score, starter checklist, maturity timeline, "same money in FDR"), slide-to-confirm,
// "hisab-er kagoj" paper tape, calculator page, settings search.
import { L, fmtMoney, fmtShort, fmtNum, fmtDate } from './i18n.js';
import { esc, todayISO } from './util.js';
import { acts, inputs, submits, icon, sheet, closeSheet, toast } from './ui.js';
import { activeRows, totals, nowOf, find, completeness, profile, alerts, accRows, loanRows, flowEvents } from './data.js';
import { settings, saveSettings } from './store.js';
import { dev } from './device.js';
import { backupAge } from './autobak.js';
import { nomList } from './noms.js';
import { secHead } from './kit.js';
import { rerender } from './main.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LOAN = a => a.type === 'loan';

/* ---------- health score ---------- */
export function healthCard(liab = 0) {
  const list = activeRows().filter(x => !LOAN(x.a)); if (!list.length) return '';
  const vals = list.map(x => Math.max(0, nowOf(x).value)), tot = vals.reduce((s, v) => s + v, 0); if (!(tot > 0)) return '';
  const HAND = ['savings', 'current', 'mfs', 'prizebond', 'other'], hand = list.reduce((s, x, i) => s + (HAND.includes(x.a.type) ? vals[i] : 0), 0);
  const debt = clamp(25 * (1 - liab / tot / 0.5), 0, 25), liq = clamp(25 * (hand / tot) / 0.15, 0, 25), spread = clamp(25 * (1 - (Math.max(...vals) / tot - 0.3) / 0.5), 0, 25);
  const bk = backupAge(), rec = (bk !== null && bk <= 7 ? 10 : 0) + clamp(15 * (list.reduce((s, x) => s + completeness(x.a).pct, 0) / list.length) / 100, 0, 15);
  const score = Math.round(debt + liq + spread + rec), col = score >= 75 ? 'var(--ok)' : score >= 50 ? 'var(--warn)' : 'var(--bad)';
  const bar = (t, v, m) => `<div class="hsb"><span>${esc(t)}</span><i><u style="width:${Math.round(v / m * 100)}%;background:${col}"></u></i></div>`;
  return `${secHead({ ic: 'shield', title: L('আর্থিক স্বাস্থ্য', 'Money health') })}<div class="card hs"><div class="hsr" style="--p:${score};--c:${col}"><b>${esc(fmtNum(score, 0))}</b><small>/১০০</small></div><div class="hsl">${bar(L('দেনার চাপ', 'Debt load'), debt, 25)}${bar(L('হাতের কাছে টাকা', 'Cash at hand'), liq, 25)}${bar(L('ছড়িয়ে রাখা', 'Spread'), spread, 25)}${bar(L('তথ্য ও ব্যাকআপ', 'Records & backup'), rec, 25)}</div></div>`;
}

/* ---------- starter checklist ---------- */
export function starterCard() {
  if (dev.get().starterHide) return '';
  const list = activeRows(), p = profile(), bk = backupAge();
  const steps = [[L('প্রথম হিসাব যোগ', 'Add first account'), list.length > 0, 'add'], [L('ব্যাকআপ চালু', 'Take a backup'), bk !== null, 'backup'], [L('একজন নমিনি যোগ', 'Add a nominee'), list.some(x => nomList(x.a).length), 'accounts'], [L('জন্মতারিখ দেওয়া', 'Add your birthday'), !!p?.dob, 'profiles'], [L('সব হিসাবের তথ্য সম্পূর্ণ', 'Complete all records'), list.length > 0 && list.every(x => completeness(x.a).pct >= 70), 'assets']];
  const n = steps.filter(s => s[1]).length; if (n === steps.length) return '';
  return `<div class="card ck"><div class="ckh"><b>${esc(L('শুরুর পাঁচ কাজ', 'Getting started'))}</b><span class="mut sm">${esc(fmtNum(n, 0))}/${esc(fmtNum(steps.length, 0))}</span><button class="x" data-act="starterHide" aria-label="x">${icon('x')}</button></div><div class="ckp"><i style="width:${n / steps.length * 100}%"></i></div>${steps.map(s => `<button class="cki ${s[1] ? 'ok' : ''}" data-act="go" data-to="${s[2]}"><em>${s[1] ? '✓' : ''}</em><span>${esc(s[0])}</span></button>`).join('')}</div>`;
}
acts.starterHide = () => { dev.set({ starterHide: 1 }); rerender(); };

/* ---------- every maturity on one timeline ---------- */
export function timelineCard() {
  const t = todayISO(), ev = activeRows().filter(x => !LOAN(x.a) && x.r.maturity && x.r.maturity >= t && !x.r.matured).map(x => ({ x, d: x.r.maturity })).sort((p, q) => p.d.localeCompare(q.d)).slice(0, 7);
  if (ev.length < 2) return '';
  return `${secHead({ ic: 'cal', title: L('সব মেয়াদপূর্তি এক লাইনে', 'All maturities') })}<div class="card tl">${ev.map(({ x, d }) => `<button class="tli" data-act="go" data-to="a/${esc(x.a.id)}"><i style="--c:${x.a.type ? 'var(--ac)' : ''}"></i><span class="d">${esc(fmtDate(d))}</span><b>${esc(x.a.nick || x.a.bank || x.a.type)}</b><em>${esc(fmtShort(x.r.net ?? nowOf(x).value))}</em></button>`).join('')}</div>`;
}

/* ---------- same money in an FDR ---------- */
const benchData = () => {
  const ref = Number(settings().benchRate) || 9, now = Date.parse(todayISO()), rows = [];
  for (const x of activeRows()) { if (LOAN(x.a) || !x.a.start) continue; const n = nowOf(x), y = Math.max(0, (now - Date.parse(x.a.start)) / 31557600000); if (!(n.invested > 0) || y < 0.25) continue; rows.push({ id: x.a.id, name: x.a.nick || x.a.bank || x.a.type, inv: n.invested, y, earn: n.earned, hyp: n.invested * ref / 100 * y }); }
  return { ref, rows, inv: rows.reduce((s, r) => s + r.inv, 0), earn: rows.reduce((s, r) => s + r.earn, 0), hyp: rows.reduce((s, r) => s + r.hyp, 0) };
};
export function benchCard() {
  const d = benchData(); if (!(d.inv > 0) || !(d.hyp > 0)) return '';
  const diff = d.earn - d.hyp, good = diff >= 0;
  return `<button class="card bench" data-act="benchOpen" style="width:100%;text-align:left"><div><small class="mut">${esc(L(`${fmtNum(d.ref, 0)}% FDR-এ রাখলে`, `If in a ${fmtNum(d.ref, 0)}% FDR`))}</small><b>${esc(fmtMoney(Math.round(d.hyp)))}</b></div><div><small class="mut">${esc(L('আপনার আয়', 'Your gain'))}</small><b>${esc(fmtMoney(Math.round(d.earn)))}</b></div><p style="color:var(--${good ? 'ok' : 'bad'})">${esc(good ? L(`FDR-এর চেয়ে ${fmtMoney(Math.round(diff))} বেশি`, `${fmtMoney(Math.round(diff))} ahead of an FDR`) : L(`FDR-এর চেয়ে ${fmtMoney(Math.round(-diff))} কম`, `${fmtMoney(Math.round(-diff))} behind an FDR`))} <span class="mut sm">· ${esc(L('হিসাব দেখুন ›', 'See how ›'))}</span></p></button>`;
}
acts.benchOpen = () => {
  const d = benchData(), l = (a, b, c = '') => `<div class="l ${c}"><span>${esc(a)}</span><span>${esc(b)}</span></div>`;
  sheet(`<h3>${esc(L('FDR-এর সাথে তুলনা', 'Compared with an FDR'))}</h3><p class="mut sm" style="margin:6px 0 10px">${esc(L(`প্রতিটি হিসাবের জমা টাকা শুরুর দিন থেকে আজ পর্যন্ত ${fmtNum(d.ref, 0)}% সুদের FDR-এ রাখলে যা হতো (জমা × ${fmtNum(d.ref, 0)}% × বছর), তার সাথে আপনার আসল আয়ের তুলনা।`, `Each account's deposit, kept in a ${fmtNum(d.ref, 0)}% FDR from its start date until today (deposit × ${fmtNum(d.ref, 0)}% × years), against what you really earned.`))}</p><div class="tape">${d.rows.map(r => `<div style="margin-bottom:6px"><b>${esc(r.name)}</b>${l(L(`জমা ${fmtMoney(Math.round(r.inv))} · ${fmtNum(r.y, 1)} বছর`, `Deposit ${fmtMoney(Math.round(r.inv))} · ${fmtNum(r.y, 1)} yr`), '')}${l(L('FDR হলে', 'In an FDR'), fmtMoney(Math.round(r.hyp)))}${l(L('আপনার আয়', 'Your gain'), fmtMoney(Math.round(r.earn)))}</div>`).join('')}${l(L('মোট FDR হলে', 'Total in FDR'), fmtMoney(Math.round(d.hyp)), 't')}${l(L('মোট আপনার আয়', 'Total your gain'), fmtMoney(Math.round(d.earn)), 't')}</div>`);
};

/* ---------- slide to confirm ---------- */
export const slider = (act, data = '') => `<div class="slide" data-slide="${esc(act)}" ${data}><i>›</i><span>${esc(L('টেনে নিশ্চিত করুন', 'Slide to confirm'))}</span></div>`;
let sl = null;
addEventListener('pointerdown', e => { const k = e.target.closest?.('.slide > i'); if (!k) return; const b = k.parentElement; sl = { b, k, x0: e.clientX, max: b.clientWidth - k.clientWidth - 8 }; try { k.setPointerCapture(e.pointerId); } catch { /* ignore */ } });
addEventListener('pointermove', e => { if (!sl) return; const d = clamp(e.clientX - sl.x0, 0, sl.max); sl.k.style.transform = `translateX(${d}px)`; sl.d = d; });
const endSlide = () => { if (!sl) return; const { b, k, max, d = 0 } = sl; sl = null; if (d >= max * 0.85) { b.classList.add('done'); const f = acts[b.dataset.slide]; if (f) f(b); } else { k.style.transition = 'transform .2s'; k.style.transform = ''; setTimeout(() => { k.style.transition = ''; }, 220); } };
addEventListener('pointerup', endSlide); addEventListener('pointercancel', endSlide);

/* ---------- "hisab-er kagoj": how the number was worked out ---------- */
export const tapeBtn = id => `<button class="btn xs soft" data-act="tape" data-id="${esc(id)}">${icon('doc')} ${esc(L('হিসাব দেখুন', 'Show working'))}</button>`;
acts.tape = el => {
  const x = find(el.dataset.id); if (!x) return; const r = x.r, l = (a, b, c = '') => `<div class="l ${c}"><span>${esc(a)}</span><span>${esc(b)}</span></div>`;
  sheet(`<h3>${esc(L('হিসাবের কাগজ', 'How it was worked out'))}</h3><div class="tape">${l(L('মোট জমা', 'Total deposit'), fmtMoney(r.deposit))}${r.rate ? l(L('সুদের হার', 'Interest rate'), fmtNum(r.rate, 2) + '%') : ''}${l(L('+ মোট সুদ', '+ Total interest'), fmtMoney(r.interest))}${r.taxRate ? l(L(`− সুদ থেকে কাটা কর (${fmtNum(r.taxRate, 2)}%)`, `− Tax on interest (${fmtNum(r.taxRate, 2)}%)`), fmtMoney(r.tax)) : ''}${r.excise ? l(L('− সরকারি চার্জ (আবগারি)', '− Government charge'), fmtMoney(r.excise)) : ''}${l(L('= হাতে পাবেন', '= You receive'), fmtMoney(r.net), 't')}</div><p class="mut sm" style="margin-top:10px">${esc(L('এটি আনুমানিক; ব্যাংকের চূড়ান্ত হিসাবের সাথে মিলিয়ে নিন।', 'Approximate — confirm with your bank.'))}</p>`);
};

/* ---------- calculator page ---------- */
const CALC = {
  fd: { ic: 'bank', c: '#5b7cff', t: ['সুদের হিসাব (FDR)', 'Interest (FDR)'], f: [['p', ['টাকা', 'Amount'], 100000], ['r', ['সুদের হার %', 'Rate %'], 9], ['m', ['মাস', 'Months'], 12], ['x', ['কর %', 'Tax %'], 10]], run: v => { const i = v.p * v.r / 100 * v.m / 12, tx = i * v.x / 100; return [[['সুদ', 'Interest'], i], [['কাটা কর', 'Tax'], -tx], [['মোট পাবেন', 'You get'], v.p + i - tx, 1]]; } },
  dps: { ic: 'repeat', c: '#ff8a3d', t: ['ডিপিএস', 'DPS'], f: [['p', ['মাসিক কিস্তি', 'Monthly'], 5000], ['r', ['সুদের হার %', 'Rate %'], 8], ['m', ['মাস', 'Months'], 60]], run: v => { const g = v.r / 1200; let s = 0; for (let k = 0; k < v.m; k++) s = (s + v.p) * (1 + g); return [[['মোট জমা', 'Deposited'], v.p * v.m], [['সুদ (আনুমানিক)', 'Interest (approx)'], s - v.p * v.m], [['মেয়াদ শেষে', 'At maturity'], s, 1]]; } },
  emi: { ic: 'coin', c: '#e8590c', t: ['ঋণের কিস্তি', 'Loan EMI'], f: [['p', ['ঋণ', 'Loan'], 500000], ['r', ['সুদের হার %', 'Rate %'], 12], ['m', ['মাস', 'Months'], 36]], run: v => { const g = v.r / 1200, e = g ? v.p * g * (1 + g) ** v.m / ((1 + g) ** v.m - 1) : v.p / v.m; return [[['প্রতি মাসে', 'Per month'], e, 1], [['মোট সুদ', 'Total interest'], e * v.m - v.p], [['মোট ফেরত', 'Total repaid'], e * v.m]]; } },
  tax: { ic: 'receipt', c: '#2f9e44', t: ['সুদে কর', 'Tax on interest'], f: [['p', ['সুদের পরিমাণ', 'Interest'], 20000], ['x', ['কর %', 'Tax %'], 10]], run: v => [[['কাটা কর', 'Tax'], v.p * v.x / 100], [['হাতে পাবেন', 'You get'], v.p * (1 - v.x / 100), 1]] },
};
const calcOut = (k, f) => { const c = CALC[k], v = {}; for (const [n] of c.f) v[n] = Number(String(f.querySelector(`[name=${n}]`).value).replace(/,/g, '.')) || 0; return c.run(v).map(([t, n, b]) => `<div class="l ${b ? 't' : ''}"><span>${esc(L(...t))}</span><span>${esc(fmtMoney(Math.round(n)))}</span></div>`).join(''); };
acts.calcOpen = el => { const k = el.dataset.k, c = CALC[k]; sheet(`<form data-calc="${k}" onsubmit="return false"><h3>${esc(L(...c.t))}</h3>${c.f.map(([n, t, d]) => `<label class="fld"><span>${esc(L(...t))}</span><input name="${n}" inputmode="decimal" value="${d}" data-input="calcIn"></label>`).join('')}<div class="tape" id="calcOut" style="margin-top:12px">${calcOutInit(k)}</div></form>`); };
const calcOutInit = k => { const c = CALC[k], v = Object.fromEntries(c.f.map(([n, , d]) => [n, d])); return c.run(v).map(([t, n, b]) => `<div class="l ${b ? 't' : ''}"><span>${esc(L(...t))}</span><span>${esc(fmtMoney(Math.round(n)))}</span></div>`).join(''); };
inputs.calcIn = el => { const f = el.closest('form'); document.getElementById('calcOut').innerHTML = calcOut(f.dataset.calc, f); };
export const Calc = { html() { return { title: L('ক্যালকুলেটর', 'Calculators'), body: `<div class="menu">${Object.entries(CALC).map(([k, c]) => `<button class="mt" style="--c:${c.c}" data-act="calcOpen" data-k="${k}"><span class="tic" style="--c:${c.c}">${icon(c.ic)}</span><b>${esc(L(...c.t))}</b></button>`).join('')}</div><p class="mut sm" style="text-align:center;margin-top:14px">${esc(L('সব হিসাব আনুমানিক।', 'All figures are approximate.'))}</p>` }; } };


/* ---------- month headings inside long date-ordered lists ---------- */
const MN = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'], ME = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** returns a function: call with an ISO date, get a heading string when the month changes ('' otherwise) */
export const monthHeads = () => { let last = ''; return iso => { const m = String(iso || '').slice(0, 7); if (!/^\d{4}-\d\d$/.test(m) || m === last) return ''; last = m; const i = Number(m.slice(5)) - 1; return `<div class="mh">${esc(L(MN[i], ME[i]))} ${esc(fmtNum(Number(m.slice(0, 4)), 0).replace(/,/g, ''))}</div>`; }; };

/* ---------- loan: principal vs interest, paid vs still to pay ---------- */
export function loanBar(x) {
  const p = x.r.prog; if (!p || p.type !== 'loan') return '';
  const seg = [[p.principalPaid, 'var(--ok)', L('আসল শোধ', 'Principal paid')], [p.interestPaid, '#2fa8ff', L('সুদ শোধ', 'Interest paid')], [p.outstanding, 'var(--warn)', L('আসল বাকি', 'Principal left')], [Math.max(0, (p.remAmt || 0) - (p.outstanding || 0)), 'var(--bad)', L('সুদ বাকি', 'Interest left')]].filter(s => s[0] > 0);
  if (seg.length < 2) return '';
  return `<section class="card"><b>${esc(L('আসল বনাম সুদ', 'Principal vs interest'))}</b><div class="pib">${seg.map(s => `<i style="flex:${s[0]};background-color:${s[1]}"></i>`).join('')}</div>${seg.map(s => `<div class="kv"><span><u class="pdt" style="background-color:${s[1]}"></u>${esc(s[2])}</span><b>${esc(fmtMoney(Math.round(s[0])))}</b></div>`).join('')}</section>`;
}

/* ---------- previous / next account ---------- */
export function navArrows(a) {
  const list = [...accRows(), ...loanRows()].filter(x => x.a.type === a.type); const i = list.findIndex(x => x.a.id === a.id); if (list.length < 2 || i < 0) return '';
  const go = (j, ic) => `<button class="ib" data-act="go" data-to="a/${esc(list[j].a.id)}" data-replace="1" aria-label="${ic}">${icon(ic === 'prev' ? 'back' : 'next')}</button>`;
  return `<div class="pn">${i > 0 ? go(i - 1, 'prev') : '<span class="ib off"></span>'}<small class="mut">${esc(fmtNum(i + 1, 0))} / ${esc(fmtNum(list.length, 0))}</small>${i < list.length - 1 ? go(i + 1, 'next') : '<span class="ib off"></span>'}</div>`;
}

/* ---------- tax rebate meter (approximate: 3% of income is the usual investment limit, 15% rebate) ---------- */
const ELIG = ['dps', 'sanchaya', 'share', 'mfund', 'pension', 'insurance', 'postal'];
export function rebateCard(fyFrom, fyTo) {
  const st = settings(), inc = Number(st.taxIncome) || 0; let inv = 0;
  for (const x of activeRows()) if (ELIG.includes(x.a.type) && x.a.start >= fyFrom && x.a.start <= fyTo) inv += Number(x.a.principal) || 0;
  const lim = inc * 0.03, use = Math.min(inv, lim), pc = lim ? clamp(inv / lim * 100, 0, 100) : 0;
  return `<section class="card"><div class="row" style="justify-content:space-between"><b>${esc(L('কর-রিবেট মিটার', 'Tax rebate meter'))}</b><button class="btn xs soft" data-act="rebSet">${esc(inc ? L('আয় বদলান', 'Change income') : L('আয় দিন', 'Add income'))}</button></div>${inc ? `<div class="pib" style="margin:10px 0 6px"><i style="flex:${Math.max(1, pc)};background-color:var(--ok)"></i><i style="flex:${Math.max(0, 100 - pc)};background-color:var(--line)"></i></div><div class="kv"><span>${esc(L('এই বছরে যোগ্য বিনিয়োগ', 'Eligible investment this year'))}</span><b>${esc(fmtMoney(Math.round(inv)))}</b></div><div class="kv"><span>${esc(L('সীমা (আয়ের ৩%)', 'Limit (3% of income)'))}</span><b>${esc(fmtMoney(Math.round(lim)))}</b></div><div class="kv"><span>${esc(L('আনুমানিক রিবেট (১৫%)', 'Rebate ≈ 15%'))}</span><b>${esc(fmtMoney(Math.round(use * 0.15)))}</b></div>` : `<p class="mut sm">${esc(L('বার্ষিক করযোগ্য আয় দিলে দেখাবে কতটা বিনিয়োগে কর-ছাড় পেতে পারেন।', 'Add your yearly taxable income to see how much investment can earn a rebate.'))}</p>`}<p class="mut sm" style="margin-top:6px">${esc(L('আনুমানিক হিসাব; কর পরামর্শ নয়। নিয়ম বদলাতে পারে।', 'Approximate, not tax advice. Rules may change.'))}</p></section>`;
}
acts.rebSet = () => sheet(`<form data-submit="rebSave"><h3>${esc(L('বার্ষিক করযোগ্য আয়', 'Yearly taxable income'))}</h3><label class="fld"><span>${esc(L('টাকা', 'Amount'))}</span><input name="inc" inputmode="decimal" value="${esc(settings().taxIncome || '')}"></label><button class="btn block" type="submit" style="margin-top:12px">${esc(L('সংরক্ষণ', 'Save'))}</button></form>`);
submits.rebSave = f => { saveSettings({ taxIncome: Number(String(f.inc.value).replace(/[,\s]/g, '')) || 0 }); closeSheet(); rerender(); };

/* ---------- receipt shown right after a payment is confirmed ---------- */
export function receipt(e, from) {
  const l = (a, b, c = '') => `<div class="l ${c}"><span>${esc(a)}</span><span>${esc(b)}</span></div>`;
  sheet(`<div style="text-align:center"><div class="tic" style="--c:#2ec4a0;width:56px;height:56px;margin:0 auto 8px">${icon('check')}</div><h3>${esc(L('নিশ্চিত হয়েছে', 'Confirmed'))}</h3></div><div class="tape">${l(L('বিষয়', 'For'), e.name || '')}${from ? l(L('হিসাব', 'Account'), from) : ''}${l(L('তারিখ', 'Date'), fmtDate(e.date || todayISO()))}${l(L('অঙ্ক', 'Amount'), fmtMoney(Math.abs(e.amt)), 't')}</div>`);
}

/* ---------- safe to spend: cash at hand minus what leaves in the next 30 days ---------- */
export function safeSpend(hand) {
  const t = todayISO(), to = new Date(Date.parse(t) + 30 * 864e5).toISOString().slice(0, 10); let out = 0;
  try { for (const list of flowEvents().values()) for (const e of list) if (e.amt < 0 && e.date >= t && e.date <= to) out += -e.amt; } catch { /* ignore */ }
  return { out, safe: Math.max(0, hand - out) };
}

/* ---------- shares & funds: heat-map of holdings, dividend calendar ---------- */
const MKT = ['share', 'mfund'];
export function heatCard() {
  const rows = activeRows().filter(x => MKT.includes(x.a.type) && x.r.prog && x.r.prog.cost > 0).map(x => ({ x, v: Math.max(1, nowOf(x).value), pc: x.r.prog.pl / x.r.prog.cost * 100 })).sort((p, q) => q.v - p.v).slice(0, 12);
  if (rows.length < 2) return '';
  const tot = rows.reduce((s, r) => s + r.v, 0);
  return `<section class="card"><b>${esc(L('হিট-ম্যাপ', 'Heat-map'))}</b><div class="heat">${rows.map(r => { const k = Math.min(70, 18 + Math.abs(r.pc) * 3), c = r.pc >= 0 ? 'var(--ok)' : 'var(--bad)'; return `<button data-act="go" data-to="a/${esc(r.x.a.id)}" style="flex:${Math.max(8, Math.round(r.v / tot * 100))} 1 ${r.v / tot > 0.2 ? 38 : 22}%;background-color:color-mix(in srgb,${c} ${k}%,var(--solid))"><b>${esc(String(r.x.a.nick || r.x.a.bank || r.x.a.type).slice(0, 14))}</b><small>${r.pc >= 0 ? '▲' : '▼'} ${esc(fmtNum(Math.abs(r.pc).toFixed(1)))}%</small></button>`; }).join('')}</div></section>`;
}
export function divCal() {
  const now = new Date(), months = []; for (let k = 11; k >= 0; k--) { const d = new Date(now.getFullYear(), now.getMonth() - k, 1); months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); }
  const amt = Object.fromEntries(months.map(m => [m, 0])); let exp = 0, any = false;
  for (const x of activeRows()) { if (!MKT.includes(x.a.type)) continue; for (const d of x.a.divs || []) { const m = String(d.d || '').slice(0, 7); if (m in amt && d.mode !== 'cip') { amt[m] += (Number(d.amt) || 0) - (Number(d.tax) || 0); any = true; } } if (x.a.x?.div?.pct) exp += (Number(x.a.principal) || 0) * x.a.x.div.pct / 100; }
  if (!any && !exp) return '';
  const mx = Math.max(1, ...Object.values(amt)), MS = L('জা,ফে,মা,এ,মে,জু,জু,আ,সে,অ,ন,ডি', 'J,F,M,A,M,J,J,A,S,O,N,D').split(',');
  return `<section class="card"><b>${esc(L('লভ্যাংশ ক্যালেন্ডার', 'Dividend calendar'))}</b><div class="dcal">${months.map(m => `<div><i style="height:${Math.max(3, Math.round(amt[m] / mx * 56))}px;${amt[m] ? '' : 'background-color:var(--line)'}"></i><small>${esc(MS[Number(m.slice(5)) - 1])}</small></div>`).join('')}</div>${exp ? `<p class="mut sm" style="margin:6px 0 0">${esc(L('প্রত্যাশিত বার্ষিক লভ্যাংশ ≈ ', 'Expected yearly dividend ≈ '))}<b>${esc(fmtMoney(Math.round(exp)))}</b></p>` : ''}</section>`;
}

/* ---------- loan: how the rate changed over time (step line) ---------- */
export function rateStep(a) {
  const h = (a.rateHist || []).slice().sort((p, q) => p.from.localeCompare(q.from)); if (!h.length) return '';
  const pts = [{ d: a.start, r: Number(a.rate) || 0 }, ...h.map(x => ({ d: x.from, r: Number(x.rate) || 0 }))].filter(p => p.d), t0 = Date.parse(pts[0].d), t1 = Math.max(Date.parse(todayISO()), Date.parse(pts[pts.length - 1].d) + 864e5 * 30), W = 300, H = 70;
  const rs = pts.map(p => p.r), lo = Math.min(...rs) - 0.5, hi = Math.max(...rs) + 0.5, X = d => 8 + (Date.parse(d) - t0) / (t1 - t0 || 1) * (W - 16), Y = r => H - 12 - (r - lo) / (hi - lo || 1) * (H - 26);
  let d = `M${X(pts[0].d)},${Y(pts[0].r)}`; for (let i = 1; i < pts.length; i++) d += ` H${X(pts[i].d)} V${Y(pts[i].r)}`; d += ` H${W - 8}`;
  return `<svg class="rstep" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="var(--ac)" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>${pts.map(p => `<circle cx="${X(p.d)}" cy="${Y(p.r)}" r="3.5" fill="var(--ac)"/>`).join('')}</svg>`;
}
