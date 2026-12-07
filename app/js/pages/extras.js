// Smaller helpers people asked for: "I need money" advice, calendar reminders, share-app link, delete-all.
import { S, live, put, remove, settings, saveSettings } from '../store.js';
import { L, fmtMoney, fmtDate, fmtNum, fmtPct, typeName } from '../i18n.js';
import { esc, todayISO, parseNum, normDigits } from '../util.js';
import { $, acts, inputs, changes, submits, icon, fld, sheet, closeSheet, confirmSheet, toast } from '../ui.js';
import { totals, lienMap, activeRows, find, nowOf, accTitle, bankShort, profile, rows, bankBadge, instOf } from '../data.js';
import { isWallet, balanceOf } from '../flow.js';
import { earlyCalc } from './detail.js';
import { snapNow } from '../snap.js';
import { go, rerender } from '../main.js';
import { startCopy } from './add.js';
import { bankKey, colorsFromImage, setBrandOverrides } from '../brand.js';
import { dev } from '../device.js';

/* ---------- "I need money": which accounts to touch, cheapest first ---------- */
let amt = '';
function plan(need) {
  const er = Number(settings().earlyRate ?? 4), c = [];
  const lien = lienMap();
  for (const x of activeRows()) {
    const { a, r } = x; if (lien[a.id]) continue;      // under lien: the bank holds it, so it can't be broken or withdrawn
    if (isWallet(a)) { const v = balanceOf(a); if (v > 0) c.push({ x, kind: 'cash', get: v, loss: 0, part: true }); continue; }
    if (r.prog?.type === 'market') { const v = nowOf(x).value; if (v > 0) c.push({ x, kind: 'fund', get: v, loss: 0, part: true }); continue; }
    if (r.matured) { c.push({ x, kind: 'matured', get: r.net, loss: 0 }); continue; }
    if (r.kind === 'open') continue;
    const e = earlyCalc(x, er); if (e.net > 0) c.push({ x, kind: 'break', get: e.net, loss: e.lose });
  }
  const rank = { cash: 0, matured: 1, fund: 2, break: 3 };
  c.sort((p, q) => rank[p.kind] - rank[q.kind] || (p.loss / p.get) - (q.loss / q.get));
  const pick = []; let left = need, got = 0, lost = 0;
  const add = (i, take) => { pick.push({ ...i, take }); left -= take; got += take; lost += i.loss; };
  for (const i of c.filter(i => i.kind !== 'break')) { if (left <= 0) break; add(i, i.part ? Math.min(i.get, left) : i.get); }
  if (left > 0) {                                       // still short: break as little as possible, stop once covered
    const br = c.filter(i => i.kind === 'break'), one = br.filter(i => i.get >= left).sort((p, q) => p.loss - q.loss || p.get - q.get)[0];
    if (one) add(one, one.get);
    else {
      const ch = []; let s = 0;
      for (const i of br.sort((p, q) => (p.loss / p.get) - (q.loss / q.get))) { if (s >= left) break; ch.push(i); s += i.get; }
      /* drop any account that is not really needed: try removing the costliest first while the rest still covers the need */
      for (const i of ch.slice().sort((p, q) => q.loss - p.loss)) { if (s - i.get >= left) { ch.splice(ch.indexOf(i), 1); s -= i.get; } }
      for (const i of ch) add(i, i.get);
    }
  }
  /* an FDR can only be broken whole, so it may cover more than needed: give the surplus back to cash/funds taken earlier (funds first), so nothing is touched beyond the need */
  let extra = got - need;
  if (extra > 0 && left <= 0) for (const i of pick.slice().reverse()) { if (extra <= 0) break; if (!i.part) continue; const cut = Math.min(i.take, extra); i.take -= cut; extra -= cut; got -= cut; }
  for (let k = pick.length - 1; k >= 0; k--) if (pick[k].part && pick[k].take <= 0.5) pick.splice(k, 1);
  return { pick, got, lost, surplus: Math.max(0, got - need), short: Math.max(0, left), liquid: c.filter(i => i.kind === 'cash' || i.kind === 'fund').reduce((s, i) => s + i.get, 0) };
}
const body = () => {
  const need = parseNum(normDigits(amt)), p = Number.isFinite(need) && need > 0 ? plan(need) : null, lab = { cash: L('নগদ', 'Cash'), matured: L('মেয়াদ শেষ', 'Matured'), fund: L('ফান্ড', 'Fund'), break: L('আগে ভাঙতে হবে', 'Early break') };
  const res = p ? `<div class="card">${p.pick.map(i => `<button class="set" style="width:100%;border:0;background:none;cursor:pointer;color:inherit;text-align:left" data-act="go" data-to="a/${esc(i.x.a.id)}"><div><b>${esc(accTitle(i.x.a))}</b><small>${esc(lab[i.kind])}${i.loss > 0 ? ' · ' + esc(L('ক্ষতি ', 'loses ')) + esc(fmtMoney(Math.round(i.loss))) : ''}</small></div><b>${esc(fmtMoney(Math.round(i.take)))}</b></button>`).join('') || `<p class="mut sm">${esc(L('কিছু পাওয়া গেল না।', 'Nothing found.'))}</p>`}
    <div class="kv tot"><span>${esc(L('মোট হাতে পাবেন', 'You would get'))}</span><b>${esc(fmtMoney(Math.round(p.got)))}</b></div>${p.lost > 0 ? `<div class="kv"><span>${esc(L('আগে ভাঙার ক্ষতি (আনুমানিক)', 'Early-break loss (estimate)'))}</span><b>${esc(fmtMoney(Math.round(p.lost)))}</b></div>` : ''}
    ${p.surplus > 0 ? `<p class="mut sm" style="margin-top:8px">${esc(L(`ভাঙা মেয়াদি হিসাবটি পুরোটাই আসে, তাই প্রয়োজনের চেয়ে ${fmtMoney(Math.round(p.surplus))} বেশি হাতে আসবে।`, `A term deposit breaks whole, so ${fmtMoney(Math.round(p.surplus))} more than needed comes to you.`))}</p>` : ''}${p.short > 0 ? `<p class="mut sm" style="color:var(--bad);margin-top:8px">${esc(L(`সব মিলিয়েও ${fmtMoney(Math.round(p.short))} কম পড়ছে।`, `Still ${fmtMoney(Math.round(p.short))} short even with everything.`))}</p>` : ''}</div>
    <p class="mut sm" style="text-align:center">${esc(L('ক্রম: নগদ → মেয়াদ শেষ → ফান্ড → কম ক্ষতির আগে-ভাঙা। শুধু পরামর্শ — অ্যাপ কিছু বদলায় না।', 'Order: cash → matured → funds → cheapest early breaks. Advice only — nothing is changed.'))}</p>` : '';
  return `<div class="card">${fld(L('কত টাকা লাগবে? (৳)', 'How much do you need? (৳)'), `<input id="needAmt" value="${esc(amt)}" inputmode="decimal" data-input="needAmt" autofocus>`)}</div><div id="needRes">${res}</div>`;
};
export const Need = { html: () => ({ title: L('টাকা লাগবে?', 'Need money?'), body: body() }) };
inputs.needAmt = el => { amt = el.value; const e = $('#needRes'); if (e) e.innerHTML = body().split('<div id="needRes">')[1].slice(0, -6); };

