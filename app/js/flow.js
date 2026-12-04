// ============================================================
//  flow.js — money flow between linked accounts (pure logic, no DOM).
//  A savings/current account ("wallet") has a balance the user keeps up to date by hand.
//  Other accounts can be linked to it:
//    a.payFrom = walletId   instalments (DPS/SIP/loan/insurance…) are paid out of the wallet
//    a.payTo   = walletId   interest payouts and the maturity amount go into the wallet
//    a.matPay  = 'both' | 'interest' | 'principal'   what comes in at maturity
//  Every due date produces an "event"; the app asks the user to confirm it (done / not done).
//  wallet.cleared[key] = 'ok' | 'skip'   remembers the answers.
// ============================================================
import { addDays } from './util.js';
import { eventsRealized } from './ledger.js';
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;

export const isWallet = a => a.type === 'savings' || a.type === 'current' || a.type === 'mfs';
export const balanceOf = a => (Number.isFinite(Number(a.balance)) && a.balance !== '' && a.balance != null ? Number(a.balance) : Number(a.principal) || 0);
export const balDateOf = a => a.balDate || a.start || '0000-00-00';

/** wallet id -> events (money in = +, money out = −), from linked accounts (active and closed). rows = [{a,r,name}]
 *  origin: principal leaves the wallet when a lump-sum scheme starts; instalments leave on their dates;
 *  payouts arrive after tax; at maturity — or on early closing — the amount arrives. */
export function eventsOf(rows, settings, today) {
  const out = new Map();
  const add = (id, e) => { if (!id) return; if (!out.has(id)) out.set(id, []); out.get(id).push(e); };
  for (const row of rows) {
    const { a, r, name } = row;
    if (r.error || isWallet(a)) continue;
    const closed = a.status === 'closed', cAt = closed ? (a.closedAt || null) : null, p = r.prog, pre = `${a.id}@${r.start}`, early = cAt && (!r.maturity || cAt < r.maturity);
    const upto = d => !cAt || d <= cAt;
    if (a.payFrom) {
      if ((r.kind === 'lump' || r.kind === 'multiple') && r.principal > 0 && upto(r.start)) add(a.payFrom, { key: `${pre}:o`, date: r.start, amt: -r2(r.principal), srcId: a.id, name, kind: 'open' });
      if (p?.items && (p.type === 'inst' || p.type === 'loan')) for (const x of p.items) if (upto(x.date)) add(a.payFrom, { key: `${pre}:i${x.no}`, date: x.date, amt: -r2(x.amt), srcId: a.id, name, kind: p.type === 'loan' ? 'emi' : 'inst' });
    }
    if (a.payTo) {
      const whatP = a.matPay || 'both', lastNo = p?.items?.length ? p.items[p.items.length - 1].no : null;
      if (p?.type === 'payout') for (const x of p.items) if (upto(x.date) && !(whatP === 'both' && !early && x.no === lastNo && x.date === r.maturity)) add(a.payTo, { key: `${pre}:p${x.no}`, date: x.date, amt: r2(x.amt * (1 - (r.taxRate || 0) / 100)), gross: r2(x.amt), tax: r2(x.amt * (r.taxRate || 0) / 100), srcId: a.id, name, kind: 'pay' });
      const what = a.matPay || 'both', endDate = early ? cAt : r.maturity;
      if (endDate && r.kind !== 'loan' && r.kind !== 'open' && r.kind !== 'market' && what !== 'none' && (!closed || cAt)) {
        const prin = r.kind === 'inst' ? (early && p ? p.paidAmt : r.deposit) : r.principal, pays = p?.type === 'payout';
        let interest = 0, tax = 0, excise = 0;
        if (!pays) {
          if (early && r.interestUntil) { interest = r2(r.interestUntil(cAt)); tax = r2(interest * (r.taxRate || 0) / 100); excise = settings ? r2(eventsRealized(row, settings, today || cAt).filter(e => e.kind === 'excise' && e.date <= cAt).reduce((t, e) => t + e.excise, 0)) : 0; }
          else { interest = r2(Math.max(0, r.netInterest + r.tax)); tax = r2(r.tax); excise = r2(r.excise); }
        }
        if (pays && !early) excise = r2(r.excise);
        const netInt = Math.max(0, interest - tax - excise);
        const lastX = pays && !early && what === 'both' ? p.items.find(x => x.no === lastNo && x.date === r.maturity) : null, lastNet = lastX ? r2(lastX.amt * (1 - (r.taxRate || 0) / 100)) : 0;   // payout types: principal + only the last unpaid interest, in one credit
        const amt = what === 'principal' ? prin - (pays ? excise : 0) : what === 'interest' ? netInt : (pays ? prin - excise + lastNet : prin + netInt);
        if (amt > 0) add(a.payTo, { key: `${pre}:m${endDate}`, date: endDate, amt: r2(amt), gross: interest, tax: r2(tax + excise), srcId: a.id, name, kind: early ? 'close' : 'mat' });
      }
    }
  }
  for (const list of out.values()) list.sort((x, y) => x.date.localeCompare(y.date) || x.amt - y.amt);
  return out;
}

/** Balance, events waiting for confirmation, and a forecast (running balance) for one wallet. */
export function walletView(a, events, today, horizon = 180) {
  const bal = balanceOf(a), from = balDateOf(a), cl = a.cleared || {}, end = addDays(today, horizon);
  const open = (events || []).filter(e => e.date > from && !cl[e.key]);
  const pending = open.filter(e => e.date <= today), future = open.filter(e => e.date > today && e.date <= end);
  let run = bal; const forecast = [];
  for (const e of [...pending, ...future]) { run = r2(run + e.amt); forecast.push({ ...e, run, isPending: e.date <= today }); }
  return { bal, pending, future, forecast, short: forecast.find(x => x.run < 0) || null, expected: r2(bal + pending.reduce((x, e) => x + e.amt, 0)) };
}

export const withBalance = (a, bal, today) => ({ ...a, balance: r2(bal), principal: r2(bal), balDate: today });
export function confirmEvent(a, ev) {
  const nb = r2(balanceOf(a) + ev.amt);
  return { ...a, balance: nb, principal: nb, cleared: { ...(a.cleared || {}), [ev.key]: 'ok' }, tx: [...(a.tx || []), { d: ev.date, amt: ev.amt, note: ev.name, ev: ev.kind }].slice(-800) };
}
export function skipEvent(a, ev) { return { ...a, cleared: { ...(a.cleared || {}), [ev.key]: 'skip' } }; }
export function addTx(a, amt, note, today) {
  const nb = r2(balanceOf(a) + amt);
  return { ...a, balance: nb, principal: nb, tx: [...(a.tx || []), { d: today, amt: r2(amt), note: note || '' }].slice(-800) };
}
