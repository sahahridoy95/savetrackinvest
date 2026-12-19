// Colour source of truth: 6 themes x light/dark, defined in OKLCH, compiled to the CSS palette block in app/css/ui.css.
//   node tools/tokens.mjs            -> prints the contrast report (exit 1 if any pair is below its target)
//   node tools/tokens.mjs --write    -> also rewrites the block between "@tokens:begin" and "@tokens:end" in app/css/ui.css
// Every text/background pair is DERIVED to meet its target ratio (WCAG 2.x), so a theme cannot ship with unreadable text.
import fs from 'node:fs'; import path from 'node:path';
const CSS = path.resolve(import.meta.dirname, '../app/css/ui.css');

/* ---------- OKLCH -> sRGB (gamut-mapped by lowering chroma) and WCAG contrast ---------- */
const lin = c => c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
function rgbLin(L, C, h) {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
const inGamut = v => v.every(x => x >= -0.0005 && x <= 1.0005);
function color(L, C, h) {
  let c = C; while (c > 0 && !inGamut(rgbLin(L, c, h))) c -= 0.002; c = Math.max(c, 0);
  const v = rgbLin(L, c, h).map(x => Math.min(1, Math.max(0, x)));
  return { v, hex: '#' + v.map(x => Math.round(lin(x) * 255).toString(16).padStart(2, '0')).join('') };
}
const lum = ({ v }) => 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const worst = (fg, bgs) => Math.min(...bgs.map(b => ratio(fg, b)));

/* ---------- theme definitions ---------- */
// h = hue, k = neutral tint strength (ash is nearly grey), ac = accent chroma, sh = surface hue shift for the hero (keeps themes apart)
const THEMES = {
  emerald: { h: 165, k: 1, ac: 0.12, hero: 0.085 },
  sapphire: { h: 262, k: 1, ac: 0.16, hero: 0.10 },
  violet: { h: 298, k: 1, ac: 0.17, hero: 0.11 },
  ash: { h: 255, k: 0.28, ac: 0.045, hero: 0.04 },
  sand: { h: 78, k: 1, ac: 0.11, hero: 0.075 },
  ruby: { h: 8, k: 1, ac: 0.17, hero: 0.115 },
};
const STATUS = { ok: 152, warn: 72, bad: 18 };

/* nudge lightness of `fg` (towards `dir`: -1 darker / +1 lighter) until it reaches `min` against every background */
function fit(L, C, h, bgs, min, dir) {
  let l = L, c = color(l, C, h);
  for (let i = 0; i < 160 && worst(c, bgs) < min; i++) { l += dir * 0.005; if (l < 0 || l > 1) break; c = color(l, C, h); }
  return { c, l };
}

function palette(name, dark) {
  const T = THEMES[name], H = T.h, k = T.k, o = {}, P = (L, C, h = H) => color(L, C * (h === H ? k : 1), h);
  const set = (key, c) => { o[key] = c; return c; };
  let bg, card, card2, soft, line;
  if (!dark) {
    bg = set('bg', P(0.962, 0.013)); card = set('card', color(1, 0, 0)); card2 = set('card2', P(0.982, 0.008)); soft = set('soft', P(0.94, 0.02)); line = set('line', P(0.905, 0.018));
  } else {
    bg = set('bg', P(0.245, 0.032)); card = set('card', P(0.292, 0.038)); card2 = set('card2', P(0.332, 0.042)); soft = set('soft', P(0.318, 0.042)); line = set('line', P(0.415, 0.046));
  }
  const surf = [bg, card, card2, soft];
  set('ink', fit(dark ? 0.96 : 0.24, 0.02 * k, H, surf, 9, dark ? 1 : -1).c);
  set('mut', fit(dark ? 0.7 : 0.5, 0.03 * k, H, surf, 4.8, dark ? 1 : -1).c);
  /* accent: used as text/link/icon colour on surfaces, and as a button fill with on-ac text */
  const acStart = dark ? 0.8 : 0.52;
  let ac = fit(acStart, T.ac, H, surf, 4.6, dark ? 1 : -1).c;
  const white = color(1, 0, 0), black = color(0.17, 0.03 * k, H);
  let onAc = ratio(white, ac) >= ratio(black, ac) ? white : black;
  if (ratio(onAc, ac) < 4.6) { /* both too weak: move the accent until the better of the two passes */
    for (let l = acStart; l > 0.2 && l < 0.97 && ratio(onAc, ac) < 4.6; l += dark ? 0.005 : -0.005) { ac = color(l, T.ac, H); onAc = ratio(white, ac) >= ratio(black, ac) ? white : black; }
  }
  set('ac', ac); set('on-ac', onAc);
  const acl = set('ac-l', dark ? P(0.34, 0.06) : P(0.94, 0.035));
  set('ac-d', dark ? fit(0.74, T.ac, H, [acl], 4.6, 1).c : fit(0.4, T.ac, H, [...surf, acl], 7, -1).c);
  set('pop', dark ? P(0.9, 0.04) : P(0.925, 0.045)); set('pop-ink', fit(0.3, 0.07 * k, H, [o.pop], 7, -1).c);
  /* status colours: text on every surface and on their own tinted chip */
  for (const [s, h] of Object.entries(STATUS)) {
    const chip = set(s + '-l', color(dark ? 0.3 : 0.94, dark ? 0.05 : 0.045, h));
    set(s, fit(dark ? 0.8 : 0.5, dark ? 0.14 : 0.16, h, [...surf, chip], 4.6, dark ? 1 : -1).c);
  }
  set('on-bad', ratio(white, o.bad) >= ratio(black, o.bad) ? white : black);
  /* hero (the one gradient): two tones of the theme, white text */
  const h1 = set('hero1', P(dark ? 0.34 : 0.3, T.hero)), h2 = set('hero2', P(dark ? 0.47 : 0.43, T.hero * 1.25));
  /* colour story: assets = the accent family (hero-chip), liabilities = warm brick, funds = the complementary hue; white text on all three */
  set('brick', fit(dark ? 0.4 : 0.42, 0.105 * k + 0.02, 38, [], 5, -1).c);
  set('comp', fit(dark ? 0.4 : 0.42, 0.085 * k + 0.01, (H + 170) % 360, [], 5, -1).c);
  set('hero-ink', white);
  set('hero-mut', fit(0.85, 0.03 * k, H, [h1, h2], 4.8, 1).c);
  const hc = set('hero-chip', P(dark ? 0.4 : 0.37, T.hero)); set('hero-chip-ink', white);
  /* bottom bar */
  const dk = set('dock', P(dark ? 0.3 : 0.27, 0.07)); set('dock-ink', fit(0.82, 0.03 * k, H, [dk], 4.8, 1).c);
  set('dock-on', dark ? card : white); set('dock-on-ink', o.ink);
  return o;
}

/* ---------- checks: [foreground, [backgrounds], minimum] ---------- */
const CHECKS = [['ink', ['bg', 'card', 'card2', 'soft'], 7], ['mut', ['bg', 'card', 'card2', 'soft'], 4.5], ['ac', ['bg', 'card', 'card2', 'soft'], 4.5], ['on-ac', ['ac'], 4.5],
  ['ac-d', ['ac-l'], 4.5], ['ok', ['card', 'ok-l'], 4.5], ['warn', ['card', 'warn-l'], 4.5], ['bad', ['card', 'bad-l'], 4.5], ['on-bad', ['bad'], 4.5], ['pop-ink', ['pop'], 4.5],
  ['hero-ink', ['hero1', 'hero2', 'hero-chip', 'brick', 'comp'], 4.5], ['hero-mut', ['hero1', 'hero2'], 4.5], ['hero-chip-ink', ['hero-chip'], 4.5], ['dock-ink', ['dock'], 4.5], ['dock-on-ink', ['dock-on'], 4.5]];

const fixed = (dark, o) => {
  const tint = o['ink'].hex, hl = o['line'].hex;
  if (dark) return { sh1: `inset 0 1px 0 ${o['line'].hex}`, sh2: `inset 0 1px 0 ${hl}, 0 0 0 1px ${o['soft'].hex}` };   // dark: hairline on top, no drop shadow
  return { sh1: `0 1px 2px ${tint}0d,0 12px 28px -16px ${tint}33`, sh2: `0 2px 6px ${tint}14,0 26px 50px -20px ${tint}47` };
};
const order = ['ok', 'ok-l', 'warn', 'warn-l', 'bad', 'bad-l', 'on-bad', 'bg', 'card', 'card2', 'ink', 'mut', 'line', 'soft', 'dock', 'dock-ink', 'dock-on', 'dock-on-ink', 'ac', 'ac-d', 'ac-l', 'on-ac', 'pop', 'pop-ink', 'hero1', 'hero2', 'hero-ink', 'hero-mut', 'hero-chip', 'hero-chip-ink', 'brick', 'comp'];
function block(name, dark) {
  const o = palette(name, dark), f = fixed(dark, o);
  const body = order.map(k => `--${k}:${o[k].hex}`).join(';') + `;--sh1:${f.sh1};--sh2:${f.sh2};color-scheme:${dark ? 'dark' : 'light'}`;
  return { o, body };
}

let fail = 0, css = '/* @tokens:begin — generated by tools/tokens.mjs from OKLCH; edit the generator, not these lines */\n';
const light = [], darkB = [], report = [];
for (const name of Object.keys(THEMES)) for (const dark of [false, true]) {
  const { o, body } = block(name, dark), sel = dark ? `[data-scheme=dark][data-accent=${name}]` : `[data-accent=${name}]`;
  (dark ? darkB : light).push((name === 'emerald' ? (dark ? 'html[data-scheme=dark]:not([data-accent]),' : ':root,') : '') + `${sel}{${body}}`);
  for (const [fg, bgs, min] of CHECKS) { const r = worst(o[fg], bgs.map(b => o[b])); if (r < min) { fail++; report.push(`FAIL ${name}/${dark ? 'dark' : 'light'}  ${fg} on ${bgs.join('|')}  ${r.toFixed(2)} < ${min}`); } }
  const sep = ratio(o.card, o.bg); report.push(`ok   ${name}/${dark ? 'dark ' : 'light'}  ink ${worst(o.ink, [o.bg, o.card, o.card2, o.soft]).toFixed(1)}  muted ${worst(o.mut, [o.bg, o.card, o.card2, o.soft]).toFixed(1)}  accent ${worst(o.ac, [o.bg, o.card]).toFixed(1)}  card/page ${sep.toFixed(2)}  hero ${ratio(o['hero-ink'], o.hero1).toFixed(1)}/${ratio(o['hero-ink'], o.hero2).toFixed(1)}  ac=${o.ac.hex} hero=${o.hero1.hex}`);
}
css += light.join('\n') + '\n' + darkB.join('\n') + '\n/* @tokens:end */';
console.log(report.join('\n')); console.log(fail ? `\n${fail} contrast pair(s) below target` : '\nall contrast targets met (12 palettes)');
if (process.argv.includes('--write')) {
  const src = fs.readFileSync(CSS, 'utf8'), a = src.indexOf('/* @tokens:begin'), b = src.indexOf('/* @tokens:end */');
  if (a < 0 || b < 0) { console.log('markers missing in ui.css'); process.exit(1); }
  fs.writeFileSync(CSS, src.slice(0, a) + css + src.slice(b + '/* @tokens:end */'.length)); console.log('ui.css palette block rewritten');
}
process.exit(fail ? 1 : 0);
