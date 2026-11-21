// Pick an existing savings/current account instead of typing a bank by hand.
import { L } from './i18n.js';
import { esc } from './util.js';
import { walletRows, accTitle, rows } from './data.js';
import { fld, changes, acts, icon } from './ui.js';
import { go } from './main.js';

const tail = a => (a.accNo ? ' ···' + String(a.accNo).replace(/\D/g, '').slice(-4) : '');
export const walletLabel = a => accTitle(a) + tail(a);
export const walletOptions = (sel, empty = '—') => `<option value="">${esc(empty)}</option>${walletRows().map(w => `<option value="${esc(w.a.id)}" ${sel === w.a.id ? 'selected' : ''}>${esc(walletLabel(w.a))}</option>`).join('')}`;

/** BO → bank: a drop-down of the user's own savings/current accounts, with a "type it" escape. */
export function bankPick(g) {
  const ws = walletRows(), has = ws.some(w => w.a.id === g.boWallet), manual = !has && (g.boBank || g.boBankNo);
  return `<div class="fld"><span class="lb">${esc(L('লিংক করা ব্যাংক হিসাব', 'Linked bank account'))}</span><select name="boWallet" data-change="boPick"><option value="">${esc(L('— এখনো দেওয়া হয়নি —', '— not set —'))}</option>${ws.map(w => `<option value="${esc(w.a.id)}" ${has && g.boWallet === w.a.id ? 'selected' : ''}>${esc(walletLabel(w.a))}</option>`).join('')}<option value="_x" ${manual ? 'selected' : ''}>${esc(L('অন্য ব্যাংক — নিজে লিখব', 'Other bank — I will type'))}</option></select>${ws.length ? '' : `<small class="mut">${esc(L('আগে একটি সেভিংস/চলতি হিসাব যোগ করলে এখানে বেছে নিতে পারবেন।', 'Add a savings/current account first to pick it here.'))}</small>`}</div>
  <div class="row2" data-bo-manual ${manual ? '' : 'hidden'}>${fld(L('ব্যাংকের নাম', 'Bank'), `<input name="boBank" value="${esc(g.boBank || '')}">`)}${fld(L('হিসাব নং', 'Account no.'), `<input name="boBankNo" inputmode="numeric" value="${esc(g.boBankNo || '')}">`)}</div>`;
}
changes.boPick = el => { const m = el.closest('form')?.querySelector('[data-bo-manual]'); if (m) m.hidden = el.value !== '_x'; };
/** Read the choice back: { boWallet, boBank, boBankNo } */
export function readBank(f, normDigits) {
  const v = f.boWallet?.value || '';
  if (v && v !== '_x') { const w = rows().find(x => x.a.id === v)?.a; if (w) return { boWallet: v, boBank: w.bank || '', boBankNo: w.accNo || '' }; }
  if (v === '_x') return { boWallet: undefined, boBank: (f.boBank?.value || '').trim(), boBankNo: normDigits(f.boBankNo?.value || '').trim() };
  return { boWallet: undefined, boBank: '', boBankNo: '' };
}
acts.addWallet = () => { go('add'); };
