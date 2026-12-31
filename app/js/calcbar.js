// + − × under any money box, because the phone's number pad has no operators. The sum is worked out when you leave the box.
import { sumExpr } from './util.js';

const money = el => el?.matches?.('input[inputmode="decimal"]') && !/^(r|y|mult)$|rate/i.test(el.name);   // rates and year counts are not money
const solve = el => { const v = sumExpr(el.value); if (Number.isFinite(v) && v >= 0) { el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); } };
let bar = null;
const drop = () => { bar?.remove(); bar = null; };

document.addEventListener('focusin', e => {
  const el = e.target; if (!money(el)) return; drop();
  bar = document.createElement('div'); bar.className = 'calcbar';
  for (const op of ['+', '−', '×', '=']) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = op;
    b.addEventListener('pointerdown', ev => ev.preventDefault());   // keeps the keyboard open
    b.addEventListener('click', () => { if (op === '=') solve(el); else if (/\d$|[০-৯]$/.test(el.value.trim())) el.value = el.value.trim() + op; el.focus(); });
    bar.appendChild(b);
  }
  el.after(bar);
});
document.addEventListener('focusout', e => { if (money(e.target)) { solve(e.target); drop(); } });
