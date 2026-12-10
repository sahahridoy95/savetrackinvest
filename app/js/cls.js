// "Where do I stand?" — a light-hearted card: the user's overall value and this month's money flow set against a Bangladesh monthly-income ladder.
import { L, fmtMoney, fmtNum } from './i18n.js';
import { esc, todayISO } from './util.js';
import { settings } from './store.js';
import { ledgerOf } from './ledger.js';
import { rows, history, totals } from './data.js';
import { emo } from './faces.js';

export const BANDS = [
  { max: 5000, bn: 'ফকির / মিসকিন', en: 'Flat broke', rng: ['০–৫ হাজার', '0–5k'], up: ['ছোট ছোট জমাও বড় হয়ে ওঠে — আজ ৫০ টাকা হলেও জমান।', 'Small savings add up — even ৳50 today counts.'] },
  { max: 12000, bn: 'হতদরিদ্র', en: 'Struggling', rng: ['৫–১২ হাজার', '5–12k'], up: ['শুরুটা হয়ে গেছে। নিয়মিত জমার একটা ছোট অভ্যাস গড়ুন।', 'You have started. Build one small regular habit.'] },
  { max: 20000, bn: 'দরিদ্র', en: 'Tight on cash', rng: ['১২–২০ হাজার', '12–20k'], up: ['প্রতি মাসে একটা ছোট ডিপিএস শুরু করলে বছর শেষে ভালো ফল।', 'A small monthly DPS makes a real difference by year-end.'] },
  { max: 50000, bn: 'নিম্নবিত্ত', en: 'Getting by', rng: ['২০–৫০ হাজার', '20–50k'], up: ['ভালো এগোচ্ছেন! জরুরি তহবিল আলাদা রাখুন।', 'Good progress! Keep a separate emergency fund.'] },
  { max: 80000, bn: 'নিম্ন মধ্যবিত্ত', en: 'Steady', rng: ['৫০–৮০ হাজার', '50–80k'], up: ['দারুণ গতি! আয়ের একটা অংশ নিয়মিত সঞ্চয়ে রাখুন।', 'Great pace! Keep part of income going to savings.'] },
  { max: 200000, bn: 'মধ্যবিত্ত', en: 'Middle class', rng: ['৮০ হাজার–২ লাখ', '80k–2L'], up: ['সুন্দর অবস্থান! সঞ্চয়ের সাথে একটু বৈচিত্র্য (FDR, ফান্ড) ভাবতে পারেন।', 'Nice position! Consider mixing FDR and funds.'] },
  { max: 500000, bn: 'উচ্চ-মধ্যবিত্ত', en: 'Well-off', rng: ['২–৫ লাখ', '2–5L'], up: ['চমৎকার! ঝুঁকি ছড়িয়ে রাখুন — সব টাকা এক জায়গায় নয়।', 'Excellent! Spread the risk — not everything in one place.'] },
  { max: 1000000, bn: 'উচ্চবিত্ত', en: 'Rich', rng: ['৫–১০ লাখ', '5–10L'], up: ['অসাধারণ! বাজারের ঝুঁকি আর মুদ্রাস্ফীতির দিকে নজর রাখুন।', 'Outstanding! Keep an eye on market risk and inflation.'] },
  { max: 10000000, bn: 'অতি ধনী / মিলিয়নিয়ার', en: 'Millionaire', rng: ['১০ লাখ–১ কোটি', '10L–1Cr'], up: ['আপনি অনেক এগিয়ে! নমিনি ও উত্তরাধিকারের কাগজ হালনাগাদ রাখুন।', 'You are far ahead! Keep nominees and succession papers current.'] },
  { max: Infinity, bn: 'কোটিপতি / বিলিয়নিয়ার', en: 'Billionaire', rng: ['১ কোটি+', '1Cr+'], up: ['আপনি অনেক এগিয়ে! নমিনি ও উত্তরাধিকারের কাগজ হালনাগাদ রাখুন।', 'You are far ahead! Keep nominees and succession papers current.'] },
];
export const bandOf = v => { const i = BANDS.findIndex(b => v < b.max); return i < 0 ? BANDS.length - 1 : i; };
export const bandName = i => L(BANDS[i].bn, BANDS[i].en);
const IN = new Set(['inst', 'interest', 'buy']), OUT = new Set(['tax', 'excise', 'sell', 'emi']);
const ym = d => d.slice(0, 7), prevYm = (m, k = 1) => { let [y, mo] = m.split('-').map(Number); mo -= k; while (mo < 1) { mo += 12; y--; } return `${y}-${String(mo).padStart(2, '0')}`; };

