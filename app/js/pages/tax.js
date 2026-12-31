// Tax year: interest, tax and duty that actually fell inside the financial year (money already paid/credited up to today).
import { stripeBar } from '../uiparts.js';
import { settings, put } from '../store.js';
import { emo } from '../faces.js';
import { fyOf } from '../calc.js';
import { fyReport } from '../ledger.js';
import { L, fmtMoney, fmtDate, fmtNum, localDigits } from '../i18n.js';
import { esc, todayISO, addDays } from '../util.js';
import { icon, acts, changes, kv, toast } from '../ui.js';
import { rows, profile, accTitle, bankBadge, bankShort } from '../data.js';
import { rerender } from '../main.js';
import { printDoc } from '../printdoc.js';
import { taxPaper } from '../paper.js';

let fy = null;
export const resetFy = () => { fy = null; };
const label = (y, sm) => localDigits(sm === 1 ? String(y) : `${y + 1}–${y + 2}`); // named by the assessment years: income year 1 Jul 2025 – 30 Jun 2026 is 2026–2027
export function html() {
  const st = settings(), sm = st.fyStartMonth || 7, today = todayISO(); if (fy === null) fy = fyOf(today, sm);
  const rep = fyReport(rows(), fy, st, today), sh = { interest: rep.done.interest, tax: rep.done.tax, excise: rep.done.excise, net: rep.done.net };
  const list = rep.list.map(x => { const done = x.events.filter(e => e.status === 'done'); if (!done.length) return ''; const s = done.reduce((o, e) => ({ i: o.i + e.interest, t: o.t + e.tax, x: o.x + e.excise }), { i: 0, t: 0, x: 0 });
    return `<div class="card flat"><div class="row" style="margin-bottom:6px">${bankBadge(x.a)}<div style="min-width:0"><b>${esc(accTitle(x.a))}</b><div class="mut sm">${esc(bankShort(x.a.bank))}</div></div></div>${kv(L('সুদ', 'Interest'), esc(fmtMoney(s.i)))}${kv(L('কর', 'Tax'), '− ' + esc(fmtMoney(s.t)))}${s.x ? kv(L('শুল্ক', 'Duty'), '− ' + esc(fmtMoney(s.x))) : ''}${s.t > 0 ? `<label class="set" style="cursor:pointer"><div><b>${esc(L('কর কাটার সার্টিফিকেট পেয়েছি', 'Got the tax-deduction certificate'))}</b></div><input type="checkbox" data-change="certTog" data-id="${esc(x.a.id)}" ${x.a.cert?.[fy] ? 'checked' : ''}></label>` : ''}</div>`; }).join('');
  const hi = Number(st.tax?.withoutTin), lo = Number(st.tax?.withTin);   // accounts without a TIN lose the difference to tax; show it so the person can act
  const noTin = hi > lo ? rep.list.filter(x => x.a.tin === false && (x.a.taxRate == null || x.a.taxRate === '')).map(x => ({ a: x.a, extra: x.events.filter(e => e.status === 'done').reduce((t, e) => t + e.interest, 0) * (hi - lo) / 100 })).filter(x => x.extra >= 1) : [];
  const tinCard = noTin.length ? `<section class="card"><b>${esc(L('TIN না থাকায় বেশি কর কাটছে', 'No TIN, so more tax is cut'))}</b><p class="mut sm" style="margin:4px 0 8px">${esc(L(`TIN থাকলে এই বছরে প্রায় ${fmtMoney(noTin.reduce((t, x) => t + x.extra, 0))} কম কাটত (${fmtNum(hi)}% এর বদলে ${fmtNum(lo)}%)।`, `With a TIN about ${fmtMoney(noTin.reduce((t, x) => t + x.extra, 0))} less would be cut this year (${lo}% instead of ${hi}%).`))}</p>${noTin.map(x => kv(accTitle(x.a), esc(fmtMoney(x.extra)))).join('')}</section>` : '';
  return { title: L('কর-বছরের হিসাব', 'Tax year'), body: `<div class="row" style="justify-content:space-between;margin-bottom:14px"><button class="ib" data-act="fyPrev" aria-label="${esc(L('আগেরটি', 'Previous'))}">${icon('back')}</button><div style="text-align:center"><div class="mut sm">${esc(sm === 1 ? L('বছর', 'Year') : L('কর বর্ষ', 'Assessment year'))}</div><b style="font-size:1.2rem">${esc(label(fy, sm))}</b><div class="mut sm">${esc(fmtDate(rep.from))} – ${esc(fmtDate(rep.to))}</div></div><button class="ib" data-act="fyNext" aria-label="${esc(L('পরেরটি', 'Next'))}">${icon('next')}</button></div>${(() => { const d = x => Date.parse(x + 'T00:00:00Z'), f = d(rep.from), t = d(rep.to), n = d(today), pc = Math.max(0, Math.min(1, (n - f) / (t - f || 1))), left = Math.max(0, Math.round((t - n) / 864e5)); return `<div class="card fyp"><div class="fyl"><span>${esc(fmtDate(rep.from))}</span><b>${esc(fmtNum(Math.round(pc * 100)))}%</b><span>${esc(fmtDate(rep.to))}</span></div>${stripeBar(pc, { done: pc >= 1 })}<small class="mut">${esc(pc >= 1 ? L('এই কর-বছর শেষ', 'This tax year has ended') : pc <= 0 ? L('এই কর-বছর এখনো শুরু হয়নি', 'This tax year has not started') : L(`কর-বছর শেষ হতে আর ${fmtNum(left)} দিন`, `${fmtNum(left)} days left in this tax year`))}</small></div>`; })()}
    <section class="card">${kv(L('সুদ পেয়েছেন', 'Interest earned'), esc(fmtMoney(sh.interest)))}${kv(L('কর কেটেছে', 'Tax deducted'), '− ' + esc(fmtMoney(sh.tax)))}${kv(L('সরকারি চার্জ (আবগারি)', 'Excise duty'), '− ' + esc(fmtMoney(sh.excise)))}${kv(L('নিট সুদ', 'Net'), esc(fmtMoney(sh.net)), 'tot')}</section>
    ${tinCard}${list || `<div class="card empty">${emo('think', 104)}<h3>${esc(L('এই বছরে কিছু নেই', 'Nothing in this year'))}</h3></div>`}
    ${list ? `<button class="btn soft block" style="margin-bottom:8px" data-act="fyCopy">${icon('copy')} ${esc(L('সারাংশ কপি করুন', 'Copy summary'))}</button><button class="btn block" style="margin-bottom:8px" data-act="fyPrint">${icon('print')} ${esc(L('ছাপুন / PDF করুন', 'Print / save as PDF'))}</button>` : ''}
    <p class="mut sm" style="text-align:center;margin-top:12px">${esc(L('শুধু আজ পর্যন্ত যে সুদ/কর/শুল্ক সত্যিই জমা বা কাটা হয়েছে তা গোনা হয়েছে।', 'Counts only what was actually paid or deducted up to today.'))}</p>` };
}
changes.certTog = el => { const a = rows().find(r => r.a.id === el.dataset.id)?.a; if (!a) return; put('accounts', { ...a, cert: { ...(a.cert || {}), [fy]: el.checked || undefined } }); };
acts.fyPrev = () => { fy--; rerender(); };
acts.fyNext = () => { fy++; rerender(); };


