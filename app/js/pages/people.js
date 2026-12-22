// Money lent to a person (an asset) and money borrowed from a person (a liability). Interest and due date are optional; repayment can be full, partial, or written off.
import { logoField, logoOfName } from '../logofield.js';
import { L, fmtMoney, fmtDate, fmtNum } from '../i18n.js';
import { esc, todayISO, normDigits, parseNum } from '../util.js';
import { icon, acts, changes, submits, fld, sheet, closeSheet, confirmSheet, toast, kv, crow } from '../ui.js';
import { live, put, remove, newId, addSugg, suggestions } from '../store.js';
import { profile } from '../data.js';
import { balance, given, back, off, interest, overdue, entries } from '../loancalc.js';
import { printDoc } from '../printdoc.js';
import { personPaper, netPaper } from '../paper.js';
import { go, rerender } from '../main.js';
import { dayTag, stampMark, stripeBar, itile } from '../uiparts.js';

const num = v => { const q = parseNum(normDigits(String(v ?? ''))); return Number.isFinite(q) ? q : 0; };
export const mineP = dir => live('loans').filter(l => l.profileId === profile()?.id && (!dir || l.dir === dir)).sort((a, b) => (a.status === 'closed') - (b.status === 'closed') || (b.c || 0) - (a.c || 0));
const getP = id => live('loans').find(l => l.id === id);
const T = dir => dir === 'lend' ? { one: L('ধার দেওয়া', 'Lent'), ttl: L('ব্যক্তিকে ধার', 'Lent to people'), who: L('কাকে দিয়েছেন', 'Lent to'), col: '#12b886', ic: 'user', dirTx: L('ফেরত পেলাম', 'Got back'), more: L('আরও দিলাম', 'Lent more'), off: L('ছেড়ে দিলাম', 'Wrote off') }
  : { one: L('ধার নেওয়া', 'Borrowed'), ttl: L('ব্যক্তির কাছ থেকে ধার', 'Borrowed from people'), who: L('কার কাছ থেকে নিয়েছেন', 'Borrowed from'), col: '#e8590c', ic: 'user', dirTx: L('শোধ করলাম', 'Paid back'), more: L('আরও নিলাম', 'Borrowed more'), off: L('ছেড়ে দিল', 'Forgave it') };
const today = () => todayISO();

const row = l => { const t = T(l.dir), b = balance(l), od = overdue(l, today()), cl = l.status === 'closed' || b <= 0, tot = given(l) || 1;
  const sub = `${fmtDate(l.date)}${l.due ? ' · ' + L('ফেরতের কথা ', 'due ') + fmtDate(l.due) : ''}${od ? ' · ⚠ ' + L('মেয়াদ পেরিয়েছে', 'overdue') : ''}${cl ? ' · ' + L('শেষ', 'settled') : ''}`;
  return crow({ ic: t.ic, col: t.col, title: l.person, sub, logo: logoOfName(l.person), initial: l.person, tag: l.due && !cl ? dayTag(l.due) : '', stamp: cl ? ' ' + stampMark('paid') : '', note: l.dir === 'lend' ? L(`ফেরত পেয়েছেন ${fmtMoney(back(l))}`, `received ${fmtMoney(back(l))}`) : L(`শোধ করেছেন ${fmtMoney(back(l))}`, `repaid ${fmtMoney(back(l))}`), amt: fmtMoney(Math.round(b)), pct: Math.min(1, (back(l) + off(l)) / tot), to: 'person/' + l.id, late: od }); };
