// Home: the position today (with a real 12-month line), what needs doing now, and where the money sits.
import { S, put, settings } from '../store.js';
import { emo, today as occToday } from '../faces.js';
import { weather, placeName, season } from '../weather.js';
import { dev } from '../device.js';
import { earnLine, bindEarn } from '../extras2.js';
import { put as putRec, profileById } from '../store.js';
import { L, getLang, fmtMoney, fmtShort, fmtNum, fmtDate, bnDate, typeName } from '../i18n.js';
import { esc, todayISO } from '../util.js';
import { isOff, workDay } from '../holidays.js';
import { icon, acts, tickSvg, sheet, stamp } from '../ui.js';
import { clsCard, clsSheetHtml } from '../cls.js';
import { sipAmtOn, activeRows, totals, alerts, profile, typeUI, hiddenCount, rows, find, accTitle, bankShort, history, sipDue, isFund, pendingFlow, shortfalls, accRows, fundRows, completeness } from '../data.js';
import { applyFlow, KIND } from './wallet.js';
import { diffDays } from '../util.js';
import { go, rerender } from '../main.js';
import { addDemo } from '../demo.js';
import { setUi } from '../store.js';

function matCard() {
  const t = todayISO(), tm = new Date(Date.parse(t) + 864e5).toISOString().slice(0, 10);
  const list = activeRows().filter(x => x.r.maturity && (x.r.maturity === t || x.r.maturity === tm) && !x.r.matured && x.a.status !== 'closed');
  if (!list.length) return '';
  return list.map(x => { const today = x.r.maturity === t, what = `${typeName(x.a.type)}${x.a.bank ? ' · ' + bankShort(x.a.bank) : ''}`; return `<button class="card navrow" data-act="go" data-to="a/${esc(x.a.id)}" style="width:100%;text-align:left;margin-bottom:10px">${emo(today ? 'dance' : 'bell', 64)}<span style="flex:1;min-width:0"><b>${esc(today ? L(`আজ আপনার ${what} মেয়াদ পূর্ণ হচ্ছে! 🎉`, `Your ${what} matures today! 🎉`) : L(`কাল আপনার ${what} মেয়াদ পূর্ণ হবে`, `Your ${what} matures tomorrow`))}</b><br><small class="mut">${esc(accTitle(x.a))} · ${esc(L('হাতে পাবেন ≈ ', 'You receive ≈ '))}${esc(fmtMoney(Math.round(x.r.net)))}${esc(L(' (কর-শুল্কের পর) · নবায়নের আগে নতুন হার জেনে নিন', ' after tax & duty · ask for the new rate before renewing'))}</small></span></button>`; }).join('');
}
acts.clsOpen = () => sheet(clsSheetHtml());
function health(bk) {
  const accs = accRows().concat(fundRows()), noNom = accs.filter(x => !x.a.nominee).length, t = todayISO(), stale = fundRows().filter(x => !x.a.priceDate || diffDays(x.a.priceDate, t) > 7).length;
  const chip = (ok, ic, txt, to) => `<button class="hchip ${ok ? 'ok' : 'no'}" data-act="go" data-to="${to}"><i>${ok ? icon('check') : icon('x')}</i><span>${esc(txt)}</span></button>`;
  const cs = [chip(bk !== null && bk <= 14, 'download', L('ব্যাকআপ', 'Backup'), 'backup'), chip(noNom === 0, 'shield', L('নমিনি', 'Nominee'), 'nominee'), fundRows().length ? chip(stale === 0, 'trend', L('NAV', 'NAV'), 'navs') : ''].filter(c => c.includes('hchip no'));
  return cs.length ? `<div class="hrow">${cs.join('')}</div>` : '';
}
const hello = () => { const h = new Date().getHours(); return h < 5 ? L('শুভ রাত্রি', 'Good night') : h < 12 ? L('শুভ সকাল', 'Good morning') : h < 16 ? L('শুভ দুপুর', 'Good afternoon') : h < 19 ? L('শুভ বিকাল', 'Good evening') : L('শুভ সন্ধ্যা', 'Good evening'); };

