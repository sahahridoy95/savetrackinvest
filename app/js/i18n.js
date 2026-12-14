// Language + number/date formatting. Digits follow the language (বাংলা ১২৩ / English 123); currency is always ৳.
let lang = 'bn';
export const getLang = () => lang;
export function setLang(l) { lang = l === 'en' ? 'en' : 'bn'; if (typeof document !== 'undefined') document.documentElement.lang = lang; }
/** L('বাংলা', 'English') — pick the text for the current language. */
export const L = (bn, en) => (lang === 'bn' ? bn : en);
const loc = () => (lang === 'bn' ? 'bn-BD' : 'en-IN');           // both use lakh/crore grouping
export const fmtNum = (n, max = 2) => new Intl.NumberFormat(loc(), { maximumFractionDigits: max }).format(Number(n) || 0);
let hide = true;   // app always opens with amounts hidden; the eye button reveals
export const setHide = v => { hide = !!v; };
export const isHidden = () => hide;
const money2 = n => { const x = Math.round(Math.abs(Number(n) || 0) * 100) / 100; return new Intl.NumberFormat(loc(), { minimumFractionDigits: Number.isInteger(x) ? 0 : 2, maximumFractionDigits: 2 }).format(x); };
export const fmtMoney = n => (hide ? '৳ ••••' : ((n < 0) ? '−' : '') + '৳' + money2(n));
/** Short lakh/crore label: 23,78,212 -> "২৩.৮ লাখ" / "23.8 lakh". */
export function fmtShort(n) {
  const v = Math.abs(Number(n) || 0), sg = n < 0 ? '−' : '', bn = lang === 'bn';
  if (hide) return '৳ ••••';
  if (v >= 1e7) return sg + '৳' + fmtNum(v / 1e7, 2) + (bn ? ' কোটি' : ' crore');
  if (v >= 1e5) return sg + '৳' + fmtNum(v / 1e5, 2) + (bn ? ' লাখ' : ' lakh');
  if (v >= 1e3) return sg + '৳' + fmtNum(v / 1e3, 1) + (bn ? ' হাজার' : ' thousand');
  return sg + '৳' + fmtNum(v, 0);
}
export const localDigits = s => (lang === 'bn' ? String(s).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]) : String(s));
export const fmtPct = n => fmtNum(n, 2) + '%';
export function fmtDate(iso) {
  if (!iso) return '—';
  return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso + 'T00:00:00Z'));
}
export function fmtTerm(term = {}) {
  const p = [];
  if (+term.y) p.push(fmtNum(term.y) + L(' বছর', ' yr'));
  if (+term.m) p.push(fmtNum(term.m) + L(' মাস', ' mo'));
  if (+term.d) p.push(fmtNum(term.d) + L(' দিন', ' d'));
  return p.join(' ') || '—';
}

/* ---- account kinds offered in the app (loans / shares / funds are not shown for now; their saved data is kept) ---- */
const TN = {
  fdr: ['এফডিআর', 'FDR'], dps: ['ডিপিএস', 'DPS'], sip: ['ব্যাংক এসআইপি', 'Bank SIP'], mis: ['মাসিক আয় (MIS)', 'Monthly income (MIS)'],
  lumpsum: ['লাম্প সাম', 'Lump sum'], double: ['টার্ম বেনিফিট স্কিম', 'Term benefit scheme'], triple: ['ট্রিপল বেনিফিট', 'Triple benefit'],
  sanchaya: ['সঞ্চয়পত্র', 'Savings certificate'], postal: ['ডাকঘর সঞ্চয়', 'Post office savings'], savings: ['সঞ্চয়ী হিসাব', 'Savings account'],
  current: ['চলতি হিসাব', 'Current account'], pension: ['পেনশন স্কিম', 'Pension scheme'], insurance: ['বীমা', 'Insurance'],
  nbfi: ['নন-ব্যাংক জমা', 'Non-bank deposit'], tbill: ['ট্রেজারি বিল/বন্ড', 'Treasury bill/bond'], tbond: ['ট্রেজারি বন্ড (BGTB)', 'Treasury bond (BGTB)'], sukuk: ['সুকুক (ইসলামি বন্ড)', 'Sukuk (Islamic bond)'], cbond: ['কর্পোরেট বন্ড / ডিবেঞ্চার', 'Corporate bond / debenture'], prizebond: ['প্রাইজ বন্ড', 'Prize bond'], other: ['অন্যান্য', 'Other'],
  loan: ['ঋণ', 'Loan'], mfs: ['মোবাইল ব্যাংকিং (MFS)', 'Mobile banking (MFS)'], pf: ['প্রভিডেন্ট ফান্ড', 'Provident fund'], mfund: ['মিউচুয়াল ফান্ড', 'Mutual fund'], share: ['শেয়ার', 'Shares'],
};
export const typeName = k => (TN[k] ? TN[k][lang === 'bn' ? 0 : 1] : k);

/** Bangladesh (revised) Bengali calendar date for a Gregorian ISO date: 31-day months to Ashwin, then 30 (Falgun 29/30) */
const BN_MON = [['বৈশাখ', 'Boishakh'], ['জ্যৈষ্ঠ', 'Joishtho'], ['আষাঢ়', 'Asharh'], ['শ্রাবণ', 'Srabon'], ['ভাদ্র', 'Bhadro'], ['আশ্বিন', 'Ashwin'], ['কার্তিক', 'Kartik'], ['অগ্রহায়ণ', 'Agrahayan'], ['পৌষ', 'Poush'], ['মাঘ', 'Magh'], ['ফাল্গুন', 'Falgun'], ['চৈত্র', 'Choitro']];
export function bnDate(iso) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ''); if (!m) return '';
  const y = +m[1], t = Date.UTC(y, +m[2] - 1, +m[3]); let ny = Date.UTC(y, 3, 14), by = y - 593; if (t < ny) { ny = Date.UTC(y - 1, 3, 14); by = y - 594; }
  const gy = new Date(ny).getUTCFullYear() + 1, leap = (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0;
  const lens = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, leap ? 30 : 29, 30]; let d = Math.round((t - ny) / 864e5), k = 0;
  while (k < 11 && d >= lens[k]) { d -= lens[k]; k++; }
  const dig = x => String(x).replace(/\d/g, c => '০১২৩৪৫৬৭৮৯'[c]);
  return `${dig(d + 1)} ${BN_MON[k][0]} ${dig(by)}`;
}
