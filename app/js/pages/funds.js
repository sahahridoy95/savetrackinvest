// Mutual funds: BO account (linked to a bank account) → asset manager → fund. SIP / lump sum, units & NAV.
import { logoField } from '../logofield.js';
import { dseCodes, codeOf, mfNames } from '../dse.js';
import { nomFields, readNoms } from '../noms.js';
import { bankPick, readBank } from '../linkpick.js';
import { emo } from '../faces.js';
import { ui, setUi, S, put, remove, newId, suggestions, addSugg, settings, saveSettings } from '../store.js';
import { L, fmtMoney, fmtShort, fmtNum, fmtDate, fmtPct } from '../i18n.js';
import { esc, todayISO, parseNum, normDigits, isISO, addMonths, addDays, diffDays, navPush } from '../util.js';
const num0 = v => Number(v) || 0;
import { acts, inputs, changes, submits, icon, fld, sheet, closeSheet, confirmSheet, toast, ring, kv, finishMoney } from '../ui.js';
import { DEBT_FUND, maskBtn, fundKey, rows as allRows, idSel, boGroups, sipAmtOn, fundRows, find, nowOf, typeUI, accTitle, bankBadge, holders, bankShort, profile } from '../data.js';
import { headBadge, nameEditBtn } from './extras.js';
import '../banks.js';
import { go, rerender } from '../main.js';
import { undoBar } from './detail.js';
import { confirmEvent, balDateOf } from '../flow.js';
/** the user just did this trade: take it out of / put it into the linked savings account straight away */
const settleLot = (a, lot, i) => { const w = a.boWallet && allRows().find(y => y.a.id === a.boWallet)?.a; if (!w || !(Number(lot.amt) > 0) || !(lot.d > balDateOf(w))) return; const amt = (Number(lot.amt) || 0), fee = Number(lot.fee) || 0; put('accounts', confirmEvent(w, { key: fundKey(lot, i, a), date: lot.d, amt: Math.round((lot.sell ? amt - fee : -(amt + fee)) * 100) / 100, name: accTitle(a), kind: 'fund' })); };
import { xCard } from '../extrafields.js';
import { divCal } from '../sharedbits.js';

const col = typeUI('mfund')[1], n$ = v => { const x = parseNum(normDigits(String(v ?? ''))); return Number.isFinite(x) ? x : NaN; };
/** annualised return (XIRR) from the dated buys and today's value; null when it can't be worked out */
export function xirr(lots, value, today) {
  const cf = (lots || []).filter(x => Number(x.amt) > 0 && x.d).map(x => ({ t: Date.parse(x.d) / 864e5, v: -Number(x.amt) })); if (!cf.length || !(value > 0)) return null;
  cf.push({ t: Date.parse(today) / 864e5, v: value }); const t0 = Math.min(...cf.map(c => c.t)); if (cf.at(-1).t - t0 < 60) return null;
  const f = r => cf.reduce((q, c) => q + c.v / Math.pow(1 + r, (c.t - t0) / 365), 0); let lo = -0.95, hi = 10; if (f(lo) * f(hi) > 0) return null;
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (f(lo) * f(m) <= 0) hi = m; else lo = m; } return (lo + hi) / 2 * 100;
}
const gain = (p, c) => (c > 0 ? p / c : 0);
const pill = v => `<span class="badge ${v >= 0 ? 'ok' : 'bad'}">${v >= 0 ? '▲' : '▼'} ${esc(fmtNum(Math.abs(v * 100).toFixed(1)))}%</span>`;
const bo4 = s => (s ? '•••• ' + String(s).replace(/\s/g, '').slice(-4) : '');

export const Funds = { html() {
  const gs = boGroups(), tv = gs.reduce((s, g) => s + g.value, 0), tc = gs.reduce((s, g) => s + g.cost, 0);
  if (!gs.length) return { title: '', body: `<div class="card empty">${emo('think', 104)}<h3>${esc(L('মিউচুয়াল ফান্ড', 'Mutual funds'))}</h3><p class="mut">${esc(L('BO অ্যাকাউন্টের অধীনে ফান্ড যোগ করুন · SIP বা এককালীন।', 'Add funds under your BO account · SIP or lump sum.'))}</p><p class="pluspt">${esc(L('নিচের (+) বাটন চাপুন', 'Tap the (+) below'))}</p></div>` };
  const hero = `<section class="hero"><div class="lab">${esc(L('ফান্ডে আজকের মূল্য', 'FUND VALUE TODAY'))}</div><div class="big" data-count="${Math.round(tv)}">${esc(fmtMoney(tv))}</div>
    <div class="two"><div class="mini"><small>${esc(L('বিনিয়োগ', 'Invested'))}</small><b>${esc(fmtShort(tc))}</b></div><div class="mini"><small>${esc(L('লাভ/ক্ষতি', 'Gain / loss'))}</small><b>${tv - tc >= 0 ? '+ ' : '− '}${esc(fmtShort(Math.abs(tv - tc)))} <small>(${esc(fmtNum(Math.round(Math.abs(gain(tv - tc, tc)) * 10000) / 100))}%)</small></b></div></div></section>`;
  const ff = ui.ffilter || {}, keep = x => (!ff.type || x.a.type === ff.type) && (!ff.pl || (ff.pl === 'gain' ? (x.r.prog?.pl || 0) >= 0 : (x.r.prog?.pl || 0) < 0)), fv = x => nowOf(x).value || 0;
  const shown = gs.map(g => ({ ...g, rows: g.rows.filter(keep).sort((p, q) => ff.sort === 'gain' ? (q.r.prog?.pl || 0) - (p.r.prog?.pl || 0) : ff.sort === 'value' ? fv(q) - fv(p) : 0) })).filter(g => g.rows.length && (!ff.inst || (g.broker || '') === ff.inst));
  const chips = [ff.type && ['type', typeName(ff.type)], ff.inst && ['inst', ff.inst], ff.pl && ['pl', ff.pl === 'gain' ? L('লাভে', 'In profit') : L('ক্ষতিতে', 'In loss')]].filter(Boolean);
  const bar = `<div class="row" style="justify-content:space-between;margin:6px 0 10px"><div class="chips">${chips.map(([k, t]) => `<button class="chip on" data-act="ffClear" data-k="${k}">${esc(t)} ✕</button>`).join('')}</div><button class="btn xs soft" data-act="ffSheet">${icon('sliders')} ${esc(L('ফিল্টার ও সাজান', 'Filter & sort'))}</button></div>`;
  const list = shown.map(g => {
    const bank = g.boBank ? `${bankShort(g.boBank)}${g.boBankNo ? ' ' + bo4(g.boBankNo) : ''}` : '';
    return `<section class="card"><div class="row" style="justify-content:space-between;align-items:flex-start;flex-wrap:nowrap"><div style="min-width:0;flex:1"><b>${esc(g.bo ? g.idType + ' ' + bo4(g.bo) : L('ID নম্বর এখনো দেওয়া হয়নি', 'ID not added yet'))}</b><div class="mut sm">${esc([g.broker && g.boBranch ? g.broker + ' (' + g.boBranch + ')' : g.broker, g.via && g.viaApp ? L('অ্যাপ: ', 'via ') + g.viaApp : '', bank && L('ব্যাংক: ', 'Bank: ') + bank].filter(Boolean).join(' · ') || L('ব্রোকার/ব্যাংক যোগ করুন', 'Add broker / bank'))}</div></div>
      <button class="btn xs soft" data-act="boEdit" data-bo="${esc(g.bo)}">${icon(g.bo ? 'edit' : 'plus')}${g.bo ? '' : ' ' + esc(L('ID নম্বর', 'ID no.'))}</button></div>
      <div style="margin-top:10px">${g.rows.map(x => { const n = nowOf(x), pr = DEBT_FUND.includes(x.a.type) ? null : x.r.prog; return `<button class="acc" style="--tc:${col};margin:0 0 8px" data-act="go" data-to="a/${esc(x.a.id)}"><div class="hd">${bankBadge(x.a)}<div class="nm"><b>${esc(accTitle(x.a))}</b><small>${esc(x.a.bank || '')} · ${esc(DEBT_FUND.includes(x.a.type) ? (x.r.maturity ? L('মেয়াদ ', 'Matures ') + fmtDate(x.r.maturity) : typeName(x.a.type)) : x.a.type === 'share' ? L('শেয়ার', 'Shares') : x.a.fundMode === 'sip' ? 'SIP' : L('এককালীন', 'Lump sum'))}</small></div><div class="am"><b>${esc(fmtMoney(n.value))}</b>${pr && pr.cost > 0 && pr.price > 0 && !DEBT_FUND.includes(x.a.type) ? pill(pr.pct) : ''}</div></div></button>`; }).join('')}</div>
</section>`;
  }).join('');
  return { title: '', body: hero + `<div class="sec"><h3>${esc(L('BO অ্যাকাউন্ট ও ফান্ড', 'BO accounts & funds'))}</h3></div>` + bar + divCal() + (list || `<div class="card empty"><p class="mut">${esc(L('এই ফিল্টারে কিছু মেলেনি।', 'Nothing matches this filter.'))}</p></div>`) + `<button class="btn soft block" data-act="go" data-to="navs" style="margin-top:6px">${icon('trend')} ${esc(L('সব ফান্ডের NAV একসাথে', 'Update all NAVs'))}</button>` };
} };