/** money in / out of all accounts & funds during one month */
export function monthFlow(m, upto = 0) {
  const st = settings(), today = todayISO(); let inn = 0, out = 0;
  for (const row of rows()) for (const e of ledgerOf(row, st, today)) {
    if (ym(e.date) !== m || (upto && Number(e.date.slice(8, 10)) > upto)) continue;
    const up = IN.has(e.kind) || (e.kind === 'tx' && e.dir === 'in'), dn = OUT.has(e.kind) || (e.kind === 'tx' && e.dir === 'out');
    if (up) inn += e.amt; else if (dn) out += e.amt;
  }
  return { in: Math.round(inn), out: Math.round(out) };
}

export function clsData() {
  const today = todayISO(), cur = ym(today), pm = prevYm(cur), pts = history(3), t = totals();
  const overNow = Math.round(t.value), overPrev = Math.round(pts.length >= 2 ? pts[pts.length - 2].v : 0);
  const now = monthFlow(cur), prev = monthFlow(pm), prevSame = monthFlow(pm, Number(today.slice(8, 10))), prev2 = monthFlow(prevYm(cur, 2));
  const avgIn = Math.round(((now.in) + prev.in + prev2.in) / 3), avgNet = Math.round((now.in - now.out + prev.in - prev.out + prev2.in - prev2.out) / 3);
  const proj = { over: Math.max(0, overNow + 6 * avgNet), flow: avgIn };
  return { overNow, overPrev, now, prev, prevSame, proj, hasData: overNow > 0 || now.in > 0 };
}
const delta = (a, b) => { const d = a - b, pc = b > 0 ? d / b * 100 : null; return { d, pc, up: d >= 0 }; };
const arrow = x => `<span class="dl ${x.up ? 'up' : 'dn'}">${x.up ? '▲' : '▼'} ${esc(fmtMoney(Math.abs(Math.round(x.d))))}${x.pc != null ? ' (' + esc(fmtNum(Math.abs(x.pc), 1)) + '%)' : ''}</span>`;

