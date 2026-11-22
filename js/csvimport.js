// Bring many accounts in at once from a CSV file (Excel → Save as CSV). A template can be downloaded first.
import { S, put, newId, addSugg } from './store.js';
import { TYPES } from './config.js';
import { L } from './i18n.js';
import { esc } from './util.js';
import { acts, toast, icon, sheet } from './ui.js';
import { rerender } from './main.js';

const COLS = ['type', 'bank', 'branch', 'holder1', 'nominee', 'accNo', 'principal', 'rate', 'start', 'years', 'months'];
const norm = s => String(s ?? '').trim().replace(/[০-৯]/g, c => '০১২৩৪৫৬৭৮৯'.indexOf(c));
function parse(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; } else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; } else if (c !== '\r') cur += c; }
  if (cur || row.length) { row.push(cur); rows.push(row); } return rows.filter(r => r.some(x => x.trim()));
}
export const importCard = () => `<div class="card" style="margin-top:12px"><b>${esc(L('অনেক হিসাব একসাথে আনুন', 'Import many accounts'))}</b>
  <p class="mut sm" style="margin:4px 0 10px">${esc(L('এক্সেলে হিসাব লিখে CSV হিসেবে সেভ করুন, তারপর এখানে দিন। আগে নমুনা ফাইল নিয়ে দেখতে পারেন।', 'Write accounts in Excel, save as CSV, and add it here. Get the sample file first.'))}</p>
  <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn soft" data-act="csvSample">${icon('download')} ${esc(L('নমুনা ফাইল', 'Sample file'))}</button><label class="btn" style="cursor:pointer">${icon('upload')} ${esc(L('CSV দিন', 'Choose CSV'))}<input type="file" accept=".csv,text/csv" hidden data-change="csvPick"></label></div></div>`;
acts.csvSample = () => {
  const t = [COLS.join(','), 'fdr,Sonali Bank,Narayanganj,Hridoy Saha,Nominee Name,1234567890,500000,9.5,2026-01-15,1,0', 'dps,BRAC Bank,,Hridoy Saha,,,5000,9,2026-03-01,5,0'].join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + t], { type: 'text/csv' })); a.download = 'accounts-sample.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
};
import { changes } from './ui.js';
changes.csvPick = async el => {
  const f = el.files?.[0]; if (!f) return; const rows = parse((await f.text()).replace(/^﻿/, '')); el.value = '';
  if (rows.length < 2) return toast(L('ফাইলে হিসাব পাওয়া যায়নি', 'No accounts found in the file'));
  const head = rows[0].map(h => h.trim().toLowerCase()), ix = c => head.indexOf(c); let ok = 0; const bad = [];
  rows.slice(1).forEach((r, i) => {
    const g = c => norm(r[ix(c)]), type = g('type').toLowerCase(), principal = parseFloat(g('principal').replace(/,/g, '')), start = g('start');
    if (!TYPES[type] || !(principal > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(start)) return bad.push(i + 2);
    const rate = parseFloat(g('rate')) || 0, y = parseInt(g('years')) || 0, m = parseInt(g('months')) || 0;
    const a = put('accounts', { id: newId(), profileId: S.profileId, accType: 'single', status: 'active', tin: true, type, bank: g('bank'), branch: g('branch') || undefined, holder1: g('holder1'), nominee: g('nominee') || undefined, accNo: g('accNo') || undefined, principal, rate, start, freq: TYPES[type].freq, term: (y || m) ? { y, m, d: 0 } : undefined });
    addSugg('bank', a.bank); for (const n of [a.holder1, a.nominee]) addSugg('person', n); ok++;
  });
  toast(L(`${ok}টি হিসাব এসেছে${bad.length ? `, ${bad.length}টি বাদ (লাইন ${bad.slice(0, 6).join(', ')})` : ''}`, `${ok} added${bad.length ? `, ${bad.length} skipped (rows ${bad.slice(0, 6).join(', ')})` : ''}`)); rerender();
};
