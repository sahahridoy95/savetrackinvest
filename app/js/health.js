// "Data check": plain-language list of things in the accounts that look wrong or incomplete. Pure and read-only: it only reads rows ({a, r}) and never changes a calculation.
const DEP = ['fdr', 'double', 'triple', 'dps', 'mis', 'sanchaya'], NEEDS_RATE = ['fdr', 'dps', 'mis'];
const num = v => Number(v) || 0;

/** [{id, level:'bad'|'warn', bn, en}] for active (not closed) rows */
export function dataIssues(list) {
  const out = [], ids = new Map(list.map(x => [x.a.id, x.a])), seen = new Map();
  const add = (a, level, bn, en) => out.push({ id: a.id, level, bn, en });
  for (const { a, r } of list) {
    if (DEP.includes(a.type)) {
      if (!(num(r?.principal) > 0)) add(a, 'bad', 'জমার অঙ্ক শূন্য বা খালি', 'Deposit amount is empty or zero');
      if (r?.maturity && a.start && r.maturity <= a.start) add(a, 'bad', 'মেয়াদ শেষের তারিখ শুরুর আগে বা একই দিনে', 'Maturity date is not after the start date');
    }
    if (NEEDS_RATE.includes(a.type) && !(num(a.rate) > 0) && !(a.slabs || []).length) add(a, 'warn', 'সুদের হার দেওয়া নেই · সুদ ০ ধরা হচ্ছে', 'No interest rate · interest counts as 0');
    for (const k of ['payTo', 'payFrom']) if (a[k] && !ids.has(a[k])) add(a, 'warn', k === 'payTo' ? 'যে হিসাবে টাকা জমা হওয়ার কথা সেটি আর চালু নেই' : 'যে হিসাব থেকে টাকা কাটার কথা সেটি আর চালু নেই', k === 'payTo' ? 'The account it pays into no longer exists or is closed' : 'The account it is paid from no longer exists or is closed');
    for (const id of a.lienIds || []) if (!ids.has(id)) { add(a, 'warn', 'জামানত দেওয়া একটি হিসাব আর চালু নেই', 'A pledged account no longer exists or is closed'); break; }
    if (['savings', 'current', 'mfs'].includes(a.type) && num(a.balance ?? a.principal) < 0) add(a, 'warn', 'ব্যালেন্স ঋণাত্মক (মাইনাস)', 'Balance is negative');
    if (DEP.includes(a.type) && num(a.principal) > 0 && a.start) { const k = [a.bank || '', a.type, num(a.principal), a.start].join('|'); if (seen.has(k)) add(a, 'warn', 'একই ব্যাংক, ধরন, টাকা ও তারিখের আরেকটি হিসাব আছে (ডুপ্লিকেট?)', 'Another account has the same bank, type, amount and date (duplicate?)'); else seen.set(k, a.id); }
  }
  return out;
}