/* ---------- add / edit fund ---------- */
const bos = () => boGroups().filter(g => g.bo);
let kindPick = 'mfund';
acts.fundKind = el => { const k = el.dataset.k; closeSheet(); if (DEBT_FUND.includes(k)) { go('add'); acts.pickKind({ dataset: { k } }); return; } kindPick = k; fundForm(null, el.dataset.bo || ''); };
acts.fundEdit = el => { const x = find(el.dataset.id); if (x) { kindPick = x.a.type; fundForm(x.a, x.a.bo || ''); } };
function fundForm(a, bo) {
  const g = bos().find(x => x.bo === bo) || {}, mgrs = [...new Set([...suggestions('amc'), ...suggestions('bank')])].slice(0, 30), mode = a?.fundMode || 'lump';
  sheet(`<form data-submit="fundSave" autocomplete="off"><h3>${esc(kindPick === 'share' ? (a ? L('শেয়ার সম্পাদনা', 'Edit shares') : L('নতুন শেয়ার', 'New shares')) : (a ? L('ফান্ড সম্পাদনা', 'Edit fund') : L('নতুন ফান্ড', 'New fund')))}</h3><input type="hidden" name="id" value="${esc(a?.id || '')}">
   ${fld(kindPick === 'share' ? L('ব্রোকারেজ হাউজ', 'Brokerage house') : L('অ্যাসেট ম্যানেজমেন্ট কোম্পানি', 'Asset management company'), `<input name="bank" required list="amcl" value="${esc(a?.bank || '')}" placeholder="${esc(L('যেমন: ICB AMCL, LankaBangla AMC', 'e.g. ICB AMCL, LankaBangla AMC'))}"><datalist id="amcl">${mgrs.map(m => `<option value="${esc(m)}">`).join('')}</datalist>`)}${logoField('bank', a?.bank || '')}
   ${fld(kindPick === 'share' ? L('কোম্পানির নাম/কোড', 'Company / code') : L('ফান্ডের নাম', 'Fund name'), `<input name="nick" required ${kindPick === 'share' ? '' : 'list="mfn"'} value="${esc(a?.nick || '')}">${kindPick === 'share' ? '' : `<datalist id="mfn">${mfNames().map(m => `<option value="${esc(m)}">`).join('')}</datalist>`}`)}
   ${fld(L('DSE ট্রেডিং কোড (দাম নিজে আসবে)', 'DSE trading code (price auto-updates)'), `<input name="code" list="dsec" autocapitalize="characters" value="${esc(a ? codeOf(a) : '')}" placeholder="${esc(kindPick === 'share' ? 'BRACBANK' : 'ICB3RDNRB')}"><datalist id="dsec">${dseCodes().map(m => `<option value="${esc(m)}">`).join('')}</datalist>`, kindPick === 'share' ? L('কোড দিলে প্রতিদিনের দাম নিজে আপডেট হয়', 'With a code the daily price updates itself') : L('শুধু DSE-তে তালিকাভুক্ত ফান্ডের জন্য। ওপেন-এন্ড ফান্ডের NAV ফান্ডের নাম মিললেই নিজে আসে', 'Only for DSE-listed funds. Open-end fund NAV arrives by itself when the fund name matches'))}
   <div class="fld" ${kindPick === 'share' ? 'hidden' : ''}><span class="lb">${esc(L('কীভাবে কিনছেন?', 'How do you buy?'))}</span><div class="seg"><button type="button" class="${mode === 'lump' ? 'on' : ''}" data-act="fMode" data-v="lump">${esc(L('এককালীন', 'Lump sum'))}</button><button type="button" class="${mode === 'sip' ? 'on' : ''}" data-act="fMode" data-v="sip">SIP</button></div><input type="hidden" name="mode" value="${mode}"></div>
   <div id="sipBox" ${mode === 'sip' ? '' : 'hidden'} class="row2">${fld(L('মাসিক SIP (৳)', 'Monthly SIP (৳)'), `<input name="sipAmt" inputmode="decimal" value="${esc(a?.sipAmt || '')}">`)}${fld(L('মাসের কত তারিখ', 'Day of month'), `<input name="sipDay" inputmode="numeric" value="${esc(a?.sipDay || '')}" placeholder="10">`)}</div>
   ${a ? '' : `<div id="firstBox" class="row2">${fld(L('প্রথম কেনা (৳)', 'First purchase (৳)'), `<input name="amt" inputmode="decimal" placeholder="10000" data-input="lotCalc">`)}${fld(L('তারিখ', 'Date'), `<input name="d" type="date" value="${todayISO()}">`)}</div>
   <div class="row2">${fld(kindPick === 'share' ? L('দাম (প্রতি শেয়ার)', 'Price per share') : L('NAV (প্রতি ইউনিট)', 'NAV per unit'), `<input name="nav" inputmode="decimal" data-input="lotCalc">`)}${fld(kindPick === 'share' ? L('শেয়ার সংখ্যা', 'Shares') : L('ইউনিট', 'Units'), `<input name="units" inputmode="decimal" data-input="lotCalc">`)}</div>`}
   ${kindPick === 'share' ? '' : `<div class="sec"><h3 style="font-size:.95rem">${esc(L('এক্সিট ফি (থাকলে)', 'Exit fee (if any)'))}</h3></div>${fld(L('কত সময়ের মধ্যে বিক্রি করলে ফি লাগে', 'Fee applies if sold within'), `<div class="row" style="gap:8px;flex-wrap:nowrap"><input name="xm" inputmode="numeric" value="${esc(a?.exitMonths || '')}" placeholder="12" style="flex:1 1 auto;min-width:0"><select name="xu" style="flex:0 0 96px;width:96px"><option value="m" ${a?.exitUnit !== 'd' ? 'selected' : ''}>${esc(L('মাস', 'months'))}</option><option value="d" ${a?.exitUnit === 'd' ? 'selected' : ''}>${esc(L('দিন', 'days'))}</option></select></div>`)}${fld(L('ফি কত', 'Fee'), `<div class="row" style="gap:8px;flex-wrap:nowrap"><input name="xv" inputmode="decimal" value="${esc(a?.exitVal || '')}" style="flex:1 1 auto;min-width:0"><select name="xt" style="flex:0 0 64px;width:64px"><option value="pct" ${a?.exitType !== 'flat' ? 'selected' : ''}>%</option><option value="flat" ${a?.exitType === 'flat' ? 'selected' : ''}>৳</option></select></div>`)}`}
   <div class="sec"><h3 style="font-size:.95rem">${esc(L('BO অ্যাকাউন্ট', 'BO account'))}</h3></div>
   ${fld(L('ID ধরন', 'ID type'), idSel(a?.idType)) + fld(L('ID নম্বর (BO / BP / Client)', 'ID number'), `<input name="bo" required inputmode="numeric" list="bol" value="${esc(a?.bo || bo || '')}"><datalist id="bol">${bos().map(x => `<option value="${esc(x.bo)}">`).join('')}</datalist>`)}
   ${channelFields({ via: a?.via ?? g.via, viaApp: a?.viaApp ?? g.viaApp, broker: a?.broker || g.broker, boBranch: a?.boBranch ?? g.boBranch }, kindPick === 'share')}
   ${bankPick(a?.boWallet || a?.boBank || g.boBank ? { boWallet: a?.boWallet || g.boWallet, boBank: a?.boBank || g.boBank, boBankNo: a?.boBankNo || g.boBankNo } : {})}
   <div class="row2"><button type="button" class="btn soft" data-act="closeSheet">${icon('x')}</button><button class="btn" type="submit">${icon('check')} ${esc(L('সংরক্ষণ', 'Save'))}</button></div></form>`);
}
/* how the fund was bought: directly with a brokerage, or through a third-party app · and the brokerage (+ branch) the BO / BP / Client ID sits under */
const channelFields = (g = {}, noBroker = false) => `${fld(L('কীভাবে কিনেছেন', 'How bought'), `<select name="via" data-change="viaTog"><option value="" ${g.via ? '' : 'selected'}>${esc(L('নিজে সরাসরি ব্রোকারেজ/প্রতিষ্ঠানে', 'Directly with the brokerage'))}</option><option value="app" ${g.via ? 'selected' : ''}>${esc(L('থার্ডপার্টি অ্যাপ/প্ল্যাটফর্ম হয়ে', 'Through a third-party app'))}</option></select>`, L('আপনার অবর্তমানে নমিনি যেন বুঝতে পারে কোথা থেকে কেনা', 'So your nominee knows where it was bought'))}<div id="viaBox" ${g.via ? '' : 'hidden'}>${fld(L('অ্যাপ/প্ল্যাটফর্মের নাম (যেমন বিনি)', 'App / platform name'), `<input name="viaApp" value="${esc(g.viaApp || '')}">`)}</div>${noBroker ? '' : fld(L('ব্রোকারেজ হাউজ / প্রতিষ্ঠান (যেমন মাইকা সিকিউরিটিজ)', 'Brokerage house / institution'), `<input name="broker" value="${esc(g.broker || '')}">`, L('BO / BP / Client ID এই প্রতিষ্ঠানের অধীনে থাকে', 'Your BO / BP / Client ID sits under this one')) }${fld(L('শাখা (ম্যানুয়ালি খুললে; অনলাইনে খুললে ফাঁকা)', 'Branch (if opened in person)'), `<input name="boBranch" value="${esc(g.boBranch || '')}">`)}`;
const readChannel = (f, brk) => ({ via: f.via.value ? 'app' : '', viaApp: f.via.value ? f.viaApp.value.trim() : '', broker: brk != null ? brk : f.broker.value.trim(), boBranch: f.boBranch.value.trim() });
changes.viaTog = el => { const b = el.form.querySelector('#viaBox'); if (b) b.hidden = !el.value; };
acts.fMode = el => { const f = el.closest('form'); f.mode.value = el.dataset.v; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); f.querySelector('#sipBox').hidden = el.dataset.v !== 'sip'; };
submits.fundSave = f => {
  const old = f.id.value ? find(f.id.value)?.a : null, bank = f.bank.value.trim(), nick = f.nick.value.trim(), bo = normDigits(f.bo.value).replace(/\s/g, '');
  if (!bank || !nick || !bo) return toast(L('অ্যাসেট ম্যানেজার, ফান্ড ও ID নম্বর দিন', 'Fill manager, fund and ID number'));
  const mode = f.mode.value, sipAmt = n$(f.sipAmt?.value), sipDay = n$(f.sipDay?.value);
  if (mode === 'sip' && !(sipAmt > 0)) return toast(L('SIP-এর পরিমাণ দিন', 'Enter the SIP amount'));
  const shared = { bo, idType: f.idType.value, ...readChannel(f, kindPick === 'share' ? bank : null), ...readBank(f, normDigits) };
  const rec = { ...(old || { id: newId(), profileId: S.profileId, status: 'active', type: kindPick === 'share' ? 'share' : 'mfund', start: f.d?.value && isISO(f.d.value) ? f.d.value : todayISO(), holder1: profile()?.name || '', accType: 'single' }), bank, nick, code: String(f.code?.value || '').trim().toUpperCase() || undefined, exitMonths: n$(f.xm?.value) || undefined, exitVal: n$(f.xv?.value) || undefined, exitType: f.xt?.value === 'flat' ? 'flat' : 'pct', exitUnit: f.xu?.value === 'd' ? 'd' : 'm', fundMode: mode, sipAmt: mode === 'sip' ? sipAmt : undefined, sipDay: mode === 'sip' && sipDay >= 1 && sipDay <= 31 ? sipDay : undefined, ...shared };
  if (!old) { const amt = n$(f.amt?.value), u = n$(f.units?.value), d = isISO(f.d.value) ? f.d.value : todayISO(); let amt2 = amt; const nv = n$(f.nav?.value); let u2 = u; if (!(amt2 > 0) && u2 > 0 && nv > 0) amt2 = u2 * nv; if (!(u2 > 0) && amt2 > 0 && nv > 0) u2 = amt2 / nv; if (amt2 > 0) { rec.lots = [{ lid: newId(), d, amt: Math.round(amt2 * 100) / 100, ...(u2 > 0 ? { units: Math.round(u2 * 1e4) / 1e4 } : {}), ...(nv > 0 ? { price: nv } : {}) }]; rec.principal = amt2; if (nv > 0) { rec.price = nv; rec.priceDate = d; } } else rec.lots = []; }
  put('accounts', rec); if (!old && rec.lots?.length) settleLot(rec, rec.lots[0], 0);
  [bank].forEach(b => addSugg('amc', b)); if (shared.boBank) addSugg('bank', shared.boBank);
  // one BO → one set of details for all its funds
  for (const x of fundRows()) if (x.a.bo === bo && x.a.id !== rec.id) put('accounts', { ...x.a, ...shared });
  closeSheet(); toast(L('সংরক্ষিত ✓', 'Saved ✓')); if (old) rerender(); else go('funds', { replace: false });
};
acts.boEdit = el => {
  const bo = el.dataset.bo || '', g = boGroups().find(x => x.bo === bo); if (!g) return;
  sheet(`<form data-submit="boSave"><h3>${esc(L('BO অ্যাকাউন্ট', 'BO account'))}</h3><input type="hidden" name="old" value="${esc(bo)}">
   ${fld(L('ID ধরন', 'ID type'), idSel(g.idType)) + fld(L('ID নম্বর', 'ID number'), `<input name="bo" required inputmode="numeric" value="${esc(g.bo)}">`)}${channelFields(g)}
   ${bankPick(g)}
   <button class="btn block" type="submit">${icon('check')} ${esc(L('সংরক্ষণ', 'Save'))}</button></form>`);
};
submits.boSave = f => {
  const bo = normDigits(f.bo.value).replace(/\s/g, ''); if (!bo) return;
  for (const x of fundRows()) if ((x.a.bo || '') === f.old.value) put('accounts', { ...x.a, bo, idType: f.idType.value, ...readChannel(f), ...readBank(f, normDigits) });
  closeSheet(); toast(L('সংরক্ষিত ✓', 'Saved ✓')); rerender();
};

