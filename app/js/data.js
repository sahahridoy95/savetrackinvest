// Derived data for the pages: analysed rows of the open profile, "where it stands today", labels.
import { cardEvents } from './cardcalc.js';
import { S, live, settings, on, profileById, put } from './store.js';
import { analyze, assignSanchayaRates, remindersOf } from './calc.js';
import { todayISO, addDays } from './util.js';
import { L, typeName, fmtDate, fmtNum, getLang } from './i18n.js';
import { brandOf } from './brand.js';
import { isWallet, eventsOf, walletView } from './flow.js';
import { snapNow } from './snap.js';
import { icon } from './ui.js';

export const HIDDEN_TYPES = [];                                       // (loans are now shown, under Liabilities)
export const LIAB_TYPES = ['loan'];
export const GROUPS = [
  { id: 'bank', bn: 'ব্যাংক ও প্রতিষ্ঠান', en: 'Banks & institutions', types: ['savings', 'current', 'fdr', 'dps', 'mis', 'double', 'triple', 'sanchaya', 'lumpsum', 'sip', 'postal', 'nbfi', 'prizebond', 'mfs', 'other'] },
    { id: 'scheme', bn: 'স্কিম', en: 'Schemes', types: ['pension', 'pf', 'insurance'] },
  { id: 'fund', bn: 'ফান্ড, শেয়ার, বিল ও বন্ড', en: 'Funds, shares, bills & bonds', types: ['mfund', 'share', 'tbill', 'tbond', 'sukuk', 'cbond'] },
];
export const TYPE_UI = {
  fdr: ['bank', '#5b7cff'], dps: ['repeat', '#ff8a3d'], sip: ['trend', '#19c7a0'], mis: ['drop', '#2fa8ff'], lumpsum: ['coin', '#e9b53a'], mfund: ['fund', '#8b6bff'], share: ['trend', '#19c7a0'],
  loan: ['coin', '#e8590c'], mfs: ['phone', '#e2136e'], pf: ['safe', '#12b886'], double: ['layers', '#b66bff'], triple: ['layers', '#ff5f9e'], sanchaya: ['leaf', '#39d98a'], postal: ['mail', '#ff6b6b'], tbill: ['doc', '#8fa3c7'], prizebond: ['coin', '#f2a93b'],
  tbond: ['doc', '#2f9e44'], sukuk: ['coin', '#0ca678'], cbond: ['building', '#7048e8'],
  savings: ['piggy', '#ffb020'], current: ['card', '#4d9bff'], pension: ['umbrella', '#18c0d6'], insurance: ['heart', '#ff6fa5'], nbfi: ['building', '#8f7bff'], other: ['dots', '#9aa6c4'],
};
export const typeUI = k => TYPE_UI[k] || TYPE_UI.other;

let cache = null, ckey = '', hcache = null;
on(ev => { if (['change', 'remote', 'login', 'logout', 'view'].includes(ev)) { cache = null; hcache = null; } });
export const profile = () => profileById(S.profileId);
export const accTitle = a => a.nick || typeName(a.type);
export function holders(a) {
  if (a.accType === 'joint') return [a.holder1, a.holder2].filter(Boolean).join(' & ');
  if (a.accType === 'corporate') return a.org || '';
  return a.holder1 || '';
}
const blank = a => ({ id: a.id, kind: 'lump', type: a.type, principal: 0, deposit: 0, gross: 0, interest: 0, tax: 0, taxRate: 0, excise: 0, exciseYears: [], netInterest: 0, net: 0, maturity: null, daysLeft: null, matured: false, error: true });

