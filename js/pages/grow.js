// Compound-growth calculator — an example only (it is not tied to any of your accounts and nothing is saved).
import { L, fmtMoney, fmtNum } from '../i18n.js';
import { esc, parseNum, normDigits } from '../util.js';
import { inputs, fld } from '../ui.js';

const n$ = v => { const x = parseNum(normDigits(String(v ?? ''))); return Number.isFinite(x) ? x : 0; };
const calc = (p0, pm, rate, years) => { const m = Math.max(1, Math.round(years * 12)), r = rate / 100 / 12; let v = p0, put = p0; const pts = []; for (let i = 1; i <= m; i++) { v = v * (1 + r) + pm; put += pm; if (i % 12 === 0) pts.push([i / 12, v, put]); } return { v, put, pts }; };
const out = (p0, pm, rate, years) => {
  const c = calc(p0, pm, rate, years); if (!(c.v > 0)) return '';
  return `<div class="kv"><span>${esc(L('আপনি জমা দেবেন', 'You put in'))}</span><b>${esc(fmtMoney(Math.round(c.put)))}</b></div><div class="kv"><span>${esc(L('সুদ থেকে আসবে', 'Growth earned'))}</span><b style="color:var(--ok)">${esc(fmtMoney(Math.round(c.v - c.put)))}</b></div><div class="kv" style="border-top:1px solid var(--line);margin-top:6px;padding-top:6px"><span><b>${esc(L('শেষে মোট', 'Final amount'))}</b></span><b>${esc(fmtMoney(Math.round(c.v)))}</b></div>
  <div style="display:grid;gap:5px;margin-top:10px">${c.pts.filter((_, i, a) => a.length <= 10 || i % Math.ceil(a.length / 10) === 0 || i === a.length - 1).map(([y, v, put]) => `<div style="display:flex;align-items:center;gap:8px;font-size:.8rem"><span style="width:46px">${esc(fmtNum(y, 0))} ${esc(L('বছর', 'yr'))}</span><span style="flex:1;height:10px;border-radius:6px;background:var(--line);overflow:hidden"><i style="display:block;height:100%;width:${Math.max(3, put / c.v * 100)}%;background:linear-gradient(90deg,#5b7cff,#2ec4a0);position:relative"></i></span><b>${esc(fmtMoney(Math.round(v)))}</b></div>`).join('')}</div>`;
};
export const Grow = { html() {
  return { title: L('চক্রবৃদ্ধি ক্যালকুলেটর', 'Compound growth'), body: `<div class="card"><p class="mut sm" style="margin:0 0 10px">${esc(L('শুধু উদাহরণ — আপনার কোনো হিসাবের সাথে যুক্ত নয়, কিছু সংরক্ষিতও হয় না।', 'Example only — not linked to your accounts and nothing is saved.'))}</p>
    <form id="growF">${fld(L('শুরুতে (৳)', 'Start with (৳)'), '<input name="p0" inputmode="decimal" value="100000" data-input="growRun">')}${fld(L('প্রতি মাসে যোগ (৳)', 'Add every month (৳)'), '<input name="pm" inputmode="decimal" value="5000" data-input="growRun">')}<div class="row2">${fld(L('বার্ষিক সুদ %', 'Yearly rate %'), '<input name="rate" inputmode="decimal" value="9" data-input="growRun">')}${fld(L('কত বছর', 'Years'), '<input name="yrs" inputmode="decimal" value="10" data-input="growRun">')}</div></form></div>
    <div class="card" id="growOut">${out(100000, 5000, 9, 10)}</div>` };
} };
inputs.growRun = el => { const f = el.closest('form'), o = document.getElementById('growOut'); if (o) o.innerHTML = out(n$(f.p0.value), n$(f.pm.value), Math.min(60, n$(f.rate.value)), Math.min(60, n$(f.yrs.value))); };
