/* Achievement badges: earned once, kept for good. A badge record is tiny (id → tier + dates) and lives in
   settings.badges, so deleting or archiving the account behind it never takes the badge away.
   Anti-cheat without servers: a level must hold for 7 days (30 for wealth) before it is awarded, and demo
   accounts never count. */
import { L, fmtMoney, fmtNum, fmtDate, typeName } from './i18n.js';
import { S, live, settings, saveSettings } from './store.js';
import { totals, activeRows, LIAB_TYPES } from './data.js';
import { liabParts } from './pages/hub.js';
import { esc, todayISO } from './util.js';
import { acts, sheet, closeSheet, toast, icon } from './ui.js';
import { rerender } from './main.js';

const TIER = [['ব্রোঞ্জ', 'Bronze', '#c8793a'], ['সিলভার', 'Silver', '#aab2bd'], ['গোল্ড', 'Gold', '#e9b82f'], ['প্লাটিনাম', 'Platinum', '#6fd3e8']];
const LOY = [['নিউবি', 'Newbie', '#8aa0b5'], ['ফ্রেশার', 'Fresher', '#c8793a'], ['জুনিয়র', 'Junior', '#aab2bd'], ['সিনিয়র', 'Senior', '#e9b82f'], ['ভেটেরান', 'Veteran', '#6fd3e8']];
const DAYS = { '02-21': ['ভাষা দিবস', 'Language Day'], '03-26': ['স্বাধীনতা দিবস', 'Independence Day'], '04-14': ['পহেলা বৈশাখ', 'Pohela Boishakh'], '05-01': ['মে দিবস', 'May Day'], '12-16': ['বিজয় দিবস', 'Victory Day'], '01-01': ['নতুন বছর', 'New Year'] };
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const real = () => live('accounts').filter(a => !a.demo);

