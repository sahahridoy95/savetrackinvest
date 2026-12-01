// Passbook view: the account history as a page of an old bank passbook. Every row uses the same four-column grid,
// so dates, text and numbers always line up (long text wraps inside its own column and never touches the numbers).
import { stmtLines } from './paper.js';
import { find, accTitle } from './data.js';
import { L, fmtMoney, fmtNum } from './i18n.js';
import { esc } from './util.js';
import { acts, sheet, icon } from './ui.js';

const num = n => fmtMoney(Math.round((Number(n) || 0) * 100) / 100).replace('৳', '').trim();
const day = iso => { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${fmtNum(+d, 0)}/${fmtNum(+m, 0)}/${fmtNum(+y % 100, 0).padStart(2, '0')}`.replace(/,/g, ''); };

export function passbookHtml(row) {
  const lines = stmtLines(row);
  const body = lines.length ? lines.map(x => `<div class="pbr"><span class="pt"><b>${esc(x.text || '')}</b><i>${esc(day(x.date))}</i></span><span class="pa ${x.dep ? 'in' : 'out'}">${x.dep ? '+' + esc(num(x.dep)) : x.wd ? '−' + esc(num(x.wd)) : ''}</span><span class="pb2">${esc(num(x.bal))}</span></div>`).join('')
    : `<div class="pbe">${esc(L('এখনো কোনো লেনদেন নেই।', 'No entries yet.'))}</div>`;
  return `<div class="pbook"><div class="pbh"><b>${esc(accTitle(row.a))}</b><small>${esc(L('পাসবুক', 'Passbook'))}</small></div>
    <div class="pbr pbc"><span class="pt">${esc(L('বিবরণ / তারিখ', 'Details / date'))}</span><span class="pa">${esc(L('জমা/তোলা', 'In/Out'))}</span><span class="pb2">${esc(L('জের', 'Balance'))}</span></div>${body}</div>`;
}
acts.passbook = el => { const x = find(el.dataset.id); if (x) sheet(passbookHtml(x) + `<button class="btn soft block" data-act="closeSheet" style="margin-top:12px">${esc(L('বন্ধ করুন', 'Close'))}</button>`); };
