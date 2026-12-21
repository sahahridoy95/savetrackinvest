// One typed line → the fields of a new account: "FDR Islami Bank 5 লাখ 12% 1 বছর". Pure: it only reads the text.
const BN = '০১২৩৪৫৬৭৮৯', D = s => s.replace(/[০-৯]/g, c => String(BN.indexOf(c)));
const TYPE_WORDS = [['fdr', /fdr|fixed|এফডিআর|ফিক্সড/i], ['dps', /dps|ডিপিএস/i], ['mis', /mis|এমআইএস/i], ['loan', /loan|ঋণ|লোন/i], ['savings', /savings?|সঞ্চয়ী/i], ['current', /current|চলতি/i]];
const UNIT = { কোটি: 1e7, crore: 1e7, cr: 1e7, লাখ: 1e5, লক্ষ: 1e5, lakh: 1e5, lac: 1e5, হাজার: 1e3, thousand: 1e3, k: 1e3 };
/** → {type, principal?, rate?, ty?, tm?, bank?} or null when no account type word is found */
export function parseLine(raw) {
  let s = ' ' + D(String(raw || '')).replace(/(\d),(?=\d)/g, '$1') + ' '; if (!s.trim()) return null;
  let type = null;
  for (const [k, re] of TYPE_WORDS) { const m = s.match(new RegExp('(^|[^a-z])(' + re.source + ')(?![a-z])', 'i')); if (m) { type = k; s = s.replace(m[2], ' '); break; } }
  if (!type) return null;
  const out = { type }; let m;
  if ((m = s.match(/(\d+(?:\.\d+)?)\s*(?:%|শতাংশ|percent|pct)/i))) { out.rate = Number(m[1]); s = s.replace(m[0], ' '); }
  let months = 0, hasTerm = false;
  if ((m = s.match(/(\d+(?:\.\d+)?)\s*(?:বছর|বৎসর|years?|yrs?)(?![a-z])/i))) { months += Math.round(Number(m[1]) * 12); hasTerm = true; s = s.replace(m[0], ' '); }
  if ((m = s.match(/(\d+)\s*(?:মাস|months?|mos?)(?![a-z])/i))) { months += Number(m[1]); hasTerm = true; s = s.replace(m[0], ' '); }
  if (hasTerm && months > 0) { if (months >= 12) out.ty = Math.floor(months / 12); if (months % 12) out.tm = months % 12; }
  if ((m = s.match(/(\d+(?:\.\d+)?)\s*(কোটি|crore|cr|লাখ|লক্ষ|lakh|lac|হাজার|thousand|k)?(?![a-z])/i))) { out.principal = Math.round(Number(m[1]) * (UNIT[(m[2] || '').toLowerCase()] || 1)); s = s.replace(m[0], ' '); }
  const bank = s.replace(/৳|টাকা|taka|tk|bdt/gi, ' ').replace(/\d+(?:\.\d+)?/g, ' ').replace(/\s+/g, ' ').trim();
  if (bank.length >= 2 && bank.length <= 60) out.bank = bank;
  return out;
}
