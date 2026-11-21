// Extra Home cards: 12-month inflow chart, this-month line, emergency-fund meter, one-time concentration note,
// year-end summary, "renew several together"; plus receipt/certificate photos per account.
import { S, settings, saveSettings, put } from '../store.js';
import { L, fmtMoney, fmtShort, fmtNum, fmtDate } from '../i18n.js';
import { esc, todayISO, parseNum, normDigits, addMonths } from '../util.js';
import { acts, submits, changes, icon, fld, sheet, closeSheet, confirmSheet, toast } from '../ui.js';
import { accRows, find, nowOf, history, bankShort, accTitle } from '../data.js';
import { isWallet } from '../flow.js';
import { mascot } from '../mascot.js';
import { rerender } from '../main.js';

const MN = [['জানু', 'Jan'], ['ফেব্রু', 'Feb'], ['মার্চ', 'Mar'], ['এপ্রিল', 'Apr'], ['মে', 'May'], ['জুন', 'Jun'], ['জুলাই', 'Jul'], ['আগস্ট', 'Aug'], ['সেপ্টে', 'Sep'], ['অক্টো', 'Oct'], ['নভে', 'Nov'], ['ডিসে', 'Dec']];
const inflow = () => {
  const today = todayISO(), t = new Date(today + 'T00:00:00Z'), out = [];
  for (let i = 0; i < 12; i++) { const d = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + i, 1)); out.push({ k: d.toISOString().slice(0, 7), m: d.getUTCMonth(), v: 0, n: 0, items: [] }); }
  const put1 = (x, d, amt, kind) => { const s = out.find(o => o.k === d.slice(0, 7)); if (s && amt > 0) { s.v += amt; s.n++; s.items.push({ x, d, amt, kind }); } };
  for (const x of accRows()) {
    const r = x.r; if (r.matured || x.a.status === 'closed' || !r.maturity) continue;
    const reg = r.payoutNet != null && r.payEvery > 0;      // MIS / regular-payout certificate: interest comes every period, only the principal comes at maturity
    if (reg) { const keep = r.payoutGross > 0 ? r.payoutNet / r.payoutGross : 1; for (let j = 1; ; j++) { const d = addMonths(r.start, r.payEvery * j); if (d > r.maturity) break; if (d <= today) continue; put1(x, d, r.payAmts ? Math.round(r.payAmts[j - 1] * keep * 100) / 100 : r.payoutNet, 'interest'); } }
    const back = reg ? (Number(r.deposit) || Number(x.a.principal) || 0) : r.net;
    if (back > 0) put1(x, r.maturity, back, 'maturity');
  }
  return out;
};
/** 12 bars: how much money arrives each coming month (maturities) */
export function inflowCard() {
  const o = inflow(), mx = Math.max(...o.map(x => x.v)); if (!(mx > 0)) return '';
  const cur = o[0], mis = accRows().filter(x => x.a.type === 'mis' && x.a.status !== 'closed').reduce((s, x) => s + (Number(x.r.payoutNet ?? x.r.payoutGross) || 0), 0);
  const line = [cur.v > 0 ? L(`এই মাসে আসবে ≈ ${fmtShort(cur.v)}`, `This month, ≈ ${fmtShort(cur.v)} arrives`) : '', mis > 0 ? L(`নিয়মিত সুদ ≈ ${fmtShort(mis)}/মাস`, `Regular interest ≈ ${fmtShort(mis)}/month`) : ''].filter(Boolean).join(' · ');
  const gaps = o.filter(x => !(x.v > 0)).map(x => L(MN[x.m][0], MN[x.m][1]));
  const gl = gaps.length && gaps.length < 12 ? L(`ফাঁকা মাস: ${gaps.join(', ')} — এই মাসগুলোতে কোনো টাকা আসবে না`, `Empty months: ${gaps.join(', ')} — nothing arrives`) : '';
  return `<div class="sec"><h3>${esc(L('সামনের ১২ মাসে টাকা আসবে', 'Money coming, next 12 months'))}</h3></div><div class="card"><div class="ifl">${o.map(s => `<button class="b" data-act="ifTap" data-k="${s.k}"><small>${s.v > 0 ? esc(fmtShort(s.v)) : ''}</small><i style="height:${Math.max(s.v > 0 ? 10 : 3, Math.round(s.v / mx * 84))}px" class="${s.v > 0 ? 'on' : ''}"></i><span>${esc(L(MN[s.m][0], MN[s.m][1]))}</span></button>`).join('')}</div><div id="ifd" class="ifd mut sm">${esc(L('কোনো মাসে ট্যাপ করলে কোন হিসাব থেকে কত আসবে দেখাবে', 'Tap a month to see which account brings what'))}</div>${line ? `<p class="mut sm" style="margin:8px 0 0;text-align:center">${esc(line)}</p>` : ''}${gl ? `<p class="mut sm" style="margin:6px 0 0;text-align:center">${esc(gl)}</p>` : ''}</div>`;
}
acts.ifTap = el => {
  const k = el.dataset.k, mo = inflow().find(o => o.k === k), d = document.getElementById('ifd'); if (!d || !mo) return;
  document.querySelectorAll('.ifl .b').forEach(b => b.classList.toggle('sel', b === el));
  const m = Number(k.slice(5)) - 1;
  d.innerHTML = mo.items.length ? `<b>${esc(L(MN[m][0], MN[m][1]))} · ${esc(fmtMoney(Math.round(mo.v)))}</b>` + mo.items.map(i => `<div class="ifr"><span>${esc(accTitle(i.x.a))} <small>${esc(fmtDate(i.d))} · ${esc(i.kind === 'interest' ? L('সুদ', 'interest') : L('আসল ফেরত', 'principal back'))}</small></span><b>${esc(fmtMoney(Math.round(i.amt)))}</b></div>`).join('') : esc(L(`${MN[m][0]} মাসে কোনো টাকা আসবে না`, `Nothing arrives in ${MN[m][1]}`));
};
/** one-time, gentle: most money sits in one bank — information only */
export function concNote() {
  if (settings().concDone) return '';
  const by = {}; let tot = 0; for (const x of accRows()) { const v = nowOf(x).value || 0; tot += v; const b = x.a.bank || ''; if (b) by[b] = (by[b] || 0) + v; }
  const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0]; if (!top || tot < 100000 || top[1] / tot < .6) return '';
  const pc = Math.round(top[1] / tot * 100);
  return `<div class="card wish">${mascot('think', 56)}<div style="flex:1"><b>${esc(L(`আপনার প্রায় ${fmtNum(pc)}% টাকা ${bankShort(top[0])}-এ`, `About ${fmtNum(pc)}% of your money sits in ${bankShort(top[0])}`))}</b><small class="mut" style="display:block">${esc(L('এটা আপনার সিদ্ধান্ত — শুধু জানিয়ে রাখলাম, আর বলব না।', 'Your call — just letting you know, once.'))}</small><button class="btn xs soft" style="margin-top:8px" data-act="concOk">${esc(L('ঠিক আছে', 'Got it'))}</button></div></div>`;
}
acts.concOk = () => { saveSettings({ concDone: true }); rerender(); };
/** Dec 20 – Jan 10: how the year went, with a greeting (once a year) */
export function yearEnd() {
  const t = new Date(todayISO() + 'T00:00:00Z'), m = t.getUTCMonth() + 1, d = t.getUTCDate(); if (!((m === 12 && d >= 20) || (m === 1 && d <= 10))) return '';
  const yr = m === 12 ? t.getUTCFullYear() : t.getUTCFullYear() - 1; if (settings().yeDone === yr) return '';
  const pts = history(12), a = pts[0]?.v || 0, b = pts[pts.length - 1]?.v || 0; if (!(b > 0)) return '';
  const g = b - a;
  return `<div class="card wish">${mascot('dance', 72)}<div style="flex:1"><b>${esc(L(`${fmtNum(yr, 0).replace(/,/g, '')} সালটা কেমন গেল`, `How ${yr} went`))}</b><small class="mut" style="display:block">${esc(L(`১২ মাসে সম্পদ ${fmtShort(a)} থেকে ${fmtShort(b)} — ${g >= 0 ? 'বেড়েছে' : 'কমেছে'} ${fmtShort(Math.abs(g))}। নতুন বছর শুভ হোক!`, `In 12 months: ${fmtShort(a)} → ${fmtShort(b)} (${g >= 0 ? '+' : '−'}${fmtShort(Math.abs(g))}). Happy new year!`))}</small><button class="btn xs soft" style="margin-top:8px" data-act="yeOk" data-y="${yr}">${esc(L('ধন্যবাদ', 'Thanks'))}</button></div></div>`;
}
acts.yeOk = el => { saveSettings({ yeDone: Number(el.dataset.y) }); rerender(); };
/** several terms that ended on the same day → one button */
export function renewMany() {
  const g = {}; for (const x of accRows()) { const r = x.r; if (r.matured && r.maturity && x.a.status !== 'closed' && (r.kind === 'lump') && r.gross != null) (g[r.maturity] = g[r.maturity] || []).push(x); }
  const best = Object.entries(g).filter(([, l]) => l.length >= 2).sort((a, b) => b[1].length - a[1].length)[0]; if (!best) return '';
  return `<div class="card wish">${mascot('bell', 56)}<div style="flex:1"><b>${esc(L(`${fmtNum(best[1].length)}টি হিসাবের মেয়াদ একই দিনে (${fmtDate(best[0])}) শেষ`, `${fmtNum(best[1].length)} accounts ended on ${fmtDate(best[0])}`))}</b><small class="mut" style="display:block">${esc(L('একই শর্তে সবগুলো একসাথে নবায়ন করা যায়', 'Renew all on the same terms in one go'))}</small><button class="btn xs" style="margin-top:8px" data-act="renewMany" data-ids="${esc(best[1].map(x => x.a.id).join(','))}">${icon('refresh')} ${esc(L('সব নবায়ন', 'Renew all'))}</button></div></div>`;
}
acts.renewMany = async el => {
  const xs = el.dataset.ids.split(',').map(find).filter(Boolean); if (!xs.length) return;
  const sum = xs.reduce((s, x) => s + Math.round((x.r.gross - x.r.tax) * 100) / 100, 0);
  if (!await confirmSheet({ title: L(`${fmtNum(xs.length)}টি একসাথে নবায়ন?`, `Renew ${fmtNum(xs.length)} together?`), text: L(`প্রতিটি আগের শর্তে (হার, মেয়াদ) চলবে; মোট নতুন জমা ${fmtMoney(sum)}। পুরনো মেয়াদ ইতিহাসে থাকবে।`, `Each renews on its own terms; total new deposits ${fmtMoney(sum)}. Old terms stay in history.`), ok: L('সব নবায়ন', 'Renew all') })) return;
  for (const { a, r } of xs) { const principal = Math.round((r.gross - r.tax) * 100) / 100; put('accounts', { ...a, principal, start: r.maturity || todayISO(), status: 'active', pd: undefined, renewals: [...(a.renewals || []), { date: r.maturity, start: r.start, rate: r.rate, principal: a.principal, deposit: r.deposit, gross: r.gross, interest: r.interest, tax: r.tax, excise: r.excise, net: r.net }] }); }
  toast(L('নবায়ন হয়েছে ✓', 'Renewed ✓')); rerender();
};

