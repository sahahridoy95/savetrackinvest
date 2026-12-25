// Balance-sheet insights: risk split, what moved the money, where interest came from, a shareable year card. All computed on this phone.
import { L, fmtMoney, fmtNum, fmtDate, typeName, localDigits } from './i18n.js';
import { esc, todayISO, parseNum, normDigits, diffDays } from './util.js';
import { icon, acts, submits, toast, fld, sheet, closeSheet } from './ui.js';
import { rerender } from './main.js';
import { activeRows, rows, accTitle, bankShort, typeUI, nowOf, LIAB_TYPES, walletRows, flowEvents } from './data.js';
import { settings, saveSettings } from './store.js';
import { walletView } from './flow.js';
import { analyze, assignSanchayaRates, fyOf } from './calc.js';
import { fyReport } from './ledger.js';

const assets = () => activeRows().filter(x => !LIAB_TYPES.includes(x.a.type));
const bar = parts => { const sum = parts.reduce((q, p) => q + p.v, 0) || 1; return `<div class="sbar">${parts.filter(p => p.v > 0).map(p => `<i style="width:${(p.v / sum * 100).toFixed(2)}%;background:${p.c}"></i>`).join('')}</div>${parts.filter(p => p.v > 0).map(p => `<div class="kv"><span><i class="sq" style="background:${p.c}"></i>${esc(p.name)}</span><b>${esc(fmtMoney(p.v))} · ${esc(fmtNum(Math.round(p.v / sum * 100)))}%</b></div>`).join('')}`; };
const card = (title, body) => `<section class="card"><h3>${esc(title)}</h3>${body}</section>`;

export function riskCard(lent) {
  let safe = 0, market = 0;
  for (const x of assets()) { const v = nowOf(x).value; if (x.r.market) market += v; else safe += v; }
  if (safe + market + lent <= 0) return '';
  return card(L('ঝুঁকি-মিটার', 'Risk meter'), bar([{ v: safe, name: L('নিশ্চিত (ব্যাংক, সঞ্চয়পত্র, বন্ড)', 'Steady (bank, certificates, bonds)'), c: 'var(--ok)' }, { v: market, name: L('বাজার-দরে ওঠানামা', 'Moves with the market'), c: 'var(--warn)' }, { v: lent, name: L('মানুষের কাছে (ফেরত অনিশ্চিত)', 'With people (not guaranteed)'), c: 'var(--bad)' }]));
}

export function changeCard() {
  const today = todayISO(), prev = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, 0)).toISOString().slice(0, 10);
  const list = assets(), accs = list.map(x => x.a), st = settings(), sRates = assignSanchayaRates(accs, st), by = {};
  for (const x of list) {
    let before = 0;
    if ((x.a.start || '9999') <= prev) { try { before = nowOf({ a: x.a, r: analyze(x.a, { settings: st, today: prev, sRates, sAccs: accs }) }).value; } catch { continue; } }
    by[x.a.type] = (by[x.a.type] || 0) + nowOf(x).value - before;
  }
  const rows = Object.entries(by).filter(([, v]) => Math.abs(v) >= 1).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  if (!rows.length) return '';
  const total = rows.reduce((q, [, v]) => q + v, 0), sign = v => (v > 0 ? '+ ' : '− ') + fmtMoney(Math.abs(v));
  return card(L('গত মাস শেষের পর সম্পদ কেন বদলাল', 'What changed since last month-end'), `<div class="kv"><span>${esc(L('মোট', 'Total'))}</span><b>${esc(sign(total))}</b></div>${rows.slice(0, 5).map(([t, v]) => `<div class="kv"><span><i class="sq" style="background:${typeUI(t)[1]}"></i>${esc(typeName(t))}</span><b class="${v > 0 ? 'up' : 'dn'}">${esc(sign(v))}</b></div>`).join('')}`);
}

