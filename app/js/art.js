// Flat, solid hero illustrations: a tree that grows with wealth, a wall that rises with debt. No transparency.
const TH = (v, a) => a.filter(x => v >= x).length;
export const treeLevel = v => 1 + TH(v, [100000, 1000000, 5000000, 10000000]);      // 1..5
export const wallLevel = v => v > 0 ? 1 + TH(v, [100000, 500000, 2000000, 5000000]) : 0; // 0..5
export function treeArt(v) {
  const n = treeLevel(Math.max(0, v)), g1 = '#7bd88f', g2 = '#3fae6a', tr = '#9a7650';
  const trunk = [14, 22, 34, 46, 56][n - 1], cy = 118 - trunk, r = [0, 12, 18, 24, 30][n - 1];
  let s = `<rect x="10" y="116" width="80" height="4" rx="2" fill="#cfe3d6"/><rect x="${50 - (n > 3 ? 4 : 3)}" y="${118 - trunk}" width="${n > 3 ? 8 : 6}" height="${trunk}" rx="3" fill="${tr}"/>`;
  if (n === 1) s += `<ellipse cx="42" cy="${cy}" rx="9" ry="5" fill="${g1}" transform="rotate(-25 42 ${cy})"/><ellipse cx="58" cy="${cy - 2}" rx="9" ry="5" fill="${g2}" transform="rotate(25 58 ${cy})"/>`;
  else { s += `<circle cx="50" cy="${cy - r * .4}" r="${r}" fill="${g2}"/>`; if (n >= 3) s += `<circle cx="${50 - r * .7}" cy="${cy + r * .25}" r="${r * .65}" fill="${g1}"/><circle cx="${50 + r * .7}" cy="${cy + r * .25}" r="${r * .65}" fill="${g1}"/>`; if (n >= 4) s += `<circle cx="50" cy="${cy - r * .8}" r="${r * .6}" fill="${g1}"/>`; if (n === 5) s += [[-.5, -.2], [.5, -.4], [.1, .45], [-.1, -.9]].map(([x, y]) => `<circle cx="${50 + x * r}" cy="${cy + y * r}" r="3" fill="#fff"/>`).join(''); }
  return `<svg class="art" viewBox="0 0 100 120" aria-hidden="true">${s}</svg>`;
}
export function wallArt(v) {
  const n = wallLevel(Math.max(0, v)); let s = `<rect x="6" y="116" width="88" height="4" rx="2" fill="#cdd5dc"/>`;
  for (let r = 0; r < Math.max(n, 1); r++) { const y = 106 - r * 16, o = r % 2 ? 0 : 12; for (let c = -1; c < 4; c++) { const x = 8 + o + c * 24; if (x < 6 || x + 22 > 94) continue; s += `<rect x="${x}" y="${y}" width="22" height="14" rx="2" fill="${r % 2 ? '#aab6c2' : '#c4ced8'}"/>`; } }
  if (n === 0) s = `<rect x="6" y="116" width="88" height="4" rx="2" fill="#cdd5dc"/><path d="M30 116V96M50 116V96M70 116V96M24 104h52" stroke="#c4ced8" stroke-width="4" stroke-linecap="round"/>`;
  return `<svg class="art" viewBox="0 0 100 120" aria-hidden="true">${s}</svg>`;
}
