// Daily DSE prices for every listed share / listed fund, through our own edge function (parses dse.com.bd). Cached on the device for offline use.
import { SUPA_URL } from './config.js';
import { live, put } from './store.js';
import { todayISO } from './util.js';
const KEY = 'stiDse';
const ls = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } return null; };
export const dseCache = () => ls(KEY);
export const dseCodes = () => Object.keys(dseCache()?.prices || {});
export const codeOf = a => { const c = String(a.code || (a.type === 'share' ? a.nick : '') || '').trim().toUpperCase(); return /^[A-Z0-9&_.-]{2,20}$/.test(c) ? c : ''; };
export async function refreshDse(force) {
  const c = dseCache(); if (!force && c && Date.now() - c.t < 4 * 36e5) return applyDse(c);
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return applyDse(c);
  const j = await fetch(SUPA_URL + '/functions/v1/dseprices').then(r => r.json()).catch(() => null);
  if (j?.ok && j.n > 50) { const n = { t: Date.now(), prices: j.prices }; ls(KEY, n); return applyDse(n); }
  return applyDse(c);
}
// Writes today's price into every holding that has a trading code; returns how many changed.
function applyDse(c) {
  if (!c?.prices) return 0; let n = 0; const d = todayISO();
  for (const a of live('accounts')) {
    if (a.type !== 'share' && a.type !== 'mfund') continue; const k = codeOf(a), p = k && c.prices[k]?.[0];
    if (p > 0 && (a.price !== p || a.priceDate !== d)) { put('accounts', { ...a, price: p, priceDate: d, autoPrice: true }); n++; }
  }
  return n;
}