function todo(i) {
  const { a, r } = i, [ic, col] = typeUI(a.type), name = accTitle(a);
  let tx, sm, btn = '';
  if (i.kind === 'decision') { tx = L('মেয়াদ শেষ হয়েছে', 'Matured'); sm = `${name} · ${fmtDate(i.date)}${i.date && isOff(i.date) ? ' · 🏦 ' + L('ছুটি, টাকা পাবেন ', 'holiday, available ') + fmtDate(workDay(i.date)) : ''}`; btn = `<button class="btn xs" data-act="go" data-to="a/${esc(a.id)}">${esc(L('দেখুন', 'Open'))}</button>`; }
  else if (i.kind === 'installment') {
    const d = i.days; tx = d < 0 ? L('কিস্তি বাকি', 'Instalment overdue') : d === 0 ? L('আজ কিস্তির দিন', 'Instalment due today') : L(`${fmtNum(d)} দিন পরে কিস্তি`, `Instalment in ${fmtNum(d)} days`);
    sm = `${name} · ${fmtMoney(r.amts?.[(r.nextNo || 1) - 1] ?? a.principal)}`; btn = `<button class="btn xs" data-act="paidNext" data-id="${esc(a.id)}" data-no="${r.nextNo || ''}">${icon('check')} ${esc(L('হয়েছে', 'Done'))}</button>`;
  } else { tx = i.days === 0 ? L('আজ মেয়াদ শেষ', 'Matures today') : L(`${fmtNum(i.days)} দিনে মেয়াদ শেষ`, `Matures in ${fmtNum(i.days)} days`); sm = `${name} · ${fmtDate(i.date)}`; btn = `<button class="btn xs soft" data-act="go" data-to="a/${esc(a.id)}">${icon('next')}</button>`; }
  const hot = i.kind === 'decision' || i.days < 0;
  const zk = `${a.id}:${i.kind}`;
  return `<div class="todo${hot ? ' hot' : ''}"><span class="dot" style="--c:${hot ? 'var(--bad)' : col}">${icon(i.kind === 'decision' ? 'bell' : ic)}</span><div class="tx"><b>${esc(tx)}</b><small>${esc(sm)}</small><div class="tz"><button class="chip" data-act="snzTodo" data-k="${esc(zk)}" data-d="1">⏰ ${esc(L('কাল', 'Tomorrow'))}</button><button class="chip" data-act="snzTodo" data-k="${esc(zk)}" data-d="7">${esc(L('সরান', 'Dismiss'))}</button></div></div>${btn}</div>`;
}
function shortTodo({ w, s }) {
  return `<div class="todo hot"><span class="dot" style="--c:var(--bad)">${icon('warn')}</span><div class="tx"><b>${esc(L('ব্যালেন্স কম পড়বে', 'Balance will run short'))}</b><small>${esc(accTitle(w.a))} · ${esc(fmtDate(s.date))} · ${esc(s.name)} · ${esc(fmtMoney(Math.abs(s.run)))} ${esc(L('ঘাটতি', 'short'))}</small></div><button class="btn xs soft" data-act="go" data-to="a/${esc(w.a.id)}">${icon('next')}</button></div>`;
}
function flowTodo({ w, e }) {
  const out = e.amt < 0, kinds = KIND;
  return `<div class="todo"><span class="dot" style="--c:${out ? '#ff8a3d' : 'var(--ok)'}">${icon(out ? 'out' : 'download')}</span><div class="tx"><b>${esc(kinds[e.kind] || '')} · ${esc(fmtMoney(Math.abs(e.amt)))}</b><small>${esc(e.name)} ${out ? '→' : '←'} ${esc(accTitle(w.a))}</small></div>
    <button class="btn xs" data-act="flOk" data-w="${esc(w.a.id)}" data-k="${esc(e.key)}">${icon('check')}</button><button class="btn xs soft" data-act="flNo" data-w="${esc(w.a.id)}" data-k="${esc(e.key)}">${icon('x')}</button></div>`;
}
const flowGroup = list => list.length <= 2 ? list.map(flowTodo).join('') : `<details class="card"><summary><b>${esc(L(`${fmtNum(list.length)}টি লেনদেন নিশ্চিত করার অপেক্ষায়`, `${fmtNum(list.length)} transfers waiting to be confirmed`))}</b></summary><div style="margin-top:8px">${list.map(flowTodo).join('')}</div><button class="btn block" style="margin-top:8px" data-act="flAll">${icon('check')} ${esc(L('সবগুলো হয়েছে', 'All done'))}</button></details>`;
acts.flAll = () => { for (const x of pendingFlow().filter(y => y.days !== 0)) applyFlow(x.w.a, x.e, true); rerender(); };
const pickFlow = el => pendingFlow().find(x => x.w.a.id === el.dataset.w && x.e.key === el.dataset.k);
acts.flOk = el => { const x = pickFlow(el); if (!x) return; applyFlow(x.w.a, x.e, true); rerender(); };
acts.flNo = el => { const x = pickFlow(el); if (!x) return; applyFlow(x.w.a, x.e, false); rerender(); };
function sipTodo(x) {
  const a = x.a, [ic, col] = typeUI('mfund');
  const late = Number(todayISO().slice(8)) - Number(a.sipDay) > 3;
  return `<div class="todo${late ? ' hot' : ''}"><span class="dot" style="--c:${late ? 'var(--bad)' : col}">${icon(ic)}</span><div class="tx"><b>${esc(Number(todayISO().slice(8)) - Number(a.sipDay) > 3 ? L('SIP বাকি পড়েছে', 'SIP is late') : L('এ মাসের SIP', 'This month’s SIP'))}</b><small>${esc(accTitle(a))} · ${esc(fmtMoney(sipAmtOn(a, todayISO().slice(0, 7))))}</small></div><button class="btn xs" data-act="sipBought" data-id="${esc(a.id)}">${icon('check')} ${esc(L('কিনেছি', 'Bought'))}</button></div>`;
}
acts.paidNext = el => { const x = find(el.dataset.id), no = Number(el.dataset.no); if (!x || !no) return; put('accounts', { ...x.a, pd: { ...(x.a.pd || {}), [no]: true } }); stamp(L('পরিশোধিত ✓', 'Paid ✓')); rerender(); };
acts.homeType = el => {
  const k = el.dataset.t, t = totals(activeRows()), v = t.byType[k]; if (!v) return;
  const pct = Math.round(v.value / (t.value || 1) * 100), top = Object.entries(t.byType).sort((a, b) => b[1].value - a[1].value)[0][0] === k;
  const note = pct >= 60 ? L('এক জায়গায় অনেক বেশি টাকা — ভাগ করে রাখলে ঝুঁকি কমে।', 'A lot sits in one place — spreading it lowers risk.') : pct >= 35 ? L('সবচেয়ে বড় অংশ। ভারসাম্য ভালো দেখাচ্ছে।', 'Your biggest share. Looks balanced.') : L('ছোট অংশ, ভারসাম্য বজায় আছে।', 'A small share; balance is healthy.');
  document.querySelectorAll('.donut .seg1').forEach(c => c.classList.toggle('sel', c.dataset.t === k)); document.querySelectorAll('.alloc .lg button').forEach(b => b.classList.toggle('sel', b.dataset.t === k)); document.querySelectorAll('.arow').forEach(b => b.classList.toggle('sel', b.dataset.t === k));
  document.getElementById('dsum').innerHTML = `<div class="dsum"><b>${esc(typeName(k))} · ${esc(fmtMoney(Math.round(v.value)))} (${esc(fmtNum(pct))}%)</b><span class="mut sm">${esc(L(`${fmtNum(v.count)}টি হিসাব`, `${fmtNum(v.count)} account(s)`))} · ${esc(note)}</span><button class="btn xs soft" data-act="openType" data-t="${esc(k)}">${esc(L('হিসাবগুলো দেখুন', 'Open them'))} ${icon('next')}</button></div>`;
};
acts.openType = el => { setUi({ filter: { type: el.dataset.t } }); go(el.dataset.t === 'mfund' ? 'funds' : 'accounts'); };