/* ---------- receipt / certificate photos (stay on this device, encrypted with the rest) ---------- */
const pack = async f => {
  const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
  const c = document.createElement('canvas'), k = Math.min(1, 1000 / Math.max(img.width, img.height)); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .72);
};
const docsHtml = a => `<h3>${esc(L('রসিদ / সার্টিফিকেটের ছবি', 'Receipt / certificate photos'))}</h3><p class="mut sm" style="margin:6px 0 10px">${esc(L('ছবি শুধু এই ফোনে, অন্য সব তথ্যের মতো সুরক্ষিত থাকে। সর্বোচ্চ ৪টি।', 'Photos stay on this device with the rest of your data. Up to 4.'))}</p>
  <div class="docs">${(a.docs || []).map((d, i) => `<div class="dc"><button data-act="docView" data-id="${esc(a.id)}" data-i="${i}"><img src="${d.img}" alt=""></button><button class="x" data-act="docDel" data-id="${esc(a.id)}" data-i="${i}" aria-label="delete">${icon('trash')}</button></div>`).join('')}</div>
  ${(a.docs || []).length < 4 ? `<label class="btn block" style="cursor:pointer;margin-top:10px">${icon('upload')} ${esc(L('ছবি যোগ করুন', 'Add photo'))}<input type="file" accept="image/*" hidden data-change="docAdd" data-id="${esc(a.id)}"></label>` : ''}`;