/** All shown accounts (active + closed) of a profile, analysed. */
export function rows(pid = S.profileId) {
  const today = todayISO(), k = pid + today;
  if (cache && ckey === k) return cache;
  const me = String(profileById(pid)?.name || '').trim().toLowerCase(), same = n => me && String(n || '').trim().toLowerCase() === me;
  // a joint account appears in the other holder's profile too when the second holder's name matches that profile (same record, so edits stay in step)
  const accs = live('accounts').filter(a => !HIDDEN_TYPES.includes(a.type) && (a.profileId === pid || (a.accType === 'joint' && a.status !== 'deleted' && (same(a.holder2) || same(a.holder1)))));
  const sRates = assignSanchayaRates(accs, settings());
  const ctx = { settings: settings(), today, sRates, sAccs: accs };
  cache = accs.map(a => { let r; try { r = analyze(a, ctx); } catch (e) { console.error('analyze failed', a, e); r = blank(a); } return { a, r }; });
  ckey = k; return cache;
}
export const hiddenCount = (pid = S.profileId) => live('accounts').filter(a => a.profileId === pid && HIDDEN_TYPES.includes(a.type)).length;
/** Everything that is bought through a BO account (BOID) lives in Funds, never in Accounts. */
export const BO_TYPES = ['mfund', 'share', 'tbill', 'tbond', 'sukuk', 'cbond'];
/** government and company debt held in the fund category: no unit price, fixed income */
export const DEBT_FUND = ['tbill', 'tbond', 'sukuk', 'cbond'];
export const isFund = a => BO_TYPES.includes(a.type);
export const activeRows = () => rows().filter(x => x.a.status !== 'closed');
export const accRows = () => activeRows().filter(x => !isFund(x.a) && !LIAB_TYPES.includes(x.a.type));
export const loanRows = () => activeRows().filter(x => x.a.type === 'loan');
/** accounts held under lien for a loan: id → the loan account */
export const LIEN_TYPES = ['fdr', 'double', 'triple', 'dps', 'lumpsum', 'mis', 'sip'];
export const lienMap = () => { const m = {}; for (const x of activeRows()) if (x.a.type === 'loan') for (const id of x.a.lienIds || []) m[id] = x.a; return m; };
export const fundRows = () => activeRows().filter(x => isFund(x.a));
/** Funds grouped by BO account (the BO is linked to a bank account; the funds sit under asset managers). */
export const ID_TYPES = ['BO ID', 'BP ID', 'Client ID'];
export const idSel = (v, nm = 'idType') => `<select name="${nm}">${ID_TYPES.map(t => `<option ${((v || 'BO ID') === t) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
export function boGroups() {
  const m = new Map();
  for (const x of fundRows()) {
    const k = (x.a.bo || '').trim() || '—';
    const lw = x.a.boWallet ? rows().find(y => y.a.id === x.a.boWallet)?.a : null;
    const g = m.get(k) || { idType: x.a.idType || 'BO ID', bo: k === '—' ? '' : k, broker: x.a.broker || '', via: x.a.via || '', viaApp: x.a.viaApp || '', boBranch: x.a.boBranch || '', boWallet: lw ? lw.id : '', boBank: lw ? lw.bank || '' : x.a.boBank || '', boBankNo: lw ? lw.accNo || '' : x.a.boBankNo || '', holder: holders(x.a), rows: [], value: 0, cost: 0 };
    g.rows.push(x); const n = nowOf(x); g.value += n.value; g.cost += n.invested; m.set(k, g);
  }
  return [...m.values()];
}
export const closedRows = () => rows().filter(x => x.a.status === 'closed');
export const find = id => rows().find(x => x.a.id === id);

/** Where an account stands TODAY: money put in, interest earned so far, value now. Nothing about the future. */
export function nowOf(x) {
  const n = nowOf0(x), k = Number(x.a?.x?.own?.pct);       // joint account: only my share counts in my wealth
  return k > 0 && k < 100 ? { invested: n.invested * k / 100, earned: n.earned * k / 100, value: n.value * k / 100 } : n;
}
function nowOf0({ a, r }) {
  const p = r.prog, P = Number(r.principal) || 0;
  if (p?.type === 'market') return { invested: p.cost, earned: p.value - p.cost, value: p.value };
  if (p?.type === 'bond') return { invested: P, earned: p.net, value: P };
  if (r.kind === 'inst' && p) return { invested: p.paidAmt, earned: p.accrued, value: p.paidAmt + p.accrued };
  if (r.kind === 'lump' && p?.type === 'payout') return { invested: P, earned: p.paidAmt, value: P };      // interest is paid out as it comes
  if ((r.kind === 'lump' || r.kind === 'multiple') && p) return { invested: P, earned: p.accrued, value: p.valueNow ?? P + p.accrued };
  if (r.kind === 'open') { const h = Math.max(0, (Number(a.hold) || 0) - (Number(a.closeFee) || 0)); return { invested: P + h, earned: 0, value: P + h }; }   // bank-held money comes back when the account closes
  return { invested: P, earned: 0, value: P };
}
export function totals(list = activeRows()) {
  list = list.filter(x => !LIAB_TYPES.includes(x.a.type)); // loans are a liability, never part of wealth
  const t = { invested: 0, earned: 0, value: 0, count: list.length, byType: {} };
  for (const x of list) {
    const n = nowOf(x); t.invested += n.invested; t.earned += n.earned; t.value += n.value;
    const b = (t.byType[x.a.type] ||= { count: 0, value: 0 }); b.count++; b.value += n.value;
  }
  return t;
}
export const alerts = () => remindersOf(accRows(), todayISO(), 30).filter(i => i.kind !== 'emi' && (i.kind !== 'installment' || i.days <= Math.min(7, settings().reminderDays || 7)));
/** the one-line title of a reminder: used by the home to-do list and the daily pop-up (one wording, one place) */
export const remTitle = i => {
  const d = i.days, n = fmtNum(d);
  if (i.kind === 'decision') return L('মেয়াদ শেষ হয়েছে', 'Matured');
  if (i.kind === 'installment' || i.kind === 'emi') return d < 0 ? L('কিস্তি বাকি', 'Instalment overdue') : d === 0 ? L('আজ কিস্তির দিন', 'Instalment due today') : d === 1 ? L('কাল কিস্তির দিন', 'Instalment due tomorrow') : L(`${n} দিন পরে কিস্তি`, `Instalment in ${n} days`);
  if (i.kind === 'interest') return d < 0 ? L('সুদ এসেছে?', 'Did interest arrive?') : d === 0 ? L('আজ সুদ জমার দিন', 'Interest is due today') : d === 1 ? L('কাল সুদ জমার দিন', 'Interest is due tomorrow') : L(`${n} দিন পরে সুদ জমা`, `Interest in ${n} days`);
  if (i.kind === 'payout') return d === 0 ? L('আজ সুদ/মুনাফা পাওয়ার দিন', 'Payout due today') : d === 1 ? L('কাল সুদ/মুনাফা পাওয়ার দিন', 'Payout due tomorrow') : L(`${n} দিন পরে সুদ/মুনাফা`, `Payout in ${n} days`);
  return d <= 0 ? L('আজ মেয়াদ শেষ', 'Matures today') : L(`${n} দিনে মেয়াদ শেষ`, `Matures in ${n} days`);
};
export const walletRows = () => accRows().filter(x => isWallet(x.a));
export const fundKey = (l, i, a) => `${a.id}:L${l.lid || l.d + '#' + i}`;
export const flowEvents = () => {
  const ev = eventsOf(rows().filter(x => !isFund(x.a)).map(x => ({ ...x, name: accTitle(x.a) })), settings(), todayISO());
  for (const x of fundRows()) { const a = x.a; if (!a.boWallet) continue; (a.lots || []).forEach((l, i) => { const amt = Number(l.amt) || 0, fee = Number(l.fee) || 0; if (!(amt > 0) || !l.d || (!l.lid && l.d < addDays(todayISO(), -31))) return; const e = { key: fundKey(l, i, a), date: l.d, amt: Math.round((l.sell ? amt - fee : -(amt + fee)) * 100) / 100, srcId: a.id, name: accTitle(a), kind: 'fund' }; if (!ev.has(a.boWallet)) ev.set(a.boWallet, []); ev.get(a.boWallet).push(e); }); }
  for (const list of ev.values()) list.sort((p, q) => p.date.localeCompare(q.date) || p.amt - q.amt);
  for (const [w, list] of cardEvents(live('cards').filter(c => c.status !== 'closed'), todayISO())) ev.set(w, [...(ev.get(w) || []), ...list].sort((x, y) => x.date.localeCompare(y.date) || x.amt - y.amt));   // card EMIs due from a linked account
  return ev;
};
/** Money movements of linked savings/current accounts that are due and waiting for "done / not done". */
export function pendingFlow() {
  const ev = flowEvents(), t = todayISO(), out = [];
  for (const w of walletRows()) for (const e of walletView(w.a, ev.get(w.a.id), t).pending) out.push({ w, e });
  return out.sort((a, b) => a.e.date.localeCompare(b.e.date));
}
/** Linked accounts whose balance will run below zero within the next 14 days. */
export function shortfalls() {
  const ev = flowEvents(), t = todayISO(), lim = new Date(Date.parse(t) + 14 * 864e5).toISOString().slice(0, 10), out = [];
  for (const w of walletRows()) { const s = walletView(w.a, ev.get(w.a.id), t).short; if (s && s.date <= lim) out.push({ w, s }); }
  return out;
}
/** Monthly SIP not yet recorded this month (fund SIP day reached). */
/** the SIP instalment that applies in a given month (YYYY-MM): the latest change that has started, else the first amount */
export const sipAmtOn = (a, ym) => { const ch = (a.sipChanges || []).filter(c => c.from <= ym).sort((p, q) => p.from.localeCompare(q.from)); return ch.length ? Number(ch[ch.length - 1].amt) : Number(a.sipAmt) || 0; };
export function sipDue() {
  const t = todayISO(), ym = t.slice(0, 7), day = Number(t.slice(8));
  return fundRows().filter(x => x.a.fundMode === 'sip' && Number(x.a.sipAmt) > 0 && Number(x.a.sipDay) >= 1 && day >= Number(x.a.sipDay) && !(x.a.lots || []).some(l => !l.sell && String(l.d).slice(0, 7) === ym));
}
/** Savings value at the end of each of the last N months (really computed from the accounts · no guessing ahead). */
export function history(n = 12) {
  const today = todayISO(), key = rows().length + today + (rows().map(x => x.a.u || 0).join()).length + n;
  if (hcache && hcache.key === key) return hcache.pts;
  const accs = activeRows().filter(x => !LIAB_TYPES.includes(x.a.type)).map(x => x.a), st = settings(), sRates = assignSanchayaRates(accs, st), d0 = new Date(today + 'T00:00:00Z'), pts = [];
  for (let i = n - 1; i >= 0; i--) {
    const e = i === 0 ? today : new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() - i + 1, 0)).toISOString().slice(0, 10);
    let v = 0, inv = 0;
    for (const a of accs) { if ((a.start || '9999') > e) continue; try { const nw = nowOf({ a, r: analyze(a, { settings: st, today: e, sRates, sAccs: accs }) }); v += nw.value; inv += nw.invested; } catch { /* skip */ } }
    pts.push({ d: e, v, inv });
  }
  hcache = { key, pts }; return pts;
}

