// Chart pages: every graph opens on its own page, where it can be tapped / dragged. The Home screen only shows quiet summary cards.
import { L, fmtMoney, fmtShort, fmtNum, fmtDate, typeName } from '../i18n.js';
import { esc, todayISO } from '../util.js';
import { icon, acts, $ } from '../ui.js';
import { activeRows, totals, history, accTitle, alerts, typeUI } from '../data.js';
import { donut } from './home.js';
import { liabParts } from './hub.js';
import { inflow } from './homex.js';
import { rerender } from '../main.js';

const FULL = [['জানুয়ারি', 'January'], ['ফেব্রুয়ারি', 'February'], ['মার্চ', 'March'], ['এপ্রিল', 'April'], ['মে', 'May'], ['জুন', 'June'], ['জুলাই', 'July'], ['আগস্ট', 'August'], ['সেপ্টেম্বর', 'September'], ['অক্টোবর', 'October'], ['নভেম্বর', 'November'], ['ডিসেম্বর', 'December']];
const SHORT = [['জানু', 'Jan'], ['ফেব্রু', 'Feb'], ['মার্চ', 'Mar'], ['এপ্রিল', 'Apr'], ['মে', 'May'], ['জুন', 'Jun'], ['জুলাই', 'Jul'], ['আগস্ট', 'Aug'], ['সেপ্টে', 'Sep'], ['অক্টো', 'Oct'], ['নভে', 'Nov'], ['ডিসে', 'Dec']];
let months = 12, sel = null, selT = null;
const tabs = (cur, list) => `<div class="seg" style="margin-bottom:12px">${list.map(([k, t]) => `<button data-act="chTab" data-k="${k}" class="${String(cur) === String(k) ? 'on' : ''}">${esc(t)}</button>`).join('')}</div>`;

/* ----- today / tomorrow / day after: sits under the wealth line, where the card had empty room ----- */
function soonBand() {
  const t = todayISO(), list = alerts(), names = [L('আজ', 'Today'), L('কাল', 'Tomorrow'), L('পরশু', 'Day after')];
  return `<div class="sec" style="margin:14px 0 6px"><h3>${esc(L('কাছাকাছি করণীয়', 'Coming up'))}</h3></div><div class="soon">${[0, 1, 2].map(n => {
    const its = list.filter(i => i.days === n);
    return `<div class="sn ${its.length ? 'has' : ''}"><small>${esc(names[n])}</small><b>${its.length ? esc(fmtNum(its.length)) : '—'}</b><span>${its.length ? esc(its.slice(0, 2).map(i => accTitle(i.a)).join(', ')) : esc([L('আজ কিছু নেই', 'Nothing today'), L('কাল কাজ নেই', 'Nothing tomorrow'), L('পরশু কাজ নেই', 'Nothing that day')][n])}</span></div>`;
  }).join('')}</div>`;
}

