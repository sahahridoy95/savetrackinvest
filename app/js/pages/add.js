// Add / edit an account. Step 1: tap a kind. Step 2: a few smart fields (most are pre-filled). Live one-line preview.
import { hintBtn } from '../typehelp.js';
import { bankPickBtn } from '../bankpick.js';
import { logoField } from '../logofield.js';
import { S, put, live, newId, addSugg, suggestions, settings } from '../store.js';
import { importCard } from '../csvimport.js';
import '../pages/cards.js';
import { BOND_VALUE, bondCount } from '../bondcalc.js';
import { nomFields, readNoms, nomList } from '../noms.js';
import { analyze, assignSanchayaRates, solveInstalment } from '../calc.js';
import { TYPES, FREQS, HIDDEN_TYPES } from '../config.js';
import { plan, rulesOf, combinedPeak, eligibility, SCHEME_KEYS } from '../sanchaya.js';
import { BANKS_BD } from '../banks.js';
import { parseLine } from '../oneline.js';
import { L, fmtMoney, fmtDate, fmtNum, typeName } from '../i18n.js';
import { esc, parseNum, todayISO, isISO, normDigits, addDays, addMonths } from '../util.js';
import { $, acts, inputs, changes, submits, icon, fld, toast } from '../ui.js';
import { DEBT_FUND, idSel, GROUPS, typeUI, find, profile, accTitle, LIEN_TYPES, activeRows } from '../data.js';
import { go, rerender } from '../main.js';
import { bankPick, walletOptions } from '../linkpick.js';
import { walletRows } from '../data.js';
import { confirmSheet } from '../ui.js';
import { xFields, xRead } from '../extrafields.js';

let draft = null, step = 1, editing = null;
const NOINT0 = ['mfs', 'current', 'insurance'];   // usually pay no interest: the switch starts off
const TERM0 = { tbill: { d: 182 }, tbond: { y: 5 }, cbond: { y: 3 }, sukuk: { m: 9 }, fdr: { y: 1 }, lumpsum: { y: 1 }, nbfi: { y: 1 }, other: { y: 1 }, mis: { y: 3 }, dps: { y: 5 }, sip: { y: 3 }, pension: { y: 10 }, insurance: { y: 10 }, postal: { y: 5 } };
const FREQ_L = { daily: ['প্রতিদিন', 'Daily'], monthly: ['মাসিক', 'Monthly'], quarterly: ['ত্রৈমাসিক', 'Quarterly'], halfyearly: ['ষান্মাসিক', 'Half-yearly'], yearly: ['বার্ষিক', 'Yearly'], maturity: ['মেয়াদান্তে', 'At maturity'] };
const SCH_L = { '3m': ['৩ মাসভিত্তিক মুনাফা', '3-month profit'], '5y': ['৫ বছর মেয়াদি', '5-year'], pen: ['পেনশনার', 'Pensioner'], fam: ['পরিবার', 'Family'] };

export function enter(name, id) {
  if (name === 'edit') { const x = find(id); if (!x) return; editing = x.a; draft = toDraft(x.a); step = 2; }
  else { editing = null; draft = null; step = 1; try { const q = JSON.parse(localStorage.getItem('sti_draft') || 'null'); if (q?.draft?.type && Date.now() - q.t < 864e5) { draft = q.draft; step = q.step || 2; } } catch { /* no draft */ } }
}
const toDraft = a => ({ lienOn: !!(a.lienIds || []).length, lienIds: a.lienIds || [], type: a.type, bank: a.bank || '', branch: a.branch || '', accType: a.accType || 'single', holder1: a.holder1 || '', holder2: a.holder2 || '', org: a.org || '', nick: a.nick || '', accNo: a.accNo || '', nominee: nomList(a)[0]?.n || '', nominee2: nomList(a)[1]?.n || '', nomPct: nomList(a)[1] ? nomList(a)[0].p : '', noms: a.noms,
  principal: a.principal ?? '', rate: a.rate ?? '', mult: a.mult ?? '', start: a.start || todayISO(), ty: a.term?.y || '', tm: a.term?.m || '', td: a.term?.d || '', dueDay: a.dueDay || '', freq: a.freq || '', payout: !!a.payout, scheme: a.scheme || '', tin: a.tin !== false, payFrom: a.payFrom || '', payTo: a.payTo || '', matPay: a.matPay || 'both', guarantor: a.guarantor || '', collateral: a.collateral || '', bondNos: a.bondNos || '', bo: a.bo || '', broker: a.broker || '', idType: a.idType || '', boWallet: a.boWallet || '', boBank: a.boBank || '', boBankNo: a.boBankNo || '', hasInt: !a.noInt && (Number(a.rate) > 0 || !NOINT0.includes(a.type)), mult0: 1 });

function fresh(type) {
  const T = TYPES[type] || TYPES.other, prev = live('accounts').filter(a => a.profileId === S.profileId).sort((x, y) => (y.u || 0) - (x.u || 0))[0], p = profile(), t0 = TERM0[type] || {};
  return { type, bank: type === 'sanchaya' ? L('বাংলাদেশ সঞ্চয়পত্র', 'National Savings') : type === 'postal' ? L('ডাকঘর', 'Post Office') : (prev?.bank || ''), branch: type === 'sanchaya' || type === 'postal' ? '' : (prev?.branch || ''), accType: prev?.accType || 'single',
    holder1: prev?.holder1 || p?.name || '', holder2: prev?.holder2 || '', org: prev?.org || '', nick: '', accNo: '', nominee: prev ? nomList(prev)[0]?.n || '' : '', nominee2: prev ? nomList(prev)[1]?.n || '' : '', nomPct: prev && nomList(prev)[1] ? nomList(prev)[0].p : '',
    principal: '', rate: '', mult: T.mult || '', start: todayISO(), ty: t0.y || '', tm: t0.m || '', td: t0.d || '', dueDay: '', freq: T.freq, payout: ['mis', 'cbond'].includes(type), scheme: type === 'sanchaya' ? '3m' : '', tin: p?.hasTin !== false, payFrom: prev?.payFrom || '', payTo: prev?.payTo || '', matPay: 'both', hasInt: !NOINT0.includes(type) };
}

