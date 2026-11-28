// "What do I do today": everything due, grouped by how soon, with one tap to the account.
import { L, fmtNum, fmtDate, fmtMoney } from '../i18n.js';
import { esc, todayISO } from '../util.js';
import { icon, triTabs } from '../ui.js';
import { accRows, accTitle } from '../data.js';
import { remindersOf } from '../calc.js';

const KIND = () => ({ maturity: [L('মেয়াদ শেষ হচ্ছে', 'Matures'), '#e8590c', 'cal'], installment: [L('কিস্তি দিতে হবে', 'Instalment due'), '#1c7ed6', 'repeat'], emi: [L('ঋণের কিস্তি', 'Loan EMI'), '#7048e8', 'coin'], decision: [L('সিদ্ধান্ত নিন (মেয়াদ শেষ)', 'Decide (matured)'), '#e03131', 'bell'] });
const row = i => { const [t, c, ic] = KIND()[i.kind] || [i.kind, '#888', 'bell']; return `<button class="acc crw" style="--tc:${c}" data-act="go" data-to="a/${esc(i.a.id)}"><span class="tic" style="--c:${c}">${icon(ic)}</span><span class="nm"><b>${esc(accTitle(i.a))}</b><small>${esc(t)} · ${esc(fmtDate(i.date))}</small></span><span class="gnx">${icon('next')}</span></button>`; };

export const Today = { html() {
  const items = remindersOf(accRows(), todayISO(), 30), g = [[L('আগেই পেরিয়েছে', 'Overdue'), i => i.days < 0], [L('আজ', 'Today'), i => i.days === 0], [L('কাল', 'Tomorrow'), i => i.days === 1], [L('এই সপ্তাহে', 'This week'), i => i.days >= 2 && i.days <= 7], [L('এই মাসে', 'This month'), i => i.days > 7]];
  const body = g.map(([t, f]) => { const l = items.filter(f); return l.length ? `<div class="sec"><h3>${esc(t)} · ${esc(fmtNum(l.length))}</h3></div>${l.map(row).join('')}` : ''; }).join('');
  return { title: L('আজ কী করব', 'What to do today'), body: triTabs('today') + (body || `<div class="card empty"><h3>${esc(L('সব ঠিক আছে ✓', 'All clear ✓'))}</h3><p class="mut">${esc(L('আজ বা এই মাসে কোনো কাজ বাকি নেই।', 'Nothing is due today or this month.'))}</p></div>`) };
} };