/* ---------- buy / sell / NAV ---------- */
const lotSheet = (a, sell, amt = '') => sheet(`<form data-submit="lotSave"><h3>${esc(sell ? L('ইউনিট বিক্রি', 'Sell units') : a.fundMode === 'sip' ? L('SIP কিনেছি', 'SIP bought') : L('আরও কিনেছি', 'Bought more'))}</h3><input type="hidden" name="id" value="${esc(a.id)}"><input type="hidden" name="sell" value="${sell ? 1 : ''}">
  ${fld(L('তারিখ', 'Date'), `<input name="d" type="date" value="${todayISO()}">`)}
  <div class="row2">${fld(L('টাকা (৳)', 'Amount (৳)'), `<input name="amt" inputmode="decimal" value="${esc(amt)}" data-input="lotCalc">`)}${fld(L('NAV (প্রতি ইউনিট)', 'NAV per unit'), `<input name="nav" inputmode="decimal" value="${esc(!sell && a.priceDate !== todayISO() ? '' : (a.price || ''))}" data-input="lotCalc">`)}</div>
  ${fld(L('ইউনিট', 'Units'), `<input name="units" inputmode="decimal" data-input="lotCalc">`, L('দুটি দিলে তৃতীয়টি নিজে হিসাব হবে', 'Fill any two · the third is worked out'))}
  ${a.type === 'share' && !sell ? `<label class="row" style="gap:8px;margin:6px 0"><input type="checkbox" name="bonus"> <span>${esc(L('বোনাস শেয়ার (বিনামূল্যে পাওয়া · শুধু ইউনিট দিন)', 'Bonus shares (free · enter units only)'))}</span></label>` : ''}
  ${fld(L('ব্রোকার চার্জ (ঐচ্ছিক)', 'Broker charge (optional)'), `<input name="fee" inputmode="decimal" placeholder="0">`, sell ? L('দিলে বিক্রির টাকা থেকে কাটা হবে', 'If given, taken off the sale amount') : L('দিলে খরচের সাথে যোগ হবে', 'If given, added to your cost'))}<button class="btn block" type="submit">${icon('check')} ${esc(L('সংরক্ষণ', 'Save'))}</button></form>`);
