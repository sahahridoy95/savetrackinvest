// One search box for everything: accounts, credit cards, bank loans and people you lent to / borrowed from. Runs only on this device.
import { L, fmtMoney, typeName } from '../i18n.js';
import { esc } from '../util.js';
import { icon, acts, inputs, $ } from '../ui.js';
import { rows, accTitle, profile } from '../data.js';
import { live } from '../store.js';
import { balance } from '../loancalc.js';
import { outstanding } from '../cardcalc.js';
import { card } from './accounts.js';

let q = '';
const has = (...xs) => { const t = q.trim().toLowerCase(); return t && xs.some(x => String(x || '').toLowerCase().includes(t)); };
function results() {
  if (!q.trim()) return `<p class="mut sm" style="text-align:center;margin-top:24px">${esc(L('ব্যাংকের নাম, নাম, ধরন বা নোট লিখুন — হিসাব, কার্ড, ঋণ ও ধার-দেনা সব একসাথে খুঁজে দেব।', 'Type a bank, name, type or note — accounts, cards, loans and person loans are searched together.'))}</p>`;
  const pid = profile()?.id;
  const as = rows().filter(x => has(x.a.bank, x.a.nick, x.a.accNo, x.a.holder1, x.a.holder2, x.a.org, x.a.branch, typeName(x.a.type), accTitle(x.a), x.a.guarantor, x.a.collateral));
  const cs = live('cards').filter(c => c.profileId === pid && has(c.bank, c.name, c.ctype, c.holder, c.network));
  const ps = live('loans').filter(l => l.profileId === pid && has(l.person, l.note, l.guarantor, l.collateral));
  const sec = (t, n, body) => n ? `<div class="sec"><h3>${esc(t)}</h3><span class="badge">${n}</span></div>${body}` : '';
  const out = sec(L('হিসাব', 'Accounts'), as.length, as.slice(0, 30).map(card).join(''))
    + sec(L('ক্রেডিট কার্ড', 'Credit cards'), cs.length, `<div class="card">${cs.map(c => `<button class="arow lr" data-act="go" data-to="card/${esc(c.id)}"><span class="tn"><i style="--c:#7048e8"></i>${esc([c.bank, c.name || c.ctype].filter(Boolean).join(' · '))}</span><b>${esc(fmtMoney(Math.round(Math.max(0, outstanding(c)))))}</b></button>`).join('')}</div>`)
    + sec(L('ধার-দেনা', 'Lent / borrowed'), ps.length, `<div class="card">${ps.map(l => `<button class="arow lr" data-act="go" data-to="person/${esc(l.id)}"><span class="tn"><i style="--c:${l.dir === 'lend' ? '#12b886' : '#f08c00'}"></i>${esc(l.person)} <small class="mut">${esc(l.dir === 'lend' ? L('ধার দিয়েছি', 'Lent') : L('ধার নিয়েছি', 'Borrowed'))}</small></span><b>${esc(fmtMoney(Math.round(balance(l))))}</b></button>`).join('')}</div>`);
  return out || `<div class="card empty"><p class="mut">${esc(L('কিছু পাওয়া যায়নি।', 'Nothing found.'))}</p></div>`;
}
export const Search = { html() {
  return { title: L('খুঁজুন', 'Search'), body: `<div class="card" style="padding:10px"><input id="gsIn" type="search" data-input="gsIn" value="${esc(q)}" placeholder="${esc(L('সব কিছুতে খুঁজুন…', 'Search everything…'))}" autocomplete="off"></div><div id="gsOut">${results()}</div>`, after: () => { const i = $('#gsIn'); if (i && !q) i.focus(); } };
} };
inputs.gsIn = el => { q = el.value; const o = $('#gsOut'); if (o) o.innerHTML = results(); };
acts.openSearch = () => { q = ''; location.hash = '#/search'; };
