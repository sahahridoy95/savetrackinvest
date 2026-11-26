// Money lent to a person (an asset) and money borrowed from a person (a liability). Interest and due date are optional; repayment can be full, partial, or written off.
import { L, fmtMoney, fmtDate, fmtNum } from '../i18n.js';
import { esc, todayISO, normDigits, parseNum } from '../util.js';
import { icon, acts, changes, submits, fld, sheet, closeSheet, confirmSheet, toast, kv } from '../ui.js';
import { live, put, remove, newId, addSugg, suggestions } from '../store.js';
import { profile } from '../data.js';
import { balance, given, back, off, interest, overdue, entries } from '../loancalc.js';
import { printDoc } from '../printdoc.js';
import { personPaper } from '../paper.js';
import { go, rerender } from '../main.js';

const num = v => { const q = parseNum(normDigits(String(v ?? ''))); return Number.isFinite(q) ? q : 0; };
export const mineP = dir => live('loans').filter(l => l.profileId === profile()?.id && (!dir || l.dir === dir)).sort((a, b) => (a.status === 'closed') - (b.status === 'closed') || (b.c || 0) - (a.c || 0));
const getP = id => live('loans').find(l => l.id === id);
const T = dir => dir === 'lend' ? { one: L('ধার দেওয়া', 'Lent'), ttl: L('ব্যক্তিকে ধার', 'Lent to people'), who: L('কাকে দিয়েছেন', 'Lent to'), col: '#12b886', ic: 'user', dirTx: L('ফেরত পেলাম', 'Got back'), more: L('আরও দিলাম', 'Lent more') }
  : { one: L('ধার নেওয়া', 'Borrowed'), ttl: L('ব্যক্তির কাছ থেকে ধার', 'Borrowed from people'), who: L('কার কাছ থেকে নিয়েছেন', 'Borrowed from'), col: '#e8590c', ic: 'user', dirTx: L('শোধ করলাম', 'Paid back'), more: L('আরও নিলাম', 'Borrowed more') };
const today = () => todayISO();

const row = l => { const t = T(l.dir), b = balance(l), od = overdue(l, today()), cl = l.status === 'closed' || b <= 0, tot = given(l) || 1;
  return `<button class="grp" style="--tc:${t.col}" data-act="go" data-to="person/${esc(l.id)}"><span class="gtop"><span class="tic" style="--c:${t.col}">${icon(t.ic)}</span><span class="gm"><b>${esc(l.person)}</b><small>${esc(fmtDate(l.date))}${l.due ? ' · ' + esc(L('ফেরতের কথা ', 'due ') + fmtDate(l.due)) : ''}${od ? ' · ⚠ ' + esc(L('মেয়াদ পেরিয়েছে', 'overdue')) : ''}${cl ? ' · ' + esc(L('শেষ', 'settled')) : ''}</small></span><span class="gnx">${icon('next')}</span></span><div class="gv">${esc(fmtMoney(Math.round(b)))}</div><div class="gbar" style="background:color-mix(in srgb,${t.col} 18%,transparent)"><i style="flex:0 0 ${Math.round(Math.min(1, (back(l) + off(l)) / tot) * 100)}%;background:${t.col}"></i></div><div class="gnote">${esc(l.dir === 'lend' ? L(`ফেরত পেয়েছেন ${fmtMoney(back(l))}`, `received back ${fmtMoney(back(l))}`) : L(`শোধ করেছেন ${fmtMoney(back(l))}`, `paid back ${fmtMoney(back(l))}`))}</div></button>`; };
const listPage = dir => { const t = T(dir), xs = mineP(dir), tot = xs.reduce((s, l) => s + balance(l), 0), rec = xs.reduce((s, l) => s + back(l), 0);
  return { title: t.ttl, body: `<section class="hero"><div class="lab">${esc(dir === 'lend' ? L('এ পর্যন্ত ফেরত পেয়েছেন', 'RECEIVED BACK SO FAR') : L('এখনো দেনা', 'STILL YOU OWE'))}</div><div class="big">${esc(fmtMoney(Math.round(dir === 'lend' ? rec : tot)))}</div>${dir === 'lend' ? `<div class="cmeta"><span>${esc(L('এখনো পাওনা (অনিশ্চিত): ', 'Still owed (uncertain): '))}${esc(fmtMoney(Math.round(tot)))}</span></div>` : ''}</section><div style="height:12px"></div>${xs.map(row).join('')}<button class="btn soft block" data-act="lendForm" data-dir="${dir}">${icon('plus')} ${esc(dir === 'lend' ? L('আরেকজনকে ধার দিন', 'Add another loan given') : L('আরেকটি ধার যোগ', 'Add another borrowing'))}</button>` }; };
export const Lends = { html: () => listPage('lend') };
export const Borrows = { html: () => listPage('borrow') };