/* ---- what can be earned: id → {ic, bn/en, tiers (thresholds), hold days, now(): current value, why(tier, value): text} ---- */
function defs() {
  const D = [];
  const tn = k => typeName(k);
  D.push({ id: 'loyal', ic: 'heart', bn: 'অ্যাপের সঙ্গী', en: 'Loyal user', loy: true, tiers: [0, 90, 365, 1095, 1825], hold: 0, now: () => { const s = settings().badges?.start; return s ? days(s, todayISO()) : -1; },
    why: (t, amt) => L(`${LOY[t][0]} — অ্যাপ ব্যবহার করছেন ${fmtNum([0, 3, 12, 36, 60][t])} ${t ? 'মাসের বেশি' : 'দিন থেকে'}`, `${LOY[t][1]} — using the app ${[0, 3, 12, 36, 60][t] ? 'for over ' + [0, 3, 12, 36, 60][t] + ' months' : 'since day one'}`) });
  D.push({ id: 'worth', ic: 'trend', bn: 'সম্পদের মাইলস্টোন', en: 'Wealth milestone', tiers: [1e5, 1e6, 2.5e6, 1e7], hold: 30, amt: true,
    now: () => { const a = totals(activeRows().filter(x => !x.a.demo)).value, d = liabParts().total; return a - d; },
    why: (t, amt) => amt ? L(`নেট সম্পদ ${fmtMoney([1e5, 1e6, 2.5e6, 1e7][t])} ছাড়িয়েছে`, `Net worth passed ${fmtMoney([1e5, 1e6, 2.5e6, 1e7][t])}`) : L('সম্পদ গড়ার একটি মাইলস্টোন পার হয়েছে', 'Passed a wealth-building milestone') });
  const groups = [['savings', 'piggy'], ['current', 'bank'], ['fdr', 'safe'], ['dps', 'repeat'], ['mis', 'coin'], ['double', 'layers'], ['sanchaya', 'shield'], ['prizebond', 'sparkle'], ['mfs', 'phone'], ['pf', 'umbrella'], ['pension', 'leaf'], ['insurance', 'heart'], ['mfund', 'fund'], ['share', 'trend'], ['tbill', 'doc']];
  for (const [k, ic] of groups) D.push({ id: 't-' + k, ic, bn: null, en: null, name: () => tn(k), tiers: [1, 3, 5, 10], hold: 7, now: () => real().filter(a => a.type === k).length,
    why: (t, amt, v) => L(`${tn(k)} — ${fmtNum([1, 3, 5, 10][t])}টি হিসাব`, `${tn(k)} — ${[1, 3, 5, 10][t]} account(s)`) });
  D.push({ id: 't-card', ic: 'card', bn: 'ক্রেডিট কার্ড', en: 'Credit cards', tiers: [1, 2, 3, 5], hold: 7, now: () => live('cards').filter(c => !c.demo).length, why: t => L(`${fmtNum([1, 2, 3, 5][t])}টি কার্ড যোগ করেছেন`, `${[1, 2, 3, 5][t]} card(s) added`) });
  D.push({ id: 't-loan', ic: 'coin', bn: 'ঋণের হিসাব', en: 'Loan tracking', tiers: [1, 2, 3, 5], hold: 7, now: () => real().filter(a => LIAB_TYPES.includes(a.type)).length + live('loans').filter(l => !l.demo).length, why: t => L(`${fmtNum([1, 2, 3, 5][t])}টি ঋণ ট্র্যাক করছেন`, `Tracking ${[1, 2, 3, 5][t]} loan(s)`) });
  D.push({ id: 'free', ic: 'check', bn: 'ঋণমুক্তির কারিগর', en: 'Debt crusher', tiers: [1, 2, 3, 5], hold: 7, now: () => real().filter(a => LIAB_TYPES.includes(a.type) && a.status === 'closed').length + live('loans').filter(l => l.status === 'closed').length, why: t => L(`${fmtNum([1, 2, 3, 5][t])}টি ঋণ সম্পূর্ণ শোধ`, `${[1, 2, 3, 5][t]} loan(s) fully repaid`) });
  D.push({ id: 'nom', ic: 'users', bn: 'নমিনি প্রস্তুত', en: 'Nominee ready', tiers: [3, 10, 20, 40], hold: 7, now: () => real().filter(a => !LIAB_TYPES.includes(a.type) && a.nominee).length, why: t => L(`${fmtNum([3, 10, 20, 40][t])}টি হিসাবে নমিনি দেওয়া`, `Nominee set on ${[3, 10, 20, 40][t]} accounts`) });
  D.push({ id: 'prize', ic: 'sparkle', bn: 'ভাগ্যবান', en: 'Lucky draw', tiers: [1, 3, 5, 10], hold: 0, now: () => real().reduce((s, a) => s + (a.prizes || []).filter(q => q.got !== false).length, 0), why: t => L(`${fmtNum([1, 3, 5, 10][t])}বার প্রাইজ বন্ডে পুরস্কার`, `${[1, 3, 5, 10][t]} prize-bond win(s)`) });
  D.push({ id: 'habit', ic: 'cal', bn: 'নিয়মিত হিসাব', en: 'Regular tracker', tiers: [3, 6, 12, 24], hold: 0, now: () => settings().badges?.months || 0, why: t => L(`${fmtNum([3, 6, 12, 24][t])} মাস অ্যাপে হিসাব দেখেছেন`, `Opened the app in ${[3, 6, 12, 24][t]} different months`) });
  return D;
}
const nameOf = d => d.name ? d.name() : L(d.bn, d.en);
const tierName = (d, t) => d.loy ? L(LOY[t][0], LOY[t][1]) : L(TIER[t][0], TIER[t][1]);
const tierCol = (d, t) => d.loy ? LOY[t][2] : TIER[t][2];

/** look at the data now; award what has been held long enough. Returns the list of newly earned badges. */
export function badgeTick() {
  if (!S.user || !S.profileId) return [];
  const st = settings(), B = structuredClone(st.badges || {}), today = todayISO(); B.earned ||= {}; B.pend ||= {}; B.day ||= {};
  const accs = real(); let ch = false; const fresh = [];
  if (!B.start && (accs.length || live('cards').filter(c => !c.demo).length || live('loans').filter(l => !l.demo).length)) { B.start = today; ch = true; }
  const ym = today.slice(0, 7); if (B.start && B.lastM !== ym) { B.lastM = ym; B.months = (B.months || 0) + 1; ch = true; }
  for (const d of defs()) {
    const v = d.loy ? (B.start ? days(B.start, today) : -1) : d.now(); let cand = -1; d.tiers.forEach((th, i) => { if (v >= th && v >= (d.loy ? 0 : 1)) cand = i; });
    if (d.loy && v < 0) cand = -1;
    const got = B.earned[d.id]?.t ?? -1, p = B.pend[d.id];
    if (cand > got) {
      if (!d.hold) { award(B, d, got, cand, today, fresh); ch = true; }
      else if (p && p.t <= cand && days(p.since, today) >= d.hold) { award(B, d, got, p.t, today, fresh); ch = true; if (cand > p.t) B.pend[d.id] = { t: cand, since: today }; else delete B.pend[d.id]; }
      else if (!p || p.t > cand) { B.pend[d.id] = { t: cand, since: today }; ch = true; }
    } else if (p) { delete B.pend[d.id]; ch = true; }
  }
  const md = today.slice(5); if (B.start && DAYS[md] && !B.day[today.slice(0, 4) + md]) { B.day[today.slice(0, 4) + md] = true; ch = true; fresh.push({ id: 'day-' + md, day: md }); B.earned['day-' + md] = { t: 0, at: { 0: today } }; }
  if (ch) saveSettings({ badges: B });
  return fresh;
}
function award(B, d, got, to, today, fresh) { const e = B.earned[d.id] || { t: -1, at: {} }; for (let t = got + 1; t <= to; t++) e.at[t] = today; e.t = to; B.earned[d.id] = e; fresh.push({ id: d.id, t: to }); }

