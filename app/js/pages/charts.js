// Chart pages: every graph opens on its own page, where it can be tapped / dragged. The Home screen only shows quiet summary cards.
import { L, fmtMoney, fmtShort, fmtNum, fmtDate, typeName } from '../i18n.js';
import { esc, todayISO } from '../util.js';
import { acts, $, icon } from '../ui.js';
import { activeRows, totals, history, accTitle, alerts, typeUI } from '../data.js';
import { donut } from './home.js';
import { liabParts, liabHistory } from './hub.js';
import { inflow } from './homex.js';
import { rerender } from '../main.js';

const FULL = [['জানুয়ারি', 'January'], ['ফেব্রুয়ারি', 'February'], ['মার্চ', 'March'], ['এপ্রিল', 'April'], ['মে', 'May'], ['জুন', 'June'], ['জুলাই', 'July'], ['আগস্ট', 'August'], ['সেপ্টেম্বর', 'September'], ['অক্টোবর', 'October'], ['নভেম্বর', 'November'], ['ডিসেম্বর', 'December']];
const SHORT = [['জানু', 'Jan'], ['ফেব্রু', 'Feb'], ['মার্চ', 'Mar'], ['এপ্রিল', 'Apr'], ['মে', 'May'], ['জুন', 'Jun'], ['জুলাই', 'Jul'], ['আগস্ট', 'Aug'], ['সেপ্টে', 'Sep'], ['অক্টো', 'Oct'], ['নভে', 'Nov'], ['ডিসে', 'Dec']];
let months = 12, sel = null, selT = null;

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
  const pts = history(months), W = 320, H = 160, pad = 8, dl = liabHistory(pts.map(p => p.d)), net = pts.map((p, i) => p.v - dl[i]);
  const all = [...pts.map(p => p.v), ...dl, ...net], lo = Math.min(...all), hi = Math.max(...all), span = hi - lo || 1;
  const X = i => pad + i * (W - 2 * pad) / Math.max(1, pts.length - 1), Y = v => H - 14 - (v - lo) / span * (H - 34);
  const path = vs => { const xy = vs.map((v, i) => [X(i), Y(v)]); let d = `M${xy[0][0].toFixed(1)},${xy[0][1].toFixed(1)}`; for (let i = 1; i < xy.length; i++) { const [x0, y0] = xy[i - 1], [x1, y1] = xy[i], cx = (x0 + x1) / 2; d += ` C${cx.toFixed(1)},${y0.toFixed(1)} ${cx.toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`; } return d; };
  const zero = lo < 0 && hi > 0 ? `<line x1="0" x2="${W}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" stroke="var(--mut)" stroke-opacity=".35" stroke-dasharray="3 3"/>` : '';
  const hasL = dl.some(v => v > 0), n = pts.length - 1, a = net[0], b = net[n], diff = b - a, pc = a > 0 ? diff / a * 100 : 0;
  const LN = [['#2f7df6', L('মোট সম্পদ', 'Assets'), pts.map(p => p.v)], ...(hasL ? [['#e8590c', L('মোট দায়', 'Liabilities'), dl], ['#12b76a', L('নেট (সম্পদ − দায়)', 'Net (assets − liabilities)'), net]] : [])];
  const dots = (c, vs) => vs.map((v, i) => i % Math.max(1, Math.round(vs.length / 12)) === 0 || i === n ? `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="2.4" fill="${c}"/>` : '').join('');
  const data = pts.map((p, i) => [p.d, Math.round(p.v), Math.round(dl[i]), Math.round(net[i]), X(i), Y(p.v), Y(dl[i]), Y(net[i])]);
  const step = (() => { const raw = span / 3, m = 10 ** Math.floor(Math.log10(raw || 1)), f = raw / m; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * m; })(), ticks = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-6; v += step) ticks.push(v);
  const grid = ticks.map(v => `<line x1="0" x2="${W}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="var(--mut)" stroke-opacity=".28" stroke-dasharray="2 4" vector-effect="non-scaling-stroke"/>`).join(''), glab = ticks.map(v => `<em style="top:${(Y(v) / H * 100).toFixed(1)}%">${esc(fmtShort(v))}</em>`).join('');
  const legend = LN.map(([c, t]) => `<span><i style="background:${c}"></i>${esc(t)}</span>`).join('');
  const chips = [3, 6, 12, 24].map(k => `<button data-act="chTab" data-k="${k}" class="${months === k ? 'on' : ''}">${esc(k === 12 ? L('১ বছর', '1Y') : k === 24 ? L('২ বছর', '2Y') : L(fmtNum(k) + ' মাস', k + 'M'))}</button>`).join('');
  const flag = i => `<span>${esc(fmtDate(pts[i].d))}</span>`, md = Math.round(n / 2);
  const chp = `<span class="chp ${diff >= 0 ? 'up' : 'dn'}">${diff >= 0 ? '▲ +' : '▼ −'}${esc(fmtMoney(Math.round(Math.abs(diff))))}${a > 0 ? ` · ${esc(fmtNum(Math.abs(pc).toFixed(0)))}%` : ''}</span>`;
  const mk = LN.map(([c]) => `<circle r="4.6" fill="${c}" stroke="var(--card)" stroke-width="2"/>`).join('');
  const dInv = (pts[n].inv || 0) - (pts[0].inv || 0), dGain = (pts[n].v - (pts[n].inv || 0)) - (pts[0].v - (pts[0].inv || 0)), dDebt = dl[0] - dl[n], sg = v => (v >= 0 ? '+' : '−') + fmtMoney(Math.round(Math.abs(v)));
  const parts = pts.length > 1 ? `<div class="mini3"><div><small>${esc(L('নিজের জমা', 'You added'))}</small><b>${esc(sg(dInv))}</b></div><div><small>${esc(L('সুদ/লাভ', 'Interest & gains'))}</small><b>${esc(sg(dGain))}</b></div>${hasL ? `<div><small>${esc(L('ঋণ কমেছে', 'Debt paid'))}</small><b>${esc(sg(dDebt))}</b></div>` : ''}</div>` : '';
  return { title: L('সম্পদের গতি', 'Wealth over time'), body: `<div class="seg light rng">${chips}</div>
  <div class="card dual"><div class="dt"><small id="cvD">${esc(hasL ? L('নেট সম্পদ · আজ', 'Net worth · today') : L('আজ', 'Today'))}</small><b id="cvV">${esc(fmtMoney(Math.round(hasL ? b : pts[n].v)))}</b>${chp}</div>
  <div class="db"><div class="gw"><div class="gl">${glab}</div><svg class="bigspark tl" id="bigspark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" data-hasl="${hasL ? 1 : 0}" data-pts='${esc(JSON.stringify(data))}'>${grid}${zero}${LN.map(([c, , vs]) => `<path d="${path(vs)}" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`).join('')}${LN.map(([c, , vs]) => dots(c, vs)).join('')}<line id="cvX" x1="0" x2="0" y1="4" y2="${H - 8}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="2 4" stroke-linecap="round" style="opacity:0"/><g id="cvM" style="opacity:0">${mk}</g></svg></div>
  <div class="flg">${flag(0)}${flag(md)}${flag(n)}</div>
  <div class="tl3" id="cvL">${legend}</div><p class="mut sm tcrow">${esc(L('আঙুল টেনে যেকোনো মাসের মান দেখুন', 'Drag along the lines to see any month'))}</p></div></div>
  ${parts}${soonBand()}${hasL ? splitChart(pts, dl) : ''}${(() => { const lb = liabParts(); return lb.total ? netCard(pts[n].v, lb.total) : ''; })()}`,
  after: root => { const sv = root.querySelector('#bigspark'); if (!sv) return; const P = JSON.parse(sv.dataset.pts), hl = sv.dataset.hasl === '1';
    const mv = e => { const r = sv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 320; let k = 0, best = 1e9; P.forEach((p, i) => { const dd = Math.abs(p[4] - x); if (dd < best) { best = dd; k = i; } });
      const c = sv.querySelector('#cvX'); c.setAttribute('x1', P[k][4]); c.setAttribute('x2', P[k][4]); c.style.opacity = 1; const g = sv.querySelector('#cvM'); g.style.opacity = 1; [...g.children].forEach((m, j) => { m.setAttribute('cx', P[k][4]); m.setAttribute('cy', P[k][5 + (j === 1 ? 1 : j === 2 ? 2 : 0)]); });
      const host = sv.closest('.gw'); let bb = host.querySelector('.cbub'); if (!bb) { bb = document.createElement('div'); bb.className = 'cbub'; host.appendChild(bb); }
      bb.innerHTML = `<b>${esc(fmtDate(P[k][0]))}</b><span>${esc(L('সম্পদ', 'Assets'))} ${esc(fmtMoney(P[k][1]))}</span>${hl ? `<span>${esc(L('দায়', 'Debt'))} ${esc(fmtMoney(P[k][2]))}</span><span>${esc(L('নিট', 'Net'))} ${esc(fmtMoney(P[k][3]))}</span>` : ''}`;
      const hr = host.getBoundingClientRect(), sr = sv.getBoundingClientRect(), px = (P[k][4] / 320) * sr.width + (sr.left - hr.left); bb.style.left = Math.max(2, Math.min(px - bb.offsetWidth / 2, hr.width - bb.offsetWidth - 2)) + 'px'; bb.style.top = (sr.top - hr.top + 2) + 'px';
      $('#cvV').textContent = hl ? `${fmtMoney(P[k][3])}` : fmtMoney(P[k][1]);
      $('#cvD').textContent = fmtDate(P[k][0]) + (hl ? ' · ' + L('নেট', 'Net') : ''); };
    sv.addEventListener('pointerdown', mv); sv.addEventListener('pointermove', mv); sv.addEventListener('click', mv); sv.style.touchAction = 'pan-y'; } };
}