inputs.lotCalc = (el) => {
  const f = el.closest('form'), v = n => n.value ? n$(n.value) : NaN, A = v(f.amt), N = v(f.nav), U = v(f.units);
  f.dataset.last = [...(f.dataset.last || '').split(',').filter(x => x && x !== el.name), el.name].slice(-2).join(',');
  const fill = (fld, val) => { if (Number.isFinite(val) && val > 0) f[fld].value = String(Math.round(val * 1e4) / 1e4); };
  const keep = f.dataset.last.split(',');
  if (!keep.includes('units') && A > 0 && N > 0) fill('units', A / N); else if (!keep.includes('amt') && U > 0 && N > 0) fill('amt', U * N); else if (!keep.includes('nav') && A > 0 && U > 0) fill('nav', A / U);
};
acts.fBuy = el => { const x = find(el.dataset.id); if (x) lotSheet(x.a, false); };
acts.fSell = el => { const x = find(el.dataset.id); if (x) lotSheet(x.a, true); };
acts.sipBought = el => { const x = find(el.dataset.id); if (x) lotSheet(x.a, false, sipAmtOn(x.a, todayISO().slice(0, 7))); };
submits.lotSave = f => {
  const x = find(f.id.value); if (!x) return closeSheet(); let amt = n$(f.amt.value), u = n$(f.units.value); const nav = n$(f.nav.value);
  if (!(amt > 0) && u > 0 && nav > 0) amt = u * nav; if (!(u > 0) && amt > 0 && nav > 0) u = amt / nav;
  const bonus = !!f.bonus?.checked && u > 0; if (bonus) amt = 0;
  if (!bonus && !(amt > 0)) return toast(L('টাকা বা (ইউনিট ও NAV) দিন', 'Enter the amount, or units and NAV'));
  const d = isISO(f.d.value) ? f.d.value : todayISO(), lot = { lid: newId(), d, amt: Math.round(amt * 100) / 100, ...(u > 0 ? { units: Math.round(u * 1e4) / 1e4 } : {}), ...(nav > 0 ? { price: nav } : {}), ...(n$(f.fee?.value) > 0 ? { fee: Math.round(n$(f.fee.value) * 100) / 100 } : {}), ...(f.sell.value ? { sell: true } : {}), ...(bonus ? { bonus: true } : {}) };
  const newest = !(x.a.priceDate && x.a.priceDate > d) && nav > 0;
  put('accounts', { ...x.a, lots: [...(x.a.lots || []), lot], ...(newest ? { price: nav, priceDate: d, navHist: navPush(x.a.navHist, d, nav) } : {}) }); settleLot(x.a, lot, (x.a.lots || []).length); closeSheet(); toast(lot.units ? L(`${fmtNum(lot.units)} ইউনিট ${f.sell.value ? 'বিক্রি' : 'জমা'} হলো ✓`, `${fmtNum(lot.units)} units ${f.sell.value ? 'sold' : 'added'} ✓`) : L('যোগ হয়েছে ✓', 'Added ✓')); rerender();
};
acts.sipChange = el => { const x = find(el.dataset.id); if (!x) return; const nm = new Date(); nm.setMonth(nm.getMonth() + 1); const ym = `${nm.getFullYear()}-${String(nm.getMonth() + 1).padStart(2, '0')}`; sheet(`<form data-submit="sipChangeSave"><h3>${esc(L('SIP কিস্তি বদল', 'Change the SIP instalment'))}</h3><input type="hidden" name="id" value="${esc(x.a.id)}"><p class="mut sm">${esc(L('নতুন অঙ্ক সেই মাস থেকে ধরা হবে। আগের কিস্তি ভুল থাকলে নিচের ঘরে ঠিক করুন, আগের লেনদেনও বদলে যাবে।', 'The new amount applies from that month. If earlier instalments were wrong, fix them below and the old transactions follow.'))}</p>${fld(L('নতুন মাসিক কিস্তি (৳)', 'New monthly instalment (৳)'), `<input name="amt" inputmode="decimal" required>`)}${fld(L('কোন মাস থেকে', 'From month'), `<input name="from" type="month" value="${ym}" required>`)}${fld(L('এর আগে কিস্তি ছিল (৳)', 'Before that it was (৳)'), `<input name="before" inputmode="decimal" value="${esc(sipAmtOn(x.a, '0000-00') || '')}">`, L('ভুল থাকলে ঠিক করুন · আগের কিস্তিগুলোও এই অঙ্কে ঠিক হয়ে যাবে', 'Correct it if wrong · earlier instalments are fixed to this amount'))}<button class="btn block" type="submit">${icon('check')} ${esc(L('সংরক্ষণ', 'Save'))}</button></form>`); };
submits.sipChangeSave = f => {
  const x = find(f.id.value), amt = n$(f.amt.value), from = f.from.value, before = n$(f.before?.value); if (!x || !(amt > 0) || !/^\d{4}-\d{2}$/.test(from)) return toast(L('অঙ্ক ও মাস দিন', 'Enter the amount and the month'));
  let ch = (x.a.sipChanges || []).filter(c0 => c0.from !== from).concat([{ from, amt }]).sort((p, q) => p.from.localeCompare(q.from)), lots = x.a.lots || [], base = x.a.sipAmt;
  if (before > 0) {                                  // the period just before the new amount: correct its instalment and the purchases already recorded in it
    const prev = ch.filter(c0 => c0.from < from).pop(), start = prev ? prev.from : '0000-00', cur = sipAmtOn({ ...x.a, sipChanges: ch.filter(c0 => c0.from < from) }, from.slice(0, 7));
    if (prev) ch = ch.map(c0 => c0.from === prev.from ? { ...c0, amt: before } : c0); else base = before;
    lots = lots.map(l => { const ym = String(l.d).slice(0, 7); if (l.sell || ym < start || ym >= from) return l; const old = Number(l.amt) || 0, nl = { ...l, amt: before }; if (l.price > 0) nl.units = Math.round(before / l.price * 1e4) / 1e4; else if (l.units > 0 && old > 0) nl.units = Math.round(l.units * before / old * 1e4) / 1e4; return nl; });
  }
  put('accounts', { ...x.a, sipChanges: ch, lots, ...(base != null ? { sipAmt: base } : {}) }); closeSheet(); toast(L('কিস্তি ও আগের লেনদেন ঠিক হয়েছে ✓', 'Instalment and earlier transactions updated ✓')); rerender();
};
acts.navPt = el => { const t = document.getElementById('navTip'); if (t) t.textContent = el.dataset.t; };
acts.fUnits = el => { const x = find(el.dataset.id); if (!x) return; sheet(`<form data-submit="unitsSave"><h3>${esc(L('বর্তমান ইউনিট', 'Units held now'))}</h3><input type="hidden" name="id" value="${esc(x.a.id)}">${fld(L('এখন মোট কত ইউনিট আছে', 'Total units you hold now'), `<input name="u" required inputmode="decimal" value="${esc(x.r.prog.units || '')}">`, L('বিনিয়োগের টাকা বদলায় না, শুধু ইউনিট ঠিক হয়', 'Invested money is unchanged; only the units are corrected'))}<button class="btn block" type="submit">${icon('check')} ${esc(L('সংরক্ষণ', 'Save'))}</button></form>`); };
submits.unitsSave = f => { const x = find(f.id.value), u = n$(f.u.value); if (!x || !(u > 0)) return toast(L('ইউনিট দিন', 'Enter the units')); put('accounts', { ...x.a, unitsOver: u, unitsOverAt: todayISO() }); closeSheet(); toast(L('সংরক্ষিত ✓', 'Saved ✓')); rerender(); };
acts.fNav = el => {
  const x = find(el.dataset.id); if (!x) return;
  sheet(`<form data-submit="navSave"><h3>${esc(L('আজকের NAV দিন', "Today's NAV"))}</h3><input type="hidden" name="id" value="${esc(x.a.id)}">${fld(L('প্রতি ইউনিটের দাম (৳)', 'Price per unit (৳)'), `<input name="p" required inputmode="decimal" value="${esc(x.a.price || '')}">`)}<button class="btn block" type="submit">${icon('check')} ${esc(L('সংরক্ষণ', 'Save'))}</button></form>`);
};
submits.navSave = f => { const x = find(f.id.value), p = n$(f.p.value); if (!x || !(p > 0)) return; put('accounts', { ...x.a, price: p, priceDate: todayISO(), navHist: navPush(x.a.navHist, todayISO(), p) }); closeSheet(); toast(L('আপডেট হয়েছে ✓', 'Updated ✓')); rerender(); };
acts.fDel = async el => {
  const x = find(el.dataset.id); if (!x) return;
  if (!(await confirmSheet({ title: L('ফান্ডটি মুছবেন?', 'Delete this fund?'), text: L('পরে "ফিরিয়ে আনুন" চাপলে ফেরত পাবেন।', 'You can undo right after.'), ok: L('মুছুন', 'Delete'), danger: true, item: accTitle(x.a), days: 3 }))) return;
  remove('accounts', x.a.id); go('funds', { replace: true }); undoBar();
};

