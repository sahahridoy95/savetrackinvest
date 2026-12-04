// Bangladesh non-working days. Weekly holiday = Friday + Saturday. Fixed-date public/bank holidays are built in;
// moon-dependent ones (Eid, Puja, Purnima...) come from rules.json "holidays" so they can be refreshed with the update button.
import { toDate, addDays } from './util.js';
export const FIXED = ['02-21', '03-26', '04-14', '05-01', '07-01', '08-05', '12-16', '12-25'];
// 2027 list: Bangladesh Bank SDAD circular letter no. 25 (29 Nov 2026). Moon-dependent days (Shab-e-Barat/Qadr, Eid, Ashura, Buddha Purnima) may move by a day; Chaitra Sankranti (13 Apr) applies only to three hill districts and is not counted.
export const BUILTIN = ["2027-01-24", "2027-02-21", "2027-03-05", "2027-03-07", "2027-03-08", "2027-03-09", "2027-03-10", "2027-03-11", "2027-03-12", "2027-03-26", "2027-04-14", "2027-05-01", "2027-05-15", "2027-05-16", "2027-05-17", "2027-05-18", "2027-05-19", "2027-05-20", "2027-06-16", "2027-07-01", "2027-08-05", "2027-08-15", "2027-08-25", "2027-10-09", "2027-10-10", "2027-11-07", "2027-12-16", "2027-12-25", "2027-12-31"];
let extra = new Set(BUILTIN);
export const setHolidays = list => { extra = new Set([...BUILTIN, ...(list || [])].map(x => (typeof x === 'string' ? x : x.date)).filter(Boolean)); };
export const isOff = iso => { const w = toDate(iso).getUTCDay(); return w === 5 || w === 6 || FIXED.includes(iso.slice(5)) || extra.has(iso); };
/** Next working day on/after iso (a due date that falls on a holiday moves forward). */
export function workDay(iso) { let d = iso; for (let i = 0; i < 15 && isOff(d); i++) d = addDays(d, 1); return d; }

