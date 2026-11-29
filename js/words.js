// Amount helper: shows "৫ লাখ ২০ হাজার টাকা" under money fields and adds quick +হাজার / +লাখ chips.
import { L, fmtNum } from './i18n.js';
const NAMES = new Set(['principal', 'amount', 'inst', 'emi', 'limit', 'deposit']);
export function words(n) {
  n = Math.floor(Math.abs(Number(n) || 0)); if (!n) return '';
  const u = [[1e7, L('কোটি', 'crore')], [1e5, L('লাখ', 'lakh')], [1e3, L('হাজার', 'thousand')], [100, L('শ', 'hundred')]], out = [];
  for (const [v, t] of u) { const q = Math.floor(n / v); if (q) { out.push(`${fmtNum(q)} ${t}`); n -= q * v; } }
  if (n) out.push(fmtNum(n));
  return out.join(' ') + ' ' + L('টাকা', 'taka');
}
function paint(inp) {
  const lab = inp.closest('label.fld'); if (!lab) return;
  let w = lab.querySelector('.words'); if (!w) { w = document.createElement('span'); w.className = 'words'; lab.appendChild(w); }
  w.textContent = words(String(inp.value).replace(/[^\d.]/g, ''));
  if (inp.name === 'principal' && !lab.querySelector('.qchips')) {
    const c = document.createElement('div'); c.className = 'qchips';
    c.innerHTML = [[1e3, L('+ হাজার', '+ 1k')], [1e4, L('+ ১০ হাজার', '+ 10k')], [1e5, L('+ লাখ', '+ 1 lakh')]].map(([v, t]) => `<button type="button" class="chip" data-add="${v}">${t}</button>`).join('');
    c.addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (!b) return; e.preventDefault(); inp.value = String((Number(String(inp.value).replace(/[^\d.]/g, '')) || 0) + Number(b.dataset.add)); inp.dispatchEvent(new Event('input', { bubbles: true })); });
    lab.appendChild(c);
  }
}
document.addEventListener('input', e => { const i = e.target; if (i?.tagName === 'INPUT' && NAMES.has(i.name)) paint(i); });
document.addEventListener('focusin', e => { const i = e.target; if (i?.tagName === 'INPUT' && NAMES.has(i.name)) paint(i); });
