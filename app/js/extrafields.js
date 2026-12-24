// Optional extra details per account kind: a ✔/✘ question that reveals more fields. Saved in account.x.
import { L, fmtNum, fmtMoney } from './i18n.js';
import { esc, todayISO } from './util.js';
import { trueCost } from './calc.js';
import { changes } from './ui.js';

const N = 'num', T = 'text';
const FIX = ['fdr', 'double', 'triple', 'lumpsum', 'nbfi'];
const DEF = {
  fix: [{ k: 'autoRenew', t: ['মেয়াদ শেষে নিজে নবায়ন হয়', 'Renews by itself at maturity'] }, { k: 'penalty', t: ['আগে ভাঙলে জরিমানা আছে', 'Early-break penalty'], s: [['pct', ['জরিমানা (%)', 'Penalty (%)'], N]] }],
  dps: [{ k: 'late', t: ['কিস্তি দেরির জরিমানা আছে', 'Late-instalment fine'], s: [['per100', ['প্রতি ১০০ টাকায় জরিমানা', 'Fine per ৳100'], N]] }],
  pf: [{ k: 'employer', t: ['নিয়োগকর্তাও জমা দেয়', 'Employer also contributes'], s: [['mine', ['আমার অংশ (%)', 'My share (%)'], N], ['theirs', ['নিয়োগকর্তার অংশ (%)', 'Employer share (%)'], N], ['org', ['নিয়োগকর্তা', 'Employer'], T]] }],
  loan: [{ k: 'kind', t: ['ঋণের ধরন', 'Loan type'], sel: [['personal', 'ব্যক্তিগত', 'Personal'], ['home', 'বাড়ি', 'Home'], ['car', 'গাড়ি', 'Car'], ['edu', 'শিক্ষা', 'Education'], ['biz', 'ব্যবসা', 'Business'], ['other', 'অন্য', 'Other']] },
    { k: 'prepay', t: ['আগে শোধে জরিমানা আছে', 'Prepayment penalty'], s: [['pct', ['জরিমানা (%)', 'Penalty (%)'], N]] },
    { k: 'upfront', t: ['শুরুতে ফি/বীমা কেটেছে', 'Up-front fee / insurance charged'], s: [['amt', ['মোট কাটা টাকা', 'Total charged (৳)'], N]] }],
  mkt: [{ k: 'div', t: ['লভ্যাংশ পাই', 'Receives dividends'], s: [['pct', ['বার্ষিক লভ্যাংশ (%)', 'Dividend (%)'], N], ['kind', ['ধরন (নগদ/বোনাস)', 'Cash / bonus'], T]] },
    { k: 'fee', t: ['ফান্ডের বার্ষিক ফি জানা আছে', 'Know the fund fee'], s: [['pct', ['বার্ষিক ফি (%)', 'Yearly fee (%)'], N]] },
    { k: 'mix', t: ['ফান্ডের ভেতরের ভাগ জানা আছে', 'Know the fund mix'], s: [['stock', ['শেয়ার (%)', 'Stocks (%)'], N], ['bond', ['বন্ড (%)', 'Bonds (%)'], N], ['cash', ['নগদ (%)', 'Cash (%)'], N]] }],
  ins: [{ k: 'grace', t: ['প্রিমিয়াম দেরির গ্রেস সময় আছে', 'Premium grace period'], s: [['days', ['গ্রেস (দিন)', 'Grace (days)'], N]] },
    { k: 'sum', t: ['বীমার অংক জানা আছে', 'Know the sum assured'], s: [['amt', ['বীমার অংক', 'Sum assured'], N], ['policy', ['পলিসি নম্বর', 'Policy no.'], T]] }],
  bond: [{ k: 'issuer', t: ['ইস্যুকারী ও বন্ডের তথ্য জানা আছে', 'Know the issuer and bond details'], s: [['name', ['ইস্যুকারী / ব্যাংক / কোম্পানি', 'Issuer'], T], ['no', ['বন্ড বা সিরিজ নম্বর', 'Bond / series no.'], T], ['rating', ['ক্রেডিট রেটিং', 'Credit rating'], T]] },
    { k: 'auc', t: ['নিলাম বা ইস্যুর তারিখ ও কাট-অফ ইল্ড জানা আছে', 'Know the auction/issue date and cut-off yield'], s: [['aucDate', ['নিলামের তারিখ', 'Auction date'], T], ['cutoff', ['কাট-অফ ইল্ড (%)', 'Cut-off yield (%)'], N]] }],
  bank: [{ k: 'fee', t: ['বার্ষিক চার্জ কাটে', 'Yearly maintenance fee'], s: [['amt', ['চার্জ (টাকা)', 'Fee (৳)'], N]] }],
};
const group = t => FIX.includes(t) ? 'fix' : ['dps', 'sip'].includes(t) ? 'dps' : t === 'pf' ? 'pf' : t === 'loan' ? 'loan' : ['share', 'mfund'].includes(t) ? 'mkt' : t === 'insurance' ? 'ins' : ['tbill', 'tbond', 'sukuk', 'cbond'].includes(t) ? 'bond' : ['savings', 'current'].includes(t) ? 'bank' : '';
const OWN = { k: 'own', t: ['যৌথ হিসাব · আমার অংশ', 'Joint account · my share'], s: [['pct', ['আমার অংশ (%)', 'My share (%)'], N]] };
const defs = t => [...(DEF[group(t)] || []), ...(t === 'loan' ? [] : [OWN])];