/* ---------- one fund ---------- */
export function detail(x) {
  const { a, r } = x, p = r.prog, n = nowOf(x), known = p.price > 0 && p.units > 0, lots = (p.lots || []).slice().reverse(), div = (a.divs || []).filter(y => y.mode !== 'cip').reduce((s0, y) => s0 + (Number(y.amt) || 0), 0), tdep = (p.lots || []).filter(l => !l.sell).reduce((s0, l) => s0 + (Number(l.amt) || 0), 0), tg = (p.pl || 0) + (p.realized || 0) + div;
  const head = `<div class="dhead">${headBadge(a)}<div style="min-width:0"><h2>${esc(accTitle(a))}${nameEditBtn(a)}</h2><div class="ac">${esc(a.bank)} · ${esc(a.fundMode === 'sip' ? L('SIP', 'SIP') : L('এককালীন', 'Lump sum'))}</div></div></div>`;
  const today = `<section class="today"><div class="lab">${esc(L('আজকের মূল্য', 'Value today'))}</div><div class="today-row" style="display:flex;align-items:center;gap:14px;justify-content:space-between"><div class="big" data-count="${Math.round(n.value)}">${esc(fmtMoney(n.value))}</div>${known ? ring(Math.min(1, Math.abs(p.pct) * 5), { size: 64, color: p.pct >= 0 ? 'var(--ok)' : 'var(--bad)', label: (p.pct >= 0 ? '+' : '−') + fmtNum(Math.abs(p.pct * 100).toFixed(1)) + '%' }) : ''}</div>
    ${known ? '' : `<p class="mut sm" style="margin-top:8px">${esc(L('আজকের NAV দিলে লাভ-ক্ষতি দেখা যাবে।', "Add today's NAV to see gain / loss."))}</p>`}</section>
   <section class="card">${kv(L('মোট বিনিয়োগ', 'Invested'), esc(fmtMoney(p.cost)))}${known ? kv(L('লাভ / ক্ষতি', 'Gain / loss'), (p.pl >= 0 ? '+ ' : '− ') + esc(fmtMoney(Math.abs(p.pl))) + ` <small class="mut">(${p.pl >= 0 ? '+' : '−'}${esc(fmtNum(Math.round(Math.abs(gain(p.pl, p.cost)) * 10000) / 100))}%)</small>`) : ''}${known ? (() => { const x = xirr(p.lots, nowOf({ a, r }).value, todayISO()); const d0 = (p.lots || []).filter(l => !l.sell).map(l => l.d).sort()[0]; return x == null || !d0 || diffDays(d0, todayISO()) < 365 ? '' : kv(L('বার্ষিক রিটার্ন (XIRR)', 'Annual return (XIRR)'), (x >= 0 ? '+ ' : '− ') + esc(fmtNum(Math.abs(x).toFixed(1))) + '%'); })() : ''}${p.units > 0 ? kv(a.type === 'share' ? L('শেয়ার সংখ্যা', 'Shares') : L('ইউনিট', 'Units'), esc(fmtNum(p.units))) : ''}${p.avg > 0 ? kv(L('গড় কেনা দাম', 'Avg. buy price'), esc(fmtMoney(p.avg))) : ''}
    ${p.price > 0 ? kv(a.type === 'share' ? L('বাজারদর', 'Price') : 'NAV', esc(fmtMoney(p.price)) + (p.priceDate ? ` <small class="mut">${esc(fmtDate(p.priceDate))}</small>` : '')) : ''}${kv(L('বিক্রিতে লাভ', 'Realised gain'), esc(fmtMoney(p.realized || 0)))}${kv(L('ডিভিডেন্ড', 'Dividend'), esc(fmtMoney(div)) + ` <button class="link" data-act="fDiv" data-id="${esc(a.id)}" style="padding:0">+</button>`)}
    ${(() => { const fe = (a.lots || []).reduce((t, l) => t + (Number(l.fee) || 0), 0); return fe > 0 ? kv(L('মোট ফি/চার্জ দিয়েছেন', 'Total fees paid'), esc(fmtMoney(fe)) + (p.cost > 0 ? ` <small class="mut">(${esc(fmtPct(fe / p.cost * 100))})</small>` : '')) : ''; })()}
    ${tdep > 0 && known ? kv(L('মোট লাভ', 'Total gain'), (tg >= 0 ? '+ ' : '− ') + esc(fmtMoney(Math.abs(tg))), 'tot') + kv(L('মোট জমার ওপর লাভ', 'Absolute return'), esc(fmtPct(tg / tdep * 100))) : ''}</section>
   <section class="card">${kv(a.type === 'share' ? L('ব্রোকারেজ হাউজ', 'Brokerage house') : L('অ্যাসেট ম্যানেজার', 'Asset manager'), esc(a.bank))}${kv(L('BO নম্বর', 'BO number'), maskBtn('bo:' + a.id, a.bo))}${kv(L('ব্রোকার', 'Broker'), esc(a.broker || '—'))}${kv(L('লিংক করা ব্যাংক', 'Linked bank'), esc(bankShort(a.boBank) || '') + (a.boBankNo ? (a.boBank ? ' · ' : '') + maskBtn('bb:' + a.id, a.boBankNo) : (a.boBank ? '' : '—')))}${kv(L('হিসাবধারী', 'Holder'), esc(holders(a) || '—'))}${kv(L('নমিনি', 'Nominee'), a.nominee ? esc(a.nominee) : `<button class="link" data-act="fNom" data-id="${esc(a.id)}" style="color:var(--bad)">${esc(L('যোগ করুন', 'Add'))}</button>`)}${a.fundMode === 'sip' ? kv('SIP', esc(fmtMoney(a.sipAmt)) + (a.sipDay ? L(` · প্রতি ${fmtNum(a.sipDay)} তারিখ`, ` · day ${fmtNum(a.sipDay)}`) : '')) : ''}</section>`;
  const ex = p.exit, exitBox = known && ex ? `<section class="card"><div class="kv"><span>${esc(L('এখন সব বেচলে এক্সিট ফি', 'Exit fee if sold now'))}</span><b>${esc(ex.fee > 0 ? '− ' + fmtMoney(ex.fee) : L('নেই ✓', 'None ✓'))}</b></div>${ex.fee > 0 ? `<div class="kv"><span>${esc(L('ফি বাদে হাতে পাবেন', 'You would receive'))}</span><b>${esc(fmtMoney(n.value - ex.fee))}</b></div><p class="mut sm" style="margin-top:6px">${esc(L(`${fmtDate(ex.free)} তারিখের পর বিক্রি করলে ফি লাগবে না`, `No fee if sold after ${fmtDate(ex.free)}`))}</p>` : `<p class="mut sm">${esc(L(`${fmtNum(ex.months)} ${ex.unit === 'd' ? 'দিনের' : 'মাসের'} ফি-সময় পেরিয়ে গেছে`, `The ${fmtNum(ex.months)}-${ex.unit === 'd' ? 'day' : 'month'} fee window has passed`))}</p>`}</section>` : '';
  const navMap = new Map(); for (const l of p.lots || []) if (num0(l.price) > 0) navMap.set(l.d, { d: l.d, v: num0(l.price), kind: l.sell ? 's' : 'b' });
  for (const q of a.navHist || []) if (q.v > 0 && !navMap.get(q.d)) navMap.set(q.d, { d: q.d, v: q.v });
  if (num0(a.price) > 0) { const d = a.priceDate || todayISO(), o = navMap.get(d); navMap.set(d, { ...(o || {}), d, v: num0(a.price) }); }
  const navPts = [...navMap.values()].sort((x, y) => x.d.localeCompare(y.d)); if (navPts.length) navPts[navPts.length - 1].now = true;
  let chart = '';
  if (navPts.length >= 2) {
    const W = 320, H = 150, px = 12, top = 18, bot = 22, vs = navPts.map(q => q.v), mn = Math.min(...vs), mx = Math.max(...vs), padv = (mx - mn || mx * 0.02 || 1) * 0.25, lo = Math.min(mn, p.avg > 0 && p.avg < mn + (mx - mn) * 3 ? p.avg : mn) - padv, hi = Math.max(mx, p.avg > 0 && p.avg > mx - (mx - mn) * 3 ? p.avg : mx) + padv, span = hi - lo || 1;
    const t0 = Date.parse(navPts[0].d), t1 = Date.parse(navPts[navPts.length - 1].d) || t0 + 1, X = q => px + (t1 > t0 ? (Date.parse(q.d) - t0) / (t1 - t0) : 0) * (W - 2 * px), Y = v => H - bot - (v - lo) / span * (H - top - bot);
    const up = navPts[navPts.length - 1].v >= navPts[0].v, col = up ? 'var(--ok,#2f9e44)' : 'var(--bad,#e03131)', chgP = navPts[0].v > 0 ? (navPts[navPts.length - 1].v / navPts[0].v - 1) * 100 : 0;
    const line = navPts.map(q => X(q).toFixed(1) + ',' + Y(q.v).toFixed(1)).join(' '), area = `${X(navPts[0]).toFixed(1)},${H - bot} ${line} ${X(navPts[navPts.length - 1]).toFixed(1)},${H - bot}`;
    const segs = navPts.slice(1).map((q, i) => { const o = navPts[i]; return `<line x1="${X(o).toFixed(1)}" y1="${Y(o.v).toFixed(1)}" x2="${X(q).toFixed(1)}" y2="${Y(q.v).toFixed(1)}" stroke="${q.v >= o.v ? 'var(--ok,#2f9e44)' : 'var(--bad,#e03131)'}" stroke-width="2.6" stroke-linecap="round"/>`; }).join('');
    const hiP = navPts.find(q => q.v === mx), loP = navPts.find(q => q.v === mn), lab = (q, v, dy) => `<text x="${Math.min(W - px - 18, Math.max(px + 18, X(q))).toFixed(1)}" y="${(Y(v) + dy).toFixed(1)}" text-anchor="middle" font-size="9" fill="var(--mut)">${esc(fmtNum(v))}</text>`;
    chart = `<section class="card"><div class="row" style="justify-content:space-between;align-items:baseline;gap:8px"><b style="font-size:.9rem">${esc(L('NAV ও আপনার গড় কেনা দাম', 'NAV and your average cost'))}</b><span style="font-size:.82rem;font-weight:700;color:${col}">${up ? '▲' : '▼'} ${esc(fmtNum(Math.abs(chgP).toFixed(2)))}%</span></div><svg viewBox="0 0 ${W} ${H}" class="navc" style="width:100%;margin-top:8px"><defs><linearGradient id="navg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".28"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>${[0, 1, 2].map(k => `<line x1="${px}" x2="${W - px}" y1="${(top + k * (H - top - bot) / 2).toFixed(1)}" y2="${(top + k * (H - top - bot) / 2).toFixed(1)}" stroke="var(--line)" stroke-width="1"/>`).join('')}<polygon points="${area}" fill="url(#navg)"/>${p.avg > 0 && p.avg >= lo && p.avg <= hi ? `<line x1="${px}" x2="${W - px}" y1="${Y(p.avg).toFixed(1)}" y2="${Y(p.avg).toFixed(1)}" stroke="#f0a53a" stroke-width="1.4" stroke-dasharray="4 4"/>` : ''}${segs}${lab(hiP, mx, -7)}${mx !== mn ? lab(loP, mn, 13) : ''}${navPts.map(q => `<circle cx="${X(q).toFixed(1)}" cy="${Y(q.v).toFixed(1)}" r="10" fill="transparent" data-act="navPt" data-t="${esc(fmtDate(q.d) + ' · NAV ' + fmtNum(q.v) + (q.now ? L(' (এখন)', ' (now)') : q.kind === 's' ? L(' (বিক্রি)', ' (sold)') : q.kind === 'b' ? L(' (কেনা)', ' (bought)') : ''))}"/><circle cx="${X(q).toFixed(1)}" cy="${Y(q.v).toFixed(1)}" r="${q.kind ? 3.8 : 2.4}" fill="${q.now ? '#fff' : col}" stroke="${q.kind ? 'var(--bg)' : 'none'}" style="pointer-events:none"/>`).join('')}<text x="${px}" y="${H - 6}" font-size="9" fill="var(--mut)">${esc(fmtDate(navPts[0].d))}</text><text x="${W - px}" y="${H - 6}" font-size="9" text-anchor="end" fill="var(--mut)">${esc(fmtDate(navPts[navPts.length - 1].d))}</text></svg><div class="mut sm" id="navTip" style="margin-top:4px">${esc(L('বিন্দুতে ট্যাপ করুন', 'Tap a point'))}${p.avg > 0 ? ' · ' + esc(L('কমলা রেখা = গড় কেনা দাম ', 'orange line = average cost ')) + esc(fmtNum(p.avg)) : ''}</div>${navPts.length < 6 ? `<p class="mut sm" style="margin-top:4px">${esc(L('অ্যাপ খুললেই প্রতিদিনের NAV জমতে থাকবে · তখন ওঠানামা পুরো ফুটে উঠবে।', 'Daily NAV is saved each time the app updates prices · the ups and downs will fill in over time.'))}</p>` : ''}</section>`;
  }
  const curYm = todayISO().slice(0, 7), sipNow = a.fundMode === 'sip' ? sipAmtOn(a, curYm) : 0, chg = (a.sipChanges || []).slice().sort((p, q) => p.from.localeCompare(q.from));
  const MN = L('জানু|ফেব্রু|মার্চ|এপ্রিল|মে|জুন|জুলাই|আগস্ট|সেপ্টে|অক্টো|নভে|ডিসে', 'Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec').split('|'), ymL = ym => `${MN[+ym.slice(5) - 1]} ${fmtNum(+ym.slice(0, 4), 0).replace(/,/g, '')}`;
  let sipCard = '';
  if (a.fundMode === 'sip') {
    const first = (lots.find(l => !l.sell)?.d || a.start || todayISO()).slice(0, 7), months = []; for (let y = +first.slice(0, 4), m = +first.slice(5); `${y}-${String(m).padStart(2, '0')}` <= curYm; m++) { if (m > 12) { m = 1; y++; } months.push(`${y}-${String(m).padStart(2, '0')}`); }
    const rowsH = months.slice().reverse().map(ym => { const b = lots.filter(l => !l.sell && String(l.d).slice(0, 7) === ym), tot = b.reduce((t, l) => t + num0(l.amt) + num0(l.fee), 0), un = b.reduce((t, l) => t + (num0(l.units) || (num0(l.price) > 0 ? num0(l.amt) / num0(l.price) : 0)), 0); return `<div class="kv"><span>${esc(ymL(ym))}${b.length ? '' : ym === curYm ? ` <small class="mut">${esc(L('এখনো বাকি', 'not yet'))}</small>` : ''}</span><b>${b.length ? `${esc(fmtMoney(tot))}${un > 0 ? ` · ${esc(fmtNum(Math.round(un * 1e4) / 1e4))} ${esc(L('ইউনিট', 'units'))}` : ''}` : ym === curYm ? esc(fmtMoney(sipAmtOn(a, ym))) : `${esc(L('বাদ', 'missed'))}`}</b></div>`; }).join('');
    const seg = [{ amt: sipAmtOn(a, '0000-00'), from: first }, ...chg.map(c0 => ({ amt: c0.amt, from: c0.from }))];
    sipCard = `<div class="sipline"><b>${esc(L('SIP কিস্তি', 'SIP instalment'))}:</b> ${seg.map((g0, i) => `${esc(fmtMoney(g0.amt))} <small class="mut">(${esc(ymL(g0.from))}${i === seg.length - 1 ? esc(L(' থেকে · এখন কাটছে', ' · now')) : ''})</small>`).join(' → ')}</div>`;
  }
  /* lot by lot: what each purchase is worth now, and whether its exit-fee window is over */
  let lotPl = '';
  const buys = lots.filter(l => !l.sell && num0(l.amt) > 0 && (num0(l.units) || num0(l.price) > 0));
  if (known && buys.length > 1) {
    lotPl = `<details class="card"><summary>${esc(L('কিস্তি ধরে ধরে লাভ/ক্ষতি', 'Gain / loss per purchase'))}</summary><div style="margin-top:8px">${buys.map(l => { const u = num0(l.units) || num0(l.amt) / num0(l.price), cost = num0(l.amt) + num0(l.fee), now = u * num0(a.price), g = now - cost, xm = num0(a.exitMonths), until = xm > 0 ? (a.exitUnit === 'd' ? addDays(l.d, xm) : addMonths(l.d, xm)) : null, free = until && until <= todayISO(); return `<div class="kv"><span>${esc(fmtDate(l.d))} · NAV ${esc(fmtNum(num0(l.price) || Math.round(num0(l.amt) / u * 100) / 100))}${until ? ` <small class="mut">${free ? '✓ ' + esc(L('ফি নেই', 'no fee')) : '' + esc(L('ফি-সময় ', 'fee until ')) + esc(fmtDate(until))}</small>` : ''}</span><b style="color:${g >= 0 ? 'var(--ok)' : 'var(--bad)'}">${g >= 0 ? '+' : '−'} ${esc(fmtMoney(Math.abs(Math.round(g))))} (${esc(fmtNum(Math.abs(g / cost * 100), 1))}%)</b></div>`; }).join('')}</div></details>`;
  }
  const divs = (a.divs || []).slice().sort((p, q) => String(q.d).localeCompare(String(p.d))), divNet = divs.filter(d0 => d0.mode !== 'cip').reduce((t, d0) => t + num0(d0.amt) - num0(d0.tax), 0), cipNet = divs.filter(d0 => d0.mode === 'cip').reduce((t, d0) => t + num0(d0.amt) - num0(d0.tax), 0);
  const divCard = `<section class="card"><div class="kv"><span>${esc(L('লভ্যাংশ পেয়েছেন (নিট, নগদ)', 'Dividends received (net, cash)'))}</span><b>${esc(fmtMoney(Math.round(divNet * 100) / 100))}</b></div>${cipNet > 0 ? `<div class="kv"><span>${esc(L('CIP-তে ইউনিট হয়েছে (নিট)', 'Reinvested as units · CIP (net)'))}</span><b>${esc(fmtMoney(Math.round(cipNet * 100) / 100))}</b></div>` : ''}${divs.map(d0 => `<div class="kv"><span class="mut sm">${esc(fmtDate(d0.d))}${d0.mode === 'cip' ? ' · CIP' : ''}${num0(d0.tax) > 0 ? ' · ' + esc(L('কর ', 'tax ') + fmtMoney(d0.tax)) : ''}</span><b class="mut">${esc(fmtMoney(d0.amt))}</b></div>`).join('')}<button class="btn soft xs" style="margin-top:8px" data-act="divAdd" data-id="${esc(a.id)}">${icon('plus')} ${esc(L('লভ্যাংশ পেলাম', 'Add a dividend'))}</button></section>`;
  const hist = (lots.length || divs.length) ? `<details class="card"><summary>${esc(L('কেনা-বেচার তালিকা', 'Transactions'))}</summary><div style="margin-top:8px">${sipCard}${divs.map(d0 => trow(`${fmtDate(d0.d)} · ${L('লভ্যাংশ', 'Dividend')}`, esc(fmtMoney(d0.amt)), 'divEdit', a.id, (a.divs || []).indexOf(d0))).join('')}${lots.map(l => trow(`${fmtDate(l.d)} · ${l.sell ? L('বিক্রি', 'Sold') : L('কেনা', 'Bought')}${l.units ? ' · ' + fmtNum(l.units) + L(' ইউনিট', ' units') : ''}${l.price ? ' · NAV ' + fmtNum(l.price) : ''}`, (l.sell ? '− ' : '') + esc(fmtMoney(l.amt)), 'lotEdit', a.id, lotIdx(a, l))).join('')}</div></details>` : '';
  const ac = `<div class="acts" style="grid-template-columns:repeat(4,1fr)"><button class="act" data-act="fBuy" data-id="${esc(a.id)}">${icon('cart')}${esc(L('কিনেছি', 'Buy'))}</button><button class="act" data-act="fSell" data-id="${esc(a.id)}">${icon('sell')}${esc(L('বিক্রি', 'Sell'))}</button><button class="act" data-act="fNav" data-id="${esc(a.id)}">${icon('trend')}NAV</button>${a.fundMode === 'sip' ? `<button class="act" data-act="sipChange" data-id="${esc(a.id)}">${icon('repeat')}SIP</button>` : ''}<button class="act" data-act="divAdd" data-id="${esc(a.id)}">${icon('gift')}${esc(L('লভ্যাংশ', 'Dividend'))}</button><button class="act" data-act="fUnits" data-id="${esc(a.id)}">${icon('layers')}${esc(L('ইউনিট', 'Units'))}</button><button class="act" data-act="fundEdit" data-id="${esc(a.id)}">${icon('edit')}${esc(L('সম্পাদনা', 'Edit'))}</button><button class="act bad" data-act="fDel" data-id="${esc(a.id)}">${icon('trash')}${esc(L('মুছুন', 'Delete'))}</button></div>`;
  /* the same money in a bank deposit: is the fund beating it? (compounded yearly at a rate the user can change) */
  const cr = Number(settings().cmpRate ?? 8), t0 = todayISO(), bank = (p.lots || []).filter(l => !l.sell).reduce((s0, l) => s0 + (Number(l.amt) || 0) * Math.pow(1 + cr / 100, Math.max(0, (Date.parse(t0) - Date.parse(l.d)) / 864e5 / 365)), 0);
  const cmp = known && tdep > 0 && bank > 0 ? (() => { const diff = n.value - bank; return `<section class="card"><div class="kv"><span>${esc(L(`একই টাকা ${fmtNum(cr)}% ব্যাংক সুদে থাকলে`, `Same money in a ${fmtNum(cr)}% bank deposit`))}</span><b>${esc(fmtMoney(bank))}</b></div><div class="kv tot"><span>${esc(diff >= 0 ? L('ফান্ড এগিয়ে', 'Fund is ahead by') : L('ব্যাংক এগিয়ে', 'Bank is ahead by'))}</span><b style="color:var(--${diff >= 0 ? 'ok' : 'bad'})">${esc(fmtMoney(Math.abs(diff)))}</b></div><button class="link" data-act="cmpRate">${esc(L('তুলনার হার বদলান', 'Change the comparison rate'))}</button></section>`; })() : '';
  /* what a SIP could grow to, only at a rate the user types: nothing is assumed */
  const proj = a.fundMode === 'sip' && sipAmtOn(a, curYm) > 0 ? `<section class="card sipfv" data-p="${esc(sipAmtOn(a, curYm))}" data-now="${esc(known ? n.value : p.cost || 0)}"><b>${esc(L('SIP চালু রাখলে কত হতে পারে', 'If you keep this SIP going'))}</b><div class="row2">${fld(L('রিটার্ন (%)', 'Return % / yr'), '<input inputmode="decimal" data-input="sipFv" name="r">')}${fld(L('কত বছর', 'Years'), '<input inputmode="numeric" data-input="sipFv" name="y" value="5">')}</div><div class="out mut sm">${esc(L('একটি হার লিখুন', 'Type a rate'))}</div></section>` : '';
  return { title: '', body: head + today + cmp + proj + chart + exitBox + lotPl + hist + xCard(a) + ac + `<div class="row2" style="margin-top:10px"><button class="btn soft xs" data-act="printStmt" data-id="${esc(a.id)}">${icon('print')} ${esc(L('ডকুমেন্ট', 'Document'))}</button></div>` };
}