const GREET = [  // one per band: [pose, [bn, en] headline, [bn, en] sub]
  ['hug', ['ইস! আপাতত আপনি ফকির-মিসকিন 🥲', 'Oops, you’re flat broke for now 🥲'], ['মন খারাপ নয় — আমি বিশ্বাস করি, ছোট ছোট জমাতেই দিন বদলাবে!', 'I believe in you — small savings change everything!']],
  ['hug', ['এখন আপনি হতদরিদ্র — তবে সূর্য উঠছে!', 'You’re struggling right now — but the sun is rising!'], ['শুরুটা হয়ে গেছে, এটাই আসল। আজ একটু জমালেই কাল আরও এগোবেন।', 'You’ve started — that’s what counts. A little today goes far.']],
  ['fix', ['এখন আপনি দরিদ্র — হাল ছাড়বেন না!', 'Money’s tight right now — don’t give up!'], ['প্রতি মাসে একটা ছোট ডিপিএস শুরু করলেই হিসাব বদলে যাবে।', 'A tiny monthly DPS can turn this around.']],
  ['happy', ['আপনি নিম্নবিত্ত — ঠিক পথেই আছেন!', 'You’re getting by — right on track!'], ['ভালো এগোচ্ছেন! জরুরি তহবিল আলাদা করে রাখুন।', 'Nice going! Keep a separate emergency fund.']],
  ['point', ['আপনি নিম্ন মধ্যবিত্ত — দারুণ গতি!', 'You’re steady and growing — great pace!'], ['এই গতি ধরে রাখুন, সামনে আরও ভালো দিন।', 'Keep this pace — better days ahead.']],
  ['happy', ['আপনি মধ্যবিত্ত — সুন্দর অবস্থান!', 'You’re solidly middle class — a lovely spot!'], ['সঞ্চয়ের সাথে একটু বিনিয়োগও ভেবে দেখুন।', 'Mix a little investing with your savings.']],
  ['cheer', ['হুররে! আপনি উচ্চ-মধ্যবিত্ত!', 'Hooray! You’re well-off!'], ['দারুণ! আপনার জমানো টাকা হাসছে।', 'Wonderful! Your savings are smiling.']],
  ['dance', ['হুররে! এই মাসে আপনি উচ্চবিত্ত — বড়লোক!', 'Hooray! This month you’re rich! 🎉'], ['অসাধারণ! তবে সব টাকা এক জায়গায় না রাখাই ভালো।', 'Brilliant! Just don’t keep all eggs in one basket.']],
  ['rich', ['বাপ রে! আপনি তো অতি ধনী — মিলিয়নিয়ার!', 'Wow! You’re a millionaire!'], ['চোখ চকচক করছে! সবার সাথে ভাগ করেও নিন।', 'Sparkling! Share the joy too.']],
  ['rich', ['কোটিপতি! আপনি তো বিলিয়নিয়ার!', 'Crorepati! You’re a billionaire!'], ['অসাধারণ! নমিনি ও কাগজপত্র হালনাগাদ রাখুন।', 'Outstanding! Keep nominees and papers current.']],
];
export function clsCard() {
  const c = clsData(); if (!c.hasData) return '';
  const bo = bandOf(c.overNow), bp = bandOf(c.overPrev), bf = bandOf(c.proj.over), g = GREET[bo];
  const head = L(g[1][0], g[1][1]), sub = L(g[2][0], g[2][1]);
  const past = c.overPrev > 0 ? (bp === bo ? L(`গত মাসেও আপনি ${bandName(bp)} ছিলেন`, `Last month you were “${bandName(bp)}” too`) : L(`গত মাসে আপনি ${bandName(bp)} ছিলেন`, `Last month you were “${bandName(bp)}”`)) : '';
  const next = bf === bo ? L(`আগামী ছয় মাসেও আপনি ${bandName(bf)} থাকবেন`, `Next six months: still “${bandName(bf)}”`) : bf > bo ? L(`আগামী ছয় মাসে আপনি ${bandName(bf)} হয়ে যাবেন 🎉`, `In six months you could be “${bandName(bf)}” 🎉`) : L(`আগামী ছয় মাসে ${bandName(bf)} হয়ে যেতে পারেন — একটু সামলে!`, `Six months on you may slip to “${bandName(bf)}” — careful!`);
  const pose = bf < bo && ['cheer', 'dance', 'rich'].includes(g[0]) ? 'happy' : g[0];
  return `<button class="gcard" data-act="clsOpen">${emo(pose, 112)}<div class="gh">${esc(head)}</div><p class="gs">${esc(sub)}</p><div class="gl">${past ? `<span>${esc(past)}</span>` : ''}<span>${esc(next)}</span></div><div class="gt">${esc(L('মজার কার্ড · বিস্তারিত দেখতে ট্যাপ করুন', 'Just for fun · tap for details'))}</div></button>`;
}

