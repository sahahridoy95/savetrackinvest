// Chart pages: every graph opens on its own page, where it can be tapped / dragged. The Home screen only shows quiet summary cards.
import { L, fmtMoney, fmtShort, fmtNum, fmtDate, typeName } from '../i18n.js';
import { esc } from '../util.js';
import { icon, acts, $, $$ } from '../ui.js';
import { activeRows, totals, history, accTitle } from '../data.js';
import { donut } from './home.js';
import { inflow, MN } from './homex.js';
import { rerender } from '../main.js';

let months = 12, sel = null, selT = null;
const tabs = (cur, list) => `<div class="seg" style="margin-bottom:12px">${list.map(([k, t]) => `<button data-act="chTab" data-k="${k}" class="${String(cur) === String(k) ? 'on' : ''}">${esc(t)}</button>`).join('')}</div>`;

/* ----- wealth over time: drag a finger along the line ----- */
function wealth() {
  const pts = history(months), W = 320, H = 150, pad = 8, vs = pts.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1;
  const xy = pts.map((p, i) => [pad + i * (W - 2 * pad) / Math.max(1, pts.length - 1), H - 14 - (p.v - lo) / span * (H - 34)]);
  const d = xy.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ');
  const a = pts[0].v, b = pts[pts.length - 1].v, diff = b - a;
  return { title: L('সম্পদের গতি', 'Wealth over time'), body: `${tabs(months, [[12, L('১ বছর', '1 year')], [24, L('২ বছর', '2 years')], [36, L('৩ বছর', '3 years')]])}
  <div class="card"><div class="chv"><b id="cvV">${esc(fmtMoney(Math.round(b)))}</b><small id="cvD">${esc(L('আজ', 'Today'))}</small></div>
  <svg class="bigspark" id="bigspark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" data-pts='${esc(JSON.stringify(pts.map((p, i) => [p.d, Math.round(p.v), xy[i][0], xy[i][1]])))}'><path class="fill" d="${d} L${xy[xy.length - 1][0]},${H} L${xy[0][0]},${H}Z"/><line id="cvX" x1="0" x2="0" y1="0" y2="${H}" opacity="0"/><path class="ln" d="${d}"/><circle id="cvO" cx="${xy[xy.length - 1][0]}" cy="${xy[xy.length - 1][1]}" r="5"/></svg>
  <p class="mut sm" style="text-align:center;margin:8px 0 0">${esc(L('আঙুল টেনে যেকোনো মাসের মান দেখুন', 'Drag along the line to see any month'))}</p></div>
  <div class="card"><div class="set"><div><b>${esc(L('এই সময়ে পরিবর্তন', 'Change in this period'))}</b></div><b style="color:${diff >= 0 ? 'var(--ok)' : 'var(--bad)'}">${diff >= 0 ? '+' : '−'}${esc(fmtMoney(Math.round(Math.abs(diff))))}</b></div></div>`,
  after: root => { const sv = root.querySelector('#bigspark'); if (!sv) return; const P = JSON.parse(sv.dataset.pts);
    const mv = e => { const r = sv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 320; let k = 0, best = 1e9; P.forEach((p, i) => { const dd = Math.abs(p[2] - x); if (dd < best) { best = dd; k = i; } });
      const c = sv.querySelector('#cvX'); c.setAttribute('x1', P[k][2]); c.setAttribute('x2', P[k][2]); c.style.opacity = 1; const o = sv.querySelector('#cvO'); o.setAttribute('cx', P[k][2]); o.setAttribute('cy', P[k][3]);
      $('#cvV').textContent = fmtMoney(P[k][1]); $('#cvD').textContent = fmtDate(P[k][0]); };
    sv.addEventListener('pointerdown', mv); sv.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') mv(e); }); } };
}

/* ----- money coming: tap a month ----- */
function inflowPage() {
  const o = inflow(), mx = Math.max(1, ...o.map(x => x.v)), tot = o.reduce((s, x) => s + x.v, 0);
  if (!sel || !o.some(x => x.k === sel)) sel = (o.find(x => x.v > 0) || o[0]).k;
  const cur = o.find(x => x.k === sel), m = Number(sel.slice(5)) - 1;
  return { title: L('সামনে টাকা আসবে', 'Money coming'), body: `<div class="card"><div class="chv"><b>${esc(fmtMoney(Math.round(tot)))}</b><small>${esc(L('আগামী ১২ মাসে মোট', 'Total over the next 12 months'))}</small></div>
  <div class="mb2">${o.map(s => `<button class="${s.k === sel ? 'sel' : ''}" data-act="ifTap2" data-k="${s.k}" aria-label="${esc(s.k)}"><i style="height:${s.v > 0 ? Math.max(10, Math.round(Math.sqrt(s.v / mx) * 100)) : 3}%" class="${s.v > 0 ? 'on' : ''}"></i><span>${s.k === sel || o.indexOf(s) % 2 === 0 ? esc(L(MN[s.m][0], MN[s.m][1])) : '·'}</span></button>`).join('')}</div></div>
  <div class="card"><div class="chv"><b>${esc(L(MN[m][0], MN[m][1]))}</b><small>${esc(cur.v > 0 ? fmtMoney(Math.round(cur.v)) : L('এই মাসে কিছু আসবে না', 'Nothing arrives'))}</small></div>
  ${cur.items.map(i => `<div class="ifr"><span>${esc(accTitle(i.x.a))} <small>${esc(fmtDate(i.d))} · ${esc(i.kind === 'interest' ? L('সুদ', 'interest') : L('আসল ফেরত', 'principal back'))}</small></span><b>${esc(fmtMoney(Math.round(i.amt)))}</b></div>`).join('')}</div>` };
}
acts.ifTap2 = el => { sel = el.dataset.k; rerender(); };

/* ----- where it sits: tap a slice ----- */
function alloc() {
  const t = totals(activeRows()), items = Object.entries(t.byType).sort((a, b) => b[1].value - a[1].value);
  if (!selT || !t.byType[selT]) selT = items[0]?.[0] || null;
  const tot = t.value || 1;
  return { title: L('কোথায় রাখা আছে', 'Where it sits'), body: donut(t, true) + `<div class="card">${items.map(([k, v]) => `<button class="arow ${k === selT ? 'sel' : ''}" data-act="homeType" data-t="${esc(k)}"><span>${esc(typeName(k))}</span><span class="bar"><i style="width:${Math.max(2, Math.round(v.value / tot * 100))}%"></i></span><b>${esc(fmtNum(Math.round(v.value / tot * 100)))}%</b></button>`).join('')}</div>`,
    after: () => { if (selT) acts.homeType({ dataset: { t: selT } }); } };
}

acts.chTab = el => { months = Number(el.dataset.k); rerender(); };
export function html(id) { return id === 'inflow' ? inflowPage() : id === 'alloc' ? alloc() : wealth(); }