/* ---- live-feel line: the savings value at each of the last 12 month-ends ---- */
function spark(pts) {
  const W = 300, H = 84, pad = 6, vs = pts.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1;
  const xy = pts.map((p, i) => [pad + (i * (W - 2 * pad)) / (pts.length - 1), H - 12 - ((p.v - lo) / span) * (H - 28)]);
  let d = `M${xy[0][0]},${xy[0][1]}`;
  for (let i = 1; i < xy.length; i++) { const [x0, y0] = xy[i - 1], [x1, y1] = xy[i], cx = (x0 + x1) / 2; d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`; }
  const last = xy[xy.length - 1], len = Math.round(W * 1.7);
  return `<svg class="spark" id="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" data-pts='${esc(JSON.stringify(pts.map((p, i) => [p.d, Math.round(p.v), xy[i][0]])))}'><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6dc8e" stop-opacity=".42"/><stop offset="1" stop-color="#f6dc8e" stop-opacity="0"/></linearGradient></defs>
    <path class="fill" d="${d} L${last[0]},${H} L${xy[0][0]},${H}Z"/><line class="cur" id="spCur" x1="${last[0]}" x2="${last[0]}" y1="0" y2="${H}" opacity="0"/><path class="ln" d="${d}" style="--len:${len}"/><circle class="dot" id="spDot" cx="${last[0]}" cy="${last[1]}" r="4.5"/></svg>
    <div class="sptip"><span id="spL">${esc(L('১২ মাস আগে', '12 months ago'))}</span><span id="spR">${esc(L('আজ', 'Today'))}</span></div>`;
}
function sparkNote(pts) {
  const a = pts[0].v, b = pts[pts.length - 1].v, d = b - a, p = a > 0 ? d / a * 100 : 0;
  const txt = a <= 0 ? L('গত ১২ মাসে নতুন সঞ্চয় শুরু হয়েছে।', 'New savings started in the last 12 months.') : d >= 0 ? L(`গত ১২ মাসে ${fmtShort(d)} বেড়েছে (${fmtNum(p.toFixed(0))}%)। সঠিক পথে আছেন।`, `Up ${fmtShort(d)} in 12 months (${fmtNum(p.toFixed(0))}%). On track.`) : L(`গত ১২ মাসে ${fmtShort(-d)} কমেছে — কিছু হিসাব বন্ধ বা তোলা হয়েছে কি?`, `Down ${fmtShort(-d)} in 12 months — did some accounts close or get withdrawn?`);
  return `<p class="spnote">${esc(txt)}</p>`;
}

/* ---- home card: one stacked bar (the ring with its legend lives on the chart page) ---- */
function allocBar(t) {
  const items = Object.entries(t.byType).sort((a, b) => b[1].value - a[1].value), tot = t.value || 1;
  const segs = items.map(([k, v]) => { const [, col] = typeUI(k), pc = v.value / tot * 100; return `<i style="width:${pc.toFixed(2)}%;background:${col}">${pc >= 13 ? esc(fmtNum(Math.round(pc))) + '%' : ''}</i>`; }).join('');
  const lg = items.slice(0, 5).map(([k]) => { const [, col] = typeUI(k); return `<span style="--c:${col}">${esc(typeName(k))}</span>`; }).join('');
  const [tk, tv] = items[0] || ['', { value: 0, count: 0 }];
  return `<div class="card alloc2"><div class="astk">${segs}</div><div class="alg">${lg}</div>${tk ? `<p class="asel"><b>${esc(typeName(tk))} — ${esc(fmtMoney(Math.round(tv.value)))} (${esc(fmtNum(Math.round(tv.value / tot * 100)))}%)</b><span class="mut sm">${esc(L(`${fmtNum(tv.count)}টি হিসাব · সবচেয়ে বড় অংশ`, `${fmtNum(tv.count)} account(s) · biggest share`))}</span></p>` : ''}</div>`;
}

/* ---- where the money sits: animated ring, tap a kind to open it ---- */
export function donut(t, live = true, legend = true) {
  const items = Object.entries(t.byType).sort((a, b) => b[1].value - a[1].value), tot = t.value || 1, C = 251.3; let acc = 0;
  const segs = items.map(([k, v], i) => { const [, col] = typeUI(k), frac = v.value / tot, l = Math.max(1, frac * C - 3), off = -acc * C; acc += frac;
    return `<circle class="seg1" cx="50" cy="50" r="40" stroke="${col}" style="--l:${l.toFixed(1)};--d:${(i * 0.08).toFixed(2)}s;stroke-dashoffset:${off.toFixed(1)}" ${live ? `data-act="homeType" data-t="${esc(k)}"` : ''}/>`; }).join('');
  const lg = items.slice(0, 5).map(([k, v]) => { const [, col] = typeUI(k); return `<${live ? 'button data-act="homeType" data-t="' + esc(k) + '"' : 'span class="lgi"'}><i style="--c:${col}"></i><span>${esc(typeName(k))}</span><b>${esc(fmtNum(Math.round(v.value / tot * 100)))}%</b></${live ? 'button' : 'span'}>`; }).join('');
  return `<div class="card alloc${legend ? '' : ' solo'}"><div class="donut"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" stroke="var(--line)" style="fill:none;stroke-width:14"/>${segs}</svg><div class="mid"><div><b>${esc(fmtShort(t.value))}</b>${esc(L('মোট', 'total'))}</div></div></div>${legend ? `<div class="lg">${lg}</div>` : ''}${live ? `<div id="dsum" style="grid-column:1/-1"><p class="mut sm" style="text-align:center">${esc(L('যেকোনো অংশে ট্যাপ করে দেখুন', 'Tap a slice to see what it means'))}</p></div>` : ''}</div>`;
}

import { weekCard } from './extras.js';
import { todayPrices, refreshToday } from './real.js';
import { liabHistory } from './hub.js';
import { inflowCard, concNote, yearEnd, renewMany, milestone, ladder } from './homex.js';
export function html() {
  const p = profile(), list = activeRows(), t = totals(list), al = alerts().filter(i => !snoozed(i)), sd = sipDue(), pf = pendingFlow(), sf = shortfalls();
  if (!rows().length) {
    const hid = hiddenCount();
    return { title: '', body: `${greet(p)}<div class="card empty">${emo('hello', 104)}<h3>${esc(L('শুরু করা যাক', "Let's begin"))}</h3><p class="mut">${esc(L('প্রথম সঞ্চয় বা বিনিয়োগ যোগ করুন — মাত্র ৩টি তথ্য লাগবে।', 'Add your first saving — just 3 details.'))}</p><ol class="wn" style="text-align:left;max-width:320px;margin:10px auto"><li>${esc(L('নিচের বড় (+) চাপুন', 'Tap the big (+) below'))}</li><li>${esc(L('ধরন বাছুন — নাম ও টাকার অঙ্ক দিন', 'Pick a type — enter the name and amount'))}</li><li>${esc(L('মেয়াদ ও কিস্তির তারিখ অ্যাপ নিজেই মনে করাবে', 'The app reminds you of maturity and instalment dates'))}</li></ol>
      <div style="margin-top:14px"><button class="link" data-act="demoAdd">${esc(L('আগে ডেমো দেখে নিই', 'Try demo data first'))}</button></div></div>${hid ? note(hid) : ''}` };
  }
  const isT = x => x && x.days === 0, tdl = [...sf.filter(isT).map(shortTodo), ...pf.filter(isT).map(flowTodo), ...sd.filter(isT).map(sipTodo), ...al.filter(isT).map(todo)];
  const sf2 = sf.filter(x => !isT(x)), pf2 = pf.filter(x => !isT(x)), sd2 = sd.filter(x => !isT(x)), al2 = al.filter(x => !isT(x)), n2 = sf2.length + pf2.length + sd2.length + al2.length;
  const pts = history(12), many = pts.some(x => x.v > 0), n = al.length + sd.length + pf.length + sf.length;
  const infos = [monthCard(), milestone(t.value), yearEnd(), concNote(), weekCard()].filter(Boolean);
  const body = `${greet(p)}
    <section class="hero"><div class="lab">${esc(L('আজ পর্যন্ত আপনার মোট সম্পদ', 'YOUR WEALTH TODAY'))}</div><div class="big" data-count="${Math.round(t.value)}">${esc(fmtMoney(Math.round(t.value)))}</div>
      ${many ? `<button class="sparkbtn" data-act="go" data-to="chart/wealth">${tri(pts)}${sparkNote(pts)}</button>` : ''}${earnLine()}${todayPrices(t.value)}<div class="two"><div class="mini"><small>${esc(L('নিজে জমা দিয়েছেন', 'You put in'))}</small><b>${esc(fmtShort(t.invested))}</b></div><div class="mini"><small>${esc(L('আজ পর্যন্ত আয়', 'Earned so far'))}</small><b>${esc(t.earned >= 0 ? '+ ' : '− ')}${esc(fmtShort(Math.abs(t.earned)))}</b></div></div></section>
    ${ladder(t.value - (liabHistory([todayISO()])[0] || 0))}${wishCard(p)}${profAsk(p)}
    ${tdl.length ? `<div class="sec"><h3>${esc(L('করণীয়', 'To do'))}</h3><span class="badge warn">${esc(fmtNum(tdl.length + n2))}</span></div><div class="card tday"><div class="th">${emo('point', 54)}<div><b>${esc(L('আজ কী করবেন', 'Today'))}</b><small class="mut">${esc(L('শুধু আজকের কাজ — হয়ে গেলে সরে যাবে', 'Only today’s items — they vanish once done'))}</small></div></div>${tdl.join('')}</div>${renewMany()}` : (n2 ? `<div class="sec"><h3>${esc(L('করণীয়', 'To do'))}</h3><span class="badge warn">${esc(fmtNum(n2))}</span></div>` : '')}
    ${n2 ? sf2.map(shortTodo).join('') + flowGroup(pf2) + sd2.map(sipTodo).join('') + al2.map(todo).join('') : ''}
    ${soonStrip()}${infos.slice(0, 2).join('')}${incompleteHint()}
    ${clsCard()}
    ${inflowCard()}<div class="sec"><h3>${esc(L('কোথায় রাখা আছে', 'Where it sits'))}</h3></div><button class="tapcard" data-act="go" data-to="chart/alloc" style="display:block;width:100%;padding:0;background:none;border:0;text-align:inherit;color:inherit">${allocBar(t)}</button>${hiddenCount() ? note(hiddenCount()) : ''}`;
  return { title: '', body, after: el => { bindEarn(el); refreshToday(); } };
}
const incompleteHint = () => { if ((dev.get().hintHide || '') > todayISO()) return ''; const bad = activeRows().filter(x => completeness(x.a).pct < 70); return bad.length ? `<div class="card hintc"><button class="x" data-act="hintHide" aria-label="x">${icon('x')}</button><button class="hl" data-act="go" data-to="a/${esc(bad[0].a.id)}"><b>${esc(L(`${fmtNum(bad.length)}টি হিসাবের তথ্য অসম্পূর্ণ`, `${bad.length} account(s) need more details`))}</b><small class="mut">${esc(L('নমিনি, হিসাব নম্বর ইত্যাদি যোগ করে নিন', 'Add nominee, account number etc.'))}</small></button></div>` : ''; };
let slipData = null;
/* first week of a month: what changed during the month that just ended */
function monthCard() {
  try {
    if (Number(todayISO().slice(8, 10)) > 7) return '';
    const h = history(3); if (h.length < 3 || !(h[1].v > 0 || h[0].v > 0)) return '';
    const dl = liabHistory([h[0].d, h[1].d]), da = h[1].v - h[0].v, dd = dl[1] - dl[0], net = da - dd, mi = Number(h[1].d.slice(5, 7)) - 1;
    const MN = [['জানুয়ারি', 'January'], ['ফেব্রুয়ারি', 'February'], ['মার্চ', 'March'], ['এপ্রিল', 'April'], ['মে', 'May'], ['জুন', 'June'], ['জুলাই', 'July'], ['আগস্ট', 'August'], ['সেপ্টেম্বর', 'September'], ['অক্টোবর', 'October'], ['নভেম্বর', 'November'], ['ডিসেম্বর', 'December']][mi];
    const sg = v => (v >= 0 ? '+ ' : '− ') + fmtMoney(Math.round(Math.abs(v)));
    slipData = { t: L(`${MN[0]} ${fmtNum(Number(h[1].d.slice(0, 4)), 0).replace(/,/g, '')}`, `${MN[1]} ${h[1].d.slice(0, 4)}`), rows: [[L('সম্পদ', 'Assets'), sg(da)], ...(dl[0] || dl[1] ? [[L('দায়', 'Liabilities'), sg(dd)], [L('নেট সম্পদ', 'Net worth'), sg(net)]] : [])], tot: [L('মোট সম্পদ এখন', 'Assets now'), fmtMoney(Math.round(h[1].v))] };
    return `<div class="card"><button class="btn xs soft" data-act="slipShare" style="float:right">${icon('share')} ${esc(L('রসিদ', 'Slip'))}</button><b>${esc(L(`${MN[0]} মাসে কী হলো`, `What happened in ${MN[1]}`))}</b><div class="kv"><span>${esc(L('সম্পদ', 'Assets'))}</span><b style="color:${da >= 0 ? 'var(--ok,#12b76a)' : 'var(--bad)'}">${esc(sg(da))}</b></div>${dl[0] || dl[1] ? `<div class="kv"><span>${esc(L('দায়', 'Liabilities'))}</span><b style="color:${dd <= 0 ? 'var(--ok,#12b76a)' : 'var(--bad)'}">${esc(sg(dd))}</b></div><div class="kv"><span>${esc(L('নেট সম্পদ', 'Net worth'))}</span><b>${esc(sg(net))}</b></div>` : ''}</div>`;
  } catch { return ''; }
}
const wishCard = p => { const w = occToday(); return w ? `<div class="card wish">${emo('cheer', 64, '', w.emoji)}<b>${esc(L(w.bn, w.en))}</b></div>` : ''; };
const profAsk = p => p && !p.sex && !p.dob && !p.pfAsk ? `<div class="card wish">${emo('hello', 56)}<div style="flex:1"><b>${esc(L('জন্মতারিখ দিন, শুভেচ্ছা পাবেন', 'Add your birthday for a greeting'))}</b><small class="mut" style="display:block">${esc(L('জন্মদিনে আপনাকে শুভেচ্ছা জানানো হবে', 'We will wish you on your birthday'))}</small><div class="row2" style="margin-top:8px"><button class="btn xs" data-act="profEdit" data-id="${esc(p.id)}">${esc(L('দিচ্ছি', 'Add'))}</button><button class="btn xs soft" data-act="pfSkip" data-id="${esc(p.id)}">${esc(L('থাক', 'Not now'))}</button></div></div></div>` : '';
acts.pfSkip = el => { const p = profileById(el.dataset.id); if (p) putRec('profiles', { ...p, pfAsk: 1 }); rerender(); };
const wxChip = () => { const w = weather(), off = typeof navigator !== 'undefined' && navigator.onLine === false; if (!w && !off) return ''; return `<button class="wxchip" data-act="wxOpen" aria-label="${esc(L('আজকের তথ্য', 'Today'))}" title="${esc(w ? L(w.bn, w.en) : '')}">${w ? `<span class="emo" style="font-size:1.25rem">${w.emoji}</span><b>${esc(fmtNum(w.temp))}°</b><small>${esc(L(w.bn, w.en))}</small>` : ''}${off ? '<span class="emo" style="font-size:1.1rem" title="offline">✈️</span>' : ''}</button>`; };
const greet = p => `<div class="greet"><div><small>${esc(hello())}</small><b>${esc(p?.name || '')}</b></div>${wxChip()}</div>`;
const note = n => `<p class="mut sm" style="text-align:center;margin-top:14px">${esc(L(`${fmtNum(n)}টি ঋণ/শেয়ার জাতীয় হিসাব আপাতত লুকানো আছে — তথ্য সুরক্ষিত।`, `${fmtNum(n)} loan/share records are hidden for now — data is safe.`))}</p>`;
acts.wxOpen = async () => {
  const w = weather(), now = new Date(), bnL = getLang() !== 'en', row = (k, v) => v ? `<div class="set"><span class="mut">${esc(k)}</span><b>${esc(v)}</b></div>` : '';
  const draw = pl => sheet(`<h3>${esc(L('আজকের তথ্য', 'Today'))}</h3><div class="lst" style="padding:4px 16px">
    ${row(L('তারিখ (ইংরেজি)', 'Date'), now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))}
    ${row(L('তারিখ (বাংলা)', 'Bangla date'), bnDate(todayISO()))}
    ${row(L('ঋতু', 'Season'), (sn => sn[2] + ' ' + L(sn[0], sn[1]))(season(now)))}
    ${row(L('বার', 'Weekday'), now.toLocaleDateString(bnL ? 'bn-BD' : 'en-GB', { weekday: 'long' }))}
    ${row(L('এলাকা', 'Region'), pl ? [pl.district, pl.country].filter(Boolean).join(', ') : L('খুঁজছি…', 'Looking…'))}
    ${w ? row(L('আবহাওয়া', 'Weather'), `${w.emoji} ${L(w.bn, w.en)} · ${fmtNum(w.temp)}°`) : row(L('আবহাওয়া', 'Weather'), L('এখন পাওয়া যায়নি', 'Not available now'))}
    ${w && w.feel != null ? row(L('অনুভূত তাপমাত্রা', 'Feels like'), fmtNum(w.feel) + '°') : ''}</div>`);
  draw(null); placeName(bnL).then(pl => { if (pl && document.querySelector('#sheet')) draw(pl); });
};
acts.demoAdd = () => { addDemo(S.profileId); rerender(); };

acts.hintHide = () => { dev.set({ hintHide: new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10) }); rerender(); };
/* three clear lines in the hero: assets, net, liabilities — names at the line ends */
function tri(pts) {
  const W = 300, H = 120, pad = 8, dl = liabHistory(pts.map(p => p.d)), net = pts.map((p, i) => p.v - dl[i]), all = [...pts.map(p => p.v), ...dl, ...net], lo = Math.min(...all), hi = Math.max(...all), span = hi - lo || 1;
  const X = i => pad + i * (W - 56 - pad) / Math.max(1, pts.length - 1), Y = v => H - 10 - (v - lo) / span * (H - 24);
  const path = vs => vs.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const LN = [['#9cc8ff', L('সম্পদ', 'Assets'), pts.map(p => p.v)], ['#7ee8b0', L('নিট', 'Net'), net], ['#ffb38a', L('দায়', 'Debt'), dl]], n = pts.length - 1;
  return `<svg class="tri3" viewBox="0 0 ${W} ${H}">${LN.map(([c, t, vs]) => `<path d="${path(vs)}" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${X(n).toFixed(1)}" cy="${Y(vs[n]).toFixed(1)}" r="3.6" fill="${c}"/><text x="${(X(n) + 8).toFixed(1)}" y="${(Y(vs[n]) + 4).toFixed(1)}" fill="${c}" font-size="11" font-weight="700">${esc(t)}</text>`).join('')}</svg>`;
}
/* the next 30 days as ticket cards; tap one to open that account */
const KC = { installment: '#e8590c', maturity: '#5b7cff', interest: '#12b886', payout: '#12b886' };
function soonStrip() {
  const list = alerts().filter(i => i.days > 7).sort((a, b) => a.days - b.days).slice(0, 8); if (!list.length) return '';
  return `<div class="sec"><h3>${esc(L('সামনের ৩০ দিন', 'Next 30 days'))}</h3></div><div class="tix">${list.map(i => `<button class="tk" style="--c:${KC[i.kind] || '#0a8a73'}" data-act="go" data-to="a/${esc(i.a.id)}"><b>${esc(fmtNum(Number(i.date.slice(8, 10))))}</b><small>${esc(L(['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'].join('|'), 'Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec').split('|')[Number(i.date.slice(5, 7)) - 1])}</small><span>${esc(accTitle(i.a))}</span></button>`).join('')}</div>`;
}