/** the earned list for display, newest first */
export function earnedList() {
  const B = settings().badges || {}, E = B.earned || {}, out = [], ds = defs();
  for (const [id, e] of Object.entries(E)) {
    if (id.startsWith('day-')) { const m = DAYS[id.slice(4)]; if (m) out.push({ id, ic: 'sparkle', name: L(m[0], m[1]), tn: L('বিশেষ দিন', 'Special day'), col: '#e9b82f', t: 0, at: e.at?.[0] || '', why: () => L(`${m[0]}-তে অ্যাপে ছিলেন`, `You were here on ${m[1]}`), special: true }); continue; }
    const d = ds.find(x => x.id === id); if (!d) continue;
    out.push({ id, ic: d.ic, name: nameOf(d), tn: tierName(d, e.t), col: tierCol(d, e.t), t: e.t, at: e.at?.[e.t] || '', why: amt => d.why(e.t, amt, 0) });
  }
  return out.sort((a, b) => (b.at || '').localeCompare(a.at || ''));
}
export function homeBadges() {
  const B = settings().badges || {}, all = earnedList(), mode = B.show?.mode || 'recent';
  if (mode === 'custom') { const pick = B.show?.pick || []; const l = pick.map(id => all.find(x => x.id === id)).filter(Boolean); if (l.length) return l.slice(0, 3); }
  if (mode === 'best') { const seed = todayISO().replace(/-/g, ''); const h = s => [...s].reduce((q, c) => (q * 31 + c.charCodeAt(0)) % 9973, +seed % 9973); return [...all].sort((a, b) => b.t - a.t || h(a.id) - h(b.id)).slice(0, 3); }
  return all.slice(0, 3);
}
export const badgeChips = () => { const l = homeBadges(); return l.length ? `<button class="bdgrow" data-act="go" data-to="badges" aria-label="${esc(L('ব্যাজ', 'Badges'))}">${l.map(b => `<span class="bdg" style="--c:${b.col}" title="${esc(b.name + ' · ' + b.tn)}">${icon(b.ic)}</span>`).join('')}</button>` : ''; };

