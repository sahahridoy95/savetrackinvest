// Daily DSE prices for every listed share / listed fund, through our own edge function (parses dse.com.bd). Cached on the device for offline use.
import { SUPA_URL } from './config.js';
import { live, put } from './store.js';
import { todayISO, navPush } from './util.js';
const KEY = 'stiDse';
const ls = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } return null; };
export const dseCache = () => ls(KEY);
export const dseCodes = () => Object.keys(dseCache()?.prices || {});
export const mfNames = () => (dseCache()?.mf || []).map(f => f.n);
const norm = v => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
/** open-end fund → its row in the NAV table: exact name first, then a unique near-match (name contained in the other) */
export function mfMatch(a, mf) {
  if (!mf?.length) return null;
  const k = norm(a.nick), bk = norm(a.bank); if (k.length < 3) return null;
  const ex = mf.filter(f => norm(f.n) === k); if (ex.length === 1) return ex[0];
  // word-by-word score: how many of the user's words appear in the fund name (ignoring filler words)
  const stop = new Set(['fund', 'unit', 'mutual', 'mf', 'ltd', 'limited', 'the', 'of', 'and', 'first', '1st', 'amcl', 'asset', 'management']);
  const words = v => String(v || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w && !stop.has(w));
  const uw = words(a.nick); if (!uw.length) return null;
  const scored = mf.map(f => { const fw = new Set(words(f.n)); const hit = uw.filter(w => fw.has(w) || [...fw].some(x => x.startsWith(w) && w.length >= 3)).length; return { f, sc: hit / Math.max(uw.length, fw.size) }; }).filter(x => x.sc >= 0.5).sort((p, q) => q.sc - p.sc);
  if (scored.length === 1 || (scored.length > 1 && scored[0].sc - scored[1].sc >= 0.15)) return scored[0].f;
  if (scored.length > 1 && bk) { const by = scored.filter(x => norm(x.f.a).includes(bk.slice(0, 5)) || bk.includes(norm(x.f.a).slice(0, 5))); if (by.length === 1) return by[0].f; }
  const part = mf.filter(f => { const q = norm(f.n); return q.includes(k) || (k.includes(q) && q.length >= 8); }); return part.length === 1 ? part[0] : null;
}
export const codeOf = a => { const c = String(a.code || (a.type === 'share' ? a.nick : '') || '').trim().toUpperCase(); return /^[A-Z0-9&_.-]{2,20}$/.test(c) ? c : ''; };
export async function refreshDse(force) {
  const c = dseCache(); if (!force && c && Date.now() - c.t < 4 * 36e5) return applyDse(c);
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return applyDse(c);
  const get = u => fetch(SUPA_URL + '/functions/v1/' + u).then(r => r.json()).catch(() => null);
  const [j, m] = await Promise.all([get('dseprices'), get('mfnav')]);
  const n = { t: Date.now(), prices: j?.ok && j.n > 50 ? j.prices : c?.prices, mf: m?.ok && m.n > 10 ? m.funds : c?.mf };
  if (n.prices || n.mf) { ls(KEY, n); return applyDse(n); }
  return applyDse(c);
}
// Writes today's price into every holding that has a trading code; returns how many changed.
function applyDse(c) {
  if (!c) return 0; let n = 0; const d = todayISO();
  for (const a of live('accounts')) {
    if (a.type !== 'share' && a.type !== 'mfund') continue;
    const k = codeOf(a); let p = k && c.prices?.[k]?.[0];
    if (!(p > 0) && a.type === 'mfund') p = mfMatch(a, c.mf)?.v;
    if (!(p > 0) || (a.priceDate === d && !a.autoPrice)) continue;   // never overwrite a price the user typed today
    if (a.price !== p || a.priceDate !== d) { put('accounts', { ...a, price: p, priceDate: d, autoPrice: true, navHist: navPush(a.navHist, d, p) }); n++; }
  }
  return n;
}
