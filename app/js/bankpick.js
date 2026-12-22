/* Bank / institution picker: a searchable sheet with logos (or coloured initials), instead of a bare drop-down list */
import { L } from './i18n.js';
import { esc } from './util.js';
import { acts, inputs, sheet, closeSheet, icon } from './ui.js';
import { suggestions } from './store.js';
import { BANKS_BD } from './banks.js';
import { logoOfName } from './logofield.js';
import { brandOf } from './brand.js';
import { itile } from './uiparts.js';

let all = [];
const rowHtml = n => { const lg = logoOfName(n); return `<button type="button" class="bprow" data-act="bankSet" data-n="${esc(n)}">${lg ? `<span class="itl pimg"><img src="${lg}" alt=""></span>` : itile(n, brandOf(n).a)}<span>${esc(n)}</span></button>`; };
export const bankPickBtn = () => `<button type="button" class="btn soft xs bpbtn" data-act="bankPick">${icon('bank')} ${esc(L('তালিকা থেকে বাছুন', 'Pick from list'))}</button>`;
acts.bankPick = () => {
  const mine = suggestions('bank'); all = [...new Set([...mine, ...BANKS_BD])];
  sheet(`<h3>${esc(L('ব্যাংক / প্রতিষ্ঠান', 'Bank / institution'))}</h3><input class="bpq" data-input="bankQ" placeholder="${esc(L('নাম খুঁজুন…', 'Search…'))}" autocomplete="off"><div class="bplist" id="bplist">${all.map(rowHtml).join('')}</div>`);
};
inputs.bankQ = el => { const q = el.value.trim().toLowerCase(), l = document.getElementById('bplist'); if (!l) return; const xs = all.filter(n => n.toLowerCase().includes(q)); l.innerHTML = xs.length ? xs.map(rowHtml).join('') : `<p class="mut" style="text-align:center;padding:14px">${esc(L('পাওয়া যায়নি · উপরের ঘরে নিজে লিখুন', 'Not found · type it in the box'))}</p>`; };
acts.bankSet = el => { const i = document.querySelector('main input[name=bank]'); closeSheet(); if (!i) return; i.value = el.dataset.n; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); };