/** One short line of status for lists (today only; no future money). */
export function statusLine({ a, r }) {
  const lm = a.status !== 'closed' && LIEN_TYPES.includes(a.type) ? lienMap()[a.id] : null;
  if (lm) return L('লিয়েনে (', 'Under lien (') + (lm.bank || '') + L(' ঋণ) · ', ' loan) · ') + statusLine0({ a, r });
  return statusLine0({ a, r });
}
function statusLine0({ a, r }) {
  if (a.status === 'closed') return L('বন্ধ · ', 'Closed · ') + fmtDate(a.closedAt);
  if (r.kind === 'open') return L('চলমান', 'Running');
  if (r.matured) return L('মেয়াদ শেষ', 'Matured');
  const p = r.prog;
  if (r.kind === 'inst' && p) return L(`${fmtNum(p.done)}/${fmtNum(p.total)} কিস্তি জমা`, `${fmtNum(p.done)}/${fmtNum(p.total)} paid`);
  if (r.daysLeft != null) return r.daysLeft <= 60 ? L(`${fmtNum(r.daysLeft)} দিন বাকি`, `${fmtNum(r.daysLeft)} days left`) : L(`${fmtDate(r.maturity)} পর্যন্ত`, `until ${fmtDate(r.maturity)}`);
  return '';
}
export const progressOf = ({ r }) => (r.prog ? r.prog.pct : null);
export const noShown = new Set();   // account numbers revealed by tap (cleared on reload)
export const noBtn = a => { if (!a.accNo) return ''; const sh = noShown.has(a.id); const t = sh ? String(a.accNo) : last4(a); return `<button class="link" style="padding:0;text-decoration:none" data-act="revNo" data-v="${String(a.id).replace(/"/g,'')}">${t.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</button>`; };
export const maskBtn = (key, full) => { full = String(full || ''); if (!full) return '—'; const sh = noShown.has(key), t = sh || full.length <= 4 ? full : '····' + full.slice(-4); return `<button class="link" style="padding:0;text-decoration:none;font:inherit;color:inherit" data-act="revNo" data-v="${key.replace(/"/g, '')}">${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</button>`; };
export const last4 = a => { const s = String(a.accNo || '').replace(/\s/g, ''); return s ? '•••• ' + s.slice(-4) : ''; };
export function bankBadge(a, cls = '') {
  const b = brandOf(instOf(a)), lg = (settings().bankLogos || {})[b.key], img = lg || a.pic;
  if (img) return `<span class="bk ${cls}" style="--b1:${b.a};--b2:${b.b}"><img src="${img}" alt=""></span>`;
  if (BO_TYPES.includes(a.type) && !(settings().bankColors || {})[b.key]) return `<span class="bk ${cls} fi" style="--b1:#8b6cff;--b2:#4b34c9">${icon(a.type === 'share' ? 'trend' : DEBT_FUND.includes(a.type) ? 'doc' : 'fund')}</span>`;
  return `<span class="bk ${cls}" style="--b1:${b.a};--b2:${b.b}">${b.mono}</span>`;
}
/** the institution an account sits under: a fund/share sits under its brokerage (the BO holder), anything else under its bank */
export const instOf = a => (BO_TYPES.includes(a?.type) ? (a.broker || a.bank) : a?.bank) || '';
export const bankShort = name => { const p = String(name || '').split('/').map(s => s.trim()).filter(Boolean); return (getLang() === 'bn' ? p[0] : p[p.length - 1]) || ''; };