/* assets stand above the line, what is owed hangs below it */
function splitChart(pts, dl) {
  const W = 320, H = 150, mid = 84, mxA = Math.max(1, ...pts.map(p => p.v)), mxD = Math.max(1, ...dl), n = pts.length, bw = Math.max(4, Math.min(20, (W - 20) / n - 4)), gap = (W - 20 - bw * n) / Math.max(1, n - 1);
  const bars = pts.map((p, i) => { const x = 10 + i * (bw + gap), ha = p.v / mxA * (mid - 14), hd = dl[i] / mxD * (H - mid - 10); return `<rect x="${x.toFixed(1)}" y="${(mid - ha).toFixed(1)}" width="${bw.toFixed(1)}" height="${ha.toFixed(1)}" rx="2" fill="var(--ac)"/><rect x="${x.toFixed(1)}" y="${mid}" width="${bw.toFixed(1)}" height="${hd.toFixed(1)}" rx="2" fill="var(--bad)" opacity=".85"/>`; }).join('');
  return `<div class="sec"><h3>${esc(L('সম্পদ উপরে, দায় নিচে', 'Assets above, debts below'))}</h3></div><div class="card"><svg viewBox="0 0 ${W} ${H}" class="splitc" role="img" aria-label="${esc(L('সম্পদ ও দায়ের মাসভিত্তিক বার', 'Monthly assets and debts'))}"><line x1="0" x2="${W}" y1="${mid}" y2="${mid}" stroke="var(--mut)" stroke-opacity=".5"/>${bars}</svg><div class="lgd"><span><i class="pr" style="background:var(--ac)"></i>${esc(L("সম্পদ", "Assets"))} ${esc(fmtShort(pts[n - 1].v))}</span><span><i class="in" style="background:var(--bad)"></i>${esc(L('দায়', 'Debts'))} ${esc(fmtShort(dl[n - 1]))}</span></div></div>`;
}

