// Live reference prices from free public sources (no key): USD/BDT (open.er-api.com) and Bitcoin + gold in BDT (CoinGecko; gold = PAX Gold, one token = one troy ounce).
// Cached on the device so the numbers still show offline, always labelled with when they were fetched. Gold here is the INTERNATIONAL price, not the local jeweller price.
const KEY = 'stiRates', HIST = 'stiRateHist', OZ = 31.1035, BHORI = 11.664;
const ls = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } return null; };
export const cachedRates = () => ls(KEY);
export const goldPerGram = r => r.goldOz / OZ;
export const goldPerBhori = r => r.goldOz / OZ * BHORI;
export const rateHistory = () => ls(HIST) || {};
export async function refreshRates(force) {
  const c = cachedRates(); if (!force && c && Date.now() - c.t < 3 * 36e5) return c;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return c;
  try {
    const [a, b] = await Promise.all([fetch('https://open.er-api.com/v6/latest/USD').then(r => r.json()), fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,pax-gold&vs_currencies=bdt').then(r => r.json())]);
    const usd = Number(a?.rates?.BDT), btc = Number(b?.bitcoin?.bdt), gold = Number(b?.['pax-gold']?.bdt);
    if (!(usd > 0 && btc > 0 && gold > 0)) return c;
    const r = { t: Date.now(), usd, btc, goldOz: gold }; ls(KEY, r);
    const h = rateHistory(), m = new Date().toISOString().slice(0, 7); if (!h[m]) { h[m] = { usd, btc, goldOz: gold }; ls(HIST, h); }
    return r;
  } catch { return c; }
}