const snoozed = i => (dev.get().snz || {})[`${i.a.id}:${i.kind}`] > todayISO();
acts.snzTodo = el => { const z = { ...(dev.get().snz || {}) }, d = new Date(Date.now() + Number(el.dataset.d || 1) * 864e5).toISOString().slice(0, 10); z[el.dataset.k] = d; for (const k of Object.keys(z)) if (z[k] <= todayISO()) delete z[k]; dev.set({ snz: z }); rerender(); };

/** once a day, only when something really needs attention: a closable reminder (never a permanent card) */
export function dayPopup() {
  try {
    const d = dev.get(), t = todayISO(); if (d.dayPop === t) return;
    const hot = alerts().filter(i => !snoozed(i) && (i.kind === 'decision' || i.days <= 3)).sort((a, b) => (a.days ?? -99) - (b.days ?? -99)).slice(0, 3);
    if (!hot.length) return; dev.set({ dayPop: t });
    const line = i => { const { a } = i, tx = i.kind === 'decision' ? L('মেয়াদ শেষ হয়েছে', 'Matured') : i.kind === 'installment' ? (i.days < 0 ? L('কিস্তি বাকি', 'Instalment overdue') : i.days === 0 ? L('আজ কিস্তির দিন', 'Instalment due today') : L(`${fmtNum(i.days)} দিন পরে কিস্তি`, `Instalment in ${fmtNum(i.days)} days`)) : (i.days <= 0 ? L('আজ মেয়াদ শেষ', 'Matures today') : L(`${fmtNum(i.days)} দিনে মেয়াদ শেষ`, `Matures in ${fmtNum(i.days)} days`));
      return `<button class="todo hot" data-act="go" data-to="a/${esc(a.id)}" style="width:100%;text-align:left"><span class="dot" style="--c:var(--bad)">${icon('bell')}</span><div class="tx"><b>${esc(tx)}</b><small>${esc(accTitle(a))}</small></div></button>`; };
    sheet(`<h3>${esc(L('আজকের জরুরি কাজ', 'Needs attention today'))}</h3><div style="display:grid;gap:10px;margin-top:12px">${hot.map(line).join('')}</div><button class="btn soft block" data-act="closeSheet" style="margin-top:14px">${esc(L('বন্ধ করুন', 'Close'))}</button>`);
  } catch (e) { console.error(e); }
}