export const Person = { html(id) {
  const l = getP(id); if (!l) return { title: '', body: `<div class="card empty"><p class="mut">${esc(L('এন্ট্রি পাওয়া যায়নি', 'Not found'))}</p></div>` };
  const t = T(l.dir), td = today(), b = balance(l), it = interest(l, td), cl = l.status === 'closed';
  const hist = entries(l).map(x => { const st = x.k === 'start', lab = st ? t.one : x.k === 'more' ? t.more : x.k === 'off' ? L('ছেড়ে দিলাম', 'Written off') : t.dirTx; return `<button class="trow" ${st ? '' : `data-act="pTxEdit" data-id="${esc(l.id)}" data-t="${esc(x.id)}"`}><span class="mut">${esc(fmtDate(x.d))}</span><span>${esc(lab)}${x.note ? ' · ' + esc(x.note) : ''}</span><b style="color:${x.k === 'more' || st ? (l.dir === 'lend' ? 'var(--bad)' : 'var(--ok)') : (l.dir === 'lend' ? 'var(--ok)' : 'var(--bad)')}">${esc(fmtMoney(Math.abs(x.amt)))}</b></button>`; }).join('');
  return { title: l.person, body: `<section class="hero"><div class="lab">${esc(l.dir === 'lend' ? L('এখনো পাওনা', 'STILL OWED TO YOU') : L('এখনো দেনা', 'STILL YOU OWE'))}</div><div class="big">${esc(fmtMoney(Math.round(b)))}</div><div class="cmeta"><span>${esc(t.one)}: ${esc(fmtMoney(given(l)))}</span><span>${esc(l.dir === 'lend' ? L('ফেরত', 'Back') : L('শোধ', 'Paid'))}: ${esc(fmtMoney(back(l)))}</span>${off(l) ? `<span>${esc(L('ছাড়', 'Written off'))}: ${esc(fmtMoney(off(l)))}</span>` : ''}</div></section>
  <div class="card">${kv(L('ব্যক্তি', 'Person'), esc(l.person))}${l.guarantor ? kv(L('গ্যারান্টর', 'Guarantor'), esc(l.guarantor)) : ''}${l.collateral ? kv(L('জামানত', 'Collateral'), esc(l.collateral)) : ''}${kv(L('তারিখ', 'Date'), esc(fmtDate(l.date)))}${l.due ? kv(L('ফেরতের তারিখ', 'Due date'), esc(fmtDate(l.due)) + (overdue(l, td) ? ' ⚠' : '')) : ''}${Number(l.rate) > 0 ? kv(L('সুদ (সরল, বার্ষিক)', 'Interest (simple, p.a.)'), esc(fmtNum(l.rate) + '%') + ' · ' + esc(L('জমেছে ', 'accrued ') + fmtMoney(it))) : ''}${l.note ? kv(L('নোট', 'Note'), esc(l.note)) : ''}</div>
  ${cl ? '' : `<div class="acts3"><button class="act" data-act="pTx" data-id="${esc(l.id)}" data-k="back">${icon('down')}${esc(t.dirTx)}</button><button class="act" data-act="pTx" data-id="${esc(l.id)}" data-k="more">${icon('plus')}${esc(t.more)}</button>${l.dir === 'lend' ? `<button class="act" data-act="pTx" data-id="${esc(l.id)}" data-k="off">${icon('trash')}${esc(L('ছেড়ে দিলাম', 'Write off'))}</button>` : ''}</div>`}
  <div class="sec"><h3>${esc(L('লেনদেনের ইতিহাস', 'History'))}</h3></div><div class="card">${hist}</div>
  <div class="acts3"><button class="act" data-act="lendForm" data-id="${esc(l.id)}">${icon('edit')}${esc(L('সম্পাদনা', 'Edit'))}</button><button class="act" data-act="pPrint" data-id="${esc(l.id)}">${icon('doc')}${esc(L('স্টেটমেন্ট', 'Statement'))}</button><button class="act" data-act="pRm" data-id="${esc(l.id)}">${icon('trash')}${esc(L('মুছুন', 'Delete'))}</button></div>` };
} };

const sw = (k, t, on) => `<label class="set" style="cursor:pointer"><div><b>${esc(t)}</b></div><input type="checkbox" name="sw_${k}" ${on ? 'checked' : ''} data-change="lendSw" data-k="${k}"></label>`;
changes.lendSw = el => { const b = el.closest('form')?.querySelector(`[data-sw-box=${el.dataset.k}]`); if (b) b.hidden = !el.checked; };
acts.lendForm = el => { const l = el?.dataset?.id ? getP(el.dataset.id) : null, dir = l?.dir || el?.dataset?.dir || 'lend', t = T(dir), pe = suggestions('person');
  sheet(`<form data-submit="lendSave"><h3>${esc(l ? L('সম্পাদনা', 'Edit') : dir === 'lend' ? L('ব্যক্তিকে ধার দেওয়া', 'Money lent to a person') : L('ব্যক্তির কাছ থেকে ধার', 'Money borrowed from a person'))}</h3><input type="hidden" name="id" value="${esc(l?.id || '')}"><input type="hidden" name="dir" value="${dir}">
  ${fld(t.who, `<input name="person" required list="dlLoanP" value="${esc(l?.person || '')}">`)}<datalist id="dlLoanP">${pe.map(b => `<option value="${esc(b)}">`).join('')}</datalist>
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

const txSheet = (l, k, x) => { const t = T(l.dir), name = { back: t.dirTx, more: t.more, off: L('ছেড়ে দিলাম', 'Written off') }[k];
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