/** One-time move: bank "SIP" and "Lump sum" entries become mutual-fund holdings (banks have no SIP / lump sum). Nothing is deleted. */
export const legacyFunds = () => live('accounts').filter(a => a.profileId === S.profileId && (a.type === 'sip' || a.type === 'lumpsum'));
export async function moveLegacyFunds() {
  const old = legacyFunds(); if (!old.length) return 0;
  try { await snapNow('before-fund-move'); } catch { /* keep going */ }
  const t = todayISO();
  for (const a of old) {
    const row = rows().find(x => x.a.id === a.id), p = row?.r?.prog;
    const lots = a.type === 'lumpsum' ? [{ d: a.start, amt: Number(a.principal) || 0 }] : (p?.items || []).filter(i => i.paid && i.date <= t).map(i => ({ d: i.date, amt: Number(i.amt) || Number(a.principal) || 0 }));
    const rec = { ...a, type: 'mfund', fundMode: a.type === 'sip' ? 'sip' : 'lump', sipAmt: a.type === 'sip' ? Number(a.principal) : undefined, sipDay: a.type === 'sip' ? Number(a.dueDay) || Number(String(a.start).slice(8)) || 1 : undefined, lots: lots.filter(l => l.amt > 0), movedFrom: a.type, legacy: { principal: a.principal, rate: a.rate, term: a.term, pd: a.pd, freq: a.freq } };
    put('accounts', rec);
  }
  cache = null; return old.length;
}