/* top 3 interest rates among the user's own live accounts */
function bestRates() {
  const rows = activeRows().filter(x => x.r && x.r.rate > 0).sort((a, b) => b.r.rate - a.r.rate).slice(0, 3); if (rows.length < 2) return '';
  return `<div class="sec"><h3>${esc(L('সেরা সুদের হার — শীর্ষ ৩', 'Best rates — top 3'))}</h3></div><div class="card">${rows.map((x, i) => `<div class="ldrw"><span class="medal">${['🥇', '🥈', '🥉'][i]}</span><span class="ln">${esc(accTitle(x.a))}</span><b>${esc(fmtNum(Number(x.r.rate.toFixed(2))))}%</b></div>`).join('')}</div>`;
}

/* ----- money coming: bars split into interest / principal, tap a month ----- */
function inflowPage() {
  const o = inflow(), mx = Math.max(1, ...o.map(x => x.v)), tot = o.reduce((s, x) => s + x.v, 0);
  const part = (s, kind) => s.items.filter(i => i.kind === kind).reduce((q, i) => q + i.amt, 0);
  if (!sel || !o.some(x => x.k === sel)) sel = (o.find(x => x.v > 0) || o[0]).k;
  const si = o.findIndex(x => x.k === sel), cur = o[si], m = Number(sel.slice(5)) - 1, yr = sel.slice(0, 4);
  const ci = part(cur, 'interest'), cm = cur.v - ci;
  const days = {}; cur.items.forEach(i => { (days[i.d] = days[i.d] || []).push(i); });
  const grp = Object.keys(days).sort().map(d => { const its = days[d], sum = its.reduce((q, i) => q + i.amt, 0);
    return `<div class="dgrp"><div class="dgh"><span>${esc(fmtDate(d))}</span><b>${esc(fmtMoney(Math.round(sum)))}</b></div>${its.map(i => `<div class="ifr"><span>${esc(accTitle(i.x.a))} <small>${esc(i.kind === 'interest' ? L(i.d === i.x.r.maturity ? 'সুদ (কর বাদে)' : 'সুদ', i.d === i.x.r.maturity ? 'interest (after tax)' : 'interest') : L('আসল ফেরত', 'principal back'))}</small></span><b>${esc(fmtMoney(Math.round(i.amt)))}</b></div>`).join('')}</div>`; }).join('');
  return { title: L('সামনে টাকা আসবে', 'Money coming'), body: `<div class="card dual"><div class="dt"><small>${esc(L('আগামী ১২ মাসে মোট আসবে', 'Total over the next 12 months'))}</small><b>${esc(fmtMoney(Math.round(tot)))}</b></div>
  <div class="db"><div class="mb2">${o.map((s, ix) => { const h = s.v > 0 ? Math.max(8, Math.round(Math.sqrt(s.v / mx) * 100)) : 3, pi = s.v > 0 ? Math.round(part(s, 'interest') / s.v * 100) : 0;
    return `<button class="${s.k === sel ? 'sel' : ''}" data-act="ifTap2" data-k="${s.k}" aria-label="${esc(FULL[s.m][0] + ' ' + s.k.slice(0, 4))}"><span class="bx">${s.k === sel && s.v > 0 ? `<em class="tip" style="bottom:calc(${h}% + 8px)">${esc(fmtShort(Math.round(s.v)))}</em>` : ''}<i style="height:${h}%" class="${s.v > 0 ? 'on' : ''}">${s.v > 0 ? `<u style="height:${pi}%"></u>` : ''}</i></span><small>${esc(fmtNum(s.m + 1))}</small></button>`; }).join('')}</div>
  <div class="lgd"><span><i class="pr"></i>${esc(L('আসল ফেরত', 'Principal'))}</span><span><i class="hat"></i>${esc(L('সুদ (আনুমানিক)', 'Interest (estimate)'))}</span></div></div></div>
  <div class="card dual"><div class="msw"><button data-act="ifMv" data-d="-1" aria-label="${esc(L('আগের মাস', 'Previous month'))}" ${si <= 0 ? 'disabled' : ''}>${icon('back')}</button><div><b>${esc(L(FULL[m][0], FULL[m][1]))} ${esc(fmtNum(yr))}</b><small>${esc(cur.v > 0 ? fmtMoney(Math.round(cur.v)) : L('এই মাসে কিছু আসবে না', 'Nothing arrives'))}</small></div><button data-act="ifMv" data-d="1" aria-label="${esc(L('পরের মাস', 'Next month'))}" ${si >= o.length - 1 ? 'disabled' : ''}>${icon('next')}</button></div>
  ${cur.v > 0 ? `<div class="db"><div class="split"><span><i class="hat"></i>${esc(L('সুদ', 'Interest'))} <b>${esc(fmtMoney(Math.round(ci)))}</b></span><span><i class="pr"></i>${esc(L('আসল', 'Principal'))} <b>${esc(fmtMoney(Math.round(cm)))}</b></span></div>${grp}</div>` : ''}</div>` };
}
acts.ifMv = el => { const o = inflow(), i = o.findIndex(x => x.k === sel) + Number(el.dataset.d); if (o[i]) { sel = o[i].k; rerender(); } };
acts.ifTap2 = el => { sel = el.dataset.k; rerender(); };

