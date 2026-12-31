// Printable papers: per-account statement (bank-statement style) and the one-page tax-year sheet for a tax lawyer.
import { L, fmtMoney, fmtDate, fmtNum, fmtPct, typeName } from './i18n.js';
import { esc, todayISO } from './util.js';
import { LOGO } from './ui.js';
import { settings } from './store.js';
import { ledgerOf, eventsRealized } from './ledger.js';
import { brandStyle, brandOf } from './brand.js';
import { balanceOf, isWallet } from './flow.js';
import { live } from './store.js';
import { outstanding, emiOwed, available } from './cardcalc.js';
import { balance as pBal, given as pGiven, back as pBack, off as pOff, interest as pInt, entries as pEntries } from './loancalc.js';
import { profile, holders, nowOf, nowAt, activeRows, bankShort, isFund, instOf } from './data.js';

const sd = iso => (iso ? fmtDate(iso) : '');
const m2 = n => fmtMoney(Math.round((Number(n) || 0) * 100) / 100);
const t2 = n => m2(n).replace('৳', '');
const sdS = iso => (iso ? fmtDate(iso).replace(/[0-9০-৯]{2}([0-9০-৯]{2})$/, '$1') : '');
const instLogo = name => { if (!name) return ''; const b = brandOf(name), lg = (settings().bankLogos || {})[b.key]; return `<span class="bk" style="--b1:${b.a};--b2:${b.b};width:40px;height:40px;margin-left:8px">${lg ? `<img src="${lg}" alt="">` : esc(b.mono)}</span>`; };
export const lh = (sub, inst) => `<div class="lh"><div class="lhl">${LOGO(40)}<div><b>Save, Track, &amp; Invest</b><small>${esc(sub)}</small></div></div><div class="lhr" style="display:flex;align-items:center;gap:6px"><div><b>${esc(L('গোপনীয়', 'CONFIDENTIAL'))}</b><small>${esc(fmtDate(todayISO()))}</small></div>${instLogo(inst)}</div></div>`;
const kindLbl = (e) => ({ inst: L('কিস্তি জমা', 'Instalment paid'), emi: L('কিস্তি পরিশোধ', 'Loan instalment'), interest: L('সুদ জমা (গ্রস)', 'Interest (gross)'), tax: L('উৎসে কর (TDS)', 'Tax deducted (TDS)'), excise: L('আবগারি শুল্ক', 'Excise duty'), matured: L('মেয়াদ শেষ', 'Matured'), closed: L('হিসাব বন্ধ', 'Closed'), renewed: L('নবায়ন', 'Renewed'), buy: L('ইউনিট ক্রয়', 'Units bought'), sell: L('ইউনিট বিক্রি', 'Units sold') }[e.kind] || e.note || L('লেনদেন', 'Transaction')) + (e.no ? ` #${fmtNum(e.no)}` : '');

/** statement lines oldest → newest with a running balance */
export function stmtLines(row) {
  const today = todayISO(), raw = ledgerOf(row, settings(), today).slice().reverse();
  const fund = isFund(row.a), pay = row.r.payoutGross != null, signed = e => (fund && (e.kind === 'buy' || e.kind === 'sell') ? -1 : 1) * (e.dir === 'in' ? 1 : e.dir === 'out' ? -1 : 0) * e.amt;
  let bal = 0; const out = [];
  if (isWallet(row.a)) { bal = balanceOf(row.a) - raw.reduce((s, e) => s + signed(e), 0); out.push({ date: row.a.start || '', text: L('শুরুর ব্যালেন্স', 'Opening balance'), bal }); }
  else if (row.r.kind !== 'inst' && row.r.kind !== 'market' && Number(row.r.principal) > 0 && !(row.r.prog?.type === 'market')) { const P = Number(row.r.principal); bal = P; out.push({ date: row.a.start || '', text: L('প্রাথমিক জমা', 'Initial deposit'), dep: P, bal }); }
  const RANK = { inst: 1, buy: 1, interest: 2, tax: 3, excise: 4, sell: 5, matured: 9, closed: 9, renewed: 9 };
  const seq = raw.filter(e => e.amt > 0 && e.kind !== 'matured').map((e, i) => ({ e, i })).sort((x, y) => String(x.e.date).localeCompare(String(y.e.date)) || (RANK[x.e.kind] || 6) - (RANK[y.e.kind] || 6) || x.i - y.i).map(x => x.e);
  let lastInt = 0;
  for (const e of seq) {
    const s = signed(e); bal += s; out.push({ date: e.date, text: kindLbl(e), dep: s > 0 ? e.amt : 0, wd: s < 0 ? e.amt : 0, bal });
    if (pay && e.kind === 'interest') lastInt = e.amt;
    if (pay && e.kind === 'tax' && lastInt > 0) { const w = Math.max(0, lastInt - e.amt); lastInt = 0; if (w > 0) { bal -= w; out.push({ date: e.date, text: L('সুদ তুলেছেন/পেয়েছেন (নিট)', 'Interest taken (net)'), dep: 0, wd: w, bal }); } }
  }
  return out;
}

