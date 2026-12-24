// Home: the position today (with a real 12-month line), what needs doing now, and where the money sits.
import { S } from '../store.js';
import { emo, today as occToday } from '../faces.js';
import { weather, placeName, season } from '../weather.js';
import { dev } from '../device.js';
import { earnLine, bindEarn } from '../shellextras.js';
import { put as putRec, profileById } from '../store.js';
import { L, getLang, isHidden, fmtMoney, fmtShort, fmtNum, fmtDate, bnDate, typeName } from '../i18n.js';
import { esc, todayISO, addDays } from '../util.js';
import { isOff, workDay } from '../holidays.js';
import { icon, acts, sheet, ring } from '../ui.js';
import { clsCard, clsSheetHtml } from '../incomeladder.js';
import { sipAmtOn, activeRows, totals, alerts, profile, typeUI, hiddenCount, rows, accTitle, bankShort, history, sipDue, pendingFlow, shortfalls, accRows, fundRows, completeness, remTitle, nowOf } from '../data.js';
import { applyFlow, KIND } from './wallet.js';
import { diffDays } from '../util.js';
import { go, rerender } from '../main.js';
import { addDemo } from '../demo.js';
import { setUi } from '../store.js';

acts.clsOpen = () => sheet(clsSheetHtml());
/* financial health score: share of real checks passed (backup fresh, nominees set, prices fresh, nothing overdue, money spread out) */
function healthGauge() {
  const bk = backupAge(), accs = accRows().concat(fundRows()), t = todayISO(), tt = totals(activeRows());
  if (!accs.length) return '';
  const noNom = accs.filter(x => !x.a.nominee).length, stale = fundRows().filter(x => !x.a.priceDate || diffDays(x.a.priceDate, t) > 7).length, late = alerts().filter(i => i.days < 0 && i.kind !== 'interest').length;
  const top = Object.values(tt.byType).reduce((m, v) => Math.max(m, v.value), 0), pct = tt.value > 0 ? top / tt.value * 100 : 0;
  const cs = [[bk !== null && bk <= 14, 'download', L('ব্যাকআপ নিন', 'Back up'), 'backup'], [noNom === 0, 'shield', L('নমিনি দিন', 'Add nominees'), 'nominee'], [late === 0, 'bell', L('বকেয়া কিস্তি মেটান', 'Clear overdue'), 'calendar'], [pct < 60 || accs.length < 3, 'layers', L('টাকা ভাগ করুন', 'Spread money'), 'chart/alloc']];
  if (fundRows().length) cs.push([stale === 0, 'trend', L('ফান্ডের দাম হালনাগাদ', 'Refresh fund prices'), 'navs']);
  const ok = cs.filter(c => c[0]).length, sc = Math.round(ok / cs.length * 100), tone = sc >= 80 ? 'ok' : sc >= 50 ? 'warn' : 'bad', lbl = sc >= 80 ? L('চমৎকার', 'Excellent') : sc >= 50 ? L('মোটামুটি', 'Fair') : L('যত্ন দরকার', 'Needs care');
  const todo = cs.filter(c => !c[0]).map(([, ic, tx, to]) => `<button class="hchip no" data-act="go" data-to="${to}"><i>${icon(ic)}</i><span>${esc(tx)}</span></button>`).join('');
  return `<div class="card gauge ${tone}"><div class="gtop">${ring(sc / 100, { size: 76, color: `var(--${tone})` })}<div class="gtx"><small>${esc(L('আর্থিক স্বাস্থ্য', 'Financial health'))}</small><b>${esc(fmtNum(sc))}<em>/${esc(fmtNum(100))}</em></b><span class="chp ${tone === 'ok' ? 'up' : 'dn'}">${esc(lbl)}</span></div></div>${todo ? `<div class="hrow">${todo}</div>` : `<p class="mut sm">${esc(L('সব ঠিক আছে · এভাবেই চালিয়ে যান।', 'All good · keep it up.'))}</p>`}</div>`;
}
const hello = () => { const h = new Date().getHours(); return h < 5 ? L('শুভ রাত্রি', 'Good night') : h < 12 ? L('শুভ সকাল', 'Good morning') : h < 16 ? L('শুভ দুপুর', 'Good afternoon') : h < 19 ? L('শুভ বিকাল', 'Good evening') : L('শুভ সন্ধ্যা', 'Good evening'); };