/* ----- where it sits: one list only (no legend repeated beside the ring) ----- */
const netCard = (a, d) => `<div class="card"><div class="kv"><span>${esc(L('মোট সম্পদ', 'Total assets'))}</span><b>${esc(fmtMoney(Math.round(a)))}</b></div><div class="kv"><span>${esc(L('মোট দায়', 'Total liabilities'))}</span><b style="color:var(--bad)">− ${esc(fmtMoney(Math.round(d)))}</b></div><div class="kv"><span>${esc(L('নেট সম্পদ', 'Net worth'))}</span><b>${esc(fmtMoney(Math.round(a - d)))}</b></div></div>`;
function alloc() {
  const t = totals(activeRows()), items = Object.entries(t.byType).sort((a, b) => b[1].value - a[1].value);
  if (!selT || !t.byType[selT]) selT = items[0]?.[0] || null;
  const tot = t.value || 1, lb = liabParts(), lcard = lb.total ? `<div class="sec"><h3>${esc(L('দায় — কোথায় বকেয়া', 'Liabilities — what is owed'))}</h3></div><div class="card">${lb.parts.map(x => `<div class="arow"><span class="tn"><i style="--c:${x.col}"></i>${esc(L(x.bn, x.en))}</span><span class="bar"><i style="width:${Math.max(2, Math.round(x.v / lb.total * 100))}%;background:${x.col}"></i></span><b>${esc(fmtMoney(Math.round(x.v)))}</b></div>`).join('')}</div>` : '';
  return { title: L('কোথায় রাখা আছে', 'Where it sits'), body: donut(t, true, false) + bestRates() + `<div class="card">${items.map(([k, v]) => { const [, col] = typeUI(k); return `<button class="arow ${k === selT ? 'sel' : ''}" data-act="homeType" data-t="${esc(k)}"><span class="tn"><i style="--c:${col}"></i>${esc(typeName(k))}</span><span class="bar"><i style="width:${Math.max(2, Math.round(v.value / tot * 100))}%;background:${col}"></i></span><b>${esc(fmtNum(Math.round(v.value / tot * 100)))}%</b></button>`; }).join('')}</div>` + lcard,
    after: () => { if (selT) acts.homeType({ dataset: { t: selT } }); } };
}

acts.chTab = el => { months = Number(el.dataset.k); rerender(); };
export function html(id) { return id === 'inflow' ? inflowPage() : id === 'alloc' ? alloc() : wealth(); }
