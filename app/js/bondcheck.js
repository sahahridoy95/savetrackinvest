// Checks the user's prize-bond numbers against the official IRD result site (prizebond.ird.gov.bd) through a small Supabase function.
// The site answers by the 7-digit general number only; the series is in a PDF, so a match is a "candidate" until the user confirms the series.
import { SUPA_URL, SUPA_KEY } from './config.js';
import { live, put, settings } from './store.js';
import { parseBonds, PRIZES } from './bondcalc.js';
import { normDigits, isISO } from './util.js';
import { L } from './i18n.js';
import { toast } from './ui.js';

const add = (iso, d) => { const t = new Date(iso + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + d); return t.toISOString().slice(0, 10); };
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
const bondAccs = () => live('accounts').filter(a => a.type === 'prizebond' && !a.demo && a.status !== 'closed');

async function notify(title, body) {
  try { if (typeof Notification !== 'undefined' && Notification.permission === 'granted') { const reg = await navigator.serviceWorker?.ready; if (reg) return reg.showNotification(title, { body, icon: 'icons/icon-192.png', tag: 'bond-win' }); } } catch { /* ignore */ }
}
/** returns { found, error } — found = number of new candidate wins */
export async function checkPrizeBonds() {
  const accs = bondAccs(), set = new Set();
  for (const a of accs) for (const b of parseBonds(a.bondNos)) set.add(b.no);
  if (!set.size) return { found: 0, none: true };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { found: 0, error: 'offline' };
  let rows;
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 30000);
    const r = await fetch(SUPA_URL + '/functions/v1/prizecheck', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', apikey: SUPA_KEY, authorization: 'Bearer ' + SUPA_KEY }, body: JSON.stringify({ numbers: [...set] }) });
    clearTimeout(t); const j = await r.json(); if (!r.ok || !Array.isArray(j.rows)) return { found: 0, error: 'server' }; rows = j.rows;
  } catch { return { found: 0, error: 'offline' }; }
  const taxPct = Number((settings().prizeBond || {}).taxPct ?? 25); let found = 0;
  for (const a of accs) {
    const have = new Set([...(a.prizes || []).map(q => q.key).filter(Boolean), ...(a.skipKeys || [])]), won = new Set((a.prizes || []).map(q => String(q.no || '').replace(/\D/g, '').slice(-7)).filter(Boolean)), add1 = [];
    for (const b of parseBonds(a.bondNos)) {
      if (won.has(b.no)) continue;
      for (const w of rows) {
        const no = normDigits(w.no).replace(/\D/g, '').padStart(7, '0'), date = normDigits(w.date).slice(0, 10), amt = Number(normDigits(w.amt).replace(/\D/g, '')) || 0;
        if (no !== b.no || !isISO(date) || !amt) continue;
        if (isISO(a.start) && add(a.start, 60) > date) continue;                  // bought too late for that draw
        const key = date + ':' + b.no; if (have.has(key)) continue;
        have.add(key); won.add(b.no);
        add1.push({ d: date, no: (b.ser ? b.ser + ' ' : '') + b.no, key, cls: PRIZES.find(p => p[1] === amt)?.[0], amt, tax: Math.round(amt * taxPct) / 100, excise: 0, auto: true, got: false, cand: true, pdf: w.pdf || '', by: add(date, 730) });
      }
    }
    if (add1.length) { put('accounts', { ...a, prizes: [...(a.prizes || []), ...add1] }); found += add1.length; }
  }
  if (found) { const t = L(`🎉 ${found}টি প্রাইজবন্ডের নম্বর মিলেছে`, `🎉 ${found} prize bond number(s) matched`), s = L('সিরিজ মিলিয়ে নিন — প্রাইজবন্ডের পাতায় দেখুন', 'Confirm the series on the prize bond page'); toast(t); notify(t, s); }
  return { found };
}
/** once every ~20 hours while online; the first run after a draw date finds the new results */
export function autoBondCheck() {
  if (!bondAccs().length) return;
  const last = Number(lsGet('pbChk') || 0); if (Date.now() - last < 20 * 36e5) return;
  lsSet('pbChk', String(Date.now())); checkPrizeBonds().catch(() => {});
}
