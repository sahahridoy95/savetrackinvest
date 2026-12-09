// New home cards (health score, starter checklist, maturity timeline, "same money in FDR"), slide-to-confirm,
// "hisab-er kagoj" paper tape, calculator page, settings search.
import { L, fmtMoney, fmtShort, fmtNum, fmtDate } from './i18n.js';
import { esc, todayISO } from './util.js';
import { acts, inputs, submits, icon, sheet, closeSheet, toast } from './ui.js';
import { fundRows, accTitle, activeRows, totals, nowOf, find, completeness, profile, alerts, accRows, loanRows, flowEvents } from './data.js';
import { settings, saveSettings } from './store.js';
import { dev } from './device.js';
import { backupAge } from './autobak.js';
import { nomList } from './noms.js';
import { secHead } from './kit.js';
import { rerender } from './main.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LOAN = a => a.type === 'loan';

/* ---------- starter checklist ---------- */
export function starterCard() {
  if (dev.get().starterHide) return '';
  const list = activeRows(), p = profile(), bk = backupAge();
  const steps = [[L('প্রথম হিসাব যোগ', 'Add first account'), list.length > 0, 'add'], [L('ব্যাকআপ চালু', 'Take a backup'), bk !== null, 'backup'], [L('একজন নমিনি যোগ', 'Add a nominee'), list.some(x => nomList(x.a).length), 'accounts'], [L('জন্মতারিখ দেওয়া', 'Add your birthday'), !!p?.dob, 'profiles'], [L('সব হিসাবের তথ্য সম্পূর্ণ', 'Complete all records'), list.length > 0 && list.every(x => completeness(x.a).pct >= 70), 'assets']];
  const n = steps.filter(s => s[1]).length; if (n === steps.length) return '';
  return `<div class="card ck"><div class="ckh"><b>${esc(L('শুরুর পাঁচ কাজ', 'Getting started'))}</b><span class="mut sm">${esc(fmtNum(n, 0))}/${esc(fmtNum(steps.length, 0))}</span><button class="x" data-act="starterHide" aria-label="x">${icon('x')}</button></div><div class="ckp"><i style="width:${n / steps.length * 100}%"></i></div>${steps.map(s => `<button class="cki ${s[1] ? 'ok' : ''}" data-act="go" data-to="${s[2]}"><em>${s[1] ? '✓' : ''}</em><span>${esc(s[0])}</span></button>`).join('')}</div>`;
}
acts.starterHide = () => { dev.set({ starterHide: 1 }); rerender(); };

/* ---------- slide to confirm ---------- */
export const slider = (act, data = '') => `<div class="slide" data-slide="${esc(act)}" ${data}><i>›</i><span>${esc(L('টেনে নিশ্চিত করুন', 'Slide to confirm'))}</span></div>`;
let sl = null;
addEventListener('pointerdown', e => { const k = e.target.closest?.('.slide > i'); if (!k) return; const b = k.parentElement; sl = { b, k, x0: e.clientX, max: b.clientWidth - k.clientWidth - 8 }; try { k.setPointerCapture(e.pointerId); } catch { /* ignore */ } });
addEventListener('pointermove', e => { if (!sl) return; const d = clamp(e.clientX - sl.x0, 0, sl.max); sl.k.style.transform = `translateX(${d}px)`; sl.d = d; });
const endSlide = () => { if (!sl) return; const { b, k, max, d = 0 } = sl; sl = null; if (d >= max * 0.85) { b.classList.add('done'); const f = acts[b.dataset.slide]; if (f) f(b); } else { k.style.transition = 'transform .2s'; k.style.transform = ''; setTimeout(() => { k.style.transition = ''; }, 220); } };
addEventListener('pointerup', endSlide); addEventListener('pointercancel', endSlide);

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

/* ---------- receipt shown right after a payment is confirmed ---------- */
export function receipt(e, from) {
  const l = (a, b, c = '') => `<div class="rcl ${c}"><span>${esc(a)}</span><span>${esc(b)}</span></div>`;
  sheet(`<div style="text-align:center"><div class="tic" style="--c:#2ec4a0;width:56px;height:56px;margin:0 auto 8px">${icon('check')}</div><h3>${esc(L('নিশ্চিত হয়েছে', 'Confirmed'))}</h3></div><div class="tape">${l(L('বিষয়', 'For'), e.name || '')}${from ? l(L('হিসাব', 'Account'), from) : ''}${l(L('তারিখ', 'Date'), fmtDate(e.date || todayISO()))}${l(L('অঙ্ক', 'Amount'), fmtMoney(Math.abs(e.amt)), 't')}</div><button class="btn soft block" style="margin-top:10px" data-act="flUndo">${esc(L('ভুল হয়েছে — ফিরিয়ে নিন', 'Mistake — undo'))}</button>`);
}

/* ---------- safe to spend: cash at hand minus what leaves in the next 30 days ---------- */
export function safeSpend(hand) {
  const t = todayISO(), to = new Date(Date.parse(t) + 30 * 864e5).toISOString().slice(0, 10); let out = 0;
  try { for (const list of flowEvents().values()) for (const e of list) if (e.amt < 0 && e.date >= t && e.date <= to) out += -e.amt; } catch { /* ignore */ }
  return { out, safe: Math.max(0, hand - out) };
}

/* ---------- shares & funds: heat-map of holdings, dividend calendar ---------- */
const MKT = ['share', 'mfund'];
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

/* ---------- "check these": entries that look wrong (stale price, future date, buy without units, double SIP in a month) ---------- */
export function anomalies() {
  const today = todayISO(), out = [], days = d => Math.round((Date.parse(today) - Date.parse(d)) / 864e5);
  for (const x of fundRows()) {
    const a = x.a, lots = a.lots || [], t = accTitle(a), add = (bn, en) => out.push({ id: a.id, t: `${t} — ${L(bn, en)}` });
    if (a.priceDate && days(a.priceDate) > 20 && lots.length) add(`দাম ${fmtNum(days(a.priceDate))} দিন আগের`, `price is ${fmtNum(days(a.priceDate))} days old`);
    if (lots.some(l => l.d > today)) add('ভবিষ্যতের তারিখে কেনা/বেচা আছে', 'has an entry dated in the future');
    if (lots.some(l => !l.sell && Number(l.amt) > 0 && !(Number(l.units) > 0) && !(Number(l.price) > 0)) && !(Number(a.unitsOver) > 0)) add('কেনার ইউনিট লেখা নেই', 'a purchase has no units');
    const ym = {}; for (const l of lots) if (!l.sell && l.d) { const k = String(l.d).slice(0, 7); ym[k] = (ym[k] || 0) + 1; }
    if (Object.values(ym).some(n => n > 1) && Number(a.sipAmt) > 0) add('একই মাসে দুইবার কেনা (SIP দুবার?)', 'two buys in one month (SIP twice?)');
  }
  return out;
}
export const anomalyCard = () => { const l = anomalies(); if (!l.length) return ''; return `<div class="card"><div class="row" style="gap:8px"><b>${esc(L('একটু দেখে নিন', 'Please check these'))}</b><span class="badge warn">${esc(fmtNum(l.length))}</span></div>${l.slice(0, 4).map(i => `<button class="set" style="width:100%;border:0;background:none;cursor:pointer;color:inherit;text-align:left" data-act="go" data-to="a/${esc(i.id)}"><span>${esc(i.t)}</span>${icon('next')}</button>`).join('')}${l.length > 4 ? `<small class="mut">${esc(L(`আরও ${fmtNum(l.length - 4)}টি`, `${fmtNum(l.length - 4)} more`))}</small>` : ''}</div>`; };