let lf = 'all', ls_ = 'new';
const SORTS = () => [['new', L('নতুন', 'Newest')], ['amt', L('বড়', 'Largest')], ['due', L('মেয়াদ', 'Due')], ['name', L('নাম', 'Name')]];
const listBar = () => `<div class="fyrow cmp"><select data-change="plF" aria-label="filter">${[['all', L('সব', 'All')], ['open', L('চলমান', 'Open')], ['over', L('বকেয়া', 'Late')], ['done', L('শেষ', 'Done')]].map(([k, t]) => `<option value="${k}" ${lf === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><select data-change="plS" aria-label="sort">${SORTS().map(([k, t]) => `<option value="${k}" ${ls_ === k ? 'selected' : ''}>↕ ${esc(t)}</option>`).join('')}</select></div>`;
const listXs = xs => xs.filter(l => { const b = balance(l), cl = l.status === 'closed' || b <= 0; return lf === 'all' || (lf === 'open' && !cl) || (lf === 'done' && cl) || (lf === 'over' && overdue(l, today())); }).sort((a, b) => ls_ === 'amt' ? balance(b) - balance(a) : ls_ === 'name' ? a.person.localeCompare(b.person) : ls_ === 'due' ? (a.due || '9999').localeCompare(b.due || '9999') : (b.c || 0) - (a.c || 0));
changes.plF = el => { lf = el.value; rerender(); }; changes.plS = el => { ls_ = el.value; rerender(); };
const listPage = dir => { const t = T(dir), xs = mineP(dir), tot = xs.reduce((s, l) => s + balance(l), 0), rec = xs.reduce((s, l) => s + back(l), 0);
  return { title: t.ttl, body: `<section class="hero"><div class="lab">${esc(dir === 'lend' ? L('এ পর্যন্ত ফেরত পেয়েছেন', 'RECEIVED BACK SO FAR') : L('এখনো দেনা', 'STILL YOU OWE'))}</div><div class="big">${esc(fmtMoney(Math.round(dir === 'lend' ? rec : tot)))}</div>${dir === 'lend' ? `<div class="cmeta"><span>${esc(L('এখনো পাওনা (অনিশ্চিত): ', 'Still owed (uncertain): '))}${esc(fmtMoney(Math.round(tot)))}</span></div>` : ''}</section>${listBar()}${listXs(xs).map(row).join('')}<button class="btn soft block" data-act="lendForm" data-dir="${dir}">${icon('plus')} ${esc(dir === 'lend' ? L('আরেকজনকে ধার দিন', 'Add another loan given') : L('আরেকটি ধার যোগ', 'Add another borrowing'))}</button>` }; };
export const Lends = { html: () => listPage('lend') };
export const Borrows = { html: () => listPage('borrow') };

/* one person can be both lent to and borrowed from: show what is left after setting one against the other */
function netCard(l) {
  const all = [...mineP('lend'), ...mineP('borrow')].filter(x => x.person === l.person && x.status !== 'closed');
  if (all.length < 2 || !all.some(x => x.dir === 'lend') || !all.some(x => x.dir === 'borrow')) return '';
  const sum = d => all.filter(x => x.dir === d).reduce((q, x) => q + Math.max(0, balance(x)), 0), get = sum('lend'), owe = sum('borrow'), net = get - owe;
  return `<section class="card">${kv(L('তিনি আপনাকে দেবেন', 'They owe you'), esc(fmtMoney(Math.round(get))))}${kv(L('আপনি তাঁকে দেবেন', 'You owe them'), esc(fmtMoney(Math.round(owe))))}${kv(net >= 0 ? L('নিট: তিনি দেবেন', 'Net: they owe you') : L('নিট: আপনি দেবেন', 'Net: you owe'), esc(fmtMoney(Math.round(Math.abs(net)))), 'tot')}</section>`;
}
export const Person = { html(id) {
  const l = getP(id); if (!l) return { title: '', body: `<div class="card empty"><p class="mut">${esc(L('এন্ট্রি পাওয়া যায়নি', 'Not found'))}</p></div>` };
  const t = T(l.dir), td = today(), b = balance(l), it = interest(l, td), cl = l.status === 'closed';
  let run = 0;
  const hist = entries(l).map(x => { const st = x.k === 'start', up = st || x.k === 'more', amt = Math.abs(Number(x.amt) || 0); run = Math.max(0, run + (up ? amt : -amt));
    const lab = st ? t.one : x.k === 'more' ? t.more : x.k === 'off' ? t.off : t.dirTx;
    return `<${st ? 'div' : 'button'} class="hkr${up ? ' up' : ' dn'}" ${st ? '' : `data-act="pTxEdit" data-id="${esc(l.id)}" data-t="${esc(x.id)}"`}><span class="hd"><b>${esc(fmtDate(x.d))}</b><small>${esc(lab)}${x.note ? ' · ' + esc(x.note) : ''}</small></span><span class="ha">${up ? '' : '− '}${esc(fmtMoney(amt))}</span><span class="hb">${esc(fmtMoney(Math.round(run)))}</span></${st ? 'div' : 'button'}>`; }).join('');
  const hkBook = `<div class="hk"><div class="hkt">${esc(L('হালখাতা', 'Ledger'))} · ${esc(l.person)}</div><div class="hkh"><span>${esc(L('তারিখ · বিবরণ', 'Date · detail'))}</span><span>${esc(L('লেনদেন', 'Amount'))}</span><span>${esc(L('বাকি', 'Balance'))}</span></div>${hist}<div class="hkf"><span>${esc(L('মোট বাকি', 'Balance due'))}</span><b>${esc(fmtMoney(Math.round(b)))}</b></div></div>`;
  const tot0 = given(l) || 1, rp = Math.min(1, (back(l) + off(l)) / tot0);
  return { title: l.person, body: `<section class="hero" data-mini-t="${esc(l.person)}" data-mini-v="${esc(fmtMoney(Math.round(b)))}"><div class="pph">${logoOfName(l.person) ? `<span class="itl pimg"><img src="${logoOfName(l.person)}" alt=""></span>` : itile(l.person, t.col)}<div class="lab" style="margin:0">${esc(l.dir === 'lend' ? L('এখনো পাওনা', 'STILL OWED TO YOU') : L('এখনো দেনা', 'STILL YOU OWE'))}</div></div><div class="big ser">${esc(fmtMoney(Math.round(b)))}${cl ? ' ' + stampMark('paid') : ''}</div><div class="rbar">${stripeBar(rp, { done: cl })}<small>${esc(L(`${fmtNum(Math.round(rp * 100))}% ${l.dir === 'lend' ? 'ফেরত' : 'শোধ'}`, `${fmtNum(Math.round(rp * 100))}% ${l.dir === 'lend' ? 'back' : 'repaid'}`))}</small></div><div class="cmeta"><span>${esc(t.one)}: ${esc(fmtMoney(given(l)))}</span><span>${esc(l.dir === 'lend' ? L('ফেরত', 'Back') : L('শোধ', 'Paid'))}: ${esc(fmtMoney(back(l)))}</span>${off(l) ? `<span>${esc(L('ছাড়', 'Written off'))}: ${esc(fmtMoney(off(l)))}</span>` : ''}</div></section>
${netCard(l)}
  <div class="card">${kv(L('ব্যক্তি', 'Person'), esc(l.person))}${l.guarantor ? kv(L('গ্যারান্টর', 'Guarantor'), esc(l.guarantor)) : ''}${l.collateral ? kv(L('জামানত', 'Collateral'), esc(l.collateral)) : ''}${kv(L('তারিখ', 'Date'), esc(fmtDate(l.date)))}${l.due ? kv(L('ফেরতের তারিখ', 'Due date'), esc(fmtDate(l.due)) + (overdue(l, td) ? ' ⚠' : '')) : ''}${Number(l.rate) > 0 ? kv(L('সুদ (সরল, বার্ষিক)', 'Interest (simple, p.a.)'), esc(fmtNum(l.rate) + '%') + ' · ' + esc(L('জমেছে ', 'accrued ') + fmtMoney(it))) : ''}${l.note ? kv(L('নোট', 'Note'), esc(l.note)) : ''}</div>
  ${cl ? '' : `<div class="acts3"><button class="act" data-act="pTx" data-id="${esc(l.id)}" data-k="back">${icon('down')}${esc(t.dirTx)}</button><button class="act" data-act="pTx" data-id="${esc(l.id)}" data-k="more">${icon('plus')}${esc(t.more)}</button><button class="act" data-act="pTx" data-id="${esc(l.id)}" data-k="off">${icon('x')}${esc(t.off)}</button></div>`}
  <div class="sec"><h3>${esc(L('লেনদেনের ইতিহাস', 'History'))}</h3></div>${hkBook}
  <div class="acts3"><button class="act" data-act="lendForm" data-id="${esc(l.id)}">${icon('edit')}${esc(L('সম্পাদনা', 'Edit'))}</button><button class="act" data-act="pPrint" data-id="${esc(l.id)}">${icon('doc')}${esc(L('ডকুমেন্ট', 'Document'))}</button><button class="act" data-act="pRm" data-id="${esc(l.id)}">${icon('trash')}${esc(L('মুছুন', 'Delete'))}</button></div>` };
} };

const sw = (k, t, on) => `<label class="set" style="cursor:pointer"><div><b>${esc(t)}</b></div><input type="checkbox" name="sw_${k}" ${on ? 'checked' : ''} data-change="lendSw" data-k="${k}"></label>`;
changes.lendSw = el => { const b = el.closest('form')?.querySelector(`[data-sw-box=${el.dataset.k}]`); if (b) b.hidden = !el.checked; };
acts.lendForm = el => { const l = el?.dataset?.id ? getP(el.dataset.id) : null, dir = l?.dir || el?.dataset?.dir || 'lend', t = T(dir), pe = suggestions('person');
  sheet(`<form data-submit="lendSave"><h3>${esc(l ? L('সম্পাদনা', 'Edit') : dir === 'lend' ? L('ব্যক্তিকে ধার দেওয়া', 'Money lent to a person') : L('ব্যক্তির কাছ থেকে ধার', 'Money borrowed from a person'))}</h3><input type="hidden" name="id" value="${esc(l?.id || '')}"><input type="hidden" name="dir" value="${dir}">
  ${fld(t.who, `<input name="person" required list="dlLoanP" value="${esc(l?.person || '')}">`)}<datalist id="dlLoanP">${pe.map(b => `<option value="${esc(b)}">`).join('')}</datalist>${logoField('person', l?.person || '')}
  <div class="row2">${fld(L('টাকা (৳)', 'Amount (৳)'), `<input name="amount" inputmode="decimal" required value="${esc(l?.amount || '')}">`)}${fld(L('তারিখ', 'Date'), `<input type="date" name="date" required value="${esc(l?.date || todayISO())}">`)}</div>
  ${fld(L('ফেরতের তারিখ (ঐচ্ছিক)', 'Due date (optional)'), `<input type="date" name="due" value="${esc(l?.due || '')}">`)}
  ${sw('rate', L('সুদ আছে?', 'Interest?'), Number(l?.rate) > 0)}<div data-sw-box="rate" ${Number(l?.rate) > 0 ? '' : 'hidden'}>${fld(L('সুদ % বার্ষিক', 'Interest % p.a.'), `<input name="rate" inputmode="decimal" value="${esc(l?.rate || '')}">`)}</div>
  ${sw('guar', L('গ্যারান্টর আছে?', 'Guarantor?'), !!l?.guarantor)}<div data-sw-box="guar" ${l?.guarantor ? '' : 'hidden'}>${fld(L('গ্যারান্টরের নাম', 'Guarantor name'), `<input name="guarantor" list="dlLoanP" value="${esc(l?.guarantor || '')}">`)}</div>
  ${sw('coll', L('জামানত / মর্টগেজ আছে?', 'Collateral / mortgage?'), !!l?.collateral)}<div data-sw-box="coll" ${l?.collateral ? '' : 'hidden'}>${fld(L('জামানত কী', 'What is pledged'), `<input name="collateral" value="${esc(l?.collateral || '')}" placeholder="${esc(L('যেমন: গাড়ি, জমি', 'e.g. car, land'))}">`)}</div>
  ${fld(L('নোট (ঐচ্ছিক)', 'Note (optional)'), `<input name="note" value="${esc(l?.note || '')}">`)}
  <button class="btn block" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></form>`); };
submits.lendSave = f => { const v = num(f.amount.value), person = f.person.value.trim(); if (!person || !(v > 0)) return toast(L('নাম ও টাকা দিন', 'Enter a name and amount'));
  const old = f.id.value ? getP(f.id.value) : null, id = old?.id || newId(), dir = f.dir.value;
  put('loans', { ...(old || { tx: [], status: 'open', c: Date.now() }), id, profileId: old?.profileId || profile().id, dir, person, amount: v, date: f.date.value, due: f.due.value || '', rate: f.sw_rate.checked ? num(f.rate.value) || '' : '', note: f.note.value.trim(), guarantor: f.sw_guar.checked ? f.guarantor.value.trim() : '', collateral: f.sw_coll.checked ? f.collateral.value.trim() : '' });
  addSugg('person', person); closeSheet(); toast(L('সংরক্ষিত ✓', 'Saved ✓')); old ? rerender() : go('person/' + id); };

const txSheet = (l, k, x) => { const t = T(l.dir), name = { back: t.dirTx, more: t.more, off: t.off }[k];
  sheet(`<form data-submit="pTxSave"><h3>${esc(name)}</h3><input type="hidden" name="id" value="${esc(l.id)}"><input type="hidden" name="k" value="${k}"><input type="hidden" name="t" value="${esc(x?.id || '')}">
  ${fld(L('টাকা (৳)', 'Amount (৳)'), `<input name="amt" inputmode="decimal" required value="${esc(x ? Math.abs(x.amt) : '')}">`, k !== 'more' ? L(`এখনো বাকি ${fmtMoney(balance(l))}`, `Balance now ${fmtMoney(balance(l))}`) : '')}${fld(L('তারিখ', 'Date'), `<input type="date" name="d" required value="${esc(x?.d || todayISO())}">`)}${fld(L('নোট (ঐচ্ছিক)', 'Note (optional)'), `<input name="note" value="${esc(x?.note || '')}">`)}
  <div class="row2">${x ? `<button type="button" class="btn soft" style="color:var(--bad)" data-act="pTxRm" data-id="${esc(l.id)}" data-t="${esc(x.id)}">${icon('trash')} ${esc(L('মুছুন', 'Delete'))}</button>` : '<span></span>'}<button class="btn" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></div></form>`); };
acts.pTx = el => { const l = getP(el.dataset.id); if (l) txSheet(l, el.dataset.k); };
acts.pTxEdit = el => { const l = getP(el.dataset.id), x = l?.tx?.find(y => y.id === el.dataset.t); if (x) txSheet(l, x.k, x); };
submits.pTxSave = f => { const l = getP(f.id.value), v = num(f.amt.value); if (!l || !(v > 0)) return toast(L('টাকার অংক দিন', 'Enter an amount'));
  const k = f.k.value, tid = f.t.value, rec = { id: tid || newId(), d: f.d.value, amt: v, k, note: f.note.value.trim() }, tx = tid ? l.tx.map(y => y.id === tid ? rec : y) : [...(l.tx || []), rec], nl = { ...l, tx };
  const b = balance({ ...nl, tx }); put('loans', { ...nl, status: b <= 0 && nl.amount > 0 ? 'closed' : 'open' }); closeSheet(); toast(L('সংরক্ষিত ✓', 'Saved ✓')); rerender(); };
acts.pTxRm = async el => { const l = getP(el.dataset.id); if (!l || !await confirmSheet({ title: L('এই এন্ট্রি মুছবেন?', 'Delete this entry?'), ok: L('মুছুন', 'Delete') })) return; const tx = l.tx.filter(y => y.id !== el.dataset.t); put('loans', { ...l, tx, status: balance({ ...l, tx }) <= 0 ? 'closed' : 'open' }); closeSheet(); rerender(); };
acts.pRm = async el => { const l = getP(el.dataset.id); if (!l || !await confirmSheet({ title: L(`${l.person}-এর হিসাব মুছবেন?`, `Delete ${l.person}'s record?`), text: L('এই হিসাবের সব এন্ট্রি মুছে যাবে।', 'All entries of this record go too.'), ok: L('মুছুন', 'Delete') })) return; remove('loans', l.id); go(l.dir === 'lend' ? 'lends' : 'borrows'); };
acts.pPrint = el => { const l = getP(el.dataset.id); if (l) printDoc(() => personPaper(l), L('ধারের স্টেটমেন্ট', 'Statement')); };

/* ---------- combined lend / borrow statement: one person, both directions, netted off ---------- */
let pf = 'all', ps = 'amt';
export function netGroups() {
  const m = new Map();
  for (const l of mineP()) {
    const key = String(l.person || '').trim().toLowerCase().replace(/\s+/g, ' '); if (!key) continue;
    const g = m.get(key) || { key, name: l.person.trim(), lend: [], borrow: [], lines: [] }; (l.dir === 'lend' ? g.lend : g.borrow).push(l); m.set(key, g);
  }
  const out = [];
  for (const g of m.values()) {
    for (const l of [...g.lend, ...g.borrow]) for (const x of entries(l)) {
      const up = x.k === 'start' || x.k === 'more', amt = Math.abs(Number(x.amt) || 0), lend = l.dir === 'lend';
      const eff = lend ? (up ? amt : -amt) : (up ? -amt : amt);
      const t = lend ? (x.k === 'start' ? L('ধার দিয়েছি', 'Lent') : x.k === 'more' ? L('আরও দিয়েছি', 'Lent more') : x.k === 'off' ? L('ছেড়ে দিয়েছি', 'Written off') : L('ফেরত পেয়েছি', 'Received back'))
        : (x.k === 'start' ? L('ধার নিয়েছি', 'Borrowed') : x.k === 'more' ? L('আরও নিয়েছি', 'Borrowed more') : x.k === 'off' ? L('ছাড় পেয়েছি', 'Forgiven') : L('শোধ করেছি', 'Paid back'));
      g.lines.push({ d: x.d, t, eff, lend, note: x.note || '' });
    }
    g.lines.sort((a, b) => a.d.localeCompare(b.d)); let run = 0; for (const q of g.lines) { run += q.eff; q.run = run; }
    g.get = g.lend.reduce((q, l) => q + balance(l), 0); g.give = g.borrow.reduce((q, l) => q + balance(l), 0); g.net = g.get - g.give;
    g.both = g.lend.length > 0 && g.borrow.length > 0; g.open = g.get > 0 || g.give > 0; out.push(g);
  }
  return out;
}
const netRow = g => `<details class="pnet"><summary><span><b>${esc(g.name)}</b>${g.both ? `<small class="mut" style="display:block">${esc(L('ধার দেওয়া ও নেওয়া · দুটোই আছে', 'Both lent and borrowed'))}</small>` : ''}</span><span class="pn ${g.net > 0 ? 'up' : g.net < 0 ? 'dn' : ''}">${g.net === 0 ? esc(L('সমান', 'Square')) : (g.net > 0 ? '+ ' : '− ') + esc(fmtMoney(Math.round(Math.abs(g.net))))}</span></summary>
  <div style="margin-top:10px">${kv(L('তার কাছে পাওনা', 'He/she owes you'), esc(fmtMoney(Math.round(g.get))))}${kv(L('আপনার দেনা', 'You owe'), esc(fmtMoney(Math.round(g.give))))}${kv(L('কাটাকুটির পর', 'After setting off'), `<b>${g.net === 0 ? esc(L('কিছু বাকি নেই', 'Nothing left')) : esc(g.net > 0 ? L(`আপনি পাবেন ${fmtMoney(Math.round(g.net))}`, `You get ${fmtMoney(Math.round(g.net))}`) : L(`আপনি দেবেন ${fmtMoney(Math.round(-g.net))}`, `You pay ${fmtMoney(Math.round(-g.net))}`))}</b>`)}
  <div class="tw" style="margin-top:8px"><table class="stm"><thead><tr><th>${esc(L('তারিখ', 'Date'))}</th><th>${esc(L('বিবরণ', 'Details'))}</th><th class="n">${esc(L('পাওনা +/দেনা −', 'Get + / Owe −'))}</th><th class="n">${esc(L('নেট', 'Net'))}</th></tr></thead><tbody>${g.lines.map(q => `<tr><td>${esc(fmtDate(q.d))}</td><td>${esc(q.t)}${q.note ? ' · ' + esc(q.note) : ''}</td><td class="n">${q.eff >= 0 ? '+' : '−'} ${esc(fmtMoney(Math.abs(q.eff)))}</td><td class="n">${q.run >= 0 ? '' : '−'}${esc(fmtMoney(Math.abs(q.run)))}</td></tr>`).join('')}</tbody></table></div>
  <button class="btn soft xs" data-act="pnPrint" data-k="${esc(g.key)}">${icon('print')} ${esc(L('এর বিবরণী প্রিন্ট/PDF', 'Print / PDF'))}</button></div></details>`;
const chips = (cur, list, act) => `<div class="chips" style="margin:6px 0 10px">${list.map(([k, t]) => `<button class="chip ${cur === k ? 'on' : ''}" data-act="${act}" data-k="${k}">${esc(t)}</button>`).join('')}</div>`;
export const Pstmt = { html() {
  let gs = netGroups();
  if (!gs.length) return { title: L('ধার/দেনার বিবরণী', 'Lend / borrow statement'), body: `<div class="card empty"><p class="mut">${esc(L('এখনো কোনো ধার-দেনা নেই।', 'No lending or borrowing yet.'))}</p></div>` };
  const get = gs.reduce((q, g) => q + g.get, 0), give = gs.reduce((q, g) => q + g.give, 0);
  gs = gs.filter(g => pf === 'all' || (pf === 'get' && g.net > 0) || (pf === 'give' && g.net < 0) || (pf === 'both' && g.both) || (pf === 'zero' && !g.open));
  gs.sort((a, b) => ps === 'name' ? a.name.localeCompare(b.name) : ps === 'date' ? (b.lines.at(-1)?.d || '').localeCompare(a.lines.at(-1)?.d || '') : Math.abs(b.net) - Math.abs(a.net));
  return { title: L('ধার/দেনার বিবরণী', 'Lend / borrow statement'), body: `<section class="hero"><div class="lab">${esc(L('কাটাকুটির পর নেট', 'NET AFTER SETTING OFF'))}</div><div class="big">${get - give < 0 ? '− ' : ''}${esc(fmtMoney(Math.round(Math.abs(get - give))))}</div><div class="cmeta"><span>${esc(L('মোট পাওনা ', 'Owed to you '))}${esc(fmtMoney(Math.round(get)))}</span><span>${esc(L('মোট দেনা ', 'You owe '))}${esc(fmtMoney(Math.round(give)))}</span></div></section>
  <div class="fyrow cmp"><select data-change="pnF" aria-label="filter">${[['all', L('সব', 'All')], ['get', L('পাবেন', 'You get')], ['give', L('দেবেন', 'You pay')], ['both', L('দুই দিকেই', 'Both ways')], ['zero', L('শোধ/সমান', 'Settled')]].map(([k, t]) => `<option value="${k}" ${pf === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><select data-change="pnS" aria-label="sort">${[['amt', L('বেশি অঙ্ক', 'Largest')], ['date', L('সাম্প্রতিক', 'Recent')], ['name', L('নাম', 'Name')]].map(([k, t]) => `<option value="${k}" ${ps === k ? 'selected' : ''}>↕ ${esc(t)}</option>`).join('')}</select></div>
  ${gs.length ? `<div class="lst">${gs.map(netRow).join('')}</div>` : `<p class="mut sm">${esc(L('এই ফিল্টারে কেউ নেই।', 'Nobody matches.'))}</p>`}
  <button class="btn block" data-act="pnPrint" data-k="*">${icon('print')} ${esc(L('সবার বিবরণী প্রিন্ট/PDF', 'Print / PDF for everyone'))}</button>` };
} };
changes.pnF = el => { pf = el.value; rerender(); };
changes.pnS = el => { ps = el.value; rerender(); };
acts.pnPrint = el => { const all = netGroups(), gs = el.dataset.k === '*' ? all : all.filter(g => g.key === el.dataset.k); if (gs.length) printDoc(() => netPaper(gs), L('ধার/দেনার বিবরণী', 'Lend / borrow statement')); };