/* ----- wealth over time: drag a finger along the line ----- */
function wealth() {
  const pts = history(months), W = 320, H = 150, pad = 8, vs = pts.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1;
  const xy = pts.map((p, i) => [pad + i * (W - 2 * pad) / Math.max(1, pts.length - 1), H - 14 - (p.v - lo) / span * (H - 34)]);
  let d = `M${xy[0][0].toFixed(1)},${xy[0][1].toFixed(1)}`;
  for (let i = 1; i < xy.length; i++) { const [x0, y0] = xy[i - 1], [x1, y1] = xy[i], cx = (x0 + x1) / 2; d += ` C${cx.toFixed(1)},${y0.toFixed(1)} ${cx.toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`; }
  const last = xy[xy.length - 1], first = xy[0];
  const a = pts[0].v, b = pts[pts.length - 1].v, diff = b - a, pc = a > 0 ? diff / a * 100 : 0;
  const mark = xy.filter((_, i) => i % Math.max(1, Math.round(pts.length / 12)) === 0).map(q => `<circle class="mk" cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="2.6"/>`).join('');
  return { title: L('সম্পদের গতি', 'Wealth over time'), body: `${tabs(months, [[12, L('১ বছর', '1 year')], [24, L('২ বছর', '2 years')], [36, L('৩ বছর', '3 years')]])}
  <div class="card cwealth"><div class="chv"><b id="cvV">${esc(fmtMoney(Math.round(b)))}</b><small id="cvD">${esc(L('আজ', 'Today'))}</small></div>
  <svg class="bigspark" id="bigspark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" data-pts='${esc(JSON.stringify(pts.map((p, i) => [p.d, Math.round(p.v), xy[i][0], xy[i][1]])))}'><defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--ac)" stop-opacity=".38"/><stop offset="1" stop-color="var(--ac)" stop-opacity="0"/></linearGradient></defs><path class="fill" d="${d} L${last[0]},${H} L${first[0]},${H}Z" style="fill:url(#wg);opacity:1"/><line id="cvX" x1="0" x2="0" y1="0" y2="${H}" opacity="0"/><path class="ln" d="${d}"/>${mark}<circle id="cvO" cx="${last[0]}" cy="${last[1]}" r="5"/></svg>
  <div class="tcrow"><span class="mut sm">${esc(L('আঙুল টেনে যেকোনো মাসের মান দেখুন', 'Drag along the line to see any month'))}</span></div>
  <div class="chg ${diff >= 0 ? 'up' : 'dn'}"><span>${esc(L('এই সময়ে পরিবর্তন', 'Change in this period'))}</span><b>${diff >= 0 ? '+' : '−'}${esc(fmtMoney(Math.round(Math.abs(diff))))}${a > 0 ? ` · ${esc(fmtNum(Math.abs(pc).toFixed(0)))}%` : ''}</b></div>
  ${soonBand()}</div>${(() => { const lb = liabParts(); return lb.total ? netCard(b, lb.total) : ''; })()}`,
  after: root => { const sv = root.querySelector('#bigspark'); if (!sv) return; const P = JSON.parse(sv.dataset.pts);
    const mv = e => { const r = sv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 320; let k = 0, best = 1e9; P.forEach((p, i) => { const dd = Math.abs(p[2] - x); if (dd < best) { best = dd; k = i; } });
      const c = sv.querySelector('#cvX'); c.setAttribute('x1', P[k][2]); c.setAttribute('x2', P[k][2]); c.style.opacity = 1; const o = sv.querySelector('#cvO'); o.setAttribute('cx', P[k][2]); o.setAttribute('cy', P[k][3]);
      $('#cvV').textContent = fmtMoney(P[k][1]); $('#cvD').textContent = fmtDate(P[k][0]); };
    sv.addEventListener('pointerdown', mv); sv.addEventListener('pointermove', mv); sv.addEventListener('click', mv); sv.style.touchAction = 'pan-y'; } };
}