inputs.sipFv = el => {
  const box = el.closest('.sipfv'), get = k => parseNum(normDigits(String(box.querySelector(`[name=${k}]`).value || ''))), r = get('r'), y = get('y'), P = Number(box.dataset.p), V = Number(box.dataset.now) || 0, out = box.querySelector('.out');
  if (!Number.isFinite(r) || r < 0 || r > 60 || !(y > 0 && y <= 40)) { out.textContent = L('একটি হার লিখুন', 'Type a rate'); return; }
  const m = Math.round(y * 12), i = r / 1200, g = Math.pow(1 + i, m), fv = V * g + (i ? P * (g - 1) / i * (1 + i) : P * m), put0 = V + P * m;
  out.innerHTML = `${kv(L('হাতে হতে পারে (অনুমান)', 'Could be about'), esc(fmtMoney(fv)), 'tot')}${kv(L('আজকের মূল্য + নতুন জমা', "Today's value + new deposits"), esc(fmtMoney(put0)))}<small>${esc(L('আপনার দেওয়া হারে অনুমান, কোনো নিশ্চয়তা নেই। কর ও ফি বাদ ধরা হয়নি।', 'An estimate at your rate, not a promise. Tax and fees not deducted.'))}</small>`;
  finishMoney(out);
};

/* tappable history rows: every old purchase / sale / dividend can be edited or deleted */
const trow = (k, v, act, id, i) => i >= 0 ? `<button class="kv" style="width:100%;border:0;background:none;color:inherit;cursor:pointer;text-align:left" data-act="${act}" data-id="${esc(id)}" data-i="${i}"><span>${esc(k)} ${icon('edit')}</span><b>${v}</b></button>` : kv(k, v);
const lotIdx = (a, l) => (a.lots || []).findIndex(z => z.d === l.d && num0(z.amt) === num0(l.amt) && num0(z.units) === num0(l.units) && num0(z.price) === num0(l.price) && !!z.sell === !!l.sell);
acts.lotEdit = el => { const x = find(el.dataset.id), i = Number(el.dataset.i), l = x?.a.lots?.[i]; if (!l) return;
  sheet(`<form data-submit="lotUpd"><h3>${esc(l.sell ? L('বিক্রির এন্ট্রি', 'Sale entry') : L('কেনার এন্ট্রি', 'Purchase entry'))}</h3><input type="hidden" name="id" value="${esc(x.a.id)}"><input type="hidden" name="i" value="${i}"><input type="hidden" name="sell" value="${l.sell ? 1 : ''}">
  ${fld(L('তারিখ', 'Date'), `<input type="date" name="d" value="${esc(l.d)}" required>`)}${fld(L('টাকা (৳)', 'Amount (৳)'), `<input name="amt" inputmode="decimal" value="${esc(l.amt ?? '')}">`)}
  <div class="row2">${fld(x.a.type === 'share' ? L('শেয়ার সংখ্যা', 'Shares') : L('ইউনিট', 'Units'), `<input name="units" inputmode="decimal" value="${esc(l.units ?? '')}">`)}${fld(x.a.type === 'share' ? L('দাম', 'Price') : 'NAV', `<input name="nav" inputmode="decimal" value="${esc(l.price ?? '')}">`)}</div>
  ${fld(L('ফি/চার্জ (৳)', 'Fee (৳)'), `<input name="fee" inputmode="decimal" value="${esc(l.fee ?? '')}">`)}
  <div class="row2"><button type="button" class="btn soft" style="color:var(--bad)" data-act="lotRm" data-id="${esc(x.a.id)}" data-i="${i}">${icon('trash')} ${esc(L('মুছুন', 'Delete'))}</button><button class="btn" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></div></form>`); };