const yearData = () => { const st = settings(), today = todayISO(), sm = st.fyStartMonth || 7; return fyReport(rows(), fyOf(today, sm), st, today); };
/* Deposit Protection Act 2026: up to ৳2,00,000 per depositor in each bank. Finance companies join in July 2028. */
const COVER = 200000, COVERED = new Set(['fdr', 'lumpsum', 'mis', 'double', 'triple', 'dps', 'sip', 'savings', 'current']);
export function protectCard() {
  const by = {};
  for (const x of assets()) if (COVERED.has(x.a.type) && x.a.bank) by[x.a.bank] = (by[x.a.bank] || 0) + nowOf(x).value;
  const list = Object.entries(by).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]);
  if (!list.length) return '';
  return card(L('আমানত সুরক্ষা (ব্যাংকপ্রতি ২ লাখ)', 'Deposit protection (৳2 lakh per bank)'), list.map(([b, v]) => `<div class="dprow${v > COVER ? ' over' : ''}"><div class="kv"><span>${esc(bankShort(b))}</span><b>${esc(fmtMoney(v))}</b></div><div class="dpbar"><i style="width:${Math.min(100, COVER / v * 100).toFixed(1)}%"></i></div>${v > COVER ? `<small>${esc(L('সুরক্ষার বাইরে ', 'Not covered: '))}${esc(fmtMoney(v - COVER))}</small>` : ''}</div>`).join('') + `<p class="mut sm">${esc(L('আনুমানিক হিসাব। ফাইন্যান্স কোম্পানির (NBFI) আমানত জুলাই ২০২৮ থেকে সুরক্ষায় আসবে।', 'An estimate. Finance company (NBFI) deposits come under protection from July 2028.'))}</p>`);
}
/* months of spending the bank balances could cover, from a figure the user types */
const cashNow = () => activeRows().filter(x => ['savings', 'current', 'mfs'].includes(x.a.type)).reduce((t, x) => t + Math.max(0, nowOf(x).value), 0);
export function emergencyCard() {
  const cash = cashNow(), exp = Number(settings().monthSpend) || 0; if (!(cash > 0)) return '';
  const m = exp > 0 ? cash / exp : 0;
  return card(L('জরুরি তহবিল', 'Emergency fund'), (exp > 0 ? `<div class="kv tot"><span>${esc(L('ব্যাংকের টাকায় চলবে', 'Bank cash would last'))}</span><b>${esc(fmtNum(Math.round(m * 10) / 10))} ${esc(L('মাস', 'months'))}</b></div><div class="dpbar"><i style="width:${Math.min(100, m / 6 * 100).toFixed(1)}%"></i></div><p class="mut sm">${esc(L('দাগ পুরো হলে ৬ মাস। মাসের খরচ ', 'A full bar is 6 months. Monthly spending '))}${esc(fmtMoney(exp))}</p>` : `<p class="mut sm">${esc(L('মাসে কত খরচ হয় লিখলে দেখাবে কয় মাস চলবে।', 'Enter your monthly spending to see how many months you are covered.'))}</p>`) + `<button class="btn soft xs" style="margin-top:10px" data-act="spendSet">${esc(L('মাসের খরচ লিখুন', 'Set monthly spending'))}</button>`);
}
acts.spendSet = () => sheet(`<form data-submit="spendSave"><h3>${esc(L('মাসের খরচ', 'Monthly spending'))}</h3>${fld(L('মোটামুটি কত (৳)', 'Roughly how much (৳)'), `<input name="v" inputmode="decimal" value="${esc(settings().monthSpend || '')}">`)}<button class="btn block" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></form>`);
submits.spendSave = f => { const v = parseNum(normDigits(String(f.v.value || ''))); if (!(v > 0)) return toast(L('টাকার অঙ্ক দিন', 'Enter the amount')); saveSettings({ monthSpend: v }); closeSheet(); rerender(); };
/* money in and out of bank / mobile accounts, last 6 months, from the recorded transactions */
export function flowCard() {
  const t = todayISO(), ms = [];
  for (let k = 5; k >= 0; k--) ms.push(new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1 - k, 1)).toISOString().slice(0, 7));
  const by = Object.fromEntries(ms.map(m => [m, { in: 0, out: 0 }]));
  for (const x of rows()) if (['savings', 'current', 'mfs'].includes(x.a.type)) for (const q of x.a.tx || []) { const b = by[String(q.d).slice(0, 7)]; if (b) b[q.amt >= 0 ? 'in' : 'out'] += Math.abs(Number(q.amt) || 0); }
  const mx = Math.max(...ms.flatMap(m => [by[m].in, by[m].out])); if (!(mx > 0)) return '';
  const h = v => v > 0 ? Math.max(3, Math.round(v / mx * 70)) : 0;
  return card(L('মাসে জমা আর তোলা', 'In and out by month'), `<div class="iobars">${ms.map(m => `<div><span><i class="in" style="height:${h(by[m].in)}px"></i><i class="out" style="height:${h(by[m].out)}px"></i></span><small>${esc(fmtDate(m + '-01').replace(/^\S+\s|,?\s*\S+$/g, ''))}</small></div>`).join('')}</div>` + ms.slice().reverse().filter(m => by[m].in || by[m].out).slice(0, 3).map(m => `<div class="kv"><span>${esc(fmtDate(m + '-01').replace(/^\S+\s/, ''))}</span><b><span class="io-in">+${esc(fmtMoney(by[m].in))}</span> · <span class="io-out">−${esc(fmtMoney(by[m].out))}</span></b></div>`).join(''));
}
/* picture of the next 30 days: what comes into each linked account and what leaves it */
export function flowMap() {
  const t = todayISO(), ev = flowEvents();
  const chips = (list, cls) => { const g = new Map(); for (const e of list) { const x = g.get(e.name) || { name: e.name, amt: 0, n: 0, date: e.date, due: false }; x.amt += Math.abs(e.amt); x.n++; if (e.isPending) x.due = true; g.set(e.name, x); }
    return `<div class="fm-row">${[...g.values()].map(x => `<span class="fm-chip ${cls}"><b>${esc(fmtMoney(x.amt))}</b><small>${esc(x.name || '')} · ${esc(x.n > 1 ? L(`${fmtNum(x.n)} বার`, `${x.n} times`) : fmtDate(x.date))}${x.due ? ' · ' + esc(L('বাকি', 'due')) : ''}</small></span>`).join('')}</div>`; };
  const blocks = walletRows().map(w => {
    const f = walletView(w.a, ev.get(w.a.id), t, 30).forecast; if (!f.length) return '';
    const inn = f.filter(e => e.amt > 0), out = f.filter(e => e.amt < 0), arrow = '<div class="fm-ar" aria-hidden="true">↓</div>';
    return `<div class="fm">${inn.length ? chips(inn, 'in') + arrow : ''}<div class="fm-acc"><b>${esc([accTitle(w.a), bankShort(w.a.bank)].filter(Boolean).join(' · '))}</b><small>${esc(L('৩০ দিন পরে ', 'In 30 days '))}${esc(fmtMoney(f[f.length - 1].run))}</small></div>${out.length ? arrow + chips(out, 'out') : ''}</div>`;
  }).join('');
  return blocks && card(L('টাকার চলাচল · সামনের ৩০ দিন', 'Money flow · next 30 days'), blocks);
}
/* bank balances not checked against the bank in the last 30 days */
export function reconCard() {
  const t = todayISO(), old = activeRows().filter(x => ['savings', 'current', 'mfs'].includes(x.a.type) && (!x.a.reconAt || diffDays(x.a.reconAt, t) > 30));
  if (!old.length) return '';
  return card(L('ব্যাংকের সাথে মিলিয়ে নিন', 'Check against your bank'), old.map(x => `<div class="kv"><span>${esc([accTitle(x.a), bankShort(x.a.bank)].filter(Boolean).join(' · '))}<br><b>${esc(fmtMoney(nowOf(x).value))}</b></span><button class="btn xs soft" data-act="reconNow" data-id="${esc(x.a.id)}">${icon('check')} ${esc(L('মিলেছে', 'Matches'))}</button></div>`).join(''));
}
export function rankCard() {
  const list = assets().filter(x => !x.r.market && !x.r.matured && x.r.rate > 0).map(x => ({ x, v: x.r.rate * (1 - (x.r.taxRate || 0) / 100) })).sort((a, b) => b.v - a.v);
  if (list.length < 2) return '';
  return card(L('কোন হিসাব বেশি দিচ্ছে (কর বাদে বার্ষিক হার)', 'Which pays most (yearly rate after tax)'), list.slice(0, 5).map(({ x, v }, i) => `<button class="rank" data-act="go" data-to="a/${esc(x.a.id)}"><i>${esc(fmtNum(i + 1))}</i><span>${esc([accTitle(x.a), bankShort(x.a.bank)].filter(Boolean).join(' · '))}</span><b>${esc(fmtNum(Math.round(v * 100) / 100))}%</b></button>`).join(''));
}
export function dividendCard() {
  const by = {};
  for (const x of rows()) for (const d of x.a.divs || []) if (d.d && d.mode !== 'cip') by[d.d.slice(0, 7)] = (by[d.d.slice(0, 7)] || 0) + (Number(d.amt) || 0) - (Number(d.tax) || 0);
  const keys = Object.keys(by).sort().reverse().slice(0, 12);
  if (!keys.length) return '';
  const mx = Math.max(...keys.map(k => by[k]), 1);
  return card(L('লভ্যাংশ-পঞ্জি (নিট)', 'Dividend calendar (net)'), keys.map(k => `<div class="dvr"><span>${esc(fmtDate(k + '-01').replace(/^\S+\s/, ''))}</span><i><u style="width:${Math.max(4, Math.round(by[k] / mx * 100))}%"></u></i><b>${esc(fmtMoney(by[k]))}</b></div>`).join(''));
}
export function interestCard() {
  const rep = yearData(), by = {};
  for (const l of rep.list || []) { const v = l.events.filter(e => e.status === 'done').reduce((q, e) => q + (e.interest || 0), 0); if (v > 0) by[l.a.type] = (by[l.a.type] || 0) + v; }
  const parts = Object.entries(by).map(([t, v]) => ({ v, name: typeName(t), c: typeUI(t)[1] })).sort((a, b) => b.v - a.v);
  if (!parts.length) return '';
  return card(L('এই কর-বছরে সুদ কোথা থেকে এল', 'Interest this tax year, by source'), bar(parts) + `<div class="kv"><span>${esc(L('কাটা কর ও শুল্ক', 'Tax and duty deducted'))}</span><b>${esc(fmtMoney(rep.done.tax + rep.done.excise))}</b></div><div class="kv"><span>${esc(L('হাতে থাকল', 'Kept'))}</span><b>${esc(fmtMoney(rep.done.net))}</b></div>`);
}