export function xFields(type, a) {
  const ds = defs(type); if (!ds.length) return '';
  const x = a?.x || {};
  return `<details class="card" ${Object.keys(x).length ? 'open' : ''}><summary>${esc(L('শর্ত ও খুঁটিনাটি (ঐচ্ছিক)', 'Terms & extras (optional)'))}</summary><div style="margin-top:10px">${ds.map(d => {
    if (d.sel) return `<label class="fld"><span class="lb">${esc(L(...d.t))}</span><select name="x_${d.k}">${d.sel.map(([v, b, e]) => `<option value="${v}" ${x[d.k] === v ? 'selected' : ''}>${esc(L(b, e))}</option>`).join('')}</select></label>`;
    const on = !!x[d.k], sx = (typeof x[d.k] === 'object' && x[d.k]) || {};
    return `<label class="set" style="cursor:pointer"><div><b>${esc(L(...d.t))}</b></div><input type="checkbox" name="x_${d.k}" ${on ? 'checked' : ''} ${d.s ? `data-change="xTog" data-k="${d.k}"` : ''}></label>${d.s ? `<div data-xr="${d.k}" ${on ? '' : 'hidden'}>${d.s.map(([s, t, ty]) => `<label class="fld"><span class="lb">${esc(L(...t))}</span><input name="x_${d.k}__${s}" ${ty === N ? 'inputmode="decimal"' : ''} value="${esc(sx[s] ?? '')}"></label>`).join('')}</div>` : ''}`;
  }).join('')}</div></details>`;
}
changes.xTog = el => { const b = document.querySelector(`[data-xr="${el.dataset.k}"]`); if (b) b.hidden = !el.checked; };

/** read the form → account.x (only what was ticked/filled), or null when the form has none of these fields */
export function xRead(f, type) {
  const ds = defs(type); if (!ds.length || !f?.elements) return null; const x = {};
  for (const d of ds) {
    const el = f.elements['x_' + d.k]; if (!el) continue;
    if (d.sel) { if (el.value) x[d.k] = el.value; continue; }
    if (!el.checked) continue;
    if (!d.s) { x[d.k] = true; continue; }
    const o = {}; for (const [s, , ty] of d.s) { const v = String(f.elements[`x_${d.k}__${s}`]?.value || '').trim(); if (v) o[s] = ty === N ? Number(v.replace(/,/g, '.')) || 0 : v; }
    x[d.k] = Object.keys(o).length ? o : true;
  }
  return x;
}

/** read-only list on the account page */
export function xCard(a, r) {
  const x = a?.x; if (!x) return ''; const rows = [];
  for (const d of defs(a.type)) {
    const v = x[d.k]; if (!v) continue;
    if (d.sel) { const o = d.sel.find(s => s[0] === v); rows.push([L(...d.t), o ? L(o[1], o[2]) : String(v)]); continue; }
    if (v === true) { rows.push([L(...d.t), '✔']); continue; }
    rows.push([L(...d.t), d.s.map(([s, t]) => { const lb = L(...t), pc = /\(%\)/.test(lb); return v[s] != null ? (pc ? `${lb.replace(/\s*\(%\)/, '')} ${fmtNum(v[s], 2)}%` : `${lb}: ${typeof v[s] === 'number' ? fmtNum(v[s], 2) : v[s]}`) : ''; }).filter(Boolean).join(' · ') || '✔']);
  }
  const inv = Number(a.principal) || 0, x2 = x;
  if (x2.grace?.days > 0 && r?.prog?.items) { const od = r.prog.items.filter(i => i.overdue && !i.paid).sort((p, q) => p.date.localeCompare(q.date))[0]; if (od) { const d = new Date(Date.parse(od.date) + x2.grace.days * 864e5).toISOString().slice(0, 10), left = Math.ceil((Date.parse(d) - Date.parse(todayISO())) / 864e5); rows.push([L('পলিসি বাতিলের ঝুঁকি', 'Policy may lapse'), left >= 0 ? L(`${fmtNum(left)} দিন পর (${d})`, `in ${left} day(s) (${d})`) : L('গ্রেস শেষ · এখনই প্রিমিয়াম দিন', 'Grace over · pay now')]); } }
  if (x2.late?.per100 && r?.prog?.items) { const od = r.prog.items.filter(i => i.overdue && !i.paid), fine = od.reduce((t, i) => t + i.amt * x2.late.per100 / 100, 0); if (fine > 0) rows.push([L('বকেয়া কিস্তির আনুমানিক জরিমানা', 'Estimated fine on overdue instalments'), fmtMoney(Math.round(fine * 100) / 100)]); }
  if (a.type === 'loan' && x2.upfront?.amt && r?.emi && r.prog?.items?.length) { const c = trueCost(inv, r.emi, r.prog.items.length, x2.upfront.amt); if (c != null) rows.push([L('আসল বার্ষিক খরচ (ফিসহ)', 'True yearly cost (with fees)'), fmtNum(c, 1) + '%']); }
  if (x2.fee?.pct && inv) rows.push([L('আনুমানিক বার্ষিক ফি', 'Approx. yearly fee'), fmtMoney(inv * x2.fee.pct / 100)]);
  if (x2.div?.pct && inv) rows.push([L('প্রত্যাশিত বার্ষিক লভ্যাংশ', 'Expected yearly dividend'), fmtMoney(inv * x2.div.pct / 100)]);
  const mx = x2.mix, mixBar = mx && (mx.stock || mx.bond || mx.cash) ? `<div class="pib" style="margin:8px 0">${[[mx.stock, 'var(--ac)'], [mx.bond, 'var(--warn)'], [mx.cash, 'var(--ok)']].filter(s => s[0] > 0).map(s => `<i style="flex:${s[0]};background-color:${s[1]}"></i>`).join('')}</div>` : '';
  return rows.length ? `<section class="card"><b>${esc(L('শর্ত ও খুঁটিনাটি', 'Terms & extras'))}</b>${rows.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}${mixBar}</section>` : '';
}