/* which fields a kind needs */
const spec = type => {
  const T = TYPES[type] || TYPES.other, k = T.kind;
  return { inst: k === 'inst', multi: k === 'multiple', open: k === 'open', sanch: type === 'sanchaya', bond: type === 'prizebond', rate: k !== 'multiple' && k !== 'bond', term: k !== 'open' && k !== 'bond', payout: k === 'lump' && T.compound !== false && type !== 'postal' && type !== 'tbill', freqPay: ['mis', 'tbond', 'cbond'].includes(type) };
};
/** fixed tenors the government actually issues: the chips offer exactly these */
const TERM_CHIPS = { tbill: [91, 182, 364].map(dd => ({ dd })), tbond: [24, 60, 120, 180, 240].map(m => ({ m })), sukuk: [{ dd: 273 }, { m: 12 }, { m: 24 }] };
const AMT_NOTE = { tbill: ['ন্যূনতম ১,০০,০০০ টাকা, ১ লাখের গুণিতকে। এখানে দিন আপনি যত টাকা দিয়ে কিনেছেন (ছাড়ে কেনা দাম); মেয়াদ শেষে সরকার মুখ-মূল্য ফেরত দেয়', 'Minimum ৳1,00,000, in multiples of ৳1 lakh. Enter what you paid (the discounted price); at maturity the government pays the face value'], tbond: ['ন্যূনতম ১,০০,০০০ টাকা (মুখ-মূল্য), ১ লাখের গুণিতকে; সর্বোচ্চ সীমা নেই', 'Minimum ৳1,00,000 face value, in multiples of ৳1 lakh; no upper limit'], sukuk: ['ইস্যু অনুযায়ী ন্যূনতম ভিন্ন (সাম্প্রতিক ২৭৩ দিনের সুকুকে ১০,০০০ টাকা)', 'Minimum depends on the issue (৳10,000 in the recent 273-day sukuk)'], cbond: ['ইস্যুকারীর নিয়ম অনুযায়ী; বেশিরভাগ ক্ষেত্রে প্রাতিষ্ঠানিক বিনিয়োগকারীদের জন্য', 'As per the issuer; mostly for institutional investors'] };
const lab = (type, s) => (type === 'loan' ? L('ঋণের পরিমাণ (৳)', 'Loan amount (৳)') : s.inst ? L('মাসিক কিস্তি (৳)', 'Monthly instalment (৳)') : s.open ? L('বর্তমান ব্যালেন্স (৳)', 'Current balance (৳)') : L('জমার পরিমাণ (৳)', 'Amount (৳)'));

export function html(id) {
  if (!draft) enter(id ? 'edit' : 'add', id);
  if (editing && !find(editing.id)) { draft = null; return { title: '', body: '' }; }
  const title = editing ? L('হিসাব সম্পাদনা', 'Edit account') : L('নতুন হিসাব', 'New account');
  if (step === 1) {
    const sect = (t, big) => `<div class="sec"><h3${big ? ` class="big-h${big === 2 ? ' liab' : ''}"` : ''}>${esc(t)}</h3></div>`, btn = k => { const [ic, col] = typeUI(k); return `<button class="kind" data-act="pickKind" data-k="${k}"><span class="tic" style="--c:${col}">${icon(ic)}</span>${esc(typeName(k))}</button>`; };
    const grp = sect(L('সম্পদ', 'Assets'), true) + GROUPS.map(g => `${sect(L(g.bn, g.en))}<div class="kinds">${g.types.filter(k => !HIDDEN_TYPES.includes(k)).map(btn).join('')}${g.id === 'bank' ? `<button class="kind" data-act="lendForm" data-dir="lend"><span class="tic" style="--c:#12b886">${icon('user')}</span>${esc(L('ব্যক্তিকে ধার দেওয়া', 'Lent to a person'))}</button>` : ''}</div>`).join('') + sect(L('দায়', 'Liabilities'), 2) + `${sect(L('কার্ড', 'Cards'))}<div class="kinds"><button class="kind" data-act="cardForm"><span class="tic" style="--c:#7048e8">${icon('card')}</span>${esc(L('ক্রেডিট কার্ড', 'Credit card'))}</button></div>${sect(L('ঋণ', 'Loan'))}<div class="kinds"><button class="kind" data-act="pickKind" data-k="loan"><span class="tic" style="--c:#e8590c">${icon('coin')}</span>${esc(L('ব্যাংক ও প্রতিষ্ঠান থেকে', 'From bank & institution'))}</button><button class="kind" data-act="lendForm" data-dir="borrow"><span class="tic" style="--c:#f08c00">${icon('user')}</span>${esc(L('ব্যক্তির কাছ থেকে', 'From a person'))}</button></div>`;
    return { title, body: `<div class="steps"><i class="on"></i><i></i></div><form class="card lineadd" data-submit="addLine"><label for="lineIn"><b>${esc(L('এক লাইনে লিখে শুরু করুন', 'Start with one line'))}</b></label><div class="lrow"><input id="lineIn" name="t" autocomplete="off" placeholder="${esc(L('FDR ইসলামী ব্যাংক ৫ লাখ ১২% ১ বছর', 'FDR Islami Bank 5 lakh 12% 1 year'))}"><button class="btn xs">${esc(L('ফর্ম ভরো', 'Fill form'))}</button></div><small class="mut">${esc(L('ধরন (FDR, DPS, MIS, ঋণ, সঞ্চয়ী, চলতি), ব্যাংক, টাকা, হার, মেয়াদ — যা লিখবেন শুধু সেগুলোই বসবে, বাকিটা ফর্মে ঠিক করবেন।', 'Type (FDR, DPS, MIS, loan, savings, current), bank, amount, rate, term — only what you write is filled; fix the rest in the form.'))}</small></form><h2>${esc(L('কী যোগ করবেন?', 'What are you adding?'))}</h2>${grp}${importCard()}` };
  }
  return { title, body: form(), after: () => { preview(); try { if (!editing) wizard(); } catch (e) { console.error(e); } } };
}
export function startCopy(a) { editing = null; draft = { ...toDraft(a), accNo: '', start: todayISO() }; step = 2; }
acts.pickKind = el => { const k = el.dataset.k; if (k === 'mfund' || k === 'share') { go('funds'); acts.fundKind({ dataset: { k, bo: '' } }); return; } draft = fresh(k); step = 2; rerender(); };
submits.addLine = f => {
  const o = parseLine(f.t.value); if (!o) return toast(L('ধরন বুঝতে পারিনি · FDR, DPS, MIS, ঋণ, সঞ্চয়ী বা চলতি লিখুন', "Couldn't tell the type · write FDR, DPS, MIS, loan, savings or current"));
  draft = fresh(o.type);
  if (o.principal) draft.principal = String(o.principal);
  if (o.rate != null && spec(o.type).rate) draft.rate = String(o.rate);
  if (('ty' in o || 'tm' in o) && spec(o.type).term) { draft.ty = o.ty ?? ''; draft.tm = o.tm ?? ''; draft.td = ''; }
  if (o.bank) { const q = o.bank.toLowerCase(), hit = q.length >= 3 ? BANKS_BD.find(b => b.toLowerCase().includes(q)) : ''; draft.bank = hit || o.bank; }
  step = 2; rerender();
};
acts.changeKind = () => { draft = null; step = 1; try { localStorage.removeItem('sti_draft'); } catch { /* ignore */ } rerender(); };