/** estimated total value of the given accounts on any date (past or future) · maturities are paid out, nothing is re-invested */

/** one account as it stands on a given date: nowOf() computed for that day */
export function nowAt(x, e) { const st = settings(), accs = activeRows().map(y => y.a), sRates = assignSanchayaRates(accs, st); return nowOf({ a: x.a, r: analyze(x.a, { settings: st, today: e, sRates, sAccs: accs }) }); }

/* how complete an account's information is: only fields that apply to its type count; returns {pct, missing[]} */
export const completeness = a => {
  const liab = a.type === 'loan', bond = a.type === 'prizebond', checks = [['bank', L('ব্যাংক / প্রতিষ্ঠান', 'Bank / institution'), !!a.bank]];
  if (!bond) checks.push(['accNo', L('হিসাব নম্বর', 'Account no.'), !!a.accNo], ['branch', L('শাখা', 'Branch'), !!a.branch], ['holder1', L('হিসাবধারীর নাম', 'Account holder'), !!(a.holder1 || a.org)]);
  if (!bond && !liab && a.type !== 'mfs') checks.push(['nominee', L('নমিনি', 'Nominee'), !!(a.nominee || (a.noms && a.noms.length))]);
  if (!bond && !liab) checks.push(['payTo', L('সুদ/মেয়াদের টাকা কোন হিসাবে আসবে', 'Payout account'), !!a.payTo]);
  const miss = checks.filter(c => !c[2]).map(c => c[1]);
  return { pct: Math.round((checks.length - miss.length) / checks.length * 100), missing: miss };
};
