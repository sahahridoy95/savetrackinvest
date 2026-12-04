// Amount helper: shows "৫ লাখ ২০ হাজার টাকা" under money fields and adds quick +হাজার / +লাখ chips.
import { L, fmtNum } from './i18n.js';
const NAMES = new Set(['principal', 'amount', 'inst', 'emi', 'limit', 'deposit', 'amt', 'sipAmt', 'bal', 'balance', 'p', 'fee']);
const RATES = new Set(['rate', 'r', 'tax']);
const dig = v => Number(String(v).replace(/[০-৯]/g, c => '০১২৩৪৫৬৭৮৯'.indexOf(c)).replace(/[^\d.]/g, '')) || 0;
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
  const n = dig(inp.value); w.textContent = n >= 1000 ? words(n) : '';
  lab.classList.remove('bad'); lab.querySelector('.ierr')?.remove();
  if (!lab.querySelector('.qchips') && inp.inputMode && /decimal|numeric/.test(inp.inputMode)) {
    const c = document.createElement('div'); c.className = 'qchips';
    c.innerHTML = [[1e4, L('+ ১০ হাজার', '+ 10k')], [5e4, L('+ ৫০ হাজার', '+ 50k')], [1e5, L('+ ১ লাখ', '+ 1 lakh')]].map(([v, t]) => `<button type="button" class="chip" data-add="${v}">${t}</button>`).join('');
    c.addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (!b) return; e.preventDefault(); inp.value = String(dig(inp.value) + Number(b.dataset.add)); inp.dispatchEvent(new Event('input', { bubbles: true })); });
    lab.appendChild(c);
  }
}
const ok = i => NAMES.has(i?.name) && i.tagName === 'INPUT' && /decimal|numeric/.test(i.inputMode || '');
document.addEventListener('input', e => { if (ok(e.target)) paint(e.target); });
document.addEventListener('focusin', e => { if (ok(e.target)) paint(e.target); });
/* inline message under a box that was left empty or wrong, instead of only a toast */
document.addEventListener('focusout', e => {
  const i = e.target; if (!(i instanceof HTMLInputElement) || !i.required) return; const lab = i.closest('label.fld, .fld'); if (!lab) return;
  lab.querySelector('.ierr')?.remove(); const bad = !String(i.value).trim() || (ok(i) && !(dig(i.value) > 0));
  lab.classList.toggle('bad', bad); if (bad) { const m = document.createElement('span'); m.className = 'ierr'; m.textContent = !String(i.value).trim() ? L('এটি পূরণ করুন', 'Please fill this in') : L('সঠিক অংক দিন', 'Enter a valid amount'); lab.appendChild(m); }
});

/* holiday mark under date boxes: the bank is closed that day, so a maturity or payment may move to the next working day */
import { isOff, workDay } from './holidays.js';
import { fmtDate } from './i18n.js';
document.addEventListener('change', e => {
  const i = e.target; if (!(i instanceof HTMLInputElement) || i.type !== 'date') return; const lab = i.closest('label.fld, .fld'); if (!lab) return;
  lab.querySelector('.hday')?.remove(); const v = i.value; if (!/^\d{4}-\d\d-\d\d$/.test(v) || !isOff(v)) return;
  const m = document.createElement('span'); m.className = 'hday'; m.textContent = L(`ছুটির দিন — ব্যাংক বন্ধ। পরের কর্মদিবস ${fmtDate(workDay(v))}`, `Bank holiday — next working day ${fmtDate(workDay(v))}`); lab.appendChild(m);
});