export const yearBtn = () => `<div class="ybtns"><button class="btn soft" data-act="yearCard" data-hide="0">${icon('share')} ${esc(L('আমার বছর (ছবি)', 'My year (image)'))}</button><button class="btn soft" data-act="yearCard" data-hide="1">${icon('eyeoff')} ${esc(L('অঙ্ক ছাড়া', 'Without amounts'))}</button></div>`;

acts.yearCard = el => {
  const hide = el.dataset.hide === '1', rep = yearData(), list = assets(), worth = list.reduce((q, x) => q + nowOf(x).value, 0);
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const g = c.getContext('2d');
  const css = getComputedStyle(document.documentElement), col = n => css.getPropertyValue(n).trim();
  const gr = g.createLinearGradient(0, 0, 1080, 1350); gr.addColorStop(0, col('--hero1') || '#14315c'); gr.addColorStop(1, col('--hero2') || '#0b1f3f'); g.fillStyle = gr; g.fillRect(0, 0, 1080, 1350);
  const txt = (s, y, size, weight = 700, alpha = 1) => { g.globalAlpha = alpha; g.fillStyle = '#fff'; g.font = `${weight} ${size}px system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(s, 540, y, 960); g.globalAlpha = 1; };
  const money = v => hide ? '৳ ••••' : fmtMoney(v);
  txt(L('আমার বছর', 'My year'), 170, 84); txt(localDigits(todayISO().slice(0, 4)), 245, 48, 500, .8);
  [[L('আজকের মোট সম্পদ', 'Assets today'), money(worth)], [L('এই কর-বছরে সুদ পেলাম', 'Interest earned this tax year'), money(rep.done.interest)], [L('চালু হিসাব', 'Open accounts'), fmtNum(list.length)]].forEach(([k, v], i) => { const y = 420 + i * 270; txt(k, y, 42, 500, .8); txt(v, y + 100, 92, 800); });
  txt('Save, Track, & Invest', 1280, 36, 600, .7);
  c.toBlob(async b => {
    if (!b) return toast(L('ছবি বানানো গেল না', 'Could not create the image'));
    const file = new File([b], 'my-year.png', { type: 'image/png' });
    try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'my-year.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
};