acts.docsOpen = el => { const x = find(el.dataset.id); if (x) sheet(docsHtml(x.a)); };
changes.docAdd = async el => {
  const f = el.files[0], x = find(el.dataset.id); el.value = ''; if (!f || !x) return;
  try { const img = await pack(f); put('accounts', { ...x.a, docs: [...(x.a.docs || []), { id: Date.now().toString(36), t: todayISO(), img }].slice(0, 4) }); closeSheet(); toast(L('ছবি রাখা হয়েছে ✓', 'Photo saved ✓')); rerender(); setTimeout(() => acts.docsOpen({ dataset: { id: x.a.id } }), 250); }
  catch { toast(L('ছবিটি পড়া গেল না', 'Could not read that picture')); }
};
acts.docView = el => { const x = find(el.dataset.id), d = x?.a.docs?.[Number(el.dataset.i)]; if (d) sheet(`<img src="${d.img}" style="width:100%;border-radius:12px" alt=""><p class="mut sm" style="text-align:center;margin-top:8px">${esc(fmtDate(d.t))}</p><button class="btn soft block" data-act="docsOpen" data-id="${esc(x.a.id)}">${esc(L('ফিরুন', 'Back'))}</button>`); };
acts.docDel = async el => { const x = find(el.dataset.id); if (!x) return; if (!await confirmSheet({ title: L('ছবিটি মুছবেন?', 'Delete this photo?'), text: '', ok: L('মুছুন', 'Delete'), danger: true })) return; put('accounts', { ...x.a, docs: (x.a.docs || []).filter((_, i) => i !== Number(el.dataset.i)) }); rerender(); acts.docsOpen({ dataset: { id: x.a.id } }); };

/** one-time celebration when total wealth crosses a round figure */
const MILES = [100000, 500000, 1000000, 2500000, 5000000, 10000000, 25000000, 50000000, 100000000];
export function milestone(total) {
  const done = Number(settings().mile) || 0, m = [...MILES].reverse().find(x => total >= x);
  if (!m || m <= done) return '';
  return `<div class="card wish">${mascot('cheer', 64)}<div style="flex:1"><b>${esc(L(`মাইলফলক! সম্পদ ${fmtShort(m)} ছাড়িয়েছে`, `Milestone! Your wealth passed ${fmtShort(m)}`))}</b><small class="mut" style="display:block">${esc(L('নিয়মিত জমানোর ফল — চালিয়ে যান', 'The result of steady saving — keep going'))}</small></div><button class="btn xs soft" data-act="mileOk" data-m="${m}">${esc(L('ঠিক আছে', 'OK'))}</button></div>`;
}
acts.mileOk = el => { saveSettings({ mile: Number(el.dataset.m) }); rerender(); };