/* swipe a reminder row: right = done / open, left = remind tomorrow (the buttons stay for anyone who prefers tapping) */
if (!window.__stiSwipe) {
  window.__stiSwipe = 1; let st = null;
  const row = e => e.target.closest?.('.todo');
  document.addEventListener('touchstart', e => { const r = row(e); if (!r || !r.querySelector('[data-act="snzTodo"]') || e.touches.length !== 1) { st = null; return; } st = { r, x: e.touches[0].clientX, y: e.touches[0].clientY, lock: false }; }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!st) return; const dx = e.touches[0].clientX - st.x, dy = e.touches[0].clientY - st.y;
    if (!st.lock) { if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { st = null; return; } if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.5) st.lock = true; else return; }
    const k = Math.max(-110, Math.min(110, dx)); st.r.style.transition = 'none'; st.r.style.transform = `translateX(${k}px)`; st.r.classList.toggle('sw-r', k > 40); st.r.classList.toggle('sw-l', k < -40);
  }, { passive: true });
  const end = e => {
    if (!st) return; const { r, x } = st, dx = (e.changedTouches?.[0]?.clientX ?? x) - x; st = null;
    r.style.transition = 'transform .2s'; r.style.transform = ''; r.classList.remove('sw-r', 'sw-l');
    if (dx > 90) (r.querySelector('[data-act="paidNext"]') || r.querySelector('.btn[data-act="go"]'))?.click();
    else if (dx < -90) r.querySelector('[data-act="snzTodo"][data-d="1"]')?.click();
  };
  document.addEventListener('touchend', end, { passive: true }); document.addEventListener('touchcancel', () => { if (st) { st.r.style.transform = ''; st.r.classList.remove('sw-r', 'sw-l'); st = null; } }, { passive: true });
}

