// Accounts list: search + one kind filter. Each card shows where the account stands today.
import { ui, setUi } from '../store.js';
import { emo } from '../faces.js';
import { L, fmtMoney, fmtShort, typeName } from '../i18n.js';
import { hintBtn } from '../typehelp.js';
import { esc, setHtml } from '../util.js';
import { icon, acts, inputs, submits, sheet, closeSheet, fld } from '../ui.js';
import { todayISO, addDays } from '../util.js';
import { GROUPS, accRows as activeRows, nowOf, statusLine, lienMap, progressOf, typeUI, accTitle, bankBadge, last4, holders, bankShort } from '../data.js';
import { rerender } from '../main.js';
import { ring, finishMoney } from '../ui.js';
import { brandStyle } from '../brand.js';
import { fmtNum as fN } from '../i18n.js';

let _lm = null, _lt = 0;
const lienOf = id => { if (!_lm || Date.now() - _lt > 300) { _lm = lienMap(); _lt = Date.now(); } return _lm[id]; };
export const card = x => {
  const { a, r } = x, n = nowOf(x), [, col] = typeUI(a.type), pr = progressOf(x), late = r.prog?.overdue > 0, live = r.kind === 'open';
  const sub = [bankShort(a.bank), last4(a)].filter(Boolean).join(' · ');
  const dl = r.daysLeft, cd = r.maturity && a.status !== 'closed' ? (r.matured ? ['bad', L('⚠️ মেয়াদ শেষ', '⚠️ Matured')] : dl <= 0 ? ['ok', L('✅ আজ মেয়াদ', '✅ Matures today')] : dl <= 45 ? ['warn', L(`⏳ ${fN(dl)} দিনে`, `⏳ in ${fN(dl)} days`)] : null) : null;
  const st = (cd && r.kind !== 'inst') ? '' : statusLine(x);
  const rib = a.status !== 'closed' && lienOf(a.id) ? L('🔒 লিয়েনে', '🔒 Lien') : '';
  return `<button class="acc crw" style="--tc:${col};${brandStyle(a.bank)}" data-act="go" data-to="a/${esc(a.id)}">${rib ? `<i class="rib">${esc(rib)}</i>` : ''}<span class="lgr">${pr != null ? ring(pr, { size: 52, color: col, late }) : ''}${bankBadge(a)}</span><span class="nm"><b>${esc(accTitle(a))}${a.nick ? '' : hintBtn(a.type)}</b><small>${esc(sub || holders(a))}</small>${cd || late || st ? `<small class="stt">${cd ? `<span class="cd ${cd[0]}">${esc(cd[1])}</span> ` : ''}${late ? `<span class="badge bad">${esc(L('কিস্তি বাকি', 'overdue'))}</span> ` : ''}${esc(st)}</small>` : ''}</span>
    <span class="am"><b>${esc(fmtMoney(live ? n.value : n.invested))}</b><small>${esc(live ? L('আজকের ব্যালেন্স', 'balance today') : r.kind === 'inst' ? L('জমা', 'deposited') : L('আসল', 'principal'))}</small></span><span class="gnx">${icon('next')}</span></button>`;
};
const filt = () => ui.filter || {};
function shown() {
  const f = filt(), q = (f.q || '').toLowerCase();
  const lim = f.when === 'none' ? null : f.when ? addDays(todayISO(), Number(f.when)) : '';
  return activeRows().filter(x => (!f.cat || GROUPS.find(g => g.id === f.cat)?.types.includes(x.a.type)) && (!f.type || x.a.type === f.type) && (!f.bank || bankShort(x.a.bank) === f.bank) && (!f.when || (f.when === 'none' ? !x.r.maturity : x.r.maturity && x.r.maturity <= lim)) && (!q || [x.a.bank, x.a.nick, x.a.accNo, x.a.holder1, x.a.holder2, x.a.org, typeName(x.a.type)].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => (a.r.maturity || '9999').localeCompare(b.r.maturity || '9999'));
}
export const segAC = on => `<div class="seg pill" style="margin-bottom:12px"><button class="${on === 'a' ? 'on' : ''}" data-act="go" data-to="assets">${esc(L('চলমান', 'Active'))}</button><button class="${on === 'c' ? 'on' : ''}" data-act="go" data-to="archive">${esc(L('বন্ধ', 'Closed'))}</button></div>`;
export function body() {
  const f = filt(), all = activeRows(), list = shown(), WH = whenOpts(), chips = [f.cat && ['cat', L(GROUPS.find(g => g.id === f.cat)?.bn, GROUPS.find(g => g.id === f.cat)?.en)], f.type && ['type', typeName(f.type)], f.bank && ['bank', f.bank], f.when && ['when', WH.find(w => w[0] === f.when)?.[1]], f.group && ['group', groupOpts().find(g => g[0] === f.group)?.[1]]].filter(Boolean), nAct = chips.length;
  return `${segAC('a')}<div class="tools"><div class="sr">${icon('search')}<input type="search" data-input="q" value="${esc(f.q || '')}" placeholder="${esc(L('খুঁজুন…', 'Search…'))}"></div><button class="btn soft fsb" data-act="fSheet" aria-label="${esc(L('ফিল্টার ও সাজান', 'Filter & sort'))}">${icon('sliders')}${nAct ? `<i class="fdot">${esc(fN(nAct, 0))}</i>` : ''}</button></div>
    ${nAct ? `<div class="chips">${chips.map(([k, t]) => `<button class="chip on" data-act="fClear" data-k="${k}">${esc(t)} ✕</button>`).join('')}<button class="link sm" data-act="fClear" data-k="all">${esc(L('সব মুছুন', 'Clear all'))}</button></div>` : ''}
    <div id="accList" class="rowin">${listHTML(list, all.length)}</div>${nAct || f.q ? '' : insureCard(all)}`;
}
/** bank deposits are insured only up to a limit per depositor per bank · show where the money is above it (information only) */
const INSURED = 200000, DEP = ['savings', 'current', 'fdr', 'dps', 'mis', 'double', 'triple', 'lumpsum', 'sip'];
function insureCard(all) {
  const by = new Map();
  for (const x of all) { if (!DEP.includes(x.a.type) || !x.a.bank) continue; const k = bankShort(x.a.bank) || x.a.bank; by.set(k, (by.get(k) || 0) + (nowOf(x).value || 0)); }
  const rows = [...by.entries()].filter(([, v]) => v > 0).sort((p, q) => q[1] - p[1]).slice(0, 5);
  if (!rows.length || !rows.some(([, v]) => v > INSURED)) return '';
  return `<div class="sec"><h3>${esc(L('ব্যাংকে জমার সুরক্ষা', 'Deposit cover per bank'))}</h3></div><div class="card ins">${rows.map(([k, v]) => { const out = Math.max(0, v - INSURED), f = Math.min(1, INSURED / v);
    return `<div class="insr"><div class="row" style="justify-content:space-between"><b>${esc(k)}</b><span class="mut sm">${esc(fmtShort(v))}</span></div><div class="insb${out ? ' w' : ''}"><i style="width:${(f * 100).toFixed(1)}%"></i></div><small class="${out ? 'bad' : 'mut'}">${esc(out ? L(`বিমার বাইরে ${fmtShort(out)}`, `${fmtShort(out)} above the cover`) : L('পুরোটাই বিমার ভেতরে', 'Fully within cover'))}</small></div>`; }).join('')}
    <p class="mut sm" style="margin:6px 0 0">${esc(L(`ধরা হয়েছে: প্রতি ব্যাংকে প্রতি জমাকারীর ${fmtShort(INSURED)} পর্যন্ত বিমা সুরক্ষা। সরকারি সঞ্চয়পত্র এখানে ধরা হয়নি। এটি শুধু তথ্য।`, `Assumes cover up to ${fmtShort(INSURED)} per depositor per bank. Government savings certificates are not counted. For information only.`))}</p></div>`;
}
export function html() { return { title: '', body: body(), after: el => el.querySelector('.rl.on')?.scrollIntoView({ inline: 'center', block: 'nearest' }) }; }
const MNm = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'], MNe = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const mlab = k => `${L(MNm[+k.slice(5) - 1], MNe[+k.slice(5) - 1])} ${fN(+k.slice(0, 4), 0).replace(/,/g, '')}`;
function listHTML(list, total) {
  const g = filt().group;
  if (list.length && g) {
    if (g === 'amount') return list.slice().sort((x, y) => nowOf(y).value - nowOf(x).value).map(card).join('');
    const key = x => g === 'type' ? typeName(x.a.type) : g === 'bank' ? (bankShort(x.a.bank) || '—') : (x.r.maturity ? x.r.maturity.slice(0, 7) : L('মেয়াদ নেই', 'No maturity'));
    const m = new Map(); for (const x of list) { const k = key(x); (m.get(k) || m.set(k, []).get(k)).push(x); }
    return [...m.entries()].sort((p, q) => g === 'month' ? p[0].localeCompare(q[0]) : q[1].reduce((s0, x) => s0 + nowOf(x).value, 0) - p[1].reduce((s0, x) => s0 + nowOf(x).value, 0)).map(([k, xs]) => `<div class="sec"><h3>${esc(g === 'month' && /^\d{4}-/.test(k) ? mlab(k) : k)}</h3><span class="badge">${esc(fmtMoney(xs.reduce((s0, x) => s0 + nowOf(x).value, 0)))}</span></div>${xs.map(card).join('')}`).join('');
  }
  if (list.length) { const sec = GROUPS.map(gr => [gr, list.filter(x => gr.types.includes(x.a.type))]).filter(([, xs]) => xs.length); const known = new Set(GROUPS.flatMap(gr => gr.types)), rest = list.filter(x => !known.has(x.a.type)); if (sec.length > 1 || rest.length) return sec.map(([gr, xs]) => `<div class="sec"><h3>${esc(L(gr.bn, gr.en))}</h3><span class="badge">${esc(fmtMoney(xs.reduce((s0, x) => s0 + nowOf(x).value, 0)))}</span></div>${xs.map(card).join('')}`).join('') + (rest.length ? rest.map(card).join('') : ''); return list.map(card).join(''); }
  return `<div class="card empty">${emo('hello', 104)}<h3>${esc(total ? L('কিছু পাওয়া যায়নি', 'Nothing found') : L('এখনো কোনো হিসাব নেই', 'No accounts yet'))}</h3><p class="pluspt">${esc(L('নিচের (+) বাটন চাপুন', 'Tap the (+) below'))}</p></div>`;
}
let tm;
inputs.q = el => { setUi({ filter: { ...filt(), q: el.value } }); clearTimeout(tm); tm = setTimeout(() => { setHtml(document.getElementById('accList'), listHTML(shown(), activeRows().length)); finishMoney(document.getElementById('accList')); }, 150); };

const whenOpts = () => [['', L('যেকোনো সময়', 'Any time')], ['30', L('৩০ দিনের মধ্যে শেষ', 'Ends within 30 days')], ['90', L('৩ মাসের মধ্যে শেষ', 'Within 3 months')], ['180', L('৬ মাসের মধ্যে শেষ', 'Within 6 months')], ['365', L('১ বছরের মধ্যে শেষ', 'Within a year')], ['none', L('মেয়াদ নেই (সঞ্চয়ী/ফান্ড)', 'No maturity')]];
const groupOpts = () => [['', L('মেয়াদ অনুযায়ী', 'By maturity')], ['type', L('ধরন ধরে', 'By kind')], ['bank', L('ব্যাংক ধরে', 'By bank')], ['month', L('মেয়াদের মাস ধরে', 'By maturity month')], ['amount', L('অঙ্ক বেশি → কম', 'By amount')]];
/* one sheet for every filter and the sort order */
acts.fSheet = () => {
  const f = filt(), all = activeRows(), types = [...new Set(all.map(x => x.a.type))], banks = [...new Set(all.map(x => bankShort(x.a.bank)).filter(Boolean))].sort(), sel = (n, list, cur) => `<select name="${n}">${list.map(([v, t]) => `<option value="${esc(v)}" ${(cur || '') === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  sheet(`<form data-submit="fApply"><h3>${esc(L('ফিল্টার ও সাজান', 'Filter & sort'))}</h3>
  ${fld(L('ধরন', 'Kind'), sel('type', [['', L('সব ধরন', 'All kinds')], ...types.map(k => [k, typeName(k)])], f.type))}
  ${fld(L('ব্যাংক / প্রতিষ্ঠান', 'Bank'), sel('bank', [['', L('সব ব্যাংক', 'All banks')], ...banks.map(b => [b, b])], f.bank))}
  ${fld(L('মেয়াদ কখন শেষ', 'Ends'), sel('when', whenOpts(), f.when))}
  ${fld(L('সাজান ও ভাগ করুন', 'Sort & group'), sel('group', groupOpts(), f.group))}
  <div class="row2"><button class="btn block" type="submit">${esc(L('দেখান', 'Show'))}</button><button type="button" class="btn soft block" data-act="fClear" data-k="all">${esc(L('সব মুছুন', 'Clear'))}</button></div></form>`);
};
submits.fApply = f => { setUi({ filter: { ...filt(), type: f.type.value, bank: f.bank.value, when: f.when.value, group: f.group.value } }); closeSheet(); rerender(); };
acts.fClear = el => { const k = el.dataset.k; setUi({ filter: k === 'all' ? { q: filt().q } : { ...filt(), [k]: '' } }); closeSheet(); rerender(); };