const MULTS = [1.5, 2, 3];
const multFld = d => { const other = d.multOther || (d.mult !== '' && d.mult != null && !MULTS.includes(Number(d.mult))); return `<div class="fld"><span class="lb">${esc(L('মেয়াদ শেষে কত গুণ?', 'Times at maturity'))}</span><div class="chips">${MULTS.map(m => `<button type="button" class="chip ${!other && Number(d.mult) === m ? 'on' : ''}" data-act="setMult" data-v="${m}">${m}x</button>`).join('')}<button type="button" class="chip ${other ? 'on' : ''}" data-act="setMult" data-v="">${esc(L('অন্য', 'Other'))}</button></div>${other ? `<input name="mult" value="${esc(d.mult)}" inputmode="decimal" placeholder="${esc(L('যেমন ২.৫', 'e.g. 2.5'))}" data-input="addPrev" style="margin-top:8px">` : `<input type="hidden" name="mult" value="${esc(d.mult)}">`}</div>`; };
acts.setMult = el => { read(); const v = el.dataset.v; if (v === '') { draft.multOther = true; draft.mult = MULTS.includes(Number(draft.mult)) ? '' : draft.mult; } else { draft.multOther = false; draft.mult = v; } rerender(); };

const lastBank = t => { const r = activeRows().filter(x => x.a.type === t && x.a.bank).sort((a, b) => (b.a.c || 0) - (a.a.c || 0))[0]; return r ? r.a.bank : ''; };
acts.useBank = el => { read(); draft.bank = el.dataset.v; rerender(); };
const matOf = (start, y, m, dd) => { const n = v => Number(String(v || 0).replace(',', '.')) || 0; if (!start || !(n(y) || n(m) || n(dd))) return ''; const x = new Date(start + 'T00:00:00'); x.setFullYear(x.getFullYear() + n(y)); x.setMonth(x.getMonth() + n(m)); x.setDate(x.getDate() + n(dd)); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
inputs.matFromDate = el => { const f = $('#addForm'); const st = f?.elements.start?.value; if (!st || !el.value || el.value <= st) return; const a = new Date(st + 'T00:00:00'), b = new Date(el.value + 'T00:00:00'); let mo = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(), c = new Date(a.getFullYear(), a.getMonth() + mo, a.getDate()); if (c > b) { mo--; c = new Date(a.getFullYear(), a.getMonth() + mo, a.getDate()); } const dd = Math.round((b - c) / 864e5); f.elements.ty.value = Math.floor(mo / 12) || ''; f.elements.tm.value = mo % 12 || ''; f.elements.td.value = dd || ''; preview(); };
const syncMat = () => { const f = $('#addForm'); if (f?.elements.matd) f.elements.matd.value = matOf(f.elements.start?.value, f.elements.ty?.value, f.elements.tm?.value, f.elements.td?.value); };
function form() {
  const d = draft, s = spec(d.type), [ic, col] = typeUI(d.type), banks = [...new Set([...suggestions('bank'), ...BANKS_BD])], people = suggestions('person');
  const scheme = s.sanch ? `<div class="fld"><span class="lb">${esc(L('কোন সঞ্চয়পত্র?', 'Which certificate?'))}</span><div class="chips">${SCHEME_KEYS.map(k => `<button type="button" class="chip ${d.scheme === k ? 'on' : ''}" data-act="setScheme" data-v="${k}">${esc(L(...SCH_L[k]))}</button>`).join('')}<button type="button" class="chip ${d.scheme === '' ? 'on' : ''}" data-act="setScheme" data-v="">${esc(L('অন্য', 'Other'))}</button></div></div>` : '';
  const custom = !s.sanch || d.scheme === '';
  const canInt = s.rate && d.type !== 'loan' && !s.sanch, intOn = !canInt || d.hasInt !== false;
  const intSw = canInt ? `<label class="set" style="cursor:pointer"><div><b>${esc(L('সুদ / মুনাফা আছে?', 'Pays interest / profit?'))}</b><small>${esc(intOn ? L('হ্যাঁ · সুদ সংক্রান্ত তথ্য নিচে', 'Yes · interest details below') : L('না · সুদের ঘর ও কর দেখাবে না', 'No · interest and tax fields stay hidden'))}</small></div><input type="checkbox" name="hasInt" ${intOn ? 'checked' : ''} data-change="intToggle"></label>` : '';
  const term = `<div class="fld"><span class="lb">${esc(L('মেয়াদ', 'Term'))}</span><div class="trio">${[['ty', L('বছর', 'yr')], ['tm', L('মাস', 'mo')], ['td', L('দিন', 'd')]].map(([n, u]) => `<label><input name="${n}" value="${esc(d[n])}" inputmode="decimal" placeholder="0" data-input="addPrev" autocomplete="off"><span>${u}</span></label>`).join('')}</div><div class="chips" style="margin-top:8px">${(TERM_CHIPS[d.type] || [[3], [6], [12], [24], [36], [60]].map(([m]) => ({ m }))).map(c => c.dd ? `<button type="button" class="chip" data-act="termPick" data-dd="${c.dd}">${esc(fmtNum(c.dd, 0))} ${esc(L('দিন', 'days'))}</button>` : `<button type="button" class="chip" data-act="termPick" data-m="${c.m}">${esc(c.m >= 12 && c.m % 12 === 0 ? fmtNum(c.m / 12, 0) + ' ' + L('বছর', 'yr') : fmtNum(c.m, 0) + ' ' + L('মাস', 'mo'))}</button>`).join('')}</div></div><div class="fld"><span class="lb">${esc(L('অথবা মেয়াদ শেষের তারিখ', 'Or the maturity date'))}</span><input type="date" name="matd" data-input="matFromDate" value="${esc(matOf(d.start, d.ty, d.tm, d.td))}"></div>`;
  return `<div class="steps"><i class="on"></i><i class="on"></i></div>
  <div class="row" style="margin-bottom:14px"><span class="tcard" style="width:auto;display:flex;gap:10px;align-items:center;cursor:default;box-shadow:none;padding:8px 14px 8px 8px"><span class="tic" style="--c:${col};margin:0;width:34px;height:34px">${icon(ic)}</span><b>${esc(typeName(d.type))}</b>${hintBtn(d.type)}</span>${editing ? '' : `<button class="link" data-act="changeKind">${esc(L('বদলান', 'Change'))}</button>`}</div>
  <form id="addForm" data-submit="addSave" autocomplete="off" novalidate>
   <div class="tier"><i class="t1"></i>${esc(L('জরুরি তথ্য', 'Essential'))}</div>
   <section class="card">
    ${!d.bank && !editing && lastBank(d.type) ? `<button type="button" class="chip" data-act="useBank" data-v="${esc(lastBank(d.type))}" style="margin:0 0 8px">${esc(L('আগের বার: ', 'Last time: ') + lastBank(d.type))}</button>` : ''}
    ${fld(s.bond ? L('কোথা থেকে কেনা (ব্যাংক/শাখা)', 'Bought from (bank/branch)') : L('ব্যাংক / প্রতিষ্ঠান', 'Bank / institution'), `<input name="bank" value="${esc(d.bank)}" list="dlBank" required data-input="addPrev" data-change="bankPredict">`)}${bankPickBtn()}${logoField('bank', d.bank)}
    ${s.bond || d.type === 'pf' ? '' : `<div class="fld"><span class="lb">${esc(L('হিসাবের মালিকানা', 'Ownership'))}</span><div class="seg">${(d.type === 'mfs' ? [['single', L('পার্সোনাল (একক)', 'Personal (single)')], ['corporate', L('মার্চেন্ট (কর্পোরেট)', 'Merchant (corporate)')]] : [['single', L('একক', 'Single')], ['joint', L('যৌথ', 'Joint')], ['corporate', L('কর্পোরেট', 'Company')]]).map(([v, t]) => `<button type="button" data-act="setOwn" data-v="${v}" class="${d.accType === v ? 'on' : ''}">${esc(t)}</button>`).join('')}</div><input type="hidden" name="accType" value="${esc(d.accType)}"></div>`}
    <div data-own="single joint" ${s.bond ? 'hidden' : ''}>${fld(L('হিসাবধারীর নাম', 'Account holder'), `<input name="holder1" value="${esc(d.holder1)}" list="dlPerson">`)}</div>
    <div data-own="joint">${fld(L('দ্বিতীয় হিসাবধারী', 'Second holder'), `<input name="holder2" value="${esc(d.holder2)}" list="dlPerson">`)}</div>
    <div data-own="corporate">${fld(L('প্রতিষ্ঠানের নাম', 'Organisation'), `<input name="org" value="${esc(d.org)}">`)}</div>
    ${s.bond || d.type === 'loan' ? '' : nomFields({ noms: d.nominee2 ? [{ n: d.nominee, p: d.nomPct }, { n: d.nominee2, p: 0 }] : d.nominee ? [{ n: d.nominee, p: 100 }] : [] })}
   </section>
   <div class="tier"><i class="t2"></i>${esc(L('হিসাবের জন্য (টাকার অঙ্ক ও সময়)', 'For the calculation (amount & dates)'))}</div>
   <section class="card">
    ${scheme}
    ${s.bond ? '' : fld(lab(d.type, s), `<input name="principal" value="${esc(d.principal)}" inputmode="decimal" required data-input="addPrev" ${editing ? '' : 'autofocus'}>`, AMT_NOTE[d.type] ? L(...AMT_NOTE[d.type]) : undefined)}
    ${d.type === 'dps' ? fld(L('লক্ষ্য মেয়াদপূর্তি অঙ্ক (ঐচ্ছিক)', 'Target maturity amount (optional)'), `<input name="target" value="${esc(d.target || '')}" inputmode="decimal" data-input="tgtCalc" placeholder="${esc(L('যেমন ১০,০০,০০০ · কিস্তি নিজে বের হবে', 'e.g. 10,00,000 · the instalment is worked out'))}">`, L('হার ও মেয়াদ দেওয়া থাকলে কিস্তি বসে যায়। করের আগের অঙ্ক; ব্যাংকের টেবিলের সাথে সামান্য ফারাক হতে পারে।', 'Needs the rate and term. Before tax; may differ slightly from the bank’s table.')) : ''}
    ${s.multi ? multFld(d) : ''}
    ${intSw}
    ${s.rate && custom && intOn ? fld(L('সুদের হার (% বার্ষিক)', 'Interest rate (% a year)') + (d.type === 'mfs' ? L(' · ঐচ্ছিক', ' · optional') : ''), `<input name="rate" value="${esc(d.rate)}" inputmode="decimal" ${d.type === 'mfs' ? '' : 'required'} data-input="addPrev">`) : ''}
    ${s.term && custom ? term : ''}
    ${fld(s.open ? L('ব্যালেন্সের তারিখ', 'Balance date') : s.inst ? L('প্রথম কিস্তির তারিখ', 'First instalment date') : L('শুরুর তারিখ', 'Start date'), `<input name="start" type="date" value="${esc(d.start)}" required data-input="addPrev"><div class="row" style="gap:6px;margin-top:6px"><button type="button" class="btn xs soft" data-act="dayQ" data-v="0">${esc(L('আজ', 'Today'))}</button><button type="button" class="btn xs soft" data-act="dayQ" data-v="-1">${esc(L('গতকাল', 'Yesterday'))}</button><button type="button" class="btn xs soft" data-act="dayQ" data-v="-30">${esc(L('১ মাস আগে', '1 month ago'))}</button></div>`)}
   ${s.bond ? fld(L('বন্ডের সিরিজ ও নম্বর (প্রতি লাইনে একটি)', 'Bond series & number (one per line)'), `<textarea name="bondNos" rows="4" required data-input="addPrev" placeholder="${esc(L('যেমন:\nঘ ০৩৪৫৬৭৮\nচ ১২৩৪৫৬৭', 'e.g.\nA 0345678\nB 1234567'))}">${esc(d.bondNos || '')}</textarea>`, L('প্রতিটি ১০০ টাকা; কারো নামে নয়, নমিনি/সুদ/মেয়াদ নেই', 'Each ৳100; no name, nominee, interest or term')) : ''}
   </section>
   <div class="prev" id="prev"></div>
   ${s.bond ? '' : `<details class="card"><summary><i class="t3"></i> ${esc(L('আরও তথ্য (ঐচ্ছিক)', 'More details (optional)'))}</summary><div style="margin-top:12px">
    ${s.bond ? '' : fld(L('হিসাব নম্বর', 'Account number'), `<input name="accNo" value="${esc(d.accNo)}" inputmode="numeric">`)}
    ${fld(L('শাখা', 'Branch'), `<input name="branch" value="${esc(d.branch)}">`)}
    ${d.type === 'loan' ? fld(L('গ্যারান্টর (ঐচ্ছিক)', 'Guarantor (optional)'), `<input name="guarantor" value="${esc(d.guarantor || '')}" list="dlPerson">`) + fld(L('জামানত / মর্টগেজ (ঐচ্ছিক)', 'Collateral / mortgage (optional)'), `<input name="collateral" value="${esc(d.collateral || '')}" placeholder="${esc(L('যেমন: গাড়ি, ফ্ল্যাট, জমি', 'e.g. car, flat, land'))}">`) + lienBox(d) : ''}
    ${fld(L('নোট / উদ্দেশ্য (ঐচ্ছিক)', 'Note / purpose (optional)'), `<input name="nick" value="${esc(d.nick)}" placeholder="${esc(L('যেমন: ছেলের পড়া', 'e.g. Son’s studies'))}">`)}
    ${s.inst ? fld(L('প্রতি মাসের কিস্তির তারিখ', 'Instalment day of month'), `<input name="dueDay" value="${esc(d.dueDay)}" inputmode="numeric" placeholder="${esc(L('প্রথম কিস্তির দিনই ধরা হবে', 'defaults to the start day'))}">`) : ''}
    ${(!s.sanch || d.scheme === '') && intOn ? fld(s.freqPay ? L('সুদ কত পরপর তোলেন', 'Interest paid') : L('সুদ যোগ হয়', 'Interest added'), `<select name="freq" data-change="freqPick">${FREQS.map(f => `<option value="${f}" ${d.freq === f ? 'selected' : ''}>${esc(L(...FREQ_L[f]))}</option>`).join('')}</select>`) : ''}
    ${s.payout && intOn && (!s.sanch || d.scheme === '') ? `<label class="set" id="payBox" ${(d.freq || 'maturity') === 'maturity' ? 'hidden' : ''} style="cursor:pointer"><div><b>${esc(L('সুদ জমা না রেখে তুলে নিই', 'Withdraw each interest instead of keeping it'))}</b><small>${esc(L('না দিলে সুদ আসলের সাথে যোগ হয়ে বাড়ে', 'Unticked: interest is added to the deposit and grows'))}</small></div><input type="checkbox" name="payout" ${d.payout ? 'checked' : ''} data-input="addPrev"></label>` : ''}
    ${intOn ? `<label class="set" style="cursor:pointer"><div><b>${esc(L('টিআইএন সার্টিফিকেট আছে', 'I have a TIN certificate'))}</b><small>${esc(L('কর ১০% (নেই হলে ১৫%)', 'Tax 10% (15% without)'))}</small></div><input type="checkbox" name="tin" ${d.tin ? 'checked' : ''} data-input="addPrev"></label>` : ''}</div></details>`}
   ${!s.open && !s.bond ? `<details class="card" ${d.payFrom || d.payTo || walletRows().length ? 'open' : ''}><summary>${esc(L('সেভিংস/চলতি হিসাবের সাথে যুক্ত করুন (ঐচ্ছিক)', 'Link a savings/current account (optional)'))}</summary><div style="margin-top:12px">
    ${!walletRows().length ? `<p class="mut sm">${esc(L('আগে একটি সেভিংস বা চলতি হিসাব যোগ করুন · তারপর এখানে তালিকা থেকে বেছে নিতে পারবেন। (হিসাব যোগ ফর্মের ওপরে সেভিংস/চলতি বেছে নিন)', 'Add a savings or current account first · then pick it here from the list.'))}</p>` : ''}
    ${true ? fld(s.inst ? L('কিস্তি কোন হিসাব থেকে কাটে?', 'Instalments paid from') : L('শুরুর টাকা কোন হিসাব থেকে গেছে?', 'Opening amount paid from'), `<select name="payFrom">${walletOptions(d.payFrom)}</select>`) : ''}
    ${fld(L('সুদ/মেয়াদের টাকা কোন হিসাবে আসবে?', 'Interest / maturity goes into'), `<select name="payTo">${walletOptions(d.payTo)}</select>`)}
    ${fld(L('মেয়াদ শেষে কী আসবে?', 'At maturity'), `<select name="matPay">${[['both', L('আসল + সুদ', 'Principal + interest')], ['interest', L('শুধু সুদ', 'Interest only')], ['principal', L('শুধু আসল', 'Principal only')]].map(([v, t]) => `<option value="${v}" ${d.matPay === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`)}</div></details>` : ''}
   ${DEBT_FUND.includes(d.type) ? `<details class="card" open><summary>${esc(d.type === 'cbond' ? L('BO অ্যাকাউন্ট ও ব্রোকার', 'BO account & broker') : L('হোল্ডিং অ্যাকাউন্ট (BPID / BO / SI ID) ও ডিলার', 'Holding account (BPID / BO / SI ID) & dealer'))}</summary><div style="margin-top:12px">${fld(L('ID ধরন', 'ID type'), idSel(d.idType))}${fld(L('ID নম্বর (BO / BP / Client)', 'ID number'), `<input name="bo" inputmode="numeric" value="${esc(d.bo || '')}">`)}${fld(DEBT_FUND.includes(d.type) && d.type !== 'cbond' ? L('ব্যাংক / প্রাইমারি ডিলার, যার মাধ্যমে কিনেছেন', 'Bank / primary dealer you bought through') : L('ব্রোকার / DP', 'Broker / DP'), `<input name="broker" value="${esc(d.broker || '')}">`)}${bankPick(d)}</div></details>` : ''}
   ${xFields(d.type, editing)}
   <p class="err" id="addErr" role="alert"></p>
   <div class="sticky"><button class="btn block" type="submit">${icon('check')} ${esc(editing ? L('সংরক্ষণ', 'Save') : L('হিসাব যোগ করুন', 'Add account'))}</button></div>
   <datalist id="dlBank">${banks.map(b => `<option value="${esc(b)}">`).join('')}</datalist><datalist id="dlPerson">${people.map(b => `<option value="${esc(b)}">`).join('')}</datalist>
  </form>`;
}
function syncOwn() { const v = $('[name=accType]')?.value; document.querySelectorAll('[data-own]').forEach(e => { e.hidden = !e.dataset.own.split(' ').includes(v); }); }
acts.setOwn = el => { $('[name=accType]').value = el.dataset.v; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); syncOwn(); };
/* lien: the bank keeps an FDR / DPS / double-benefit account of yours as security for this loan · you cannot break it until the loan is paid */
const lienBox = d => {
  const cand = activeRows().filter(x => LIEN_TYPES.includes(x.a.type) && x.a.status !== 'closed'), ids = d.lienIds || [];
  return `<label class="set" style="cursor:pointer"><div><b>${esc(L('লিয়েন আছে? (FDR / ডিপিএস জামানত)', 'Lien on a deposit? (FDR / DPS as security)'))}</b><small>${esc(L('ব্যাংক আপনার কোনো FDR/ডিপিএস/দ্বিগুণ-তিনগুণ হিসাব এই ঋণের বিপরীতে আটকে রাখলে হ্যাঁ দিন', 'Choose yes if the bank holds any of your FDR/DPS/term accounts against this loan'))}</small></div><input type="checkbox" name="lienOn" ${d.lienOn ? 'checked' : ''} data-change="intToggle"></label>`
    + (d.lienOn ? (cand.length ? `<div class="card" style="margin:6px 0 10px"><small class="mut">${esc(L('কোন কোন হিসাব লিয়েনে আছে?', 'Which accounts are under lien?'))}</small>${cand.map(x => `<label class="set" style="cursor:pointer"><div><b>${esc(accTitle(x.a))}</b><small>${esc(typeName(x.a.type))} · ${esc(fmtMoney(Math.round(x.a.principal || 0)))}</small></div><input type="checkbox" class="tk" name="lien_${esc(x.a.id)}" ${ids.includes(x.a.id) ? 'checked' : ''}></label>`).join('')}</div>` : `<p class="mut sm">${esc(L('লিয়েন দেওয়ার মতো কোনো FDR/ডিপিএস এখনো নেই।', 'No FDR/DPS account to put under lien yet.'))}</p>`) : '');
};
changes.intToggle = () => { read(); rerender(); };
acts.setScheme = el => { read(); draft.scheme = el.dataset.v; rerender(); };

/* read the form into the draft, build the account record, validate */
function read() {
  const f = $('#addForm'); if (!f) return;
  for (const n of ['bank', 'branch', 'accType', 'holder1', 'holder2', 'org', 'nick', 'accNo', 'nominee', 'nominee2', 'nomPct', 'principal', 'target', 'rate', 'mult', 'start', 'ty', 'tm', 'td', 'dueDay', 'bondNos', 'guarantor', 'collateral', 'freq', 'payFrom', 'payTo', 'matPay', 'bo', 'broker', 'boWallet', 'boBank', 'boBankNo']) if (f.elements[n]) draft[n] = f.elements[n].value;
  if (f.elements.lienOn) { draft.lienOn = f.elements.lienOn.checked; draft.lienIds = [...f.querySelectorAll('input[name^="lien_"]')].filter(i => i.checked).map(i => i.name.slice(5)); }
  if (f.elements.hasInt) draft.hasInt = f.elements.hasInt.checked; if (f.elements.payout) draft.payout = f.elements.payout.checked; if (f.elements.tin) draft.tin = f.elements.tin.checked;
}
function build() {
  read(); const d = draft, s = spec(d.type), errs = [], num = v => parseNum(normDigits(String(v ?? '')));
  const clean = x => String(x || '').trim();
  const acc = { type: d.type, accType: d.accType, bank: clean(d.bank), branch: clean(d.branch), holder1: clean(d.holder1), holder2: d.accType === 'joint' ? clean(d.holder2) : '', org: d.accType === 'corporate' ? clean(d.org) : '', nick: clean(d.nick), accNo: clean(d.accNo), nominee: clean(d.nominee), tin: !!d.tin };
  if (!s.bond && d.type !== 'loan') { const r = readNoms(d.nominee, d.nominee2, d.nomPct); if (r.err) errs.push('nominee'); else { acc.nominee = r.nominee; acc.noms = r.noms; } }
  const P = s.bond ? BOND_VALUE * bondCount({ bondNos: d.bondNos }) : num(d.principal); if (!(P > 0)) errs.push('principal'); acc.principal = P;
  if (!isISO(d.start)) errs.push('start'); acc.start = d.start;
  if (!acc.bank) errs.push('bank');
  const custom = !s.sanch || d.scheme === '';
  const canInt = s.rate && d.type !== 'loan' && !s.sanch, noInt = canInt && d.hasInt === false; acc.noInt = noInt ? true : undefined;
  if (noInt) { acc.rate = 0; acc.payout = undefined; }
  else if (s.rate && custom) { const r = num(d.rate); if (d.type === 'mfs' && d.rate === '') acc.rate = 0; else { if (!Number.isFinite(r) || r < 0 || d.rate === '') errs.push('rate'); acc.rate = r; } }
  if (s.multi) { const m = num(d.mult); if (!(m > 1)) errs.push('mult'); acc.mult = m; acc.rate = 0; }
  if (s.term && custom) { const n0 = v => { const q = num(v); return Number.isFinite(q) ? q : 0; }; acc.term = { y: n0(d.ty), m: n0(d.tm), d: n0(d.td) }; if (acc.term.y + acc.term.m + acc.term.d <= 0) errs.push('term'); }
  if (s.sanch && d.scheme) acc.scheme = d.scheme; else acc.scheme = undefined;
  if (d.freq && custom) acc.freq = d.freq;
  if (s.inst) { const dd = num(d.dueDay); acc.dueDay = dd >= 1 && dd <= 31 ? Math.round(dd) : undefined; }
  if (noInt) acc.payout = undefined; else if (s.payout && custom) acc.payout = d.payout ? true : undefined; else if (s.sanch) acc.payout = undefined;
  if (s.open) acc.balance = P;
  if (d.type === 'loan') { acc.guarantor = clean(d.guarantor) || undefined; acc.collateral = clean(d.collateral) || undefined; acc.nominee = ''; acc.noms = undefined; acc.lienIds = d.lienOn && (d.lienIds || []).length ? d.lienIds : undefined; }
  if (d.type === 'pf') acc.accType = 'single';
  if (d.type === 'mfs' && acc.accType === 'joint') acc.accType = 'single';
  if (s.bond) { acc.bondNos = clean(d.bondNos) || undefined; acc.holder1 = ''; acc.nominee = ''; acc.noms = undefined; acc.tin = false; }
  if (DEBT_FUND.includes(d.type)) Object.assign(acc, { bo: (d.bo || '').trim(), idType: d.idType || 'BO ID', broker: (d.broker || '').trim(), ...(() => { const w = d.boWallet && d.boWallet !== '_x' ? walletRows().find(x => x.a.id === d.boWallet)?.a : null; return w ? { boWallet: w.id, boBank: w.bank || '', boBankNo: w.accNo || '' } : { boWallet: undefined, boBank: d.boWallet === '_x' ? (d.boBank || '').trim() : '', boBankNo: d.boWallet === '_x' ? (d.boBankNo || '').trim() : '' }; })() });
  acc.payFrom = !s.open && d.payFrom ? d.payFrom : undefined; acc.payTo = !s.open && d.payTo ? d.payTo : undefined; acc.matPay = acc.payTo ? (['both', 'interest', 'principal'].includes(d.matPay) ? d.matPay : 'both') : undefined;
  return { acc, errs };
}
function ctxFor(acc) {
  const accs = live('accounts').filter(a => a.profileId === S.profileId && a.id !== editing?.id);
  const a = { id: editing?.id || 'draft', profileId: S.profileId, status: 'active', ...(editing ? { ...editing } : {}), ...acc };
  const all = [...accs, a]; return { a, ctx: { settings: settings(), today: todayISO(), sRates: assignSanchayaRates(all, settings()), sAccs: all }, all };
}
function preview() {
  const box = $('#prev'); if (!box) return; box.style.flexWrap = 'wrap'; syncOwn();
  const { acc, errs } = build();
  if (errs.length) { box.innerHTML = `<span class="mut sm">${icon('sparkle')} ${esc(L('তথ্য দিলেই এখানে মেয়াদ দেখা যাবে', 'Maturity shows here as you fill in'))}</span>`; return; }
  try { const { a, ctx } = ctxFor(acc), r = analyze(a, ctx); box.innerHTML = r.maturity ? `${icon('cal')}<div><small class="mut">${esc(L('মেয়াদ শেষ', 'Matures'))}</small><br><b>${esc(fmtDate(r.maturity))}</b></div><div style="margin-left:auto;text-align:right"><small class="mut">${esc(L('হাতে পাবেন ≈', 'You get ≈'))}</small><br><b>${esc(fmtMoney(Math.round(r.net)))}</b></div>${(r.tax > 0 || r.excise > 0) ? `<small class="mut" style="flex-basis:100%">${esc(L('এর মধ্যে কেটে নেওয়া: ', 'Already deducted: '))}${r.tax > 0 ? esc(L('কর ', 'tax ') + fmtMoney(Math.round(r.tax))) : ''}${r.tax > 0 && r.excise > 0 ? ' · ' : ''}${r.excise > 0 ? esc(L('সরকারি চার্জ ', 'excise ') + fmtMoney(Math.round(r.excise))) : ''}</small>` : ''}` : `<span class="mut sm">${esc(L('সুদ প্রতি মাসে জমা হয়', 'Interest keeps adding up'))}</span>`; if (r.maturity && r.tax != null) box.insertAdjacentHTML('beforeend', `<div class="ptx">${esc(L(`সুদ ≈ ${fmtMoney(Math.round(r.interest))} · কর − ${fmtMoney(Math.round(r.tax))}${r.excise ? ` · সরকারি চার্জ (আবগারি) − ${fmtMoney(Math.round(r.excise))}` : ''}`, `Interest ≈ ${fmtMoney(Math.round(r.interest))} · tax − ${fmtMoney(Math.round(r.tax))}${r.excise ? ` · excise − ${fmtMoney(Math.round(r.excise))}` : ''}`))}</div>`); } catch { box.innerHTML = ''; }
}
inputs.tgtCalc = el => { const f = $('#addForm'); if (!f) return; const v = k => parseNum(normDigits(String(f.elements[k]?.value ?? ''))), t = v('target'), r = v('rate'); const n0 = k => Number.isFinite(v(k)) ? v(k) : 0; const P = solveInstalment(t, r, { y: n0('ty'), m: n0('tm'), d: n0('td') }, f.elements.freq?.value || 'maturity'); if (P > 0 && f.elements.principal) { f.elements.principal.value = String(P); inputs.addPrev(); } };
inputs.addPrev = e => { e?.closest?.('.fld')?.classList.remove('bad'); syncMat(); preview(); if (!editing) try { clearTimeout(saveT); saveT = setTimeout(() => { try { const d = read(); localStorage.setItem('sti_draft', JSON.stringify({ t: Date.now(), step, draft: { ...draft, ...d } })); } catch { /* ignore */ } }, 600); } catch { /* ignore */ } };
let saveT = 0;

submits.addSave = async f => {
  const { acc, errs } = build(), e = $('#addErr');
  const names = { principal: L('টাকার পরিমাণ', 'amount'), rate: L('সুদের হার', 'rate'), term: L('মেয়াদ', 'term'), start: L('তারিখ', 'date'), bank: L('ব্যাংকের নাম', 'bank'), mult: L('গুণ', 'multiple'), nominee: L('নমিনির অংশ (দুজন হলে ১–৯৯%)', 'nominee share (1–99%)') };
  document.querySelectorAll('.fld.bad').forEach(x => x.classList.remove('bad'));
  if (errs.length) {
    errs.forEach(k => $(`[name=${k === 'term' ? 'ty' : k === 'nominee' ? 'nomPct' : k}]`)?.closest('.fld')?.classList.add('bad'));
    e.innerHTML = `${icon('warn')} ${esc(L('এই ঘরগুলো পূরণ করুন: ', 'Please fill: ') + errs.map(k => names[k]).join(', '))}`; const f1 = $(`[name=${errs[0] === 'term' ? 'ty' : errs[0]}]`); f1?.focus(); f1?.closest('.fld')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return;
  }
  if (!editing) { const same = activeRows().find(x => x.a.type === acc.type && (x.a.bank || '') === (acc.bank || '') && Number(x.a.principal) === Number(acc.principal) && (x.a.start || '') === (acc.start || '')); if (same && !(await confirmSheet({ title: L('একই হিসাব আগে থেকেই আছে', 'Looks like a duplicate'), text: L('একই ব্যাংক, ধরন, টাকা ও তারিখের একটি হিসাব আগে থেকেই আছে। তবুও যোগ করবেন?', 'An account with the same bank, type, amount and date already exists. Add anyway?'), ok: L('হ্যাঁ, যোগ করুন', 'Yes, add') }))) return; }
  if (!editing && ((acc.rate > 25) || (acc.principal > 0 && acc.principal < 100))) { if (!(await confirmSheet({ title: L('সংখ্যাটা ঠিক আছে তো?', 'Is this number right?'), text: acc.rate > 25 ? L(`সুদের হার ${acc.rate}% খুব বেশি মনে হচ্ছে।`, `A rate of ${acc.rate}% looks very high.`) : L('টাকার পরিমাণ খুব কম মনে হচ্ছে।', 'The amount looks very small.'), ok: L('হ্যাঁ, ঠিক আছে', 'Yes, it is right') }))) return; }
  if (acc.scheme) {                         // savings-certificate limits, per person
    const { a, all } = ctxFor(acc), p = plan(a, all.filter(x => x.id !== a.id), rulesOf(settings()), settings());
    if (p?.over) { e.textContent = L(`এই সঞ্চয়পত্রে ব্যক্তিপ্রতি সীমা ${fmtMoney(p.limit)}। আরও কিনতে পারবেন ${fmtMoney(Math.max(0, p.room ?? 0))} পর্যন্ত।`, `The limit is ${fmtMoney(p.limit)}. You can still buy up to ${fmtMoney(Math.max(0, p.room ?? 0))}.`); return; }
    if (!editing) {
      const rl = rulesOf(settings()), cp = combinedPeak(a, all.filter(x => x.id !== a.id), rl), warn = [...eligibility(a, profile(), rl)];
      if (cp?.over) warn.push([`এই তিন ধরনের সঞ্চয়পত্র মিলিয়ে একজনের মোট সীমা ${fmtMoney(cp.limit)}। এতে হবে ${fmtMoney(cp.peak)}।`, `These three certificates share one cap of ${fmtMoney(cp.limit)}; this would make ${fmtMoney(cp.peak)}.`]);
      if (warn.length && !(await confirmSheet({ title: L('একটু দেখে নিন', 'Please check'), text: warn.map(w => L(w[0], w[1])).join('\n'), ok: L('তবুও রাখুন', 'Keep anyway') }))) return;
    }
  }
  const base = editing ? { ...editing } : { id: newId(), profileId: S.profileId, status: 'active' };
  let log; if (editing) { const c = {}; for (const k of ['bank', 'branch', 'principal', 'rate', 'start', 'holder1', 'holder2', 'nominee', 'accNo', 'nick', 'taxRate']) { const o = editing[k], n = acc[k]; if (String(o ?? '') !== String(n ?? '') && !((o == null || o === '') && (n == null || n === ''))) c[k] = [o ?? '', n ?? '']; } if (Object.keys(c).length) log = [...(editing.log || []), { t: todayISO(), c }].slice(-20); }
  if (editing && log) { const ch = log[log.length - 1].c, lab = { bank: L('ব্যাংক', 'Bank'), branch: L('শাখা', 'Branch'), principal: L('টাকা', 'Amount'), rate: L('হার', 'Rate'), start: L('তারিখ', 'Date'), holder1: L('হিসাবধারী', 'Holder'), holder2: L('২য় ধারী', '2nd holder'), nominee: L('নমিনি', 'Nominee'), accNo: L('নম্বর', 'Number'), nick: L('ডাকনাম', 'Nickname'), taxRate: L('কর', 'Tax') };
    if (!(await confirmSheet({ title: L('কী বদলাচ্ছে', 'What is changing'), text: Object.entries(ch).map(([k, v]) => `${lab[k] || k}: ${v[0] === '' ? '—' : v[0]} → ${v[1] === '' ? '—' : v[1]}`).join('\n'), ok: L('সংরক্ষণ করুন', 'Save') }))) return; }
  const xr = xRead(f, acc.type), rec = put('accounts', { ...base, ...acc, ...(xr ? { x: xr } : {}), ...(log ? { log } : {}) });
  try { localStorage.removeItem('sti_draft'); } catch { /* ignore */ }
  addSugg('bank', rec.bank); for (const n of [rec.holder1, rec.holder2, rec.nominee]) addSugg('person', n);
  const was = editing; draft = null; editing = null; step = 1;
  toast(was ? L('সংরক্ষিত ✓', 'Saved ✓') : L('হিসাব যোগ হয়েছে ✓', 'Account added ✓')); go('a/' + rec.id, { replace: true });
};

/* ---- predict: pick a bank → fill what you used there before (branch, holders, nominee, wallets, rate, term). Editable; never overwrites what you typed. ---- */
document.addEventListener('input', e => { if (e.target?.dataset?.auto) delete e.target.dataset.auto; });
changes.bankPredict = el => {
  const v = String(el.value || '').trim().toLowerCase(), type = (document.querySelector('[name=type]')?.value) || draft?.type;
  if (!v) return;
  const mine = live('accounts').filter(a => a.profileId === S.profileId && String(a.bank || '').trim().toLowerCase() === v).sort((x, y) => (y.u || 0) - (x.u || 0));
  const a = mine.find(x => x.type === type) || mine[0]; if (!a) return;
  const put_ = (name, val) => { const f = document.querySelector(`[name=${name}]`); if (!f || val === undefined || val === null || val === '') return; if (f.value && !f.dataset.auto) return; f.value = val; f.dataset.auto = '1'; f.classList.add('afill'); };
  ['branch', 'holder1', 'holder2', 'payFrom', 'payTo'].forEach(n => put_(n, a[n])); put_('nominee', nomList(a)[0]?.n); put_('nominee2', nomList(a)[1]?.n); put_('nomPct', nomList(a)[1] ? nomList(a)[0].p : '');
  if (a.type === type) { put_('rate', a.rate); const t = a.term || {}; put_('ty', t.y); put_('tm', t.m); put_('td', t.d); }
  if (a.accType && document.querySelector('[name=accType]') && !document.querySelector('[name=accType]').dataset.auto) { const b = document.querySelector(`[data-act=setOwn][data-v="${a.accType}"]`); if (b) { b.click?.(); } }
  preview();
};

acts.dayQ = el => { const f = document.querySelector('[name=start]'); if (!f) return; const v = Number(el.dataset.v), d = v === -30 ? addMonths(todayISO(), -1) : addDays(todayISO(), v); f.value = d; f.dispatchEvent(new Event('input', { bubbles: true })); preview(); };

changes.freqPick = el => { const b = document.getElementById('payBox'); if (b) { b.hidden = el.value === 'maturity'; if (b.hidden) { const c = b.querySelector('input'); if (c) c.checked = false; } } preview(); };

/* one step at a time: amount & dates first, then the essentials; the save button shows on the last step */
function wizard() {
  const f = document.getElementById('addForm'); if (!f || f.dataset.wz) return; f.dataset.wz = '1';
  const kids = [...f.children], groups = []; let cur = null;
  for (const k of kids) { if (k.classList.contains('tier')) { cur = { els: [k], t2: !!k.querySelector('.t2') }; groups.push(cur); } else if (k.classList.contains('sticky')) { cur = null; } else if (cur) cur.els.push(k); }
  if (groups.length < 2) return;
  groups.sort((a, b) => (b.t2 ? 1 : 0) - (a.t2 ? 1 : 0));
  const sticky = f.querySelector('.sticky'), bar = document.createElement('div'); bar.className = 'wzbar'; f.prepend(bar);
  const nav = document.createElement('div'); nav.className = 'wznav'; f.insertBefore(nav, sticky);
  let i = 0;
  const show = () => {
    groups.forEach((g, k) => g.els.forEach(e => { e.hidden = k !== i; }));
    bar.innerHTML = groups.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('');
    sticky.hidden = i !== groups.length - 1;
    nav.innerHTML = (i > 0 ? `<button type="button" class="btn soft" data-wz="-1">← ${esc(L('আগের', 'Back'))}</button>` : '') + (i < groups.length - 1 ? `<button type="button" class="btn" data-wz="1">${esc(L('পরের ধাপ', 'Next'))} →</button>` : '');
    window.scrollTo({ top: 0 });
  };
  nav.addEventListener('click', e => { const b = e.target.closest('[data-wz]'); if (!b) return; const d = Number(b.dataset.wz);
    if (d > 0) { const bad = [...groups[i].els.flatMap(el => [...el.querySelectorAll('input[required],select[required]')])].find(x => !x.closest('[hidden]') && !x.checkValidity()); if (bad) { bad.reportValidity(); return; } }
    i = Math.max(0, Math.min(groups.length - 1, i + d)); show(); });
  show();
}

acts.termPick = el => { const f = el.closest('form'), dd = Number(el.dataset.dd), m = Number(el.dataset.m); if (!f) return; if (dd) { f.ty.value = ''; f.tm.value = ''; f.td.value = dd; f.ty.dispatchEvent(new Event('input', { bubbles: true })); return; } f.ty.value = m >= 12 && m % 12 === 0 ? m / 12 : ''; f.tm.value = m >= 12 && m % 12 === 0 ? '' : m; f.td.value = ''; f.ty.dispatchEvent(new Event('input', { bubbles: true })); };
