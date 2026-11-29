// Financial record ("আর্থিক তথ্যপত্র"): a letterhead-style paper for anyone the user trusts — what is where, who the nominee is, what to do.
import { L, fmtMoney, fmtDate, fmtNum, typeName } from '../i18n.js';
import { esc, todayISO } from '../util.js';
import { icon, acts, changes, LOGO } from '../ui.js';
import { activeRows, nowOf, profile, holders, bankShort, instOf } from '../data.js';
import { brandOf } from '../brand.js';
import { settings } from '../store.js';
import { rerender } from '../main.js';
import { printDoc } from '../printdoc.js';

let layout = 'together', sel = 'all';
const isFund = a => a.type === 'mfund' || a.type === 'share';
const miss = t => `<span class="miss">${esc(t)}</span>`;
const g = (k, v) => `<div><span>${esc(k)}</span><b>${v}</b></div>`;

function groups(list) {
  const m = new Map();
  list.forEach(x => {
    const a = x.a, f = isFund(a), key = f ? 'bo|' + (a.bo || '-') + '|' + (instOf(a) || '') : 'bk|' + (a.bank || '-') + '|' + (a.branch || '');
    if (!m.has(key)) m.set(key, { key, fund: f, name: f ? (instOf(a) || L('মিউচুয়াল ফান্ড / শেয়ার', 'Mutual funds / shares')) : (bankShort(a.bank) || '—'), branch: f ? (a.bo ? 'BO ' + a.bo : '') : (a.branch || ''), a, rows: [] });
    m.get(key).rows.push(x);
  });
  return [...m.values()].sort((p, q) => p.name.localeCompare(q.name) || p.branch.localeCompare(q.branch));
}
const total = rs => rs.reduce((s, x) => s + nowOf(x).value, 0);

const ent = x => {
  const { a, r } = x, n = nowOf(x);
  if (isFund(a)) return `<div class="ent"><h4>${esc(a.nick || a.bank || '—')}<small>${esc(a.bank && a.nick ? a.bank : '')}</small></h4><div class="g">
    ${g(L('ধরন', 'Kind'), esc(a.type === 'share' ? L('শেয়ার', 'Shares') : L('মিউচুয়াল ফান্ড', 'Mutual fund')))}${g(L('BO নম্বর', 'BO number'), a.bo ? esc(a.bo) : miss(L('লেখা নেই', 'not recorded')))}
    ${g(L('লিংক করা ব্যাংক', 'Linked bank'), esc([a.boBank, a.boBankNo].filter(Boolean).join(' · ') || '—'))}${g(L('হিসাবধারী', 'Holder'), esc(holders(a) || '—'))}
    ${g(L('নমিনি', 'Nominee'), a.nominee ? esc(a.nominee) : miss(L('নমিনি নেই!', 'No nominee!')))}${g(L('আজকের মূল্য', 'Value today'), esc(fmtMoney(Math.round(n.value))))}
    ${g(L('মেয়াদ', 'Maturity'), esc(L('ওপেন-এন্ড — যেকোনো সময় বিক্রি করা যায়', 'Open-ended — can be sold any time')))}</div></div>`;
  return `<div class="ent"><h4>${esc(typeName(a.type))}${a.nick ? ' — ' + esc(a.nick) : ''}</h4><div class="g">
    ${g(L('হিসাব নম্বর', 'Account no.'), a.accNo ? esc(a.accNo) : miss(L('লেখা নেই', 'not recorded')))}${g(L('হিসাবধারী', 'Holder'), esc(holders(a) || '—'))}
    ${g(L('নমিনি', 'Nominee'), a.nominee ? esc(a.nominee) : miss(L('নমিনি নেই!', 'No nominee!')))}${g(L('আজকের অবস্থা', 'Value today'), esc(fmtMoney(Math.round(n.value))))}
    ${g(L('শুরুর তারিখ', 'Started'), esc(fmtDate(r.start)))}${r.maturity ? g(L('মেয়াদ শেষ', 'Matures on'), esc(fmtDate(r.maturity))) : g(L('ধরন', 'Type'), esc(L('চলমান হিসাব', 'Running account')))}
    ${r.maturity ? g(L('মেয়াদ শেষে পাবেন (কর-শুল্কের পর)', 'Payout at maturity (after tax)'), esc(fmtMoney(Math.round(r.net)))) : ''}</div></div>`;
};

const section = (G, i, pb) => {
  const b = brandOf(G.fund ? G.name : (G.a.bank || G.name)), lg = (settings().bankLogos || {})[b.key], col = [b.a, b.b];
  const badge = lg ? `<img src="${lg}" alt="">` : esc(G.fund ? 'BO' : b.mono);
  return `<section class="fsec${pb && i ? ' pb' : ''}" style="--b1:${col[0]};--b2:${col[1]}"><header class="fsh"><span class="ib2">${badge}</span><div><h3>${esc(G.name)}</h3><small>${esc([G.branch, L(`${fmtNum(G.rows.length)}টি হিসাব`, `${fmtNum(G.rows.length)} account(s)`)].filter(Boolean).join(' · '))}</small></div><b class="fst">${esc(fmtMoney(Math.round(total(G.rows))))}</b></header>${G.rows.map(ent).join('')}</section>`;
};

