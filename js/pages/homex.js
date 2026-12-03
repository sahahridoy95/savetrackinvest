// Extra Home cards: 12-month inflow chart, this-month line, emergency-fund meter, one-time concentration note,
// year-end summary, "renew several together"; plus receipt/certificate photos per account.
import { S, settings, saveSettings, put } from '../store.js';
import { L, fmtMoney, fmtShort, fmtNum, fmtDate } from '../i18n.js';
import { esc, todayISO, parseNum, normDigits, addMonths } from '../util.js';
import { acts, submits, changes, icon, fld, sheet, closeSheet, confirmSheet, toast } from '../ui.js';
import { accRows, find, nowOf, history, bankShort, accTitle, typeUI } from '../data.js';
import { isWallet } from '../flow.js';
import { emo } from '../faces.js';
import { unitNum, dayTag, secHead } from '../kit.js';
import { rerender } from '../main.js';

export const MN = [['জানু', 'Jan'], ['ফেব্রু', 'Feb'], ['মার্চ', 'Mar'], ['এপ্রিল', 'Apr'], ['মে', 'May'], ['জুন', 'Jun'], ['জুলাই', 'Jul'], ['আগস্ট', 'Aug'], ['সেপ্টে', 'Sep'], ['অক্টো', 'Oct'], ['নভে', 'Nov'], ['ডিসে', 'Dec']];
export const inflow = () => {
  const today = todayISO(), t = new Date(today + 'T00:00:00Z'), out = [];
  for (let i = 0; i < 12; i++) { const d = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + i, 1)); out.push({ k: d.toISOString().slice(0, 7), m: d.getUTCMonth(), v: 0, n: 0, items: [] }); }
  const put1 = (x, d, amt, kind) => { const s = out.find(o => o.k === d.slice(0, 7)); if (s && amt > 0) { s.v += amt; s.n++; s.items.push({ x, d, amt, kind }); } };
  for (const x of accRows()) {
    const r = x.r; if (r.matured || x.a.status === 'closed' || !r.maturity) continue;
    const reg = r.payoutNet != null && r.payEvery > 0;      // MIS / regular-payout certificate: interest comes every period, only the principal comes at maturity
    if (reg) { const keep = r.payoutGross > 0 ? r.payoutNet / r.payoutGross : 1; for (let j = 1; ; j++) { const d = addMonths(r.start, r.payEvery * j); if (d > r.maturity) break; if (d <= today) continue; put1(x, d, r.payAmts ? Math.round(r.payAmts[j - 1] * keep * 100) / 100 : r.payoutNet, 'interest'); } }
    const back = reg ? Math.max(0, (Number(r.deposit) || Number(x.a.principal) || 0) - (r.excise || 0)) : r.net;
    if (back > 0) {                                          // maturity money = the amount put in (principal) + what it earned (interest after tax); shown apart
      const prin = Math.min(back, Math.max(0, (Number(r.deposit) || Number(x.a.principal) || 0) - (reg ? (r.excise || 0) : 0)));
      put1(x, r.maturity, prin, 'maturity'); put1(x, r.maturity, Math.round((back - prin) * 100) / 100, 'interest');
    }
  }
  return out;
};
/** Home: compact card (tap → full chart page) */
export function inflowCard() {
  const o = inflow(), tot = o.reduce((s, x) => s + x.v, 0); if (!(tot > 0)) return '';
  let prin = 0, intr = 0; const grp = new Map();
  for (const m of o) for (const it of m.items) { if (it.kind === 'maturity') prin += it.amt; else intr += it.amt; const k = it.x.a.id + '|' + it.d, g = grp.get(k) || { x: it.x, d: it.d, amt: 0 }; g.amt += it.amt; grp.set(k, g); }
  const nx = [...grp.values()].sort((a, b) => a.d.localeCompare(b.d)).slice(0, 3);
  const pp = Math.round(prin / tot * 100);
  const rows = nx.map(g => { const [ic, col] = typeUI(g.x.a.type), mo = Number(g.d.slice(5, 7)) - 1; return `<div class="ifr"><span class="tic" style="--c:${col}">${icon(ic)}</span><span class="ifn"><b>${esc(accTitle(g.x.a))}</b><small>${esc(fmtNum(Number(g.d.slice(8, 10))))} ${esc(L(MN[mo][0], MN[mo][1]))}${dayTag(g.d)}</small></span><b class="ifa">${unitNum(g.amt)}</b></div>`; }).join('');
  return `${secHead({ ic: 'trend', title: L('সামনের ১২ মাসে টাকা আসবে', 'Money coming, next 12 months') })}<button class="card tapcard inflc" data-act="go" data-to="chart/inflow"><div class="ift"><div><small>${esc(L('মোট আসবে', 'Total coming'))}</small><div class="ifb ser">${unitNum(tot)}</div></div><span class="gnx">${icon('next')}</span></div><div class="ifbar"><i style="width:${pp}%"></i></div><div class="iflg"><span><i class="a"></i>${esc(L('আসল ফেরত', 'Principal back'))} ${unitNum(prin)}</span><span><i class="b"></i>${esc(L('সুদ', 'Interest'))} ${unitNum(intr)}</span></div>${rows}</button>`;
}
/** wealth ladder: the four steps around where you are now */
/** step size follows where the person is now, so a small balance never meets a huge target */
export const ladStep = v => v < 5e4 ? 5e3 : v < 1e5 ? 1e4 : v < 5e6 ? 5e5 : v < 1e7 ? 1e6 : v < 5e8 ? 5e7 : 1e8;
export function ladder(v) {
  if (!(v > 0)) return '';
  const step = ladStep(v), base = Math.floor(v / step) * step, st = base >= step ? [0, 1, 2, 3].map(i => base + i * step) : [1, 2, 3, 4].map(i => i * step), at = [8, 36, 64, 92];
  const k = st.filter(x => v >= x).length - 1;
  const pos = k < 0 ? 8 * v / st[0] : k >= 3 ? 92 : at[k] + (at[k + 1] - at[k]) * (v - st[k]) / (st[k + 1] - st[k]);
  const nx = st.find(x => x > v);
  return `<div class="card lad"><div class="ladt"><i style="width:${pos.toFixed(1)}%"></i>${st.map((m, i) => `<u class="${v >= m ? 'on' : ''}" style="left:${at[i]}%"><s>${v >= m ? icon('check') : ''}</s><b>${esc(fmtShort(m))}</b></u>`).join('')}<em style="left:${pos.toFixed(1)}%">${esc(L('আপনি', 'You'))}</em></div><p class="ladn">${esc(nx ? L(`পরের ধাপ ${fmtShort(nx)} — আর ${fmtShort(nx - v)} বাকি`, `Next step ${fmtShort(nx)} — ${fmtShort(nx - v)} to go`) : L('সব ধাপ পেরিয়েছেন — অভিনন্দন!', 'Every step cleared — congratulations!'))}</p></div>`;
}
/** one-time, gentle: most money sits in one bank — information only */
export function concNote() {
  if (settings().concDone) return '';
  const by = {}; let tot = 0; for (const x of accRows()) { const v = nowOf(x).value || 0; tot += v; const b = x.a.bank || ''; if (b) by[b] = (by[b] || 0) + v; }
  const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0]; if (!top || tot < 100000 || top[1] / tot < .6) return '';
  const pc = Math.round(top[1] / tot * 100);
  return `<div class="card wish">${emo('think', 56)}<div style="flex:1"><b>${esc(L(`আপনার প্রায় ${fmtNum(pc)}% টাকা ${bankShort(top[0])}-এ`, `About ${fmtNum(pc)}% of your money sits in ${bankShort(top[0])}`))}</b><small class="mut" style="display:block">${esc(L('এটা আপনার সিদ্ধান্ত — শুধু জানিয়ে রাখলাম, আর বলব না।', 'Your call — just letting you know, once.'))}</small><button class="btn xs soft" style="margin-top:8px" data-act="concOk">${esc(L('ঠিক আছে', 'Got it'))}</button></div></div>`;
}
acts.concOk = () => { saveSettings({ concDone: true }); rerender(); };
/** Dec 20 – Jan 10: how the year went, with a greeting (once a year) */
export function yearEnd() {
  const t = new Date(todayISO() + 'T00:00:00Z'), m = t.getUTCMonth() + 1, d = t.getUTCDate(); if (!((m === 12 && d >= 20) || (m === 1 && d <= 10))) return '';
  const yr = m === 12 ? t.getUTCFullYear() : t.getUTCFullYear() - 1; if (settings().yeDone === yr) return '';
  const pts = history(12), a = pts[0]?.v || 0, b = pts[pts.length - 1]?.v || 0; if (!(b > 0)) return '';
  const g = b - a;
  return `<div class="card wish">${emo('dance', 72)}<div style="flex:1"><b>${esc(L(`${fmtNum(yr, 0).replace(/,/g, '')} সালটা কেমন গেল`, `How ${yr} went`))}</b><small class="mut" style="display:block">${esc(L(`১২ মাসে সম্পদ ${fmtShort(a)} থেকে ${fmtShort(b)} — ${g >= 0 ? 'বেড়েছে' : 'কমেছে'} ${fmtShort(Math.abs(g))}। নতুন বছর শুভ হোক!`, `In 12 months: ${fmtShort(a)} → ${fmtShort(b)} (${g >= 0 ? '+' : '−'}${fmtShort(Math.abs(g))}). Happy new year!`))}</small><button class="btn xs soft" style="margin-top:8px" data-act="yeOk" data-y="${yr}">${esc(L('ধন্যবাদ', 'Thanks'))}</button></div></div>`;
}
acts.yeOk = el => { saveSettings({ yeDone: Number(el.dataset.y) }); rerender(); };
/** several terms that ended on the same day → one button */
export function renewMany() {
  const g = {}; for (const x of accRows()) { const r = x.r; if (r.matured && r.maturity && x.a.status !== 'closed' && (r.kind === 'lump') && r.gross != null) (g[r.maturity] = g[r.maturity] || []).push(x); }
  const best = Object.entries(g).filter(([, l]) => l.length >= 2).sort((a, b) => b[1].length - a[1].length)[0]; if (!best) return '';
  return `<div class="card wish">${emo('bell', 56)}<div style="flex:1"><b>${esc(L(`${fmtNum(best[1].length)}টি হিসাবের মেয়াদ একই দিনে (${fmtDate(best[0])}) শেষ`, `${fmtNum(best[1].length)} accounts ended on ${fmtDate(best[0])}`))}</b><small class="mut" style="display:block">${esc(L('একই শর্তে সবগুলো একসাথে নবায়ন করা যায়', 'Renew all on the same terms in one go'))}</small><button class="btn xs" style="margin-top:8px" data-act="renewMany" data-ids="${esc(best[1].map(x => x.a.id).join(','))}">${icon('refresh')} ${esc(L('সব নবায়ন', 'Renew all'))}</button></div></div>`;
}
acts.renewMany = async el => {
  const xs = el.dataset.ids.split(',').map(find).filter(Boolean); if (!xs.length) return;
  const sum = xs.reduce((s, x) => s + Math.round((x.r.gross - x.r.tax) * 100) / 100, 0);
  if (!await confirmSheet({ title: L(`${fmtNum(xs.length)}টি একসাথে নবায়ন?`, `Renew ${fmtNum(xs.length)} together?`), text: L(`প্রতিটি আগের শর্তে (হার, মেয়াদ) চলবে; মোট নতুন জমা ${fmtMoney(sum)}। পুরনো মেয়াদ ইতিহাসে থাকবে।`, `Each renews on its own terms; total new deposits ${fmtMoney(sum)}. Old terms stay in history.`), ok: L('সব নবায়ন', 'Renew all') })) return;
  for (const { a, r } of xs) { const principal = Math.round((r.gross - r.tax) * 100) / 100; put('accounts', { ...a, principal, start: r.maturity || todayISO(), status: 'active', pd: undefined, renewals: [...(a.renewals || []), { prev: { start: a.start, principal: a.principal, rate: a.rate, term: a.term, mult: a.mult, pd: a.pd }, date: r.maturity, start: r.start, rate: r.rate, principal: a.principal, deposit: r.deposit, gross: r.gross, interest: r.interest, tax: r.tax, excise: r.excise, net: r.net }] }); }
  toast(L('নবায়ন হয়েছে ✓', 'Renewed ✓')); rerender();
};

/** one-time celebration when total wealth crosses a round figure */
const MILES = [100000, 500000, 1000000, 2500000, 5000000, 10000000, 25000000, 50000000, 100000000];
export function milestone(total) {
  const done = Number(settings().mile) || 0, m = [...MILES].reverse().find(x => total >= x);
  if (!m || m <= done) return '';
  return `<div class="card wish">${emo('cheer', 64)}<div style="flex:1"><b>${esc(L(`মাইলফলক! সম্পদ ${fmtShort(m)} ছাড়িয়েছে`, `Milestone! Your wealth passed ${fmtShort(m)}`))}</b><small class="mut" style="display:block">${esc(L('নিয়মিত জমানোর ফল — চালিয়ে যান', 'The result of steady saving — keep going'))}</small></div><button class="btn xs soft" data-act="mileOk" data-m="${m}">${esc(L('ঠিক আছে', 'OK'))}</button></div>`;
}
acts.mileOk = el => { saveSettings({ mile: Number(el.dataset.m) }); rerender(); };
