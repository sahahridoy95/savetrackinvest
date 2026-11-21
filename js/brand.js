// ============================================================
//  brand.js — a stable "identity" for each bank / institution: colour pair + monogram + subtle pattern.
//  Worked out from the NAME ONLY, so it is identical on every device, needs no internet, and can never be
//  "wrong". It is the app's own visual coding, not the institution's official logo or colours. The user may
//  add their own logo picture per institution (settings.bankLogos).
// ============================================================
const PAL = [['#0b5d57', '#14a094'], ['#2b3a8f', '#5a6fe0'], ['#8f1d2c', '#d6455a'], ['#25663a', '#4fae6b'], ['#7a4a12', '#c98a2e'], ['#5b2a86', '#9b5fd0'],
  ['#1d5c8a', '#3fa0d8'], ['#9c2a6a', '#dd5fa5'], ['#5c6b13', '#9fb235'], ['#0e6678', '#35b6cc'], ['#6e1f1f', '#b4504a'], ['#1a2f5a', '#3f63ab'], ['#a24a10', '#e9873a'], ['#4a3a8c', '#8473d8']];
const enc = s => encodeURIComponent(s);
const W = 'fill="none" stroke="white" stroke-opacity="0.16" stroke-width="1.2"';
const PATS = [
  `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><circle cx="4" cy="4" r="1.6" fill="white" fill-opacity="0.16"/><circle cx="15" cy="15" r="1.6" fill="white" fill-opacity="0.16"/></svg>`,
  `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><path d="M-2 22L22 -2M-2 12L12 -2M8 22L22 8" ${W}/></svg>`,
  `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26"><path d="M0 13h26M13 0v26" ${W}/></svg>`,
  `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="14"><path d="M0 7q10-9 20 0t20 0" ${W}/></svg>`,
  `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30"><circle cx="15" cy="15" r="11" ${W}/><circle cx="15" cy="15" r="5" ${W}/></svg>`,
  `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><path d="M12 2l10 10-10 10L2 12z" ${W}/></svg>`,
];
const fnv = (s, seed = 2166136261) => { let h = seed >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; };

/** "সোনালী ব্যাংক / Sonali Bank" → "sonali" (the same institution always gives the same key) */
export function bankKey(name) {
  const parts = String(name || '').split(/[\/|]/).map(x => x.trim()).filter(Boolean);
  const latin = parts.find(p => /[A-Za-z]/.test(p));
  let s = (latin || parts[0] || '').toLowerCase().replace(/[^a-z0-9ঀ-৿ ]+/g, ' ');
  s = s.replace(/\b(bank|banks|limited|ltd|plc|company|co|financial|finance|institution|securities|asset|management|the)\b/g, ' ').replace(/ব্যাংক|লিমিটেড|পিএলসি/g, ' ').replace(/\s+/g, '');
  return s || String(name || '').trim().toLowerCase();
}
export function monogram(name) {
  const parts = String(name || '').split(/[\/|]/).map(x => x.trim()).filter(Boolean);
  const latin = parts.find(p => /[A-Za-z]/.test(p));
  if (latin) { const w = latin.replace(/\b(bank|limited|ltd|plc|the)\b/gi, ' ').split(/[\s\-]+/).filter(Boolean); if (w.length >= 2) return (w[0][0] + w[1][0]).toUpperCase(); if (w[0]) return w[0].slice(0, 2).charAt(0).toUpperCase() + (w[0].length > 1 ? w[0][1].toLowerCase() : ''); }
  return [...(parts[0] || '?')][0] || '?';
}
/* the user's own logos drive colour + watermark: set from settings (bankColors / bankLogos) */
let OVR = { colors: {}, logos: {} };
const hx = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const near = (p, q) => { const x = hx(p), y = hx(q); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 46; };
const shift = (h, t, k) => toHex(hx(h).map(v => v * (1 - k) + t * k));
/** Institutions whose logo has the same dominant colour: the first keeps it, the others get 1–2 shades lighter / deeper (stable order). */
export const setBrandOverrides = (colors, logos) => {
  const out = {}, used = [];
  for (const key of Object.keys(colors || {}).sort()) {
    const c = colors[key]; if (!c?.a) continue;
    let a = c.a, b = c.b, step = 0;
    while (used.some(u => near(u, a)) && step < 4) { step++; const dir = step % 2 ? 1 : -1, k = 0.12 * Math.ceil(step / 2); a = shift(c.a, dir > 0 ? 255 : 0, k); b = shift(c.b, dir > 0 ? 255 : 0, k); }
    used.push(a); out[key] = { a, b };
  }
  OVR = { colors: out, logos: logos || {} };
};

/** Most "logo-like" colour of an image: the most frequent saturated, not-too-light/dark hue. pixels = RGBA array. */
export function dominantColor(px) {
  const bins = new Map();
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255, al = px[i + 3];
    if (al < 200) continue;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (d < 0.001) continue;
    const sat = d / (1 - Math.abs(2 * l - 1));
    if (l > 0.88 || l < 0.1 || sat < 0.25) continue;
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360;
    const k = Math.round(h / 20) % 18, w = sat * (1 - Math.abs(2 * l - 1)) + 0.05;
    const e = bins.get(k) || { w: 0, r: 0, g: 0, b: 0 }; e.w += w; e.r += r * w; e.g += g * w; e.b += b * w; bins.set(k, e);
  }
  let best = null; for (const e of bins.values()) if (!best || e.w > best.w) best = e;
  if (!best) return null;
  const hex = v => Math.round(Math.max(0, Math.min(255, v * 255))).toString(16).padStart(2, '0');
  return '#' + hex(best.r / best.w) + hex(best.g / best.w) + hex(best.b / best.w);
}
/** one colour -> a deeper and a lighter shade for the card gradient */
export function shades(hex) {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255];
  const mix = (t, k) => c.map(v => Math.round(v * (1 - k) + t * k));
  const h = a => '#' + a.map(v => v.toString(16).padStart(2, '0')).join('');
  return { a: h(mix(0, 0.38)), b: h(mix(255, 0.12)) };
}
export async function colorsFromImage(dataUrl) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = dataUrl; });
  const c = document.createElement('canvas'); c.width = c.height = 48;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 48, 48);
  const dom = dominantColor(g.getImageData(0, 0, 48, 48).data);
  return dom ? shades(dom) : null;
}
const logoTile = src => `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><image href="${src}" x="18" y="18" width="28" height="28" opacity="0.16" preserveAspectRatio="xMidYMid meet"/></svg>`;
export function brandOf(name) {
  const key = bankKey(name), c = PAL[fnv(key) % PAL.length], p = fnv(key, 99991) % PATS.length, o = OVR.colors[key];
  const lg = OVR.logos[key];
  return { key, a: o ? o.a : c[0], b: o ? o.b : c[1], pat: `url('data:image/svg+xml,${enc(PATS[p])}')`, patLogo: null, mono: monogram(name) };
}
export const brandStyle = (name, full = false) => { const b = brandOf(name); return `--b1:${b.a};--b2:${b.b};--bp:${full && b.patLogo ? b.patLogo : b.pat}`; };