export function html() {
  const list = activeRows(), p = profile(), G = groups(list), one = G.find(x => x.key === sel); if (sel !== 'all' && !one) sel = 'all';
  const shown = sel === 'all' ? G : [one], noNom = list.filter(x => !x.a.nominee).length, tot = total(sel === 'all' ? list : one.rows);
  const ctl = `<div class="noprint">
    ${noNom ? `<div class="todo"><span class="dot" style="--c:var(--bad)">${icon('warn')}</span><div class="tx"><b>${esc(L(`${fmtNum(noNom)}টি হিসাবে নমিনি নেই`, `${fmtNum(noNom)} accounts have no nominee`))}</b><small>${esc(L('হিসাব সম্পাদনা করে যোগ করুন', 'Edit the account to add one'))}</small></div></div>` : ''}
    <div class="card"><div class="set"><b>${esc(L('কোনটি ছাপবেন', 'What to print'))}</b><select data-change="nmSel" style="max-width:62%">${`<option value="all">${esc(L('সব একসাথে', 'Everything'))}</option>` + G.map(x => `<option value="${esc(x.key)}" ${x.key === sel ? 'selected' : ''}>${esc(x.name + (x.branch ? ' — ' + x.branch : ''))}</option>`).join('')}</select></div>
    ${sel === 'all' ? `<div class="set"><b>${esc(L('সাজানো', 'Layout'))}</b><div class="seg" style="min-width:190px"><button data-act="nmLay" data-v="together" class="${layout === 'together' ? 'on' : ''}">${esc(L('একসাথে', 'Together'))}</button><button data-act="nmLay" data-v="split" class="${layout === 'split' ? 'on' : ''}">${esc(L('প্রতিষ্ঠানভেদে পাতা', 'Page each'))}</button></div></div>` : ''}</div>
    <button class="btn block" data-act="printSheet" style="margin:12px 0 16px">${icon('print')} ${esc(L('ছাপুন / PDF করুন', 'Print / save as PDF'))}</button></div>`;
  const toc = sel === 'all' && G.length > 1 ? `<table class="toc"><thead><tr><th>${esc(L('প্রতিষ্ঠান / শাখা', 'Institution / branch'))}</th><th>${esc(L('হিসাব', 'Accts'))}</th><th>${esc(L('আজকের মূল্য', 'Value today'))}</th></tr></thead><tbody>${G.map(x => `<tr><td>${esc(x.name)}${x.branch ? `<small> — ${esc(x.branch)}</small>` : ''}</td><td>${esc(fmtNum(x.rows.length))}</td><td>${esc(fmtMoney(Math.round(total(x.rows))))}</td></tr>`).join('')}</tbody></table>` : '';
  const paper = list.length ? `<article class="paper"><div class="lh"><div class="lhl">${LOGO(40)}<div><b>Save, Track, &amp; Invest</b><small>${esc(L('সঞ্চয় · হিসাব · বিনিয়োগ', 'Save · Track · Invest'))}</small></div></div><div class="lhr"><b>${esc(L('গোপনীয়', 'CONFIDENTIAL'))}</b><small>${esc(fmtDate(todayISO()))}</small></div></div>
    <h2>${esc(L('আর্থিক তথ্যপত্র', 'Financial record'))}</h2><div class="meta">${esc(L('মালিক: ', 'Owner: '))}<b>${esc(p?.name || '')}</b></div>
    <div class="sumr"><div><small>${esc(L('প্রতিষ্ঠান', 'Institutions'))}</small><b>${esc(fmtNum(shown.length))}</b></div><div><small>${esc(L('হিসাব', 'Accounts'))}</small><b>${esc(fmtNum(shown.reduce((s, x) => s + x.rows.length, 0)))}</b></div><div><small>${esc(L('আজকের মোট মূল্য ≈', 'Total today ≈'))}</small><b>${esc(fmtMoney(Math.round(tot)))}</b></div></div>
    ${toc}${shown.map((x, i) => section(x, i, sel === 'all' && layout === 'split')).join('')}<p style="margin:12px 0 0;color:#555;font-size:.85em">${esc(L('অঙ্কগুলো আনুমানিক। এই পাতায় পিন/পাসওয়ার্ড নেই।', 'Figures are estimates. No PINs or passwords are listed.'))}</p></article>` : `<div class="card empty"><div class="ill">${icon('shield')}</div><h3>${esc(L('এখনো কোনো হিসাব নেই', 'No accounts yet'))}</h3></div>`;
  const sum = `<div class="card flat"><div class="set"><span class="mut">${esc(L('প্রতিষ্ঠান', 'Institutions'))}</span><b>${esc(fmtNum(shown.length))}</b></div><div class="set"><span class="mut">${esc(L('হিসাব', 'Accounts'))}</span><b>${esc(fmtNum(shown.reduce((n, x) => n + x.rows.length, 0)))}</b></div><div class="set"><span class="mut">${esc(L('আজকের মোট মূল্য ≈', 'Total today ≈'))}</span><b>${esc(fmtMoney(Math.round(tot)))}</b></div></div>`;
  return { title: L('আর্থিক তথ্যপত্র', 'Financial record'), body: ctl.replace('<button class="btn block" data-act="printSheet"', sum + '<button class="btn block" data-act="printSheet"') + `<div hidden>${paper}</div>` };
}
acts.printSheet = () => { const n = document.querySelector('.paper'); if (n) printDoc(n.outerHTML, L('আর্থিক তথ্যপত্র', 'Financial record')); };
acts.nmLay = el => { layout = el.dataset.v; rerender(); };
changes.nmSel = el => { sel = el.value; rerender(); };
