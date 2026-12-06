// New home cards (health score, starter checklist, maturity timeline, "same money in FDR"), slide-to-confirm,
// "hisab-er kagoj" paper tape, calculator page, settings search.
import { L, fmtMoney, fmtShort, fmtNum, fmtDate } from './i18n.js';
import { esc, todayISO } from './util.js';
import { acts, inputs, icon, sheet, toast } from './ui.js';
import { activeRows, totals, nowOf, find, completeness, profile, alerts } from './data.js';
import { settings } from './store.js';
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
export function benchCard() {
  const st = settings(), ref = Number(st.benchRate) || 9, now = Date.parse(todayISO()); let inv = 0, earn = 0, hyp = 0;
  for (const x of activeRows()) { if (LOAN(x.a) || !x.a.start) continue; const n = nowOf(x), y = Math.max(0, (now - Date.parse(x.a.start)) / 31557600000); if (!(n.invested > 0) || y < 0.25) continue; inv += n.invested; earn += n.earned; hyp += n.invested * ref / 100 * y; }
  if (!(inv > 0) || !(hyp > 0)) return '';
  const diff = earn - hyp, good = diff >= 0;
  return `<div class="card bench"><div><small class="mut">${esc(L(`একই টাকা ${fmtNum(ref, 0)}% FDR-এ থাকলে`, `Same money in a ${fmtNum(ref, 0)}% FDR`))}</small><b>${esc(fmtMoney(Math.round(hyp)))}</b></div><div><small class="mut">${esc(L('আপনার আসল আয়', 'Your actual gain'))}</small><b>${esc(fmtMoney(Math.round(earn)))}</b></div><p style="color:var(--${good ? 'ok' : 'bad'})">${esc(good ? L(`FDR-এর চেয়ে ${fmtMoney(Math.round(diff))} বেশি`, `${fmtMoney(Math.round(diff))} ahead of an FDR`) : L(`FDR-এর চেয়ে ${fmtMoney(Math.round(-diff))} কম`, `${fmtMoney(Math.round(-diff))} behind an FDR`))}</p></div>`;
}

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
export const Calc = { html() { return { title: L('ক্যালকুলেটর', 'Calculators'), body: `<div class="menu">${Object.entries(CALC).map(([k, c]) => `<button class="mt" style="--c:${c.c}" data-act="calcOpen" data-k="${k}"><span class="wm">${icon(c.ic)}</span><span class="tic" style="--c:${c.c}">${icon(c.ic)}</span><b>${esc(L(...c.t))}</b></button>`).join('')}</div><p class="mut sm" style="text-align:center;margin-top:14px">${esc(L('সব হিসাব আনুমানিক।', 'All figures are approximate.'))}</p>` }; } };

/* ---------- settings search ---------- */
export const setSearch = () => `<div class="card sset"><input type="search" placeholder="${esc(L('সেটিংসে খুঁজুন…', 'Search settings…'))}" data-input="setFind" autocomplete="off"></div>`;
inputs.setFind = el => { const q = el.value.trim().toLowerCase(); for (const c of document.querySelectorAll('main .card:not(.sset)')) { for (const s of c.querySelectorAll('.set')) s.style.display = !q || s.textContent.toLowerCase().includes(q) ? '' : 'none'; c.style.display = !q || [...c.querySelectorAll('.set')].some(s => s.style.display !== 'none') ? '' : 'none'; } };

/* ---------- month headings inside long date-ordered lists ---------- */
const MN = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'], ME = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** returns a function: call with an ISO date, get a heading string when the month changes ('' otherwise) */
export const monthHeads = () => { let last = ''; return iso => { const m = String(iso || '').slice(0, 7); if (!/^\d{4}-\d\d$/.test(m) || m === last) return ''; last = m; const i = Number(m.slice(5)) - 1; return `<div class="mh">${esc(L(MN[i], ME[i]))} ${esc(fmtNum(Number(m.slice(0, 4)), 0).replace(/,/g, ''))}</div>`; }; };