export function todo(i, here) {
  const { a, r } = i, [ic, col] = typeUI(a.type), name = accTitle(a);
  let tx = remTitle(i), sm, btn = '', ex = '';
  if (i.kind === 'decision') { sm = `${name} · ${fmtDate(i.date)}${i.date && isOff(i.date) ? ' · 🏦 ' + L('ছুটি, টাকা পাবেন ', 'holiday, available ') + fmtDate(workDay(i.date)) : ''}`; btn = here ? '' : `<button class="btn xs" data-act="go" data-to="a/${esc(a.id)}">${esc(L('দেখুন', 'Open'))}</button>`; }
  else if (i.kind === 'installment') {
    sm = `${name} · ${fmtMoney(r.amts?.[(r.nextNo || 1) - 1] ?? a.principal)}`; btn = `<button class="btn xs" data-act="paidNext" data-id="${esc(a.id)}" data-no="${r.nextNo || ''}">${icon('check')} ${esc(L('হয়েছে', 'Done'))}</button>`;
  } else if (i.kind === 'interest') {
    if (i.days < 0) { sm = `${name} · ${L('আনুমানিক ', 'about ')}${fmtMoney(i.est.net)}`; btn = `<button class="btn xs" data-act="wInt" data-id="${esc(a.id)}" data-pe="${esc(i.pe)}">${icon('check')} ${esc(L('লিখুন', 'Enter'))}</button>`; ex = `<button class="chip" data-act="intSkip" data-id="${esc(a.id)}" data-pe="${esc(i.pe)}">${esc(L('এবার পাইনি', 'Not paid'))}</button>`; }
    else { sm = `${name} · ${fmtDate(i.date)}`; btn = `<button class="btn xs soft" data-act="go" data-to="a/${esc(a.id)}">${icon('next')}</button>`; }
  } else if (i.kind === 'payout') { sm = `${name} · ${fmtMoney(i.amt)}`; btn = `<button class="btn xs soft" data-act="go" data-to="a/${esc(a.id)}">${icon('next')}</button>`; }
  else { sm = `${name} · ${fmtDate(i.date)}`; btn = `<button class="btn xs soft" data-act="go" data-to="a/${esc(a.id)}">${icon('next')}</button>`; }
  const hot = i.kind === 'decision' || i.days < 0;
  const zk = `${a.id}:${i.kind}`;
  const lead = i.kind !== 'decision' && Number.isFinite(i.days) ? dial(i.days) : `<span class="dot" style="--c:${hot ? 'var(--bad)' : col}">${icon(i.kind === 'decision' ? 'bell' : ic)}</span>`;
  return `<div class="todo${hot ? ' hot' : ''}">${lead}<div class="tx"><b>${esc(tx)}</b><small>${esc(sm)}</small><div class="tz">${ex}<button class="chip" data-act="snzTodo" data-k="${esc(zk)}" data-d="1">⏰ ${esc(L('কাল', 'Tomorrow'))}</button><button class="chip" data-act="snzTodo" data-k="${esc(zk)}" data-d="7">${esc(L('সরান', 'Dismiss'))}</button></div></div>${btn}</div>`;
}
function shortTodo({ w, s }) {
  return `<div class="todo hot"><span class="dot" style="--c:var(--bad)">${icon('warn')}</span><div class="tx"><b>${esc(L('ব্যালেন্স কম পড়বে', 'Balance will run short'))}</b><small>${esc(accTitle(w.a))} · ${esc(fmtDate(s.date))} · ${esc(s.name)} · ${esc(fmtMoney(Math.abs(s.run)))} ${esc(L('ঘাটতি', 'short'))}</small></div><button class="btn xs soft" data-act="go" data-to="a/${esc(w.a.id)}">${icon('next')}</button></div>`;
}
function flowTodo({ w, e }) {
  const out = e.amt < 0, kinds = KIND;
  return `<div class="todo"><span class="dot" style="--c:${out ? '#ff8a3d' : 'var(--ok)'}">${icon(out ? 'out' : 'download')}</span><div class="tx"><b>${esc(kinds[e.kind] || '')} · ${esc(fmtMoney(Math.abs(e.amt)))}</b><small>${esc(e.name)} ${out ? '→' : '←'} ${esc(accTitle(w.a))}</small></div>
    ${e.kind === 'inst' ? '' : `<button class="btn xs" data-act="flOk" data-w="${esc(w.a.id)}" data-k="${esc(e.key)}">${icon('check')}</button>`}<button class="btn xs soft" data-act="flNo" data-w="${esc(w.a.id)}" data-k="${esc(e.key)}">${icon('x')}</button>${e.kind === 'inst' ? slider('flOk', `data-w="${esc(w.a.id)}" data-k="${esc(e.key)}"`) : ''}</div>`;
}
const flowGroup = list => list.length <= 2 ? list.map(flowTodo).join('') : `<details class="card"><summary><b>${esc(L(`${fmtNum(list.length)}টি লেনদেন নিশ্চিত করার অপেক্ষায়`, `${fmtNum(list.length)} transfers waiting to be confirmed`))}</b></summary><div style="margin-top:8px">${list.map(flowTodo).join('')}</div><button class="btn block" style="margin-top:8px" data-act="flAll">${icon('check')} ${esc(L('সবগুলো হয়েছে', 'All done'))}</button></details>`;
acts.flAll = () => { for (const x of pendingFlow().filter(y => y.days !== 0)) applyFlow(x.w.a, x.e, true); rerender(); };
const pickFlow = el => pendingFlow().find(x => x.w.a.id === el.dataset.w && x.e.key === el.dataset.k);
acts.flOk = el => { const x = pickFlow(el); if (!x) return; applyFlow(x.w.a, x.e, true); rerender(); receipt(x.e, accTitle(x.w.a)); };
acts.flNo = el => { const x = pickFlow(el); if (!x) return; applyFlow(x.w.a, x.e, false); rerender(); };
function sipTodo(x) {
  const a = x.a, [ic, col] = typeUI('mfund');
  const late = Number(todayISO().slice(8)) - Number(a.sipDay) > 3;
  return `<div class="todo${late ? ' hot' : ''}"><span class="dot" style="--c:${late ? 'var(--bad)' : col}">${icon(ic)}</span><div class="tx"><b>${esc(Number(todayISO().slice(8)) - Number(a.sipDay) > 3 ? L('SIP বাকি পড়েছে', 'SIP is late') : L('এ মাসের SIP', 'This month’s SIP'))}</b><small>${esc(accTitle(a))} · ${esc(fmtMoney(sipAmtOn(a, todayISO().slice(0, 7))))}</small></div><button class="btn xs" data-act="sipBought" data-id="${esc(a.id)}">${icon('check')} ${esc(L('কিনেছি', 'Bought'))}</button></div>`;
}
acts.homeType = el => {
  const k = el.dataset.t, t = totals(activeRows()), v = t.byType[k]; if (!v) return;
  const pct = Math.round(v.value / (t.value || 1) * 100);
  const note = pct >= 60 ? L('এক জায়গায় অনেক বেশি টাকা · ভাগ করে রাখলে ঝুঁকি কমে।', 'A lot sits in one place · spreading it lowers risk.') : pct >= 35 ? L('সবচেয়ে বড় অংশ। ভারসাম্য ভালো দেখাচ্ছে।', 'Your biggest share. Looks balanced.') : L('ছোট অংশ, ভারসাম্য বজায় আছে।', 'A small share; balance is healthy.');
  document.querySelectorAll('.donut .seg1').forEach(c => c.classList.toggle('sel', c.dataset.t === k)); document.querySelectorAll('.alloc .lg button').forEach(b => b.classList.toggle('sel', b.dataset.t === k)); document.querySelectorAll('.arow').forEach(b => b.classList.toggle('sel', b.dataset.t === k));
  document.getElementById('dsum').innerHTML = `<div class="dsum"><b>${esc(typeName(k))} · ${esc(fmtMoney(v.value))} (${esc(fmtNum(pct))}%)</b><span class="mut sm">${esc(L(`${fmtNum(v.count)}টি হিসাব`, `${fmtNum(v.count)} account(s)`))} · ${esc(note)}</span><button class="btn xs soft" data-act="openType" data-t="${esc(k)}">${esc(L('হিসাবগুলো দেখুন', 'Open them'))} ${icon('next')}</button></div>`;
};
acts.openType = el => { setUi({ filter: { type: el.dataset.t } }); go(el.dataset.t === 'mfund' ? 'funds' : 'accounts'); };

