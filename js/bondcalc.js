// Bangladesh ৳100 prize bonds: bought in no one's name, any quantity, each with a series and a 7-digit number. No interest, no term, no nominee.
// A draw every three months (31 Jan, 30 Apr, 31 Jul, 31 Oct). Every series is drawn with the same numbers. A bond bought at least 60 days before the draw takes part;
// a winning bond leaves later draws. Tax (25 %) is cut from the prize; the prize must be collected within 2 years of the draw. The bond itself stays worth ৳100 always.
import { normDigits, isISO } from './util.js';

export const BOND_VALUE = 100;
export const PRIZES = [[1, 600000], [2, 325000], [3, 100000], [4, 50000], [5, 10000]];     // class → prize money
export const DRAW_MD = ['01-31', '04-30', '07-31', '10-31'];
const add = (iso, d) => { const t = new Date(iso + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + d); return t.toISOString().slice(0, 10); };

/** "ঘ ০৩৪৫৬৭৮, চ 1234567" or one per line → [{ser, no}] (the number is always 7 digits, padded with zeros) */
export function parseBonds(text) {
  const out = []; if (!text) return out;
  for (const part of normDigits(String(text)).split(/[\n,;]+/)) {
    const m = part.match(/(\D*?)\s*(\d{1,7})\s*$/); if (!m) continue;
    const ser = m[1].replace(/[\s\-–:.]+/g, '').trim(); out.push({ ser, no: m[2].padStart(7, '0') });
  }
  return out;
}
export const bondCount = a => parseBonds(a.bondNos).length;
/** the next draw date strictly after `today`, and the latest one on or before it */
export function drawDates(today) {
  const y = Number(today.slice(0, 4)), all = []; for (let k = y - 1; k <= y + 1; k++) for (const md of DRAW_MD) all.push(`${k}-${md}`);
  return { next: all.find(d => d > today), last: [...all].reverse().find(d => d <= today) };
}
/** the draw has a result stored, matched by date */
export const drawFor = (draws, date) => (draws || []).find(d => d.date === date);

/** read a pasted result (Bangla or English digits): numbers after each "১ম…৫ম পুরস্কার" heading, 7 digits each */
export function parseResult(text) {
  const t = normDigits(String(text || '')), marks = []; const re = /([1-5])\s*(?:(?:ম|য়|র্থ)\s*(?:পুরস্কার)?|(?:st|nd|rd|th)\s*prize)/gi; let m;
  while ((m = re.exec(t))) marks.push({ c: Number(m[1]), st: m.index, at: m.index + m[0].length });
  const win = {}; marks.forEach((k, i) => { const seg = t.slice(k.at, i + 1 < marks.length ? marks[i + 1].st : t.length); (win[k.c] = win[k.c] || []).push(...(seg.match(/(?<![\d,])\d{7}(?![\d,])/g) || [])); });
  for (const c of Object.keys(win)) win[c] = [...new Set(win[c])];
  return win;
}

/** prizes this account's bonds have won in the stored draws (idempotent: same draw + number is never added twice) */
export function newPrizes(acc, draws, taxPct = 25) {
  if (!isISO(acc.start)) return [];
  const have = new Set((acc.prizes || []).map(q => q.key).filter(Boolean)), won = new Set((acc.prizes || []).map(q => q.no && q.no.replace(/\D/g, '')).filter(Boolean)), out = [];
  const bonds = parseBonds(acc.bondNos);
  for (const dr of [...(draws || [])].sort((a, b) => a.date.localeCompare(b.date))) {
    if (add(acc.start, 60) > dr.date) continue;                               // bought less than 60 days before this draw
    for (const b of bonds) { if (won.has(b.no)) continue;
      for (const [c, amt] of PRIZES) if ((dr.win?.[c] || []).includes(b.no)) { const key = dr.date + ':' + b.no; if (have.has(key)) continue; won.add(b.no); out.push({ d: dr.date, no: (b.ser ? b.ser + ' ' : '') + b.no, key, cls: c, amt, tax: Math.round(amt * taxPct) / 100, excise: 0, auto: true, got: false, by: add(dr.date, 730) }); }
    }
  }
  return out;
}