/* ---------------- page ---------------- */
export const Badges = { html() {
  const all = earnedList(), B = settings().badges || {}, mode = B.show?.mode || 'recent', pick = B.show?.pick || [];
  const seg = `<div class="seg" style="margin-bottom:12px">${[['recent', L('সম্প্রতি অর্জিত', 'Recent')], ['best', L('সেরা ৩', 'Best 3')], ['custom', L('নিজে বাছাই', 'My pick')]].map(([k, t]) => `<button class="${mode === k ? 'on' : ''}" data-act="bdgMode" data-k="${k}">${esc(t)}</button>`).join('')}</div>`;
  const grid = all.length ? `<div class="bgrid">${all.map(b => `<button class="bcard" style="--c:${b.col}" data-act="bdgOpen" data-id="${esc(b.id)}"><span class="bdg big">${icon(b.ic)}</span><b>${esc(b.name)}</b><small>${esc(b.tn)}</small>${mode === 'custom' && pick.includes(b.id) ? `<i class="pin">${icon('check')}</i>` : ''}</button>`).join('')}</div>`
    : `<div class="card empty"><div class="tic" style="--c:#e9b82f;width:64px;height:64px;margin:0 auto 12px">${icon('sparkle')}</div><h3>${esc(L('এখনো কোনো ব্যাজ নেই', 'No badges yet'))}</h3><p class="mut">${esc(L('হিসাব যোগ করে নিয়মিত ব্যবহার করুন — ব্যাজ নিজে নিজে আসবে।', 'Add accounts and keep using the app — badges arrive on their own.'))}</p></div>`;
  return { title: L('ব্যাজ', 'Badges'), body: `${all.length ? seg : ''}${grid}<p class="mut sm" style="margin-top:12px">${esc(L('ব্যাজ একবার পেলে স্থায়ী — হিসাব মুছলেও যায় না।', 'A badge is yours for good — deleting accounts never removes it.'))}</p>` };
} };
acts.bdgMode = el => { const B = structuredClone(settings().badges || {}); B.show = { ...(B.show || {}), mode: el.dataset.k }; saveSettings({ badges: B }); rerender(); };
acts.bdgOpen = el => { const b = earnedList().find(x => x.id === el.dataset.id); if (!b) return; const mode = (settings().badges?.show?.mode || 'recent');
  sheet(`<div style="text-align:center"><span class="bdg big" style="--c:${b.col};margin:0 auto 10px">${icon(b.ic)}</span><h3>${esc(b.name)}</h3><p style="color:${b.col};font-weight:700">${esc(b.tn)}</p><p class="mut" style="margin:8px 0">${esc(b.why(true))}</p><p class="mut sm">${esc(L('অর্জিত: ', 'Earned: '))}${esc(b.at ? fmtDate(b.at) : '—')}</p>
  <div class="acts3" style="margin-top:14px"><button class="act" data-act="bdgShare" data-id="${esc(b.id)}" data-amt="1">${icon('share')}${esc(L('অঙ্কসহ শেয়ার', 'Share with amount'))}</button><button class="act" data-act="bdgShare" data-id="${esc(b.id)}" data-amt="0">${icon('share')}${esc(L('অঙ্ক ছাড়া', 'Share without amount'))}</button>${mode === 'custom' ? `<button class="act" data-act="bdgPin" data-id="${esc(b.id)}">${icon('check')}${esc(L('হোমে রাখুন/সরান', 'Pin / unpin on home'))}</button>` : ''}</div></div>`); };
acts.bdgPin = el => { const B = structuredClone(settings().badges || {}), cur = B.show?.pick || [], id = el.dataset.id; B.show = { ...(B.show || {}), pick: cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id].slice(-3) }; saveSettings({ badges: B }); closeSheet(); rerender(); };
acts.bdgShare = async el => { const b = earnedList().find(x => x.id === el.dataset.id); if (!b) return; const amt = el.dataset.amt === '1';
  const c = document.createElement('canvas'); c.width = 720; c.height = 400; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 720, 400); gr.addColorStop(0, '#0f1b2d'); gr.addColorStop(1, '#1b2f4d'); g.fillStyle = gr; g.fillRect(0, 0, 720, 400);
  g.fillStyle = b.col; g.beginPath(); g.arc(120, 200, 70, 0, 7); g.fill(); g.fillStyle = '#0f1b2d'; g.font = 'bold 64px sans-serif'; g.textAlign = 'center'; g.fillText('★', 120, 222);
  g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = 'bold 40px sans-serif'; g.fillText(b.name, 220, 170); g.fillStyle = b.col; g.font = 'bold 30px sans-serif'; g.fillText(b.tn, 220, 215);
  g.fillStyle = '#c9d4e4'; g.font = '24px sans-serif'; g.fillText(b.why(amt), 220, 262, 460); g.font = '20px sans-serif'; g.fillStyle = '#8fa3c0'; g.fillText('Save, Track, & Invest', 220, 350);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')), file = new File([blob], 'badge.png', { type: 'image/png' });
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: b.name }); return; } } catch { return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'badge.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast(L('ছবি সেভ হয়েছে', 'Image saved')); };

/** called after every render: awards quietly, tells the user once */
let last = 0;
export function badgeAfterRender() { if (Date.now() - last < 60000) return; last = Date.now(); const f = badgeTick(); if (f.length) { const d = defs().find(x => x.id === f[0].id), m = f[0].day ? DAYS[f[0].day] : null; toast('🏅 ' + L('নতুন ব্যাজ: ', 'New badge: ') + (m ? L(m[0], m[1]) : nameOf(d) + ' · ' + tierName(d, f[0].t))); rerender(); } }
