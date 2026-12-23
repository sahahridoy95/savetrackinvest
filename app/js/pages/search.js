// One search box for everything: accounts, credit cards, bank loans and people you lent to / borrowed from. Runs only on this device.
import { L, fmtMoney, typeName } from '../i18n.js';
import { esc, setHtml } from '../util.js';
import { acts, inputs, $, finishMoney } from '../ui.js';
import { rows, accTitle, profile } from '../data.js';
import { live } from '../store.js';
import { balance } from '../loancalc.js';
import { outstanding } from '../cardcalc.js';
import { card } from './accounts.js';
import { secHead } from '../uiparts.js';

let q = '';
const has = (...xs) => { const t = q.trim().toLowerCase(); return t && xs.some(x => String(x || '').toLowerCase().includes(t)); };
function results() {
  if (!q.trim()) return `<p class="mut sm" style="text-align:center;margin-top:24px">${esc(L('ব্যাংকের নাম, নাম, ধরন বা নোট লিখুন · হিসাব, কার্ড, ঋণ ও ধার-দেনা সব একসাথে খুঁজে দেব।', 'Type a bank, name, type or note · accounts, cards, loans and person loans are searched together.'))}</p>`;
  const pid = profile()?.id;
  const as = rows().filter(x => has(x.a.bank, x.a.nick, x.a.accNo, x.a.holder1, x.a.holder2, x.a.org, x.a.branch, typeName(x.a.type), accTitle(x.a), x.a.guarantor, x.a.collateral));
  const cs = live('cards').filter(c => c.profileId === pid && has(c.bank, c.name, c.ctype, c.holder, c.network));
  const ps = live('loans').filter(l => l.profileId === pid && has(l.person, l.note, l.guarantor, l.collateral));
  const sec = (t, n, body) => n ? `${secHead({ ic: t === L('হিসাব', 'Accounts') ? 'wallet' : t === L('ধার-দেনা', 'Lent / borrowed') ? 'user' : 'card', title: t, count: n })}${body}` : '';
  const out = sec(L('হিসাব', 'Accounts'), as.length, as.slice(0, 30).map(card).join(''))
    + sec(L('ক্রেডিট কার্ড', 'Credit cards'), cs.length, `<div class="card">${cs.map(c => `<button class="arow lr" data-act="go" data-to="card/${esc(c.id)}"><span class="tn"><i style="--c:#7048e8"></i>${esc([c.bank, c.name || c.ctype].filter(Boolean).join(' · '))}</span><b>${esc(fmtMoney(Math.max(0, outstanding(c))))}</b></button>`).join('')}</div>`)
    + sec(L('ধার-দেনা', 'Lent / borrowed'), ps.length, `<div class="card">${ps.map(l => `<button class="arow lr" data-act="go" data-to="person/${esc(l.id)}"><span class="tn"><i style="--c:${l.dir === 'lend' ? '#12b886' : '#f08c00'}"></i>${esc(l.person)} <small class="mut">${esc(l.dir === 'lend' ? L('ধার দিয়েছি', 'Lent') : L('ধার নিয়েছি', 'Borrowed'))}</small></span><b>${esc(fmtMoney(balance(l)))}</b></button>`).join('')}</div>`);
  return out || `<div class="card empty"><p class="mut">${esc(L('কিছু পাওয়া যায়নি।', 'Nothing found.'))}</p></div>`;
}
/* highlight what was typed inside the result rows */
function mark() {
  const t = q.trim(); const o = $('#gsOut'); if (!t || !o) return; const re = new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  const w = document.createTreeWalker(o, NodeFilter.SHOW_TEXT), hit = []; for (let n = w.nextNode(); n; n = w.nextNode()) if (n.parentElement && !/^(SCRIPT|STYLE|MARK)$/.test(n.parentElement.tagName) && n.parentElement.closest('.nm,.tn,.sub,small,b') && re.test(n.nodeValue)) { hit.push(n); re.lastIndex = 0; }
  for (const n of hit) { const f = document.createDocumentFragment(); let last = 0; n.nodeValue.replace(re, (m, i) => { f.append(n.nodeValue.slice(last, i)); const k = document.createElement('mark'); k.textContent = m; f.append(k); last = i + m.length; return m; }); f.append(n.nodeValue.slice(last)); n.replaceWith(f); }
}
export const Search = { html() {
  return { title: L('খুঁজুন', 'Search'), body: `<div class="card" style="padding:10px"><input id="gsIn" type="search" data-input="gsIn" value="${esc(q)}" placeholder="${esc(L('সব কিছুতে খুঁজুন…', 'Search everything…'))}" autocomplete="off"></div><div id="gsOut">${results()}</div>`, after: () => { const i = $('#gsIn'); if (i && !q) i.focus(); mark(); } };
} };
inputs.gsIn = el => { q = el.value; const o = $('#gsOut'); if (o) { setHtml(o, results()); finishMoney(o); mark(); } };
acts.openSearch = () => { q = ''; location.hash = '#/search'; };