const bandChart = (hi1, hi2) => `<div class="bands">${BANDS.map((b, i) => `<div class="bd ${i === hi1 ? 'a' : ''} ${i === hi2 ? 'b' : ''}"><span>${esc(L(b.bn, b.en))}</span><small>${esc(L(b.rng[0], b.rng[1]))}</small>${i === hi1 ? `<i>${esc(L('সামগ্রিক', 'overall'))}</i>` : ''}${i === hi2 ? `<i>${esc(L('এই মাস', 'month'))}</i>` : ''}</div>`).join('')}</div>`;
export function clsSheetHtml() {
  const c = clsData(), bo = bandOf(c.overNow), bm = bandOf(c.now.in), bpO = bandOf(c.overPrev), bpM = bandOf(c.prev.in), dO = delta(c.overNow, c.overPrev), dM = delta(c.now.in, c.prevSame.in), bpS = bandOf(c.prevSame.in), po = bandOf(c.proj.over), pf = bandOf(c.proj.flow);
  const sec = (title, now, band, prevV, prevBand, d, extra, prevLb) => `<div class="card flat"><b>${esc(title)}</b><div class="kv"><span>${esc(L('এখন', 'Now'))}</span><b>${esc(fmtMoney(now))} · ${esc(bandName(band))}</b></div><div class="kv"><span>${esc(prevLb || L('গত মাস', 'Last month'))}</span><b>${esc(fmtMoney(prevV))} · ${esc(bandName(prevBand))}</b></div><div class="kv"><span>${esc(L('ব্যবধান', 'Change'))}</span><b>${arrow(d)}</b></div>${extra || ''}</div>`;
  const tips = band => band >= 7 ? L('ঝুঁকির টিপস: বাজারের ওঠানামায় সব টাকা এক জায়গায় রাখবেন না; ভাগ করে রাখুন।', 'Risk tip: markets move — do not keep everything in one place — spread it out.') : L('উন্নতির উপায়: নিয়মিত ছোট জমা, আর পুরনো FDR মেয়াদ শেষে ভালো হারে নবায়ন।', 'To improve: regular small deposits, and renew maturing FDRs at a better rate.');
  return `<div style="text-align:center">${emo(clsData().overNow >= clsData().overPrev ? 'happy' : 'hug', 84)}</div><h3 style="text-align:center">${esc(L('আপনার আর্থিক অবস্থা', 'Where you stand'))}</h3><p class="mut sm" style="margin:6px 0 10px">${esc(L('এটি শুধু মজার জন্য, কারো আর্থিক অবস্থা নিয়ে কটুক্তি বা বিচার করার জন্য নয়। বাংলাদেশের মাসিক পারিবারিক আয়ের একটি আনুমানিক ধাপের সাথে মিলিয়ে দেখানো (BBS/PPRC ভিত্তিক)।', 'This is only for fun — never a judgement of anyone. It compares against an approximate Bangladesh monthly household-income ladder (BBS/PPRC based).'))}</p>
    ${sec(L('সামগ্রিক — সব হিসাব ও ফান্ডের মোট মূল্য', 'Overall — total value of all accounts & funds'), c.overNow, bo, c.overPrev, bpO, dO, `<p class="mut sm" style="margin-top:6px">${esc(L('কেন এই ধাপে: মোট মূল্য ', 'Why this band: total value '))}${esc(fmtMoney(c.overNow))}${esc(L(' এই ধাপের পরিসর ', ' falls in the range '))}${esc(L(BANDS[bo].rng[0], BANDS[bo].rng[1]))}.</p>`)}
    ${sec(L('শুধু এই মাসে — টাকা ঢোকা ও বেরোনো', 'This month only — money in and out'), c.now.in, bm, c.prevSame.in, bpS, dM, `<div class="kv"><span>${esc(L('এই মাসে বেরিয়েছে (কর-শুল্ক ইত্যাদি)', 'Out this month (tax, duty, etc.)'))}</span><b>${esc(fmtMoney(c.now.out))}</b></div><p class="mut sm" style="margin-top:6px">${esc(L(BANDS[bm].up[0], BANDS[bm].up[1]))}</p>`, L(`গত মাসের প্রথম ${fmtNum(Number(todayISO().slice(8, 10)))} দিনে`, `Same days last month (1–${Number(todayISO().slice(8, 10))})`))}
    <div class="card flat"><b>${esc(L('আগামী ৬ মাস এভাবে চললে (আনুমানিক)', 'If the next 6 months go like this (rough)'))}</b><div class="kv"><span>${esc(L('সামগ্রিক', 'Overall'))}</span><b>${esc(fmtMoney(c.proj.over))} · ${esc(bandName(po))}</b></div><div class="kv"><span>${esc(L('মাসিক টাকা ঢোকা (গড়)', 'Monthly money in (avg)'))}</span><b>${esc(fmtMoney(c.proj.flow))} · ${esc(bandName(pf))}</b></div><p class="mut sm" style="margin-top:6px">${esc(tips(Math.max(bo, bm)))}</p></div>
    ${bandChart(bo, bm)}<button class="btn soft block" style="margin-top:10px" data-act="closeSheet">${esc(L('বন্ধ করুন', 'Close'))}</button><p class="mut sm" style="text-align:center;margin-top:8px">${esc(L('সেটিংস থেকে এই কার্ড বন্ধ করা যায়।', 'You can switch this card off in Settings.'))}</p>`;
}
