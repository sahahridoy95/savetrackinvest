// Reference prices from free public sources (no key): USD/BDT (open.er-api.com), Bitcoin in BDT (CoinGecko), and Bangladesh 22-carat gold / silver per bhori (goldbd.org, BAJUS rates) through our own small edge function.
// Cached on the device so the numbers still show offline, always labelled with when they were fetched.
import { SUPA_URL } from './config.js';
const KEY = 'stiRates', HIST = 'stiRateHist', BHORI = 11.664;
const ls = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } return null; };
export const cachedRates = () => ls(KEY);
export const goldPerGram = r => r.gold22 / BHORI;
export const goldPerBhori = r => r.gold22;
export const rateHistory = () => ls(HIST) || {};
export async function refreshRates(force) {
  const c = cachedRates(); if (!force && c && Date.now() - c.t < 3 * 36e5) return c;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return c;
  const j = u => fetch(u).then(r => r.json()).catch(() => null);
  const [a, b, g] = await Promise.all([j('https://open.er-api.com/v6/latest/USD'), j('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=bdt'), j(SUPA_URL + '/functions/v1/goldprice')]);
  const usd = Number(a?.rates?.BDT) || c?.usd, btc = Number(b?.bitcoin?.bdt) || c?.btc, gold22 = Number(g?.gold22) || c?.gold22, silver22 = Number(g?.silver22) || c?.silver22;
  if (!(usd > 0 || gold22 > 0)) return c;
  const r = { t: Date.now(), usd, btc, gold22, silver22, gt: Number(g?.gold22) ? Date.now() : c?.gt }; ls(KEY, r);
  const h = rateHistory(), m = new Date().toISOString().slice(0, 7); if (!h[m]) { h[m] = { usd, btc, gold22 }; ls(HIST, h); }
  return r;
}