export function stmtPaper(row) {
  const { a, r } = row, lines = stmtLines(row), p = profile(), n = nowOf(row);
  const dep = lines.reduce((s, x) => s + (x.dep || 0), 0), wd = lines.reduce((s, x) => s + (x.wd || 0), 0), closedNow = !isWallet(a) && (r.matured || a.status === 'closed'), endBal = closedNow ? (lines.length ? lines[lines.length - 1].bal : 0) : n.value;
  const info = (k, v) => v ? `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>` : '';
  const rows = lines.length ? lines.map(x => `<tr><td class="dt">${esc(sdS(x.date))}</td><td>${esc(x.text)}</td><td class="n">${x.dep ? esc(t2(x.dep)) : ''}</td><td class="n">${x.wd ? esc(t2(x.wd)) : ''}</td><td class="n">${esc(t2(x.bal))}</td></tr>`).join('') : `<tr><td colspan="5" class="mut">${esc(L('এখনো কোনো লেনদেন নেই', 'No transactions yet'))}</td></tr>`;
  /* where the money came from and where it went: principal, interest, deductions, net */
  let gi = 0, tx = 0, ex = 0, tk = 0; try { for (const e of eventsRealized(row, settings(), todayISO())) if (e.status === 'done') { gi += e.interest || 0; tx += e.tax || 0; ex += e.excise || 0; if (e.kind === 'payout') tk += (e.interest || 0) - (e.tax || 0); } } catch { /* no events */ }
  const inv = Number(n.invested) || 0, earned = Math.max(0, (Number(n.value) || 0) - inv), gross = gi > 0 ? gi : earned + tx + ex;
  const brk = [[L('আসল জমা (মোট)', 'Principal deposited'), inv, ''], [L('সুদ আজ পর্যন্ত (গ্রস)', 'Interest to date (gross)'), gross, '+'], [L('উৎসে কর (TDS) কাটা', 'Tax deducted (TDS)'), tx, '−'], [L('আবগারি শুল্ক কাটা', 'Excise duty deducted'), ex, '−'], [L('সুদ তুলে নেওয়া (নিট)', 'Interest taken out (net)'), tk, '−'], [closedNow ? L('শেষ ব্যালেন্স (সব কাটাকুটির পর)', 'Closing balance (after all deductions)') : L('আজকের ব্যালেন্স (সব কাটাকুটির পর)', 'Balance today (after all deductions)'), endBal, '=']].filter(x => x[1] > 0 || x[2] === '=');
  const sumT = `<table class="stm brk"><thead><tr><th>${esc(L('খাত', 'Item'))}</th><th class="n">${esc(L('টাকা', 'Amount'))}</th></tr></thead><tbody>${brk.map(([k, v, sg]) => `<tr${sg === '=' ? ' class="tt"' : ''}><td>${esc(k)}</td><td class="n">${sg && sg !== '=' ? sg + ' ' : ''}${esc(m2(v))}</td></tr>`).join('')}</tbody></table>`;
  return `<article class="paper" style="${brandStyle(instOf(a))}">${lh(L('হিসাব বিবরণী', 'Account statement'), instOf(a))}
    <h2>${esc(L('হিসাব বিবরণী', 'Account statement'))}</h2><div class="meta">${esc(L('মালিক: ', 'Owner: '))}<b>${esc(p?.name || '')}</b></div>
    <div class="g stmeta">${info(L('প্রতিষ্ঠান', 'Institution'), instOf(a))}${info(L('শাখা', 'Branch'), a.branch)}${isFund(a) ? info(L('কেনার মাধ্যম', 'Bought via'), a.via && a.viaApp ? a.viaApp + (a.broker ? ' → ' + a.broker : '') : (a.broker ? L('সরাসরি · ', 'Direct · ') + a.broker : '')) + info(L('ব্রোকারেজ শাখা', 'Brokerage branch'), a.boBranch) + info(a.idType || 'BO ID', a.bo) : ''}${info(L('হিসাবের ধরন', 'Type'), typeName(a.type) + (a.nick ? ' · ' + a.nick : ''))}${info(L('হিসাব নম্বর', 'Account no.'), a.accNo)}${info(L('হিসাবধারী', 'Holder'), holders(a))}${info(L('নমিনি', 'Nominee'), a.nominee)}${info(L('সুদের হার', 'Rate'), (!isFund(a) && r.rate) ? fmtPct(r.rate) : '')}${info(L('শুরু', 'Start'), a.start ? fmtDate(a.start) : '')}${info(L('মেয়াদ শেষ', 'Maturity'), r.maturity ? fmtDate(r.maturity) : '')}</div>
    <div class="kstrip">${[[L('আসল', 'Principal'), inv], [L('সুদ', 'Interest'), gross], [L('কর', 'Tax'), tx + ex], [L('নিট', 'Net'), endBal]].map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(m2(v))}</b></div>`).join('')}</div><h3 class="sh3">${esc(L('হিসাবের সারাংশ', 'Summary'))}</h3><div class="tw">${sumT}</div><h3 class="sh3">${esc(L('লেনদেনের তালিকা', 'Transactions'))}</h3>${lines.some(x => x.bal < 0) ? `<p class="stmnote">${esc(L('মাঝের কিছু জমা অ্যাপে লেখা হয়নি, তাই কয়েকটি লাইনে ব্যালেন্স ঋণাত্মক দেখাচ্ছে। শেষ ব্যালেন্সটি আপনার দেওয়া অঙ্কই।', 'Some deposits were never recorded here, so a few lines show a negative balance. The final balance is the figure you entered.'))}</p>` : ''}<div class="tw"><table class="stm"><thead><tr><th>${esc(L('তারিখ', 'Date'))}</th><th>${esc(L('বিবরণ', 'Details'))}</th><th class="n">${esc(L('জমা ৳', 'In ৳'))}</th><th class="n">${esc(L('কাটা/তোলা ৳', 'Out ৳'))}</th><th class="n">${esc(L('ব্যালেন্স ৳', 'Balance ৳'))}</th></tr></thead><tbody>${rows}</tbody>
    <tfoot><tr><td colspan="2">${esc(L('মোট', 'Total'))}</td><td class="n">${esc(t2(dep))}</td><td class="n">${esc(t2(wd))}</td><td class="n">${esc(t2(endBal))}</td></tr></tfoot></table></div>
    <p class="mut" style="font-size:.78rem;margin:8px 0 4px">${esc(closedNow ? L('শেষ ব্যালেন্স = সব জমা ও সুদ যোগ, কর-শুল্ক-তোলা বাদ দিয়ে হাতে থাকা/পাওনা অঙ্ক। চূড়ান্ত অঙ্ক ব্যাংকের।', 'Closing balance = everything added, minus tax, duty and what was taken out. The bank’s figure is final.') : L('শেষ ঘরটি আজকের আনুমানিক মূল্য। চূড়ান্ত অঙ্ক ব্যাংকের।', 'The last cell is today’s estimated value. The bank’s figure is final.'))}</p></article>`;
}

export function taxPaper(rep, label, period = '') {
  const p = profile(), { D, T } = taxData(rep);
  const rows = D.map(x => `<tr><td><b>${esc(x.a.bank || '')}</b>${x.a.branch ? `<small>${esc(x.a.branch)}</small>` : ''}<small>${esc(typeName(x.a.type))}${x.a.accNo ? ' · ' + esc(x.a.accNo) : ''}</small></td><td class="n" data-k="${esc(L('গ্রস সুদ', 'Gross interest'))}">${esc(m2(x.i))}</td><td class="n" data-k="${esc('TDS')}">${esc(m2(x.t))}</td><td class="n" data-k="${esc(L('আবগারি শুল্ক', 'Excise duty'))}">${esc(m2(x.x))}</td><td class="n" data-k="${esc(L('নিট সুদ', 'Net interest'))}">${esc(m2(x.net))}</td><td class="n" data-k="${esc(L('শেষ ব্যালেন্স', 'End balance'))}">${esc(m2(x.end))}</td></tr>`).join('') || `<tr><td colspan="6" class="mut">${esc(L('এই বছরে কিছু নেই', 'Nothing in this year'))}</td></tr>`;
  return `<article class="paper">${lh(L('আয়কর তথ্য', 'Income-tax information'))}
    <h2>${esc((settings().fyStartMonth || 7) === 1 ? L('বছর ', 'Year ') : L('কর বর্ষ ', 'Assessment year '))}${esc(label)}${esc(L(' · সুদ ও কর-শুল্কের সারাংশ', ' · interest, tax and duty summary'))}</h2><div class="meta">${period ? esc(L('আয়ের সময়কাল: ', 'Income period: ') + period) + '</div><div class="meta">' : ''}${esc(L('করদাতা: ', 'Taxpayer: '))}<b>${esc(p?.name || '')}</b></div>
    <div class="sumr"><div><small>${esc(L('মোট সুদ (গ্রস)', 'Gross interest'))}</small><b>${esc(m2(T.i))}</b></div><div><small>TDS</small><b>${esc(m2(T.t))}</b></div><div><small>${esc(L('আবগারি শুল্ক', 'Excise duty'))}</small><b>${esc(m2(T.x))}</b></div></div>
    <div class="tw"><table class="stm txs"><thead><tr><th>${esc(L('প্রতিষ্ঠান / হিসাব', 'Institution / account'))}</th><th class="n">${esc(L('গ্রস সুদ', 'Gross interest'))}</th><th class="n">TDS</th><th class="n">${esc(L('আবগারি শুল্ক', 'Excise duty'))}</th><th class="n">${esc(L('নিট সুদ', 'Net interest'))}</th><th class="n">${esc(L('শেষ ব্যালেন্স', 'End balance'))}</th></tr></thead><tbody>${rows}</tbody>
    <tfoot><tr><td>${esc(L('মোট', 'Total'))}</td><td class="n" data-k="${esc(L('গ্রস সুদ', 'Gross interest'))}">${esc(m2(T.i))}</td><td class="n" data-k="${esc('TDS')}">${esc(m2(T.t))}</td><td class="n" data-k="${esc(L('আবগারি শুল্ক', 'Excise duty'))}">${esc(m2(T.x))}</td><td class="n" data-k="${esc(L('নিট সুদ', 'Net interest'))}">${esc(m2(T.net))}</td><td></td></tr></tfoot></table></div></article>`;
}

/** every active account, grouped by institution, with principal and value ON a chosen date (also usable for a past tax-year end) */
/** credit cards are liabilities: listed under the portfolio statement but never counted in wealth or tax figures */
const cardsLiab = asOf => { const cs = live('cards').filter(c => c.status !== 'closed' && c.profileId === profile()?.id); if (!cs.length) return '';
  const rows = cs.map(c => { const tx = (c.tx || []).filter(x => String(x.d) <= asOf), o = tx.reduce((t, x) => t + (Number(x.amt) || 0), 0); return `<tr><td>${esc([c.bank, c.ctype || c.name].filter(Boolean).join(' · '))}${c.last4 ? ' ••' + esc(c.last4) : ''}</td><td class="n">${esc(m2(c.limit))}</td><td class="n">${esc(m2(Math.max(0, o)))}</td></tr>`; }).join('');
  return `<div class="tw" style="margin-top:12px"><table class="stm"><thead><tr><th>${esc(L('ক্রেডিট কার্ড (দেনা · মোট সঞ্চয়ে ধরা হয়নি)', 'Credit cards (liability · not in the total)'))}</th><th class="n">${esc(L('লিমিট', 'Limit'))}</th><th class="n">${esc(L('বকেয়া', 'Owed'))}</th></tr></thead><tbody>${rows}</tbody></table></div>`; };
/* bank / institution loans and money borrowed from people: liabilities, shown apart from the asset total */
const loansLiab = asOf => { const ls = activeRows().filter(x => x.a.type === 'loan'), bs = live('loans').filter(l => l.profileId === profile()?.id && l.dir === 'borrow' && l.status !== 'closed' && l.date <= asOf);
  if (!ls.length && !bs.length) return '';
  const r1 = ls.map(x => `<tr><td>${esc([bankShort(x.a.bank), x.a.nick].filter(Boolean).join(' · ') || L('ঋণ', 'Loan'))}</td><td class="n">${esc(m2(x.a.principal))}</td><td class="n">${esc(m2(x.r.prog?.outstanding ?? 0))}</td></tr>`).join(''),
    r2 = bs.map(l => `<tr><td>${esc(L('ধার: ', 'Borrowed: '))}${esc(l.person)}</td><td class="n">${esc(m2(pGiven(l)))}</td><td class="n">${esc(m2(pBal(l, asOf)))}</td></tr>`).join('');
  return `<div class="tw" style="margin-top:12px"><table class="stm"><thead><tr><th>${esc(L('ঋণ ও ধার (দেনা · মোট সঞ্চয়ে ধরা হয়নি)', 'Loans & borrowings (liability · not in the total)'))}</th><th class="n">${esc(L('নেওয়া', 'Taken'))}</th><th class="n">${esc(L('বাকি', 'Outstanding'))}</th></tr></thead><tbody>${r1}${r2}</tbody></table></div>`; };
const peopleSec = asOf => { const ls = live('loans').filter(l => l.profileId === profile()?.id && l.dir === 'lend' && l.status !== 'closed' && l.date <= asOf); if (!ls.length) return '';
  return `<div class="tw" style="margin-top:12px"><table class="stm"><thead><tr><th>${esc(L('ব্যক্তিকে ধার (পাওনা · আদায় অনিশ্চিত, মোটে ধরা হয়নি)', 'Lent to people (receivable · not in the total)'))}</th><th class="n">${esc(L('দেওয়া', 'Lent'))}</th><th class="n">${esc(L('পাওনা', 'Owed to you'))}</th></tr></thead><tbody>${ls.map(l => `<tr><td>${esc(l.person)}</td><td class="n">${esc(m2(pGiven(l)))}</td><td class="n">${esc(m2(pBal(l, asOf)))}</td></tr>`).join('')}</tbody></table></div>`; };
export function personPaper(l) {
  const td = todayISO(), p = profile(), lend = l.dir === 'lend'; let bal = 0;
  const rows = pEntries(l).map(x => { const st = x.k === 'start', up = st || x.k === 'more'; bal += up ? Math.abs(x.amt) : -Math.abs(x.amt);
    const lab = st ? (lend ? L('ধার দেওয়া', 'Lent') : L('ধার নেওয়া', 'Borrowed')) : x.k === 'more' ? (lend ? L('আরও দিলাম', 'Lent more') : L('আরও নিলাম', 'Borrowed more')) : x.k === 'off' ? L('ছেড়ে দিলাম', 'Written off') : (lend ? L('ফেরত পেলাম', 'Received back') : L('শোধ করলাম', 'Paid back'));
    return `<tr><td class="dt">${esc(sdS(x.d))}</td><td>${esc(lab)}${x.note ? ' · ' + esc(x.note) : ''}</td><td class="n">${up ? esc(t2(Math.abs(x.amt))) : ''}</td><td class="n">${up ? '' : esc(t2(Math.abs(x.amt)))}</td><td class="n">${esc(t2(Math.max(0, bal)))}</td></tr>`; }).join('');
  const g = (k, v) => `<div><span>${esc(k)}</span><b>${v}</b></div>`;
  const it = pInt(l, td);
  return `<article class="paper">${lh(L('ধারের বিবরণী', 'Loan between people statement'))}<h2>${esc(lend ? L('ব্যক্তিকে ধারের বিবরণী', 'Money lent · statement') : L('ব্যক্তির কাছ থেকে ধারের বিবরণী', 'Money borrowed · statement'))}</h2>
    <div class="meta">${esc(L('হিসাবধারী: ', 'Owner: '))}<b>${esc(p?.name || '')}</b> · ${esc(lend ? L('গ্রহীতা: ', 'Borrower: ') : L('ঋণদাতা: ', 'Lender: '))}<b>${esc(l.person)}</b></div>
    <div class="g stmeta">${g(L('মোট দেওয়া', 'Total given'), esc(m2(pGiven(l))))}${g(lend ? L('ফেরত', 'Received back') : L('শোধ', 'Paid back'), esc(m2(pBack(l))))}${pOff(l) ? g(L('ছাড়', 'Written off'), esc(m2(pOff(l)))) : ''}${g(L('এখনো বাকি', 'Outstanding'), esc(m2(pBal(l))))}${Number(l.rate) > 0 ? g(L('সরল সুদ (জমেছে)', 'Simple interest (accrued)'), esc(m2(it))) : ''}${l.due ? g(L('ফেরতের তারিখ', 'Due'), esc(sd(l.due))) : ''}</div>
    <div class="tw"><table class="stm"><thead><tr><th>${esc(L('তারিখ', 'Date'))}</th><th>${esc(L('বিবরণ', 'Details'))}</th><th class="n">${esc(L('দেওয়া/নেওয়া', 'Given'))}</th><th class="n">${esc(L('ফেরত/শোধ', 'Returned'))}</th><th class="n">${esc(L('বাকি', 'Balance'))}</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="note">${esc(L('এটি ব্যক্তিগত রেকর্ড; ব্যাংকিং লেনদেন নয়, কর-বছরের হিসাবেও ধরা হয় না।', 'A personal record, not a bank transaction; not part of the tax-year sheet.'))}</p></article>`;
}
export function allPaper(asOf) {
  const list = activeRows().filter(x => x.a.type !== 'loan' && (x.a.start || '9999') <= asOf), g = new Map();
  for (const x of list) { const k = bankShort(x.a.bank) || '—'; let n; try { n = nowAt(x, asOf); } catch { continue; } (g.get(k) || g.set(k, []).get(k)).push({ x, n }); }
  let gi = 0, gv = 0; const sid = 'ST-' + asOf.replace(/-/g, '') + '-' + (list.length * 7919 + Math.round(list.reduce((s, x) => s + (Number(x.a.principal) || 0), 0)) % 99991).toString(36).toUpperCase();
  const rows = [...g.entries()].map(([k, a]) => { const si = a.reduce((s, y) => s + y.n.invested, 0), sv = a.reduce((s, y) => s + y.n.value, 0); gi += si; gv += sv;
    return `<tr class="gh"><td colspan="3">${esc(k)}</td></tr>` + a.map(({ x, n }) => `<tr><td>${esc(typeName(x.a.type))}${x.a.nick ? ' · ' + esc(x.a.nick) : ''}${x.a.accNo ? ' ••' + esc(String(x.a.accNo).slice(-4)) : ''}</td><td class="n">${esc(m2(n.invested))}</td><td class="n">${esc(m2(n.value))}</td></tr>`).join('') + `<tr class="sub"><td>${esc(L('উপমোট', 'Subtotal'))}</td><td class="n">${esc(m2(si))}</td><td class="n">${esc(m2(sv))}</td></tr>`; }).join('');
  const p = profile();
  return `<article class="paper">${lh(L('সব হিসাবের বিবরণী', 'Portfolio statement'))}<h2>${esc(L('সব হিসাবের বিবরণী', 'Portfolio statement'))}</h2>
    <div class="meta"><div><small>${esc(L('মালিক', 'Owner'))}</small><b>${esc(p?.name || '')}</b></div><div><small>${esc(L('তারিখ পর্যন্ত', 'As of'))}</small><b>${esc(fmtDate(asOf))}</b></div><div><small>${esc(L('বিবরণী আইডি', 'Statement ID'))}</small><b>${esc(sid)}</b></div></div>
    <div class="tw"><table class="stm"><thead><tr><th>${esc(L('হিসাব', 'Account'))}</th><th class="n">${esc(L('আসল', 'Principal'))}</th><th class="n">${esc(L('মূল্য', 'Value'))}</th></tr></thead><tbody>${rows}<tr class="tt"><td>${esc(L('সর্বমোট', 'Grand total'))}</td><td class="n">${esc(m2(gi))}</td><td class="n">${esc(m2(gv))}</td></tr></tbody></table></div>${cardsLiab(asOf)}${loansLiab(asOf)}${peopleSec(asOf)}
    <p class="note">${esc(L('মূল্য = ওই তারিখে অ্যাপের হিসাব অনুযায়ী আনুমানিক। ব্যাংকের চূড়ান্ত অঙ্কই সঠিক।', 'Values are the app’s estimate for that date. The bank’s figure is final.'))}</p></article>`;
}

/** accounts that really paid / credited interest in the financial year (the only ones a tax sheet should list) */
export function taxData(rep) {
  const D = rep.list.map(x => { const d = x.events.filter(e => e.status === 'done'); if (!d.length) return null; const s0 = d.reduce((o, e) => ({ i: o.i + e.interest, t: o.t + e.tax, x: o.x + e.excise }), { i: 0, t: 0, x: 0 }); if (!(s0.i > 0 || s0.t > 0 || s0.x > 0)) return null; const n = nowOf({ a: x.a, r: x.r }); return { a: x.a, ...s0, net: s0.i - s0.t - s0.x, end: x.r.matured || x.a.status === 'closed' ? 0 : n.value }; }).filter(Boolean);
  return { D, T: D.reduce((o, x) => ({ i: o.i + x.i, t: o.t + x.t, x: o.x + x.x, net: o.net + x.net }), { i: 0, t: 0, x: 0, net: 0 }) };
}

/** statement of one credit card: limit, owed, available, EMI plans and every entry with a running balance */
export function cardPaper(c) {
  const today = todayISO(), p = profile(), tx = (c.tx || []).slice().sort((a, b) => String(a.d).localeCompare(String(b.d))); let bal = 0;
  const rows = tx.map(x => { bal += Number(x.amt) || 0; return `<tr><td class="dt">${esc(sdS(x.d))}</td><td>${esc(x.note || (x.amt < 0 ? L('পেমেন্ট', 'Payment') : L('খরচ', 'Spend')))}</td><td class="n">${x.amt > 0 ? esc(t2(x.amt)) : ''}</td><td class="n">${x.amt < 0 ? esc(t2(-x.amt)) : ''}</td><td class="n">${esc(t2(bal))}</td></tr>`; }).join('') || `<tr><td colspan="5" class="mut">${esc(L('এখনো কোনো এন্ট্রি নেই।', 'No entries yet.'))}</td></tr>`;
  const o = outstanding(c), emi = emiOwed(c, today), av = available(c, today), lim = Number(c.limit) || 0;
  const g = (k, v) => `<div><span>${esc(k)}</span><b>${v}</b></div>`;
  return `<article class="paper" style="${brandStyle(c.bank)}">${lh(L('ক্রেডিট কার্ড বিবরণী', 'Credit card statement'), c.bank)}
    <h2>${esc(L('ক্রেডিট কার্ড বিবরণী', 'Credit card statement'))}</h2><div class="meta">${esc(L('কার্ডধারী: ', 'Cardholder: '))}<b>${esc(c.holder || p?.name || '')}</b></div>
    <div class="g stmeta">${g(L('ইস্যুকারী', 'Issuer'), esc(c.bank || ''))}${g(L('কার্ড', 'Card'), esc([c.network, c.ctype || c.name].filter(Boolean).join(' ') + (c.last4 ? ' •••• ' + c.last4 : '')))}${g(L('লিমিট', 'Limit'), esc(m2(lim)))}${g(L('এখন বকেয়া', 'Owed now'), esc(m2(Math.max(0, o))))}${g(L('EMI-তে বাকি আসল', 'EMI principal left'), esc(m2(emi)))}${g(L('ব্যবহারযোগ্য', 'Available'), esc(m2(av)))}${c.guarantor ? g(L('গ্যারান্টর', 'Guarantor'), esc(c.guarantor)) : ''}</div>
    <div class="tw"><table class="stm"><thead><tr><th>${esc(L('তারিখ', 'Date'))}</th><th>${esc(L('বিবরণ', 'Details'))}</th><th class="n">${esc(L('খরচ', 'Spend'))}</th><th class="n">${esc(L('পেমেন্ট', 'Payment'))}</th><th class="n">${esc(L('বকেয়া', 'Owed'))}</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="note">${esc(L('অ্যাপের হিসাব অনুযায়ী আনুমানিক; ব্যাংকের স্টেটমেন্টই চূড়ান্ত। এটি কর-বছরের হিসাবে ধরা হয় না।', 'The app’s estimate; the issuer’s statement is final. Not part of tax-year figures.'))}</p></article>`;
}

/** combined lend / borrow statement: each person with both directions netted off */
export function netPaper(gs) {
  const p = profile(), g = (k, v) => `<div><span>${esc(k)}</span><b>${v}</b></div>`;
  const one = x => `<h3 style="margin:18px 20px 6px">${esc(x.name)}</h3><div class="g stmeta">${g(L('তার কাছে পাওনা', 'Owes you'), esc(m2(x.get)))}${g(L('আপনার দেনা', 'You owe'), esc(m2(x.give)))}${g(L('কাটাকুটির পর', 'After set-off'), esc(x.net === 0 ? L('বাকি নেই', 'Nothing left') : x.net > 0 ? L('আপনি পাবেন ', 'You get ') + m2(x.net) : L('আপনি দেবেন ', 'You pay ') + m2(-x.net)))}</div>
    <div class="tw"><table class="stm"><thead><tr><th>${esc(L('তারিখ', 'Date'))}</th><th>${esc(L('বিবরণ', 'Details'))}</th><th class="n">${esc(L('পাওনা +', 'Get +'))}</th><th class="n">${esc(L('দেনা −', 'Owe −'))}</th><th class="n">${esc(L('নেট', 'Net'))}</th></tr></thead><tbody>${x.lines.map(q => `<tr><td class="dt">${esc(sdS(q.d))}</td><td>${esc(q.t)}${q.note ? ' · ' + esc(q.note) : ''}</td><td class="n">${q.eff >= 0 ? esc(t2(q.eff)) : ''}</td><td class="n">${q.eff < 0 ? esc(t2(-q.eff)) : ''}</td><td class="n">${q.run < 0 ? '−' : ''}${esc(t2(Math.abs(q.run)))}</td></tr>`).join('')}</tbody></table></div>`;
  const get = gs.reduce((q, x) => q + x.get, 0), give = gs.reduce((q, x) => q + x.give, 0);
  return `<article class="paper">${lh(L('ধার/দেনার বিবরণী', 'Lend / borrow statement'))}<h2>${esc(L('ধার/দেনার বিবরণী (কাটাকুটিসহ)', 'Lend / borrow statement (set off)'))}</h2><div class="meta"><span>${esc(L('হিসাবধারী: ', 'Owner: '))}<b>${esc(p?.name || '')}</b></span><span>${esc(L('তারিখ: ', 'As of: '))}${esc(sd(todayISO()))}</span></div>
    <div class="g stmeta">${g(L('মোট পাওনা', 'Total owed to you'), esc(m2(get)))}${g(L('মোট দেনা', 'Total you owe'), esc(m2(give)))}${g(L('নেট', 'Net'), esc((get - give < 0 ? '− ' : '') + m2(Math.abs(get - give))))}</div>${gs.map(one).join('')}
    <p class="note">${esc(L('এটি ব্যক্তিগত রেকর্ড; ব্যাংকিং লেনদেন নয়। একই ব্যক্তির কাছে ধার দেওয়া ও নেওয়া থাকলে নেট হিসাবে কাটাকুটি করা হয়েছে।', 'A personal record, not a bank transaction. Where you both lent to and borrowed from the same person, the amounts are set off.'))}</p></article>`;
}