acts.fyCopy = async () => {
  const st = settings(), rep = fyReport(rows(), fy, st, todayISO()), sm = st.fyStartMonth || 7, d = rep.done;
  const lines = [`${profile()?.name || ''} · ${label(fy, sm)}`, `${L('সুদ', 'Interest')}: ${Math.round(d.interest)}`, `${L('কর', 'Tax')}: ${Math.round(d.tax)}`, `${L('সরকারি চার্জ (আবগারি)', 'Excise duty')}: ${Math.round(d.excise)}`, `${L('নিট', 'Net')}: ${Math.round(d.net)}`, ''];
  for (const x of rep.list) { const dn = x.events.filter(e => e.status === 'done'); if (dn.length) lines.push(`${accTitle(x.a)}${x.a.accNo ? ' (' + x.a.accNo + ')' : ''}: ${L('সুদ', 'int.')} ${Math.round(dn.reduce((o, e) => o + e.interest, 0))}, ${L('কর', 'tax')} ${Math.round(dn.reduce((o, e) => o + e.tax, 0))}`); }
  try { await navigator.clipboard.writeText(lines.join('\n')); toast(L('কপি হয়েছে ✓', 'Copied ✓')); } catch { toast(L('কপি করা গেল না', 'Could not copy')); }
};

acts.fyPrint = () => { const st = settings(), sm = st.fyStartMonth || 7; const at = y => `${y}-${String(sm).padStart(2, '0')}-01`; printDoc(taxPaper(fyReport(rows(), fy, st, todayISO()), label(fy, sm), `${fmtDate(at(fy))} – ${fmtDate(addDays(at(fy + 1), -1))}`), L('কর-বছরের তথ্য', 'Tax year')); };
