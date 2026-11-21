// Accounts list: search + one kind filter. Each card shows where the account stands today.
import { ui, setUi } from '../store.js';
import { mascot } from '../mascot.js';
import { L, fmtMoney, typeName } from '../i18n.js';
import { esc } from '../util.js';
import { icon, acts, inputs, changes } from '../ui.js';
import { accRows as activeRows, nowOf, statusLine, progressOf, typeUI, accTitle, bankBadge, last4, holders, bankShort } from '../data.js';
import { rerender } from '../main.js';
import { ring } from '../ui.js';
import { brandStyle } from '../brand.js';
import { fmtNum as fN } from '../i18n.js';

export const card = x => {
  const { a, r } = x, n = nowOf(x), [, col] = typeUI(a.type), pr = progressOf(x), late = r.prog?.overdue > 0, live = r.kind === 'open';
  const sub = [bankShort(a.bank), last4(a)].filter(Boolean).join(' · ');
  const dl = r.daysLeft, cd = r.maturity && a.status !== 'closed' ? (r.matured ? ['bad', L('⚠️ মেয়াদ শেষ', '⚠️ Matured')] : dl <= 0 ? ['ok', L('✅ আজ মেয়াদ', '✅ Matures today')] : dl <= 45 ? ['warn', L(`⏳ ${fN(dl)} দিনে`, `⏳ in ${fN(dl)} days`)] : null) : null;
  return `<button class="acc" style="--tc:${col};${brandStyle(a.bank)}" data-act="go" data-to="a/${esc(a.id)}"><div class="hd">${bankBadge(a)}<div class="nm"><b>${esc(accTitle(a))}</b><small>${esc(sub || holders(a))}</small></div>
    <div class="am"><b>${esc(fmtMoney(Math.round(live ? n.value : n.invested)))}</b><small>${esc(live ? L('আজকের ব্যালেন্স', 'balance today') : r.kind === 'inst' ? L('জমা', 'deposited') : L('আসল', 'principal'))}</small></div>${pr != null ? ring(pr, { size: 44, color: col, late }) : ''}</div>
    <div class="ft"><span>${cd ? `<span class="cd ${cd[0]}">${esc(cd[1])}</span> ` : ''}${late ? `<span class="badge bad">${esc(L('কিস্তি বাকি', 'overdue'))}</span> ` : ''}${esc(statusLine(x))}</span></div></button>`;
};
const filt = () => ui.filter || {};
function shown() {
  const f = filt(), q = (f.q || '').toLowerCase();
  return activeRows().filter(x => (!f.type || x.a.type === f.type) && (!q || [x.a.bank, x.a.nick, x.a.accNo, x.a.holder1, x.a.holder2, x.a.org, typeName(x.a.type)].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => (a.r.maturity || '9999').localeCompare(b.r.maturity || '9999'));
}
export function html() {
  const f = filt(), all = activeRows(), types = [...new Set(all.map(x => x.a.type))], list = shown();
  const body = `<div class="seg" style="margin-bottom:12px"><button class="on" data-act="go" data-to="accounts">${esc(L('চালু হিসাব', 'Active'))}</button><button class="" data-act="go" data-to="archive">${esc(L('বন্ধ হওয়া', 'Closed'))}</button></div><div class="tools"><div class="sr">${icon('search')}<input type="search" data-input="q" value="${esc(f.q || '')}" placeholder="${esc(L('খুঁজুন…', 'Search…'))}"></div>
    <select data-change="fType" aria-label="${esc(L('ধরন', 'Kind'))}"><option value="">${esc(L('সব ধরন', 'All kinds'))}</option>${types.map(k => `<option value="${esc(k)}" ${f.type === k ? 'selected' : ''}>${esc(typeName(k))}</option>`).join('')}</select></div>
    <div class="gsel"><span class="mut sm">${esc(L('সাজান', 'Group'))}</span><select data-change="fGroup">${[['', L('মেয়াদ অনুযায়ী', 'By maturity')], ['type', L('ধরন ধরে', 'By kind')], ['bank', L('ব্যাংক ধরে', 'By bank')], ['month', L('মেয়াদের মাস ধরে', 'By maturity month')], ['amount', L('অঙ্ক বেশি → কম', 'By amount')]].map(([v, t]) => `<option value="${v}" ${(f.group || '') === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
    <div id="accList">${listHTML(list, all.length)}</div>`;
  return { title: '', body };
}
const MNm = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'], MNe = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const mlab = k => `${L(MNm[+k.slice(5) - 1], MNe[+k.slice(5) - 1])} ${fN(+k.slice(0, 4), 0).replace(/,/g, '')}`;
function listHTML(list, total) {
  const g = filt().group;
  if (list.length && g) {
    if (g === 'amount') return list.slice().sort((x, y) => nowOf(y).value - nowOf(x).value).map(card).join('');
    const key = x => g === 'type' ? typeName(x.a.type) : g === 'bank' ? (bankShort(x.a.bank) || '—') : (x.r.maturity ? x.r.maturity.slice(0, 7) : L('মেয়াদ নেই', 'No maturity'));
    const m = new Map(); for (const x of list) { const k = key(x); (m.get(k) || m.set(k, []).get(k)).push(x); }
    return [...m.entries()].sort((p, q) => g === 'month' ? p[0].localeCompare(q[0]) : q[1].reduce((s0, x) => s0 + nowOf(x).value, 0) - p[1].reduce((s0, x) => s0 + nowOf(x).value, 0)).map(([k, xs]) => `<div class="sec"><h3>${esc(g === 'month' && /^\d{4}-/.test(k) ? mlab(k) : k)}</h3><span class="badge">${esc(fmtMoney(Math.round(xs.reduce((s0, x) => s0 + nowOf(x).value, 0))))}</span></div>${xs.map(card).join('')}`).join('');
  }
  if (list.length) return list.map(card).join('');
  return `<div class="card empty">${mascot('hello', 104)}<h3>${esc(total ? L('কিছু পাওয়া যায়নি', 'Nothing found') : L('এখনো কোনো হিসাব নেই', 'No accounts yet'))}</h3><button class="btn" data-act="go" data-to="add">${icon('plus')} ${esc(L('নতুন হিসাব', 'Add account'))}</button></div>`;
}
let tm;
inputs.q = el => { setUi({ filter: { ...filt(), q: el.value } }); clearTimeout(tm); tm = setTimeout(() => { document.getElementById('accList').innerHTML = listHTML(shown(), activeRows().length); }, 150); };
changes.fGroup = el => { setUi({ filter: { ...filt(), group: el.value } }); rerender(); };
changes.fType = el => { setUi({ filter: { ...filt(), type: el.value } }); rerender(); };