/* ----- money coming: bars split into interest / principal, tap a month ----- */
function inflowPage() {
  const o = inflow(), mx = Math.max(1, ...o.map(x => x.v)), tot = o.reduce((s, x) => s + x.v, 0);
  const part = (s, kind) => s.items.filter(i => i.kind === kind).reduce((q, i) => q + i.amt, 0);
  if (!sel || !o.some(x => x.k === sel)) sel = (o.find(x => x.v > 0) || o[0]).k;
  const cur = o.find(x => x.k === sel), m = Number(sel.slice(5)) - 1, yr = sel.slice(0, 4);
  const ci = part(cur, 'interest'), cm = cur.v - ci;
  return { title: L('সামনে টাকা আসবে', 'Money coming'), body: `<div class="card"><div class="chv"><b>${esc(fmtMoney(Math.round(tot)))}</b><small>${esc(L('আগামী ১২ মাসে মোট', 'Total over the next 12 months'))}</small></div>
  <div class="mb2">${o.map((s, ix) => { const h = s.v > 0 ? Math.max(10, Math.round(Math.sqrt(s.v / mx) * 100)) : 3, pi = s.v > 0 ? Math.round(part(s, 'interest') / s.v * 100) : 0;
    return `<button class="${s.k === sel ? 'sel' : ''}" data-act="ifTap2" data-k="${s.k}" aria-label="${esc(FULL[s.m][0] + ' ' + s.k.slice(0, 4))}"><i style="height:${h}%" class="${s.v > 0 ? 'on' : ''}">${s.v > 0 ? `<u style="height:${pi}%"></u>` : ''}</i><span>${s.k === sel || ix % 2 === 0 ? esc(L(SHORT[s.m][0], SHORT[s.m][1])) : '·'}</span></button>`; }).join('')}</div>
  <div class="lgd"><span><i class="pr"></i>${esc(L('আসল ফেরত', 'Principal'))}</span><span><i class="in"></i>${esc(L('সুদ', 'Interest'))}</span></div></div>
  <div class="card"><div class="chv"><b>${esc(L(FULL[m][0], FULL[m][1]))} ${esc(fmtNum(yr))}</b><small>${esc(cur.v > 0 ? fmtMoney(Math.round(cur.v)) : L('এই মাসে কিছু আসবে না', 'Nothing arrives'))}</small></div>
  ${cur.v > 0 ? `<div class="split"><span><i class="in"></i>${esc(L('সুদ', 'Interest'))} <b>${esc(fmtMoney(Math.round(ci)))}</b></span><span><i class="pr"></i>${esc(L('আসল', 'Principal'))} <b>${esc(fmtMoney(Math.round(cm)))}</b></span></div>` : ''}
  ${cur.items.map(i => `<div class="ifr"><span>${esc(accTitle(i.x.a))} <small>${esc(fmtDate(i.d))} · ${esc(i.kind === 'interest' ? L(i.d === i.x.r.maturity ? 'সুদ (কর বাদে)' : 'সুদ', i.d === i.x.r.maturity ? 'interest (after tax)' : 'interest') : L('আসল ফেরত', 'principal back'))}</small></span><b>${esc(fmtMoney(Math.round(i.amt)))}</b></div>`).join('')}</div>` };
}
acts.ifTap2 = el => { sel = el.dataset.k; rerender(); };

/* ----- where it sits: one list only (no legend repeated beside the ring) ----- */
const netCard = (a, d) => `<div class="card"><div class="kv"><span>${esc(L('মোট সম্পদ', 'Total assets'))}</span><b>${esc(fmtMoney(Math.round(a)))}</b></div><div class="kv"><span>${esc(L('মোট দায়', 'Total liabilities'))}</span><b style="color:var(--bad)">− ${esc(fmtMoney(Math.round(d)))}</b></div><div class="kv"><span>${esc(L('নেট সম্পদ', 'Net worth'))}</span><b>${esc(fmtMoney(Math.round(a - d)))}</b></div></div>`;
function alloc() {
  const t = totals(activeRows()), items = Object.entries(t.byType).sort((a, b) => b[1].value - a[1].value);
  if (!selT || !t.byType[selT]) selT = items[0]?.[0] || null;
  const tot = t.value || 1, lb = liabParts(), lcard = lb.total ? `<div class="sec"><h3>${esc(L('দায় — কোথায় বকেয়া', 'Liabilities — what is owed'))}</h3></div><div class="card">${lb.parts.map(x => `<div class="arow"><span class="tn"><i style="--c:${x.col}"></i>${esc(L(x.bn, x.en))}</span><span class="bar"><i style="width:${Math.max(2, Math.round(x.v / lb.total * 100))}%;background:${x.col}"></i></span><b>${esc(fmtMoney(Math.round(x.v)))}</b></div>`).join('')}</div>${netCard(t.value, lb.total)}` : '';
  return { title: L('কোথায় রাখা আছে', 'Where it sits'), body: donut(t, true, false) + `<div class="card">${items.map(([k, v]) => { const [, col] = typeUI(k); return `<button class="arow ${k === selT ? 'sel' : ''}" data-act="homeType" data-t="${esc(k)}"><span class="tn"><i style="--c:${col}"></i>${esc(typeName(k))}</span><span class="bar"><i style="width:${Math.max(2, Math.round(v.value / tot * 100))}%;background:${col}"></i></span><b>${esc(fmtNum(Math.round(v.value / tot * 100)))}%</b></button>`; }).join('')}</div>` + lcard,
    after: () => { if (selT) acts.homeType({ dataset: { t: selT } }); } };
}

acts.chTab = el => { months = Number(el.dataset.k); rerender(); };
export function html(id) { return id === 'inflow' ? inflowPage() : id === 'alloc' ? alloc() : wealth(); }
