// Shared design pieces for the v20 look. Pure functions returning HTML; every colour comes from theme variables.
import { L, fmtNum, fmtMoney, isHidden } from './i18n.js';
import { esc, todayISO, diffDays } from './util.js';
import { icon } from './ui.js';

/** compact money: ৳১৬.৩৬ লাখ with the unit small and coloured; below ১ লাখ the full number. cls adds classes to the wrapper. */
export function unitNum(n, cls = '') {
  const v = Math.round(Number(n) || 0), a = Math.abs(v), sgn = v < 0 ? '−' : '';
  if (a < 1e5 || isHidden()) return `<span class="un ${cls}">${esc(fmtMoney(v))}</span>`;
  const [d, u] = a >= 1e7 ? [a / 1e7, L('কোটি', 'crore')] : [a / 1e5, L('লাখ', 'lakh')];
  return `<span class="un ${cls}">${sgn}৳${esc(fmtNum(Math.round(d * 100) / 100, 2))}<i>${esc(u)}</i></span>`;
}

/** relative day tag beside a date: আজ / কাল / ৩ দিন পরে / ২ দিন আগে */
export function dayTag(iso) {
  if (!iso) return '';
  const d = diffDays(todayISO(), iso), n = fmtNum(Math.abs(d));
  const [c, t] = d === 0 ? ['t', L('আজ', 'Today')] : d === 1 ? ['n', L('কাল', 'Tomorrow')] : d === -1 ? ['o', L('গতকাল', 'Yesterday')] : d > 0 ? ['n', L(`${n} দিন পরে`, `in ${n} days`)] : ['o', L(`${n} দিন আগে`, `${n} days ago`)];
  return `<span class="dtag ${c}">${esc(t)}</span>`;
}

/** rubber-stamp mark for a finished account: kind = matured | paid | closed */
export const stampMark = kind => `<span class="stmp s-${kind}">${esc({ matured: L('মেয়াদপূর্ণ', 'MATURED'), paid: L('পরিশোধিত', 'PAID'), closed: L('বন্ধ', 'CLOSED') }[kind] || '')}</span>`;

/** round status icon: kind = done ✓ | soon ⏳ | late ⚠ */
const SI = { done: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', soon: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>', late: '<path d="M12 6v7M12 17.2h.01"/>' };
export const statusIcon = kind => `<i class="sti sti-${kind}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SI[kind] || SI.soon}</svg></i>`;

/** first letter of a name in a tidy tile (used when there is no logo) */
export const itile = (name, col = '') => `<span class="itl" style="${col ? `--c:${col}` : ''}">${esc([...String(name || '?').trim()][0] || '?')}</span>`;

/** consistent section title: icon + name + count, and "see all ›" on the right when `to` is given */
export const secHead = ({ ic = '', title = '', count = null, to = '', all = true } = {}) => `<div class="sech"><span>${ic ? icon(ic) : ''}<b>${esc(title)}</b>${count != null ? `<em>${esc(fmtNum(count, 0))}</em>` : ''}</span>${to && all ? `<button class="sall" data-act="go" data-to="${esc(to)}">${esc(L('সব দেখুন', 'See all'))} ›</button>` : ''}</div>`;

/** old-ledger row: name ……… amount (dotted leader). Pass html for the amount if you need markup. */

/** progress bar with diagonal stripes; running bars (ongoing accounts) are marked .run and moved only inside a detail page */
export const stripeBar = (pct, { late = false, done = false } = {}) => `<div class="sbar${late ? ' late' : ''}${done ? ' done' : ''}"><i style="width:${Math.max(2, Math.min(100, Math.round(pct * 100)))}%"></i></div>`;

/** a row of small dots, one per instalment: n total, paid so far, next one ringed */
export const instDots = (n, paid, late) => { const t = Math.max(1, Math.min(120, n | 0)); let s = ''; for (let i = 0; i < t; i++) s += `<i class="${i < paid ? 'p' : i === paid ? (late ? 'o' : 'n') : ''}"></i>`; return `<div class="idots" style="--n:${t > 36 ? 20 : t > 24 ? 12 : t > 12 ? 12 : t}">${s}</div>`; };

/* day-dial: a ring that fills as the date gets close; the number inside is the days left (or days late) */
export const dial = (days, { span = 30, size = 48 } = {}) => {
  const d = Math.round(days), late = d < 0, fill = late ? 1 : Math.max(0.04, 1 - Math.min(d, span) / span), C = 2 * Math.PI * 20, tone = late ? 'bad' : d <= 3 ? 'warn' : '';
  return `<span class="dial ${tone}${Math.abs(d) > 99 ? ' long' : ''}" style="--dz:${Math.abs(d) > 99 ? Math.max(size, 60) : size}px"><svg viewBox="0 0 48 48" aria-hidden="true"><circle class="bg" cx="24" cy="24" r="20"/><circle class="fg" cx="24" cy="24" r="20" stroke-dasharray="${(C * fill).toFixed(1)} ${C.toFixed(1)}"/></svg><span>${d === 0 ? `<b>${esc(L('আজ', 'Today'))}</b>` : `<b>${fmtNum(Math.abs(d))}</b><small>${esc(late ? L('দেরি', 'late') : L('দিন', 'd'))}</small>`}</span></span>`;
};