/* ---- live-feel line: the savings value at each of the last 12 month-ends ---- */
function sparkNote(pts) {
  const a = pts[0].v, b = pts[pts.length - 1].v, d = b - a, p = a > 0 ? d / a * 100 : 0;
  const txt = a <= 0 ? L('গত ১২ মাসে নতুন সঞ্চয় শুরু হয়েছে।', 'New savings started in the last 12 months.') : d >= 0 ? L(`গত ১২ মাসে ${fmtShort(d)} বেড়েছে (${fmtNum(p.toFixed(0))}%)। সঠিক পথে আছেন।`, `Up ${fmtShort(d)} in 12 months (${fmtNum(p.toFixed(0))}%). On track.`) : L(`গত ১২ মাসে ${fmtShort(-d)} কমেছে · কিছু হিসাব বন্ধ বা তোলা হয়েছে কি?`, `Down ${fmtShort(-d)} in 12 months · did some accounts close or get withdrawn?`);
  return `<p class="spnote">${esc(txt)}</p>`;
}

/* ---- home card: one stacked bar (the ring with its legend lives on the chart page) ---- */
function allocBar(t) {
  const items = Object.entries(t.byType).sort((a, b) => b[1].value - a[1].value), tot = t.value || 1;
  const segs = items.map(([k, v]) => { const [, col] = typeUI(k), pc = v.value / tot * 100; return `<i style="width:${pc.toFixed(2)}%;background:${col}">${pc >= 13 ? esc(fmtNum(Math.round(pc))) + '%' : ''}</i>`; }).join('');
  const lg = items.slice(0, 5).map(([k]) => { const [, col] = typeUI(k); return `<span style="--c:${col}">${esc(typeName(k))}</span>`; }).join('');
  const [tk, tv] = items[0] || ['', { value: 0, count: 0 }];
  return `<div class="card alloc2"><div class="astk">${segs}</div><div class="alg">${lg}</div>${tk ? `<p class="asel"><b>${esc(typeName(tk))} · ${esc(fmtMoney(tv.value))} (${esc(fmtNum(Math.round(tv.value / tot * 100)))}%)</b><span class="mut sm">${esc(L(`${fmtNum(tv.count)}টি হিসাব · সবচেয়ে বড় অংশ`, `${fmtNum(tv.count)} account(s) · biggest share`))}</span></p>` : ''}</div>`;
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
import { secHead, dayTag, statusIcon, dial } from '../uiparts.js';
import { backupAge } from '../autobak.js';
import { todayPrices, refreshToday } from './real.js';
import { liabHistory } from './hub.js';
import { receipt, starterCard, slider, anomalyRows } from '../sharedbits.js';
import { noOfKey } from '../inst.js';
import { reminderRows } from '../smsgoals.js';
import { maybeTour } from '../shellextras.js';
import { inflowCard, concNote, yearEnd, renewMany, fyRecap, milestone, ladder, liquidCard, debtMeter } from './homex.js';
export function html() {
  const p = profile(), list = activeRows(), t = totals(list), al = alerts().filter(i => !snoozed(i)), sd = sipDue(), pf0 = pendingFlow(), sf = shortfalls();
  // an instalment that already has its own card (with a Done button) is not listed a second time as a wallet transfer
  const hasCard = new Set(al.filter(i => i.kind === 'installment').map(i => `${i.a.id}:${i.r.nextNo}`)), pf = pf0.filter(x => !((x.e.kind === 'inst' || x.e.kind === 'emi') && hasCard.has(`${x.e.srcId}:${noOfKey(x.e.key)}`)));
  if (!rows().length) {
    const hid = hiddenCount();
    return { title: '', body: `${greet(p)}<div class="card empty">${emo('hello', 104)}<h3>${esc(L('শুরু করা যাক', "Let's begin"))}</h3><p class="mut">${esc(L('প্রথম সঞ্চয় বা বিনিয়োগ যোগ করুন · মাত্র ৩টি তথ্য লাগবে।', 'Add your first saving · just 3 details.'))}</p><ol class="wn" style="text-align:left;max-width:320px;margin:10px auto"><li>${esc(L('নিচের বড় (+) চাপুন', 'Tap the big (+) below'))}</li><li>${esc(L('ধরন বাছুন · নাম ও টাকার অঙ্ক দিন', 'Pick a type · enter the name and amount'))}</li><li>${esc(L('মেয়াদ ও কিস্তির তারিখ অ্যাপ নিজেই মনে করাবে', 'The app reminds you of maturity and instalment dates'))}</li></ol>
      <div style="margin-top:14px"><button class="link" data-act="demoAdd">${esc(L('আগে ডেমো দেখে নিই', 'Try demo data first'))}</button></div></div>${hid ? note(hid) : ''}` };
  }
  const isT = x => x && x.days <= 0, tdl = [...sf.filter(isT).map(shortTodo), ...pf.filter(isT).map(flowTodo), ...sd.filter(isT).map(sipTodo), ...al.filter(isT).map(todo)];
  const sf2 = sf.filter(x => !isT(x)), pf2 = pf.filter(x => !isT(x)), sd2 = sd.filter(x => !isT(x)), al2 = al.filter(x => !isT(x)), n2 = sf2.length + pf2.length + sd2.length + al2.length;
  const pts = history(12), many = pts.some(x => x.v > 0);
  // ONE celebration slot a day (not five): an occasion wish beats a wealth milestone, which beats the year-end greeting, which beats the encouragement line
  const moment = wishCard(p) || milestone(t.value) || yearEnd() || cheer();
  const infos = [fyRecap(), concNote(), weekCard()].filter(Boolean);
  const wave = many || earnLine() ? `<div class="card wavec"><div class="wavh"><b>${esc(L('সম্পদের ধারা', 'Wealth trend'))}</b><button class="chip" data-act="go" data-to="chart/wealth">${esc(L('বিস্তারিত', 'Details'))}</button></div>${many ? `<button class="sparkbtn" data-act="go" data-to="chart/wealth">${tri(pts)}${sparkNote(pts)}</button>` : ''}${earnLine()}${todayPrices(t.value)}</div>` : '';
  const liab = liabHistory([todayISO()])[0] || 0, net = t.value - liab, netL = liab > 0 ? L('নিট সম্পদ', 'net worth') : L('মোট সম্পদ', 'total wealth');
  const nxt = al.filter(i => i.days > 0).sort((x, y) => x.days - y.days)[0];
  const ribbon = nxt ? `<button class="ribn" data-act="go" data-to="a/${esc(nxt.a.id)}"><i>${icon('cal')}</i><span><small>${esc(L('সবচেয়ে কাছের তারিখ', 'Nearest date'))}</small><b>${esc(accTitle(nxt.a))} · ${esc(nxt.kind === 'installment' ? L('কিস্তি', 'instalment') : L('মেয়াদ শেষ', 'maturity'))}</b></span><em>${esc(nxt.days === 1 ? L('কাল', 'Tomorrow') : nxt.days === 2 ? L('পরশু', 'In 2 days') : fmtDate(nxt.date))}</em></button>` : '';
  const todayCard = tdl.length ? `<div class="card tday"><div class="th">${emo('point', 54)}<div><b>${esc(L('আজ কী করতে হবে', 'To do today'))}</b><small class="mut">${esc(L('হয়ে গেলে নিজে সরে যাবে', 'Each item goes away once done'))}</small></div></div>${tdl.join('')}</div>${renewMany()}` : `<div class="card calm">${statusIcon('done')}<div><b>${esc(L('আজ কোনো কাজ নেই', 'Nothing to do today'))}</b><small class="mut">${esc(L('সব ঠিকঠাক চলছে', 'All is in order'))}</small></div></div>`;
  const body = `${greet(p)}
    <section class="hero homeh" data-mini-t="${esc(netL)}" data-mini-v="${esc(fmtMoney(net))}">${seasonArt()}<div class="lab">${esc(L('আজ পর্যন্ত আপনার ', 'YOUR ') + netL)}</div><div class="big ser" data-count="${Math.round(net)}">${esc(fmtMoney(net))}</div>${!isHidden() && Math.abs(net) >= 1e5 ? `<div class="sm hlk">≈ ${esc(fmtShort(net))}</div>` : ''}${isHidden() ? (() => { try { const a = pts[pts.length - 2]?.v, b = pts[pts.length - 1]?.v; if (!(a > 0)) return ''; const d = b - a, k = Math.abs(d) < a * 0.001 ? 0 : d > 0 ? 1 : -1; return `<div class="mut sm hdir" aria-label="${esc([L('গত মাসের মতোই', 'Same as last month'), L('গত মাসের চেয়ে বেড়েছে', 'Up since last month'), L('গত মাসের চেয়ে কমেছে', 'Down since last month')][k === 0 ? 0 : k > 0 ? 1 : 2])}">${k === 0 ? '●' : k > 0 ? '▲' : '▼'} ${esc([L('গত মাসের মতোই', 'Same as last month'), L('গত মাসের চেয়ে বেড়েছে', 'Up since last month'), L('গত মাসের চেয়ে কমেছে', 'Down since last month')][k === 0 ? 0 : k > 0 ? 1 : 2])}</div>`; } catch { return ''; } })() : ''}
      <details class="hfold"><summary>${esc(L('বিস্তারিত', 'Details'))}</summary><div class="two"><div class="mini"><small>${esc(L('মোট সম্পদ', 'Assets'))}</small><b>${esc(fmtShort(t.value))}</b></div>${liab > 0 ? `<div class="mini"><small>${esc(L('মোট দায়', 'Liabilities'))}</small><b>${esc(fmtShort(liab))}</b></div>` : ''}<div class="mini"><small>${esc(L('নিজে জমা দিয়েছেন', 'You put in'))}</small><b>${esc(fmtShort(t.invested))}</b></div><div class="mini"><small>${esc(L('আজ পর্যন্ত আয়', 'Earned so far'))}</small><b>${esc(t.earned >= 0 ? '+ ' : '− ')}${esc(fmtShort(Math.abs(t.earned)))}</b></div></div></details></section>${ribbon}
    <button class="card tapcard anx" data-act="go" data-to="calendar"><i class="anxi">${icon('trend')}${alerts().length ? `<u>${esc(fmtNum(Math.min(99, alerts().length)))}</u>` : ''}</i><div><b>${esc(L('বিশ্লেষণ', 'Insights'))}</b><small class="mut">${esc(L('ক্যালেন্ডার · রেকর্ড · গ্রাফ', 'Calendar · Records · Charts'))}</small></div><span class="gnx">${icon('next')}</span></button>
    <div class="seg light htabs" role="tablist"><button class="${hTab === 'now' ? 'on' : ''}" data-act="homeTab" data-t="now">${esc(L('সারসংক্ষেপ', 'Overview'))}</button><button class="${hTab === 'wealth' ? 'on' : ''}" data-act="homeTab" data-t="wealth">${esc(L('বৃদ্ধি', 'Growth'))}</button><button class="${hTab === 'todo' ? 'on' : ''}" data-act="homeTab" data-t="todo">${esc(L('সময়সূচি', 'Schedule'))}${n2 ? `<em class="tb">${esc(fmtNum(n2))}</em>` : ''}</button></div>
    ${hTab === 'now' ? freqRow() : ''}${hTab === 'todo' ? `${weekStrip()}${matLadder()}${n2 ? `<div class="sec"><h3>${esc(L('সামনের কাজ', 'Coming up'))}</h3><span class="badge warn">${esc(fmtNum(n2))}</span></div>` : ''}${n2 ? `<div class="grp">${sf2.map(shortTodo).join('') + flowGroup(pf2) + sd2.map(sipTodo).join('') + al2.map(todo).join('')}</div>` : ''}${(() => { const d = backupAge(); return d === null || d >= 7 ? `<button class="card tapcard bknudge" data-act="go" data-to="backup">${statusIcon('soon')}<div><b>${esc(L('ব্যাকআপ নেওয়ার সময়', 'Time for a backup'))}</b><small class="mut">${esc(d === null ? L('এখনো কোনো ব্যাকআপ নেই', 'No backup yet') : L(`শেষ ব্যাকআপ ${fmtNum(d)} দিন আগে`, `Last backup ${fmtNum(d)} days ago`))}</small></div><span class="gnx">${icon('next')}</span></button>` : ''; })()}${!tdl.length && !n2 ? `<div class="card calm">${statusIcon('done')}<div><b>${esc(L('আজ কোনো কাজ নেই', 'Nothing to do today'))}</b><small class="mut">${esc(L('সব ঠিকঠাক চলছে · নিশ্চিন্তে থাকুন', 'All is in order · relax'))}</small></div></div>` : ''}${soonStrip()}${infos.slice(0, 2).join('')}${incompleteHint()}${(() => { const r = reminderRows() + anomalyRows(); return r ? `<div class="card ncard"><b>${esc(L('খেয়াল রাখুন', 'Keep an eye on'))}</b>${r}</div>` : ''; })()}` : hTab === 'wealth' ? `${healthGauge()}${inflowCard()}${liquidCard()}${debtMeter(t.value, liabHistory([todayISO()])[0] || 0)}${secHead({ ic: 'layers', title: L('কোথায় রাখা আছে', 'Where it sits'), to: 'chart/alloc' })}<button class="tapcard" data-act="go" data-to="chart/alloc" style="display:block;width:100%;padding:0;background:none;border:0;text-align:inherit;color:inherit">${allocBar(t)}</button>${hiddenCount() ? note(hiddenCount()) : ''}` : `${todayCard}${wave}${ladder(t.value - (liabHistory([todayISO()])[0] || 0))}${moment}${profAsk(p)}${starterCard()}${clsCard()}`}`;
  return { title: '', body, after: el => { bindEarn(el); refreshToday(); maybeTour(); noteDue(); } };
}
const incompleteHint = () => { if ((dev.get().hintHide || '') > todayISO()) return ''; const bad = activeRows().filter(x => completeness(x.a).pct < 70); return bad.length ? `<div class="card hintc"><button class="x" data-act="hintHide" aria-label="x">${icon('x')}</button><button class="hl" data-act="go" data-to="a/${esc(bad[0].a.id)}"><b>${esc(L(`${fmtNum(bad.length)}টি হিসাবের তথ্য অসম্পূর্ণ`, `${bad.length} account(s) need more details`))}</b><small class="mut">${esc(L('নমিনি, হিসাব নম্বর ইত্যাদি যোগ করে নিন', 'Add nominee, account number etc.'))}</small></button></div>` : ''; };
const wishCard = p => { const w = occToday(); return w ? `<div class="card wish">${emo('cheer', 64, '', w.emoji)}<b>${esc(L(w.bn, w.en))}</b></div>` : ''; };
const profAsk = p => p && !p.sex && !p.dob && !p.pfAsk ? `<div class="card wish">${emo('hello', 56)}<div style="flex:1"><b>${esc(L('জন্মতারিখ দিন, শুভেচ্ছা পাবেন', 'Add your birthday for a greeting'))}</b><small class="mut" style="display:block">${esc(L('জন্মদিনে আপনাকে শুভেচ্ছা জানানো হবে', 'We will wish you on your birthday'))}</small><div class="row2" style="margin-top:8px"><button class="btn xs" data-act="profEdit" data-id="${esc(p.id)}">${esc(L('দিচ্ছি', 'Add'))}</button><button class="btn xs soft" data-act="pfSkip" data-id="${esc(p.id)}">${esc(L('থাক', 'Not now'))}</button></div></div></div>` : '';
let hTab = 'now';
acts.homeTab = el => { hTab = el.dataset.t || 'now'; rerender(); };
acts.pfSkip = el => { const p = profileById(el.dataset.id); if (p) putRec('profiles', { ...p, pfAsk: 1 }); rerender(); };
const wxChip = () => { const w = weather(), off = typeof navigator !== 'undefined' && navigator.onLine === false; if (!w && !off) return typeof performance !== 'undefined' && performance.now() < 7000 ? '<span class="wxchip skel" aria-hidden="true" style="min-width:84px"></span>' : ''; return `<button class="wxchip" data-act="wxOpen" aria-label="${esc(L('আজকের তথ্য', 'Today'))}" title="${esc(w ? L(w.bn, w.en) : '')}">${w ? `<span class="emo" style="font-size:1.25rem">${w.emoji}</span><b>${esc(fmtNum(w.temp))}°</b><small>${esc(L(w.bn, w.en))}</small>` : ''}${off ? '<span class="emo" style="font-size:1.1rem" title="offline">✈️</span>' : ''}</button>`; };
// one honest line of encouragement · only when it is true (every instalment due this month is paid), no badge, nothing stored
const cheer = () => { const ym = todayISO().slice(0, 7); let n = 0, late = 0; for (const x of activeRows()) for (const i of x.r.prog?.items || []) if (x.r.kind === 'inst' && i.date.slice(0, 7) === ym) { n++; if (!i.paid && i.date <= todayISO()) late++; } return n && !late ? `<p class="cheer mut">${esc(L(`এ মাসের ${fmtNum(n)}টি কিস্তির কোনোটাই বাকি নেই · চমৎকার!`, `None of this month's ${n} instalment(s) is overdue · nicely done!`))}</p>` : ''; };
const greet = p => `<div class="greet"><div><small>${esc(hello())}</small><b>${esc(p?.name || '')}</b></div>${wxChip()}</div>`;
const note = n => `<p class="mut sm" style="text-align:center;margin-top:14px">${esc(L(`${fmtNum(n)}টি ঋণ/শেয়ার জাতীয় হিসাব আপাতত লুকানো আছে · তথ্য সুরক্ষিত।`, `${fmtNum(n)} loan/share records are hidden for now · data is safe.`))}</p>`;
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

acts.hintHide = () => { dev.set({ hintHide: addDays(todayISO(), 7) }); rerender(); };
/* three clear lines in the hero: assets, net, liabilities · names at the line ends */
function niceTicks(lo, hi, want = 3) {
  const span = hi - lo || 1, raw = span / want, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag, step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag, out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-6; v += step) out.push(v);
  return out;
}
export function tri(pts, { W = 300, H = 150 } = {}) {
  const padL = 34, padR = 52, padT = 10, padB = 12, dl = liabHistory(pts.map(p => p.d)), net = pts.map((p, i) => p.v - dl[i]), all = [...pts.map(p => p.v), ...dl, ...net];
  const lo0 = Math.min(...all), hi0 = Math.max(...all), mg = (hi0 - lo0) * 0.06 || 1, lo = lo0 >= 0 ? Math.max(0, lo0 - mg) : lo0 - mg, hi = hi0 + mg, span = hi - lo || 1;
  const X = i => padL + i * (W - padL - padR) / Math.max(1, pts.length - 1), Y = v => padT + (H - padT - padB) * (1 - (v - lo) / span);
  const path = vs => vs.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const LN = [['#9cc8ff', L('সম্পদ', 'Assets'), pts.map(p => p.v)], ['#7ee8b0', L('নিট', 'Net'), net], ['#ffb38a', L('দায়', 'Debt'), dl]], n = pts.length - 1;
  const grid = niceTicks(lo, hi, 7).map(v => `<line x1="${padL}" x2="${W - padR + 4}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="gl"/><text x="${padL - 5}" y="${(Y(v) + 3.5).toFixed(1)}" class="gt" text-anchor="end">${esc(fmtShort(v))}</text>`).join('');
  const ends = LN.map(([c, t, vs]) => ({ c, t, y: Y(vs[n]), v: vs[n] })).sort((a, b) => a.y - b.y);
  let prev = -99; for (const e of ends) { e.ly = Math.max(e.y, prev + 12); prev = e.ly; }
  const lab = ends.map(e => `<circle cx="${X(n).toFixed(1)}" cy="${e.y.toFixed(1)}" r="3.4" fill="${e.c}"/><text x="${(X(n) + 8).toFixed(1)}" y="${(e.ly + 4).toFixed(1)}" fill="${e.c}" font-size="10.5" font-weight="700">${esc(e.t)}</text>`).join('');
  return `<svg class="tri3" viewBox="0 0 ${W} ${H}">${grid}${LN.map(([c, , vs]) => `<path d="${path(vs)}" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}${lab}</svg>`;
}
/* the next 30 days as ticket cards; tap one to open that account */
const KC = { installment: '#e8590c', maturity: '#5b7cff', interest: '#12b886', payout: '#12b886' };
function soonStrip() {
  const list = alerts().filter(i => i.days > 7).sort((a, b) => a.days - b.days).slice(0, 8); if (!list.length) return '';
  return `<div class="sec"><h3>${esc(L('সামনের ৩০ দিন', 'Next 30 days'))}</h3></div><div class="tix">${list.map(i => `<button class="tk" style="--c:${KC[i.kind] || '#0a8a73'}" data-act="go" data-to="a/${esc(i.a.id)}"><b>${esc(fmtNum(Number(i.date.slice(8, 10))))}</b><small>${esc(L(['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'].join('|'), 'Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec').split('|')[Number(i.date.slice(5, 7)) - 1])}</small><i class="cut"></i><span>${esc(accTitle(i.a))}</span>${dayTag(i.date)}</button>`).join('')}</div>`;
}

const snoozed = i => (dev.get().snz || {})[`${i.a.id}:${i.kind}`] > todayISO();
acts.snzTodo = el => { const z = { ...(dev.get().snz || {}) }, d = new Date(Date.now() + Number(el.dataset.d || 1) * 864e5).toISOString().slice(0, 10); z[el.dataset.k] = d; for (const k of Object.keys(z)) if (z[k] <= todayISO()) delete z[k]; dev.set({ snz: z }); rerender(); };

/** once a day, only when something really needs attention: a closable reminder (never a permanent card) */
export function dayPopup() {
  try {
    const d = dev.get(), t = todayISO(); if (d.dayPop === t) return;
    const hot = alerts().filter(i => !snoozed(i) && (i.kind === 'decision' || i.days <= 3)).sort((a, b) => (a.days ?? -99) - (b.days ?? -99)).slice(0, 3);
    if (!hot.length) return; dev.set({ dayPop: t });
    const line = i => { const { a } = i, tx = remTitle(i);
      return `<button class="todo hot" data-act="go" data-to="a/${esc(a.id)}" style="width:100%;text-align:left"><span class="dot" style="--c:var(--bad)">${icon('bell')}</span><div class="tx"><b>${esc(tx)}</b><small>${esc(accTitle(a))}</small></div></button>`; };
    sheet(`<h3>${esc(L('আজকের জরুরি কাজ', 'Needs attention today'))}</h3><div style="display:grid;gap:10px;margin-top:12px">${hot.map(line).join('')}</div><button class="btn soft block" data-act="closeSheet" style="margin-top:14px">${esc(L('বন্ধ করুন', 'Close'))}</button>`);
  } catch (e) { console.error(e); }
}


/* the next seven days at a glance: one cell per day, a dot when something falls on it */
const noteDue = () => { if (S.decoy || !S.user) return; dev.set({ due: { u: S.user.id, n: alerts().filter(i => i.days <= 0).length } }); };
const SART = { '❄️': '<circle cx="20" cy="18" r="4"/><circle cx="56" cy="44" r="3"/><circle cx="92" cy="14" r="5"/><circle cx="78" cy="72" r="3"/><circle cx="34" cy="66" r="2.5"/>', '🌸': '<g transform="translate(70 30)"><circle cy="-12" r="9"/><circle cx="11" cy="-4" r="9"/><circle cx="7" cy="10" r="9"/><circle cx="-7" cy="10" r="9"/><circle cx="-11" cy="-4" r="9"/></g><circle cx="24" cy="68" r="6"/>', '☀️': '<circle cx="74" cy="32" r="18"/><path d="M74 2v8M74 54v8M44 32h8M96 32h8M53 11l6 6M89 47l6 6M95 11l-6 6M59 47l-6 6" stroke="currentColor" stroke-width="4" stroke-linecap="round" fill="none"/>', '🌧️': '<path d="M42 34a14 14 0 0 1 2-28 20 20 0 0 1 37 6 12 12 0 0 1-2 22z"/><path d="M48 46l-6 14M66 46l-6 14M84 46l-6 14" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>', '🍂': '<path d="M70 8c22 8 22 34 0 46-18-10-20-34 0-46z"/><path d="M28 44c14 4 14 22 0 30-12-6-14-22 0-30z"/>', '🌾': '<path d="M60 84V20M60 34l-12-10M60 34l12-10M60 50l-12-10M60 50l12-10M60 66l-12-10M60 66l12-10" stroke="currentColor" stroke-width="5" stroke-linecap="round" fill="none"/>' };
const seasonArt = () => `<svg class="sart" viewBox="0 0 100 90" fill="currentColor" aria-hidden="true">${SART[season(new Date())[2]] || SART['🍂']}</svg>`;
const freqRow = () => { if (S.decoy) return ''; const seen = dev.get().seen || {}, list = activeRows().filter(x => seen[x.a.id] >= 2).sort((p, q) => seen[q.a.id] - seen[p.a.id]).slice(0, 4); if (list.length < 2) return ''; return `<div class="sec"><h3>${esc(L('প্রায়ই দেখেন', 'You open often'))}</h3></div><div class="freq">${list.map(x => `<button style="--tc:${typeUI(x.a.type)[1]}" data-act="go" data-to="a/${esc(x.a.id)}"><b>${esc(accTitle(x.a))}</b><small>${esc(fmtMoney(nowOf(x).value))}</small></button>`).join('')}</div>`; };
function matLadder() {
  const t = todayISO(), y0 = +t.slice(0, 4), m0 = +t.slice(5, 7) - 1, mn = L('জানু ফেব্রু মার্চ এপ্রিল মে জুন জুলাই আগস্ট সেপ্টে অক্টো নভে ডিসে', 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec').split(' '), sum = Array(12).fill(0);
  for (const x of activeRows()) { const r = x.r; if (!r.maturity || r.matured || !(r.net > 0) || r.maturity < t) continue; const k = (+r.maturity.slice(0, 4) - y0) * 12 + (+r.maturity.slice(5, 7) - 1 - m0); if (k >= 0 && k < 12) sum[k] += r.net; }
  const mx = Math.max(...sum); if (!(mx > 0)) return '';
  return `<div class="sec"><h3>${esc(L('মেয়াদ-মই · আগামী ১২ মাস', 'Maturity ladder · next 12 months'))}</h3></div><div class="card mlad">${sum.map((v, i) => `<div class="mc${v ? ' on' : ''}"><i style="height:${v ? Math.max(8, Math.round(v / mx * 64)) : 3}px"></i><small>${esc(mn[(m0 + i) % 12])}</small>${v ? `<em>${esc(fmtShort(v))}</em>` : ''}</div>`).join('')}</div>`;
}
function weekStrip() {
  const t = todayISO(), items = alerts(), nm = L('রবি সোম মঙ্গল বুধ বৃহ শুক্র শনি', 'Sun Mon Tue Wed Thu Fri Sat').split(' ');
  const cells = Array.from({ length: 7 }, (_, d) => { const iso = addDays(t, d), n = items.filter(i => i.date === iso).length, w = new Date(iso + 'T00:00:00Z').getUTCDay(); return `<div class="wd${d === 0 ? ' now' : ''}"><small>${esc(nm[w])}</small><b>${esc(fmtNum(+iso.slice(8)))}</b>${n ? `<i class="${items.some(i => i.date === iso && i.kind === 'decision') ? 'hot' : ''}">${n > 1 ? esc(fmtNum(n)) : ''}</i>` : '<i class="no"></i>'}</div>`; }).join('');
  return `<div class="wk">${cells}</div>`;
}