/* ---------- calendar reminders (.ics) ---------- */
const stamp = d => d.replace(/-/g, '');
const esc2 = s => String(s).replace(/[,;\\]/g, m => '\\' + m);
acts.icsAcc = el => {
  const x = find(el.dataset.id); if (!x) return; const { a, r } = x, today = todayISO(), ev = [];
  if (r.maturity && r.maturity >= today) ev.push([r.maturity, L('মেয়াদ শেষ: ', 'Matures: ') + accTitle(a)]);
  if (r.kind === 'inst' && r.prog?.items) for (const i of r.prog.items) { const d = i.sd || i.date; if (!i.paid && d >= today) ev.push([d, L('কিস্তি: ', 'Instalment: ') + accTitle(a) + ' ' + fmtMoney(i.amt)]); }
  if (!ev.length) return toast(L('সামনে কোনো তারিখ নেই', 'No upcoming dates'));
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Save Track Invest//BN'];
  ev.slice(0, 80).forEach(([d, t], k) => { const n = new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10); lines.push('BEGIN:VEVENT', `UID:sti-${a.id}-${k}@local`, `DTSTAMP:${stamp(today)}T000000Z`, `DTSTART;VALUE=DATE:${stamp(d)}`, `DTEND;VALUE=DATE:${stamp(n)}`, `SUMMARY:${esc2(t)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc2(t)}`, 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT'); });
  lines.push('END:VCALENDAR'); downloadBytes(lines.join('\r\n'), 'reminders.ics', 'text/calendar'); toast(L(`${fmtNum(Math.min(ev.length, 80))}টি রিমাইন্ডার — ফাইলটি খুললে ক্যালেন্ডারে যোগ হবে`, `${Math.min(ev.length, 80)} reminders — open the file to add them to your calendar`));
};
acts.copyAcc = el => { const x = find(el.dataset.id); if (!x) return; go('add'); startCopy(x.a); rerender(); };



/* ---------- delete everything (a restore point is made first) ---------- */
acts.deleteAll = async () => {
  if (!await confirmSheet({ title: L('সব হিসাব মুছবেন?', 'Delete all accounts?'), text: L('সব হিসাব মুছে যাবে। মোছার আগে একটি রিস্টোর পয়েন্ট রাখা হবে, ব্যাকআপ পাতা থেকে ফেরানো যাবে।', 'All accounts will be removed. A restore point is saved first; you can bring it back from the Backup page.'), ok: L('পরের ধাপ', 'Next'), danger: true })) return;
  if (!await confirmSheet({ title: L('সত্যিই নিশ্চিত?', 'Really sure?'), text: L('এটি সব প্রোফাইলের সব হিসাব মুছবে।', 'This removes every account in every profile.'), ok: L('হ্যাঁ, সব মুছুন', 'Yes, delete all'), danger: true })) return;
  await snapNow('before-delete'); for (const a of live('accounts')) remove('accounts', a.id); toast(L('সব মুছে গেছে। রিস্টোর পয়েন্ট থেকে ফেরানো যাবে।', 'All deleted. Restorable from restore points.')); go('home', { replace: true });
};

/* ---------- share the app: link ---------- */
export const shareHtml = () => `<div class="card" style="text-align:center"><h3 style="margin-bottom:6px">${esc(L('অ্যাপটি অন্যকে দিন', 'Share this app'))}</h3><p class="mut sm" style="margin-bottom:10px">${esc(L('লিংকটি পাঠান। খুলে “হোম স্ক্রিনে যোগ করুন” চাপলেই ইনস্টল। আপনার তথ্য যাবে না।', 'Send the link; open it and tap “Add to home screen” to install. Your data is not shared.'))}</p><div class="row2" style="grid-template-columns:1fr"><button class="btn soft" data-act="shareLink">${icon('share')} ${esc(L('পাঠান', 'Send'))}</button><button class="btn soft" data-act="famSnap">${icon('users')} ${esc(L('পরিবারের জন্য সারাংশ (শুধু দেখার)', 'Family summary (view only)'))}</button></div></div>`;
const appUrl = () => location.origin + location.pathname.replace(/index\.html$/, '');
acts.copyLink = async () => { try { await navigator.clipboard.writeText(appUrl()); toast(L('লিংক কপি হয়েছে ✓', 'Link copied ✓')); } catch { toast(appUrl()); } };
acts.shareLink = async () => { try { if (navigator.share) await navigator.share({ title: 'Save, Track, & Invest', url: appUrl() }); else await acts.copyLink(); } catch { /* cancelled */ } };

/* ---------- a better rate somewhere else in the user's own list ---------- */
export function similarNote(x) {
  const { a, r } = x; if (!(r.rate > 0) || isWallet(a)) return '';
  const best = activeRows().filter(y => y.a.id !== a.id && y.a.type === a.type && y.r.rate > r.rate).sort((p, q) => q.r.rate - p.r.rate)[0]; if (!best) return '';
  return `<div class="kv"><span>${esc(L('একই ধরনের সর্বোচ্চ হার (আপনার অন্য হিসাবে)', 'Best rate on your other accounts of this kind'))}</span><b>${esc(fmtPct(best.r.rate))} <small class="mut">${esc(bankShort(best.a.bank))}</small></b></div>`;
}

/* ---------- the user's own bank logo → colours + monogram replaced (stays on this device) ---------- */
export const readSmall = async f => {
  const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
  const c = document.createElement('canvas'), k = Math.min(1, 112 / Math.max(img.width, img.height)); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
};
changes.logoFile = async el => {
  const f = el.files[0], bank = el.dataset.bank, id = el.dataset.id; el.value = ''; if (!f || (!bank && !id)) return;
  try {
    const small = await readSmall(f);
    const col = await colorsFromImage(small), key = bankKey(bank), st = settings();
    saveSettings({ bankLogos: { ...(st.bankLogos || {}), [key]: small }, bankColors: col ? { ...(st.bankColors || {}), [key]: col } : (st.bankColors || {}) });
    setBrandOverrides(settings().bankColors, settings().bankLogos); closeSheet(); toast(L('লোগো বসেছে ✓', 'Logo set ✓')); rerender();
  } catch { toast(L('ছবিটি পড়া গেল না', 'Could not read that picture')); }
};
const pickBtn = (label, attr) => `<label class="btn soft block" style="margin-bottom:8px;cursor:pointer">${icon('upload')} ${esc(label)}<input type="file" accept="image/*" hidden data-change="logoFile" ${attr}></label>`;
acts.logoSheet = el => {
  const x = find(el.dataset.id); if (!x) return; const a = x.a, fund = ['mfund', 'share', 'tbill'].includes(a.type), inst = instOf(a);
  /* one logo per institution NAME: saved once, reused by every account / statement / card with that name, and its main colour drives the card colour */
  sheet(`<h3>${esc(L('লোগো', 'Logo'))}</h3><p class="mut sm" style="margin:6px 0 12px">${esc(L('এই নামের প্রতিষ্ঠানের লোগো একবার দিলেই মনে থাকবে — একই নামে পরে যা-ই যোগ করুন নিজে বসে যাবে, আর লোগোর প্রধান রং কার্ডে আসবে। ছবি শুধু আপনার ফোনে থাকে।', 'Add a logo once for an institution name and it is remembered — anything added later with the same name gets it automatically, and the logo’s main colour colours the card. Pictures stay on your device.'))}</p>
    ${inst ? pickBtn((fund ? L('ব্রোকারেজ/প্রতিষ্ঠান: ', 'Brokerage / institution: ') : L('ব্যাংক/প্রতিষ্ঠান: ', 'Bank / institution: ')) + bankShort(inst), `data-bank="${esc(inst)}"`) : ''}
    ${fund && a.bank && a.bank !== inst ? pickBtn(L('অ্যাসেট ম্যানেজার: ', 'Asset manager: ') + bankShort(a.bank), `data-bank="${esc(a.bank)}"`) : ''}
    <button class="btn soft block" data-act="logoClear" data-id="${esc(a.id)}">${icon('trash')} ${esc(L('মুছে ডিফল্টে ফিরুন', 'Remove and use default'))}</button>`);
};
acts.logoClear = el => {
  const x = find(el.dataset.id); if (!x) return; const a = x.a, st = settings(), L1 = { ...(st.bankLogos || {}) }, C1 = { ...(st.bankColors || {}) };
  [a.bank, a.broker, instOf(a)].filter(Boolean).forEach(n => { const k = bankKey(n); delete L1[k]; delete C1[k]; });
  saveSettings({ bankLogos: L1, bankColors: C1 }); setBrandOverrides(C1, L1);
  const { pic, ...rest } = a; put('accounts', rest); closeSheet(); toast(L('ডিফল্ট আইকন ✓', 'Default icon ✓')); rerender();
};

/* ---------- what the money is worth after inflation (the rate is the user's to set) ---------- */
export function inflNote(x) {
  const { r } = x; if (!r.maturity || !(r.net > 0)) return '';
  const inf = Number(settings().inflation ?? 8), yrs = Math.max(0, (Date.parse(r.maturity) - Date.parse(todayISO())) / 864e5 / 365), real = r.net / Math.pow(1 + inf / 100, yrs);
  if (yrs < 0.25) return '';
  return `<div class="kv"><span>${esc(L(`মুদ্রাস্ফীতি ${fmtNum(inf)}% ধরলে আজকের মূল্যে`, `In today's money at ${fmtNum(inf)}% inflation`))}</span><b>≈ ${esc(fmtMoney(Math.round(real)))}</b></div><button class="link" data-act="inflRate">${esc(L('মুদ্রাস্ফীতির হার বদলান', 'Change inflation rate'))}</button>`;
}
acts.inflRate = () => sheet(`<form data-submit="inflSave"><h3>${esc(L('মুদ্রাস্ফীতির হার', 'Inflation rate'))}</h3>${fld(L('বছরে কত % (আপনার ধারণা)', 'Yearly % (your estimate)'), `<input name="r" value="${esc(settings().inflation ?? 8)}" inputmode="decimal">`)}<button class="btn block" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></form>`);
submits.inflSave = f => { const v = parseNum(normDigits(f.r.value)); if (Number.isFinite(v) && v >= 0 && v < 60) { saveSettings({ inflation: v }); closeSheet(); rerender(); } };

/* ---------- a short look back at the last 7 days, shown on Sundays (hide for the week with ✕) ---------- */
export function weekCard() {
  const t = todayISO(), dow = new Date(t + 'T00:00:00Z').getUTCDay(), wk = new Date(Date.parse(t) - dow * 864e5).toISOString().slice(0, 10);
  if (dow !== 0 || dev.get().weekSeen === wk) return '';
  const from = new Date(Date.parse(t) - 7 * 864e5).toISOString().slice(0, 10); let n = 0, net = 0, inst = 0;
  for (const x of rows()) { for (const h of Array.isArray(x.a.payHist) ? x.a.payHist : []) if (h.d >= from && h.d <= t) { n++; net += Number(h.net) || 0; } for (const i of Array.isArray(x.r.prog?.items) ? x.r.prog.items : []) if (i.paid && (i.sd || i.date) >= from && (i.sd || i.date) <= t) inst++; }
  const ahead = activeRows().filter(x => x.r.maturity && x.r.maturity > t && x.r.maturity <= new Date(Date.parse(t) + 30 * 864e5).toISOString().slice(0, 10)).length;
  if (!n && !inst && !ahead) return '';
  return `<div class="card week" data-act="go" data-to="chart" style="cursor:pointer"><button class="x" data-act="weekHide" aria-label="x">${icon('x')}</button><b>${esc(L('এই সপ্তাহে', 'This week'))}</b><p class="mut sm" style="margin-top:6px">${[inst ? L(`${fmtNum(inst)}টি কিস্তি গেছে`, `${inst} instalments paid`) : '', n ? L(`সুদ এসেছে ${fmtMoney(Math.round(net))}`, `interest received ${fmtMoney(Math.round(net))}`) : '', ahead ? L(`আগামী ৩০ দিনে ${fmtNum(ahead)}টি মেয়াদ শেষ`, `${ahead} maturing in 30 days`) : ''].filter(Boolean).map(esc).join(' · ')}</p></div>`;
}
acts.weekHide = () => { const t = todayISO(), dow = new Date(t + 'T00:00:00Z').getUTCDay(); dev.set({ weekSeen: new Date(Date.parse(t) - dow * 864e5).toISOString().slice(0, 10) }); rerender(); };

export const headBadge = a => `<button class="lgb" data-act="logoSheet" data-id="${esc(a.id)}" aria-label="${esc(L('লোগো / ছবি', 'Logo / picture'))}">${bankBadge(a, 'lg')}<i>${icon('upload')}</i></button>`;
export const nameEditBtn = () => '';

acts.famSnap = async () => {
  const rows = activeRows(), tt = totals(), P = profile();
  const li = rows.map(x => `<tr><td>${esc(x.a.nick || x.a.bank || x.a.type)}</td><td>${esc(x.a.type)}</td><td style="text-align:right">${esc(fmtMoney(Math.round(nowOf(x).value)))}</td></tr>`).join('');
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(P?.name || '')} — ${esc(L('সারাংশ', 'Summary'))}</title><style>body{font:16px system-ui;margin:0;padding:18px;background:#f5f6fa;color:#1b2033}h1{font-size:1.2rem}.c{background:#fff;border-radius:16px;padding:14px;margin:12px 0}table{width:100%;border-collapse:collapse}td{padding:8px 4px;border-bottom:1px solid #e6e8f0}small{color:#667}</style><h1>${esc(P?.name || '')}</h1><small>${esc(L('এই ফাইলটি ', 'Snapshot of '))}${esc(fmtDate(todayISO()))}${esc(L(' তারিখের ছবি — শুধু দেখার জন্য, লাইভ নয়, কোনো পিন/গোপন তথ্য নেই।', ' — view only, not live, no PIN or secrets.'))}</small><div class="c"><small>${esc(L('মোট জমা', 'Total'))}</small><br><b style="font-size:1.6rem">${esc(fmtMoney(Math.round(tt.value ?? tt.total ?? 0)))}</b></div><div class="c"><table>${li}</table></div>`;
  const file = new File([html], 'summary-' + todayISO() + '.html', { type: 'text/html' });
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: file.name }); return; } } catch { return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast(L('ফাইল নামানো হয়েছে ✓', 'Downloaded ✓'));
};