submits.lotUpd = f => { const x = find(f.id.value), i = Number(f.i.value); if (!x?.a.lots?.[i]) return closeSheet(); const amt = n$(f.amt.value), u = n$(f.units.value), nav = n$(f.nav.value), fee = n$(f.fee.value);
  if (!(amt > 0) && !(u > 0)) return toast(L('টাকা বা ইউনিট দিন', 'Enter the amount or units'));
  const lot = { d: isISO(f.d.value) ? f.d.value : x.a.lots[i].d, amt: Math.round((amt > 0 ? amt : u * nav) * 100) / 100, ...(u > 0 ? { units: Math.round(u * 1e4) / 1e4 } : {}), ...(nav > 0 ? { price: nav } : {}), ...(fee > 0 ? { fee: Math.round(fee * 100) / 100 } : {}), ...(f.sell.value ? { sell: true } : {}) };
  const lots = x.a.lots.slice(); lots[i] = lot; put('accounts', { ...x.a, lots }); closeSheet(); toast(L('সংরক্ষিত ✓', 'Saved ✓')); rerender(); };
acts.lotRm = async el => { const x = find(el.dataset.id), i = Number(el.dataset.i), l = x?.a.lots?.[i]; if (!l || !await confirmSheet({ title: L('এই এন্ট্রি মুছবেন?', 'Delete this entry?'), text: `${fmtDate(l.d)} · ${fmtMoney(l.amt)}`, ok: L('মুছুন', 'Delete') })) return; const w = x.a.boWallet && allRows().find(y => y.a.id === x.a.boWallet)?.a, key = fundKey(l, i, x.a);
  if (w && w.cleared?.[key] === 'ok') { const amt = Number(l.amt) || 0, fee = Number(l.fee) || 0, back = Math.round((l.sell ? -(amt - fee) : amt + fee) * 100) / 100, cl = { ...w.cleared }; delete cl[key]; const nb = Math.round(((Number.isFinite(Number(w.balance)) && w.balance !== '' && w.balance != null ? Number(w.balance) : Number(w.principal) || 0) + back) * 100) / 100; put('accounts', { ...w, balance: nb, principal: nb, cleared: cl, tx: [...(w.tx || []), { d: todayISO(), amt: back, note: L('এন্ট্রি মোছা · ফেরত', 'Entry deleted · returned') + ' · ' + accTitle(x.a) }].slice(-800) }); toast(L('সঞ্চয়ী হিসাবে টাকা ফেরত গেছে', 'Money returned to the linked account')); }
  put('accounts', { ...x.a, lots: x.a.lots.filter((_, k) => k !== i) }); closeSheet(); rerender(); };
acts.divEdit = el => { const x = find(el.dataset.id), i = Number(el.dataset.i), d0 = x?.a.divs?.[i]; if (!d0) return;
  sheet(`<form data-submit="divUpd"><h3>${esc(L('লভ্যাংশের এন্ট্রি', 'Dividend entry'))}</h3><input type="hidden" name="id" value="${esc(x.a.id)}"><input type="hidden" name="i" value="${i}">
  ${fld(L('তারিখ', 'Date'), `<input type="date" name="d" value="${esc(d0.d)}" required>`)}${fld(L('টাকা (৳)', 'Amount (৳)'), `<input name="amt" inputmode="decimal" required value="${esc(d0.amt ?? '')}">`)}${fld(L('কাটা কর (৳)', 'Tax deducted (৳)'), `<input name="tax" inputmode="decimal" value="${esc(d0.tax ?? '')}">`)}
  <div class="row2"><button type="button" class="btn soft" style="color:var(--bad)" data-act="divRm" data-id="${esc(x.a.id)}" data-i="${i}">${icon('trash')} ${esc(L('মুছুন', 'Delete'))}</button><button class="btn" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></div></form>`); };