/** the month as a small paper receipt (picture) — share or save */
acts.slipShare = async () => {
  const d = slipData; if (!d) return;
  const W = 640, H = 120 + d.rows.length * 64 + 190, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), F = "'Noto Sans Bengali','Noto Sans',sans-serif";
  x.fillStyle = '#e9e5d8'; x.fillRect(0, 0, W, H);
  x.beginPath(); x.moveTo(20, 10); x.lineTo(W - 20, 10); for (let i = 0; i <= 28; i++) x.lineTo(W - 20 - (i * (W - 40)) / 28, H - 24 + (i % 2 ? 14 : 0)); x.closePath(); x.fillStyle = '#f7f3e7'; x.fill();
  x.fillStyle = '#222'; x.textBaseline = 'middle'; x.font = `700 30px ${F}`; x.textAlign = 'center'; x.fillText(L('সেভ · ট্র্যাক · ইনভেস্ট', 'Save · Track · Invest'), W / 2, 56);
  x.font = `500 24px ${F}`; x.fillStyle = '#555'; x.fillText(d.t, W / 2, 96);
  x.setLineDash([8, 8]); x.strokeStyle = '#999'; x.lineWidth = 2; x.beginPath(); x.moveTo(50, 122); x.lineTo(W - 50, 122); x.stroke();
  let y = 164; x.textAlign = 'left';
  for (const [k, v] of d.rows) { x.font = `500 26px ${F}`; x.fillStyle = '#333'; x.fillText(k, 54, y); x.textAlign = 'right'; x.font = `700 28px ${F}`; x.fillStyle = v.startsWith('−') ? '#b3261e' : '#0a7d3b'; x.fillText(v, W - 54, y); x.textAlign = 'left'; y += 64; }
  x.beginPath(); x.moveTo(50, y - 28); x.lineTo(W - 50, y - 28); x.stroke(); x.setLineDash([]);
  x.font = `500 24px ${F}`; x.fillStyle = '#333'; x.fillText(d.tot[0], 54, y + 14); x.textAlign = 'right'; x.font = `800 32px ${F}`; x.fillStyle = '#111'; x.fillText(d.tot[1], W - 54, y + 14);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')), file = new File([blob], 'my-month.png', { type: 'image/png' });
  try { if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'my-month.png'; a.click(); } } catch { /* cancelled */ }
};
