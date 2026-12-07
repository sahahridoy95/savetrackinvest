// Bangladesh non-working days. Weekly holiday = Friday + Saturday. Fixed-date public/bank holidays are built in;
// moon-dependent ones (Eid, Puja, Purnima...) come from rules.json "holidays" so they can be refreshed with the update button.
import { toDate, addDays } from './util.js';
import { L } from './i18n.js';
export const FIXED = ['02-21', '03-26', '04-14', '05-01', '07-01', '08-05', '12-16', '12-25'];
// 2027 list: Bangladesh Bank SDAD circular letter no. 25 (29 Nov 2026). Moon-dependent days (Shab-e-Barat/Qadr, Eid, Ashura, Buddha Purnima) may move by a day; Chaitra Sankranti (13 Apr) applies only to three hill districts and is not counted.
export const BUILTIN = ["2027-01-24", "2027-02-21", "2027-03-05", "2027-03-07", "2027-03-08", "2027-03-09", "2027-03-10", "2027-03-11", "2027-03-12", "2027-03-26", "2027-04-14", "2027-05-01", "2027-05-15", "2027-05-16", "2027-05-17", "2027-05-18", "2027-05-19", "2027-05-20", "2027-06-16", "2027-07-01", "2027-08-05", "2027-08-15", "2027-08-25", "2027-10-09", "2027-10-10", "2027-11-07", "2027-12-16", "2027-12-25", "2027-12-31"];
let extra = new Set(BUILTIN);
export const setHolidays = list => { extra = new Set([...BUILTIN, ...(list || [])].map(x => (typeof x === 'string' ? x : x.date)).filter(Boolean)); };
export const isOff = iso => { const w = toDate(iso).getUTCDay(); return w === 5 || w === 6 || FIXED.includes(iso.slice(5)) || extra.has(iso); };
/** Next working day on/after iso (a due date that falls on a holiday moves forward). */
export function workDay(iso) { let d = iso; for (let i = 0; i < 15 && isOff(d); i++) d = addDays(d, 1); return d; }


// Why is the bank closed? (names from Bangladesh Bank's 2027 circular and the fixed national days)
const FN = { '02-21': ['শহীদ দিবস ও আন্তর্জাতিক মাতৃভাষা দিবস', 'Language Martyrs’ Day'], '03-26': ['স্বাধীনতা দিবস', 'Independence Day'], '04-14': ['পহেলা বৈশাখ', 'Pohela Boishakh'], '05-01': ['মে দিবস', 'May Day'], '07-01': ['ব্যাংকের বার্ষিক ছুটি', 'Annual bank holiday'], '08-05': ['জুলাই গণ-অভ্যুত্থান দিবস', 'July Mass Uprising Day'], '12-16': ['বিজয় দিবস', 'Victory Day'], '12-25': ['বড়দিন', 'Christmas'], '12-31': ['ব্যাংকের বার্ষিক ছুটি', 'Annual bank holiday'] };
const DN = { '2027-01-24': ['শবে বরাত', 'Shab-e-Barat'], '2027-03-05': ['জুমাতুল বিদা', 'Jumu’atul Wida'], '2027-03-07': ['শবে কদর', 'Shab-e-Qadr'], '2027-03-08': ['ঈদুল ফিতর ছুটি', 'Eid-ul-Fitr break'], '2027-03-09': ['ঈদুল ফিতর ছুটি', 'Eid-ul-Fitr break'], '2027-03-10': ['ঈদুল ফিতর', 'Eid-ul-Fitr'], '2027-03-11': ['ঈদুল ফিতর ছুটি', 'Eid-ul-Fitr break'], '2027-03-12': ['ঈদুল ফিতর ছুটি', 'Eid-ul-Fitr break'], '2027-05-15': ['ঈদুল আযহা ছুটি', 'Eid-ul-Azha break'], '2027-05-16': ['ঈদুল আযহা ছুটি', 'Eid-ul-Azha break'], '2027-05-17': ['ঈদুল আযহা', 'Eid-ul-Azha'], '2027-05-18': ['ঈদুল আযহা ছুটি', 'Eid-ul-Azha break'], '2027-05-19': ['ঈদুল আযহা ছুটি', 'Eid-ul-Azha break'], '2027-05-20': ['বুদ্ধ পূর্ণিমা ও ঈদুল আযহা ছুটি', 'Buddha Purnima / Eid-ul-Azha break'], '2027-06-16': ['আশুরা', 'Ashura'], '2027-08-15': ['ঈদে মিলাদুন্নবী', 'Eid-e-Miladunnabi'], '2027-08-25': ['জন্মাষ্টমী', 'Janmashtami'], '2027-10-09': ['দুর্গাপূজা (নবমী)', 'Durga Puja (Nabami)'], '2027-10-10': ['বিজয়া দশমী', 'Bijoya Dashami'], '2027-11-07': ['জাতীয় বিপ্লব ও সংহতি দিবস', 'National Revolution & Solidarity Day'] };
/** Reason the bank is closed on iso ('' when open). Moon-dependent days can move by a day. */
export function holName(iso) { const n = DN[iso] || FN[iso.slice(5)]; return n ? L(n[0], n[1]) : ''; }
export function offName(iso) {
  const hn = holName(iso); if (hn) return hn;
  const w = toDate(iso).getUTCDay(); if (w === 5 || w === 6) return L('সাপ্তাহিক ছুটি (শুক্র-শনি)', 'Weekly holiday (Fri–Sat)');
  return isOff(iso) ? L('সরকারি / ব্যাংক ছুটি', 'Public / bank holiday') : '';
}
