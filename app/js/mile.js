// Milestone bar for the account details page: marks every few instalments / payouts / days.
import { L, fmtNum } from './i18n.js';
import { esc, todayISO, diffDays } from './util.js';

const pick = (total, steps, max) => steps.find(s => Math.floor(total / s) <= max) || steps[steps.length - 1];
const dayLbl = n => n % 365 === 0 ? L(`${fmtNum(n / 365)} বছর`, `${fmtNum(n / 365)}y`) : n % 30 === 0 ? L(`${fmtNum(n / 30)} মাস`, `${fmtNum(n / 30)}m`) : L(`${fmtNum(n)} দিন`, `${fmtNum(n)}d`);

/** → { fill 0..1, marks:[{at,label,done}], hit, next } or null */
export function milestones(x) {
  const { r } = x, p = r.prog; if (!p) return null;
  const marks = [];
  let fill = 0, hit = 0, next = '';
  if (p.type === 'inst' || p.type === 'payout' || p.type === 'loan') {
    const N = p.total, d = p.done; if (!(N > 0)) return null;
    const step = N < 15 ? pick(N, [3, 5], 5) : pick(N, [5, 10, 15, 25, 50], 6), unit = p.type === 'payout' ? L('সুদ', 'payout') : L('কিস্তি', 'instalment');
    for (let k = step; k < N; k += step) marks.push({ at: k / N, label: fmtNum(k), done: d >= k, n: k });
    if (marks.length && N - marks[marks.length - 1].n < step / 2) marks.pop();
    marks.push({ at: 1, label: fmtNum(N), done: d >= N, n: N });
    fill = d / N; hit = marks.filter(m => m.done).length;
    const nx = marks.find(m => !m.done);
    if (nx) next = L(`পরের মাইলস্টোন: ${fmtNum(nx.n)}তম ${unit} · আর ${fmtNum(nx.n - d)}টি`, `Next milestone: ${unit} ${fmtNum(nx.n)} · ${fmtNum(nx.n - d)} to go`);
    else next = L('সব শেষ · অভিনন্দন! 🎉', 'All done · well done! 🎉');
  } else if (r.start && r.maturity) {
    const D = diffDays(r.start, r.maturity), e = Math.max(0, Math.min(D, diffDays(r.start, todayISO()))); if (!(D > 0)) return null;
    const step = pick(D, [15, 30, 60, 90, 180, 365], 6);
    for (let k = step; k < D; k += step) marks.push({ at: k / D, label: dayLbl(k), done: e >= k, n: k });
    if (marks.length && D - marks[marks.length - 1].n < step / 2) marks.pop();
    marks.push({ at: 1, label: dayLbl(D), done: e >= D, n: D });
    fill = e / D; hit = marks.filter(m => m.done).length;
    const nx = marks.find(m => !m.done);
    next = nx ? L(`পরের মাইলস্টোন: ${nx.label} · আর ${fmtNum(nx.n - e)} দিন`, `Next milestone: ${nx.label} · ${fmtNum(nx.n - e)} days to go`) : L('মেয়াদ পূর্ণ · অভিনন্দন! 🎉', 'Term complete · well done! 🎉');
  } else return null;
  return { fill: Math.max(0.01, Math.min(1, fill)), marks, hit, next };
}

export function mileBar(x, late) {
  const m = milestones(x); if (!m) return '';
  const pc = Math.round(m.fill * 100);
  // every point keeps its label: when two would touch, the next one drops to a second line
  const row = []; const end = [-9, -9];
  m.marks.forEach((k, i) => { const w = Math.max(0.1, String(k.label).length * 0.03), half = w / 2; let r = end[0] <= k.at - half ? 0 : end[1] <= k.at - half ? 1 : (end[0] <= end[1] ? 0 : 1); row[i] = r; end[r] = k.at + half; });
  const two = row.includes(1);
  return `<div class="mb${late ? ' late' : ''}${two ? ' lbl2' : ''}" data-hit="${m.hit}" data-id="${esc(x.a.id)}"><div class="mbt"><i style="width:${pc}%"></i>${m.marks.map((k, i) => `<u class="${k.done ? 'on' : ''}${row[i] ? ' lo' : ''}" style="left:${(k.at * 100).toFixed(2)}%"><s></s><b>${esc(k.label)}</b></u>`).join('')}</div><p class="mn">${esc(m.next)}</p></div>`;
}

/* tiny confetti the first time a new mark is reached on this device (follows the animations switch) */
export function celebrate(dev) {
  const el = document.querySelector('.mb[data-hit]'); if (!el) return;
  const id = el.dataset.id, hit = +el.dataset.hit, seen = dev.get().mileSeen || {};
  if (seen[id] === undefined) { dev.set({ mileSeen: { ...seen, [id]: hit } }); return; }        // first visit: just remember
  if (hit <= seen[id]) return;
  dev.set({ mileSeen: { ...seen, [id]: hit } });
  if (document.documentElement.dataset.motion !== 'on') return;
  const w = document.createElement('div'); w.className = 'confetti';
  w.innerHTML = Array.from({ length: 22 }, (_, i) => `<i style="--x:${(Math.random() * 200 - 100).toFixed(0)}px;--y:${(-60 - Math.random() * 120).toFixed(0)}px;--r:${(Math.random() * 360).toFixed(0)}deg;--c:${['#f6dc8e', '#2ee6a6', '#7b9bff', '#ff8aa5'][i % 4]};--d:${(Math.random() * 0.2).toFixed(2)}s"></i>`).join('');
  el.appendChild(w); setTimeout(() => w.remove(), 1800);
}
