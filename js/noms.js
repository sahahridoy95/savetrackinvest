// Nominees / guarantors: one or two people with a % share (a single one always holds 100%). `nominee` keeps a readable text so every page that shows it still works.
import { L } from './i18n.js';
import { esc, normDigits, parseNum } from './util.js';
import { fld } from './ui.js';

export const nomList = a => a?.noms?.length ? a.noms : (a?.nominee ? [{ n: a.nominee, p: 100 }] : []);
export const nomText = list => list.map(x => list.length > 1 ? `${x.n} (${x.p}%)` : x.n).join(', ');
const pctOf = v => { const n = parseNum(normDigits(String(v ?? ''))); return Number.isFinite(n) ? n : NaN; };

/* form pieces: name 1 + share, name 2 (share = the rest) */
export const nomFields = (a, label = L('নমিনি', 'Nominee')) => { const l = nomList(a), n1 = l[0], n2 = l[1];
  return `${fld(label + L(' ১', ' 1'), `<input name="nominee" value="${esc(n1?.n || '')}" list="dlPerson">`, L('পরিবারের কেউ আপনার অবর্তমানে যেন সহজে জানতে পারে', 'So your family can find it easily'))}
  ${fld(L('নমিনি ২ (ঐচ্ছিক)', 'Second nominee (optional)'), `<input name="nominee2" value="${esc(n2?.n || '')}" list="dlPerson">`)}
  ${fld(L('প্রথম জনের অংশ % (বাকিটা দ্বিতীয় জনের)', 'First one’s share % (rest goes to the second)'), `<input name="nomPct" inputmode="decimal" value="${esc(n2 ? n1.p : '')}" placeholder="${esc(L('দুজন হলে লিখুন, যেমন ৬০', 'If two, e.g. 60'))}">`)}`; };

/* read the three fields → { noms, nominee, err } */
export function readNoms(n1, n2, pct) {
  n1 = String(n1 || '').trim(); n2 = String(n2 || '').trim();
  if (!n1 && n2) { n1 = n2; n2 = ''; }
  if (!n1) return { noms: [], nominee: '' };
  if (!n2) return { noms: [{ n: n1, p: 100 }], nominee: n1 };
  const p = pctOf(pct);
  if (!(p > 0 && p < 100)) return { err: L('দুজন নমিনি হলে প্রথম জনের অংশ ১–৯৯% এর মধ্যে লিখুন', 'With two nominees, give the first one’s share between 1 and 99%') };
  const noms = [{ n: n1, p }, { n: n2, p: Math.round((100 - p) * 100) / 100 }];
  return { noms, nominee: nomText(noms) };
}