submits.divUpd = f => { const x = find(f.id.value), i = Number(f.i.value), v = n$(f.amt.value); if (!x?.a.divs?.[i] || !(v > 0)) return toast(L('টাকার পরিমাণ দিন', 'Enter an amount')); const divs = x.a.divs.slice(); divs[i] = { ...divs[i], d: f.d.value, amt: v, tax: n$(f.tax.value) || 0 }; put('accounts', { ...x.a, divs }); closeSheet(); rerender(); };
acts.divRm = async el => { const x = find(el.dataset.id), i = Number(el.dataset.i), d0 = x?.a.divs?.[i]; if (!d0 || !await confirmSheet({ title: L('এই এন্ট্রি মুছবেন?', 'Delete this entry?'), text: `${fmtDate(d0.d)} · ${fmtMoney(d0.amt)}`, ok: L('মুছুন', 'Delete') })) return; put('accounts', { ...x.a, divs: x.a.divs.filter((_, k) => k !== i), ...(d0.id && x.a.lots ? { lots: x.a.lots.filter(l => l.cipOf !== d0.id) } : {}) }); closeSheet(); rerender(); };
acts.fNom = el => { const x = find(el.dataset.id); if (!x) return; sheet(`<form data-submit="nomSave"><h3>${esc(L('নমিনি', 'Nominee'))}</h3><input type="hidden" name="id" value="${esc(x.a.id)}">${nomFields(x.a)}<button class="btn block" type="submit">${icon('check')} ${esc(L('সংরক্ষণ', 'Save'))}</button></form>`); };
submits.nomSave = f => { const x = find(f.id.value); if (!x) return; const r = readNoms(f.nominee.value, f.nominee2.value, f.nomPct.value); if (r.err) return toast(r.err); put('accounts', { ...x.a, nominee: r.nominee, noms: r.noms }); closeSheet(); rerender(); };


/* dividend: paid in cash, or reinvested as extra units (CIP) */
const divSheet = el => { const x = find(el.dataset.id); if (!x) return; sheet(`<form data-submit="divSave"><h3>${esc(L('ডিভিডেন্ড / লভ্যাংশ', 'Dividend'))}</h3><input type="hidden" name="id" value="${esc(x.a.id)}"><input type="hidden" name="mode" value="cash">
  <div class="seg" style="margin-bottom:12px"><button type="button" class="on" data-act="divMode" data-v="cash">${esc(L('নগদ পেয়েছি', 'Paid in cash'))}</button><button type="button" data-act="divMode" data-v="cip">${esc(L('CIP · ইউনিট হয়ে জমা', 'CIP · reinvested as units'))}</button></div>
  ${fld(L('তারিখ', 'Date'), `<input name="d" type="date" value="${todayISO()}">`)}${fld(L('লভ্যাংশের পরিমাণ (৳)', 'Dividend amount (৳)'), `<input name="amt" inputmode="decimal" required>`)}${fld(L('কাটা কর (ঐচ্ছিক)', 'Tax deducted (optional)'), `<input name="tax" inputmode="decimal" placeholder="0">`)}
  <div data-cip hidden>${fld(L('নতুন ইউনিট পেয়েছেন', 'New units received'), `<input name="units" inputmode="decimal">`, L('না জানলে ফাঁকা রাখুন; NAV দিলে নিজে হিসাব হবে', 'Leave blank if unknown; with a NAV it is worked out'))}${fld(L('NAV (ঐচ্ছিক)', 'NAV (optional)'), `<input name="nav" inputmode="decimal">`)}</div>
  <button class="btn block" type="submit">${icon('check')} ${esc(L('সংরক্ষণ', 'Save'))}</button></form>`); };
acts.divAdd = divSheet; acts.fDiv = divSheet;
acts.divMode = el => { const f = el.closest('form'); f.mode.value = el.dataset.v; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); f.querySelector('[data-cip]').hidden = el.dataset.v !== 'cip'; };
submits.divSave = f => {
  const x = find(f.id.value), amt = n$(f.amt.value); if (!x || !(amt > 0)) return toast(L('পরিমাণ দিন', 'Enter the amount'));
  const d = isISO(f.d.value) ? f.d.value : todayISO(), tax = n$(f.tax?.value) > 0 ? n$(f.tax.value) : 0, cip = f.mode.value === 'cip', id = newId();
  let a = { ...x.a, divs: [...(x.a.divs || []), { id, d, amt, ...(tax ? { tax } : {}), ...(cip ? { mode: 'cip' } : {}) }] };
  if (cip) {   // reinvested: the new units arrive at no extra cost, so the gain shows up through the units
    const nav = n$(f.nav?.value); let u = n$(f.units?.value); if (!(u > 0) && nav > 0) u = (amt - tax) / nav;
    if (u > 0) a = { ...a, lots: [...(x.r?.prog?.lots || a.lots || []), { d, amt: 0, units: Math.round(u * 1e4) / 1e4, cipOf: id }] };
  }
  put('accounts', a); closeSheet(); toast(L('যোগ হয়েছে ✓', 'Added ✓')); rerender(); };

/* ---------- all NAVs on one page ---------- */
export const Navs = { html() {
  const list = fundRows().filter(x => !DEBT_FUND.includes(x.a.type));
  if (!list.length) return { title: L('NAV আপডেট', 'Update NAVs'), body: `<div class="card empty">${emo('think', 104)}<h3>${esc(L('এখনো কোনো ফান্ড নেই', 'No funds yet'))}</h3></div>` };
  return { title: L('NAV আপডেট', 'Update NAVs'), body: `<p class="mut sm" style="margin-bottom:12px">${esc(L('আজকের NAV দিন · যেগুলো বদলায়নি সেগুলো ফাঁকা রাখুন।', "Enter today's NAVs · leave unchanged ones blank."))}</p>
   <form data-submit="navsSave">${list.map(x => `<label class="card navrow">${bankBadge(x.a)}<span class="nm"><b>${esc(accTitle(x.a))}</b><small>${esc(x.a.price ? fmtMoney(x.a.price) + (x.a.priceDate ? ' · ' + fmtDate(x.a.priceDate) : '') : L('NAV নেই', 'No NAV yet'))}</small></span><input name="n_${esc(x.a.id)}" inputmode="decimal" placeholder="NAV"></label>`).join('')}
   <div class="sticky"><button class="btn block" type="submit">${icon('check')} ${esc(L('সব সংরক্ষণ', 'Save all'))}</button></div></form>` };
} };
submits.navsSave = f => { let n = 0; for (const x of fundRows().filter(y => !DEBT_FUND.includes(y.a.type))) { const v = n$(f.elements['n_' + x.a.id]?.value); if (v > 0) { put('accounts', { ...x.a, price: v, priceDate: todayISO(), navHist: navPush(x.a.navHist, todayISO(), v) }); n++; } } toast(n ? L(`${fmtNum(n)}টি আপডেট ✓`, `${fmtNum(n)} updated ✓`) : L('কিছু দেওয়া হয়নি', 'Nothing entered')); if (n) go('funds', { replace: true }); };

acts.cmpRate = () => sheet(`<form data-submit="cmpSave"><h3>${esc(L('তুলনার সুদের হার', 'Comparison rate'))}</h3>${fld(L('ব্যাংক/এফডিআরের বার্ষিক হার (%)', 'Bank / FDR yearly rate (%)'), `<input name="r" value="${esc(settings().cmpRate ?? 8)}" inputmode="decimal">`)}<button class="btn block" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></form>`);
submits.cmpSave = f => { const v = parseNum(normDigits(f.r.value)); if (Number.isFinite(v) && v >= 0 && v < 40) { saveSettings({ cmpRate: v }); closeSheet(); rerender(); } };

/* ---------- funds / shares / treasury filter (same idea as the accounts filter) ---------- */
const typeName = k => ({ mfund: L('মিউচুয়াল ফান্ড', 'Mutual fund'), share: L('শেয়ার', 'Shares'), tbill: L('ট্রেজারি বিল', 'Treasury bill'), tbond: L('ট্রেজারি বন্ড', 'Treasury bond'), sukuk: L('সুকুক', 'Sukuk'), cbond: L('কর্পোরেট বন্ড', 'Corporate bond') })[k] || k;
acts.ffSheet = () => { const f = ui.ffilter || {}, insts = [...new Set(boGroups().map(g => g.broker).filter(Boolean))].sort(), sel = (n, list, cur) => `<select name="${n}">${list.map(([v, t]) => `<option value="${esc(v)}" ${(cur || '') === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  sheet(`<form data-submit="ffApply"><h3>${esc(L('ফিল্টার ও সাজান', 'Filter & sort'))}</h3>
  ${fld(L('ধরন', 'Kind'), sel('type', [['', L('সব', 'All')], ['mfund', typeName('mfund')], ['share', typeName('share')], ...DEBT_FUND.map(k => [k, typeName(k)])], f.type))}
  ${fld(L('ব্রোকারেজ / প্রতিষ্ঠান', 'Brokerage / institution'), sel('inst', [['', L('সব', 'All')], ...insts.map(b => [b, b])], f.inst))}
  ${fld(L('লাভ/ক্ষতি', 'Gain / loss'), sel('pl', [['', L('সব', 'All')], ['gain', L('লাভে আছে', 'In profit')], ['loss', L('ক্ষতিতে আছে', 'In loss')]], f.pl))}
  ${fld(L('সাজান', 'Sort'), sel('sort', [['', L('যেমন আছে', 'Default')], ['value', L('বর্তমান মূল্য (বেশি আগে)', 'Value (high first)')], ['gain', L('লাভ (বেশি আগে)', 'Gain (high first)')]], f.sort))}
  <div class="row2"><button class="btn block" type="submit">${esc(L('দেখান', 'Show'))}</button><button type="button" class="btn soft block" data-act="ffClear" data-k="all">${esc(L('সব মুছুন', 'Clear'))}</button></div></form>`); };
submits.ffApply = f => { setUi({ ffilter: { type: f.type.value, inst: f.inst.value, pl: f.pl.value, sort: f.sort.value } }); closeSheet(); rerender(); };
acts.ffClear = el => { const k = el.dataset.k; setUi({ ffilter: k === 'all' ? {} : { ...(ui.ffilter || {}), [k]: '' } }); closeSheet(); rerender(); };
