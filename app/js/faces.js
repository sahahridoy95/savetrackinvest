// Round icon badges for empty states and tips (and the home greeting's festival emoji).
// today() → what is being celebrated today (festival, national day, birthday) with its emoji.
import { S, profileById, profiles } from './store.js';
import { icon } from './ui.js';

// Line icons instead of cartoon emoji: one calm circle with a stroke icon (an explicit emoji, e.g. a festival's, is still honoured).
const ICO = { happy: 'check', hello: 'sparkle', cheer: 'gift', rich: 'coin', sad: 'info', hug: 'heart', sleep: 'moon', think: 'help', love: 'heart', point: 'next', search: 'search', fix: 'sliders', dance: 'sparkle', write: 'edit', count: 'coin', shield: 'shield', bell: 'bell' };
/** a round icon badge sized like the old picture: emo('think', 104) */
export const emo = (pose = 'happy', size = 120, cls = '', emoji) => (emoji
  ? `<span class="emo ${cls}" style="font-size:${Math.round(size * 0.55)}px;line-height:1" aria-hidden="true">${emoji}</span>`
  : `<span class="emo ico ${cls}" style="--sz:${Math.round(size * 0.6)}px" aria-hidden="true">${icon(ICO[pose] || ICO.happy)}</span>`);

// Moon-dependent days (approximate, Bangladesh). Extra rows can be added to rules.json → "occasions": [{date:"2027-03-10", kind:"eid"}]
const MOON = [
  ['2027-03-09', 'eid'], ['2027-03-10', 'eid'], ['2027-03-11', 'eid'], ['2027-05-16', 'eid'], ['2027-05-17', 'eid'], ['2027-05-18', 'eid'],
  ['2028-02-26', 'eid'], ['2028-02-27', 'eid'], ['2028-02-28', 'eid'], ['2028-05-04', 'eid'], ['2028-05-05', 'eid'], ['2028-05-06', 'eid'],
  ['2027-05-20', 'buddha'], ['2028-05-08', 'buddha'],
  ['2027-10-07', 'puja'], ['2027-10-08', 'puja'], ['2027-10-09', 'puja'], ['2027-10-10', 'puja'], ['2027-10-29', 'diwali'],
  ['2027-03-28', 'easter'], ['2028-04-16', 'easter'],
];
const FIXD = { '02-21': 'shaheed', '03-26': 'independence', '04-14': 'boishakh', '05-01': 'mayday', '08-15': 'mourning', '12-16': 'victory', '12-25': 'christmas', '12-24': 'christmas', '01-01': 'newyear', '12-31': 'newyear', '10-31': 'halloween' };
export const OCC = {
  shaheed: ['🕊️', 'আজ শহীদ দিবস · ভাষা শহীদদের প্রতি শ্রদ্ধা', 'Language Martyrs’ Day · remembering them'],
  independence: ['🇧🇩', 'শুভ স্বাধীনতা দিবস!', 'Happy Independence Day!'],
  boishakh: ['🎊', 'শুভ নববর্ষ! সবার জন্য শুভেচ্ছা', 'Happy Pohela Boishakh!'],
  mayday: ['🛠️', 'আজ মহান মে দিবস · শ্রমিকদের সালাম', 'May Day · salute to workers'],
  mourning: ['🖤', 'আজ জাতীয় শোক দিবস · শ্রদ্ধা', 'National Mourning Day · remembering'],
  victory: ['🇧🇩', 'শুভ বিজয় দিবস!', 'Happy Victory Day!'],
  christmas: ['🎄', 'শুভ বড়দিন! 🎅', 'Merry Christmas! 🎅'],
  easter: ['🥚', 'শুভ ইস্টার ✝️', 'Happy Easter ✝️'],
  newyear: ['🎆', 'শুভ নববর্ষ! নতুন বছর ভালো কাটুক', 'Happy New Year!'],
  halloween: ['🎃', 'হ্যালোইনের শুভেচ্ছা 👻', 'Happy Halloween 👻'],
  eid: ['🌙', 'ঈদ মোবারক! সবাইকে শুভেচ্ছা 🕌', 'Eid Mubarak to everyone! 🕌'],
  puja: ['🔱', 'শুভ পূজার শুভেচ্ছা সবাইকে 🕉️', 'Warm festival greetings to all 🕉️'],
  diwali: ['🪔', 'শুভ দীপাবলি!', 'Happy Diwali!'],
  buddha: ['☸️', 'শুভ বুদ্ধ পূর্ণিমা 🧘', 'Happy Buddha Purnima 🧘'],
};
let _extraOcc = [];
export const setOccasions = a => { _extraOcc = Array.isArray(a) ? a : []; };
const isoDay = d => { const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
export function profileOf() { try { return profileById(S.profileId) || null; } catch { return null; } }
const allProfiles = () => { try { return profiles() || []; } catch { return []; } };
/** What is celebrated today: {kind, emoji, bn, en} or null. A birthday wins over everything. */
export function today(now = new Date()) {
  const p = profileOf(), iso = isoDay(now), md = iso.slice(5);
  const bd = allProfiles().find(q => q.dob && q.dob.slice(5) === md);
  if (bd) { const me = bd.id === p?.id; return { kind: 'birthday', emoji: '🎂', bn: me ? `শুভ জন্মদিন, ${bd.name}!` : `আজ ${bd.name}-এর জন্মদিন! শুভেচ্ছা জানিয়ে দিন`, en: me ? `Happy birthday, ${bd.name}!` : `It's ${bd.name}'s birthday today · send wishes` }; }
  const k = [...MOON, ..._extraOcc.map(x => [x.date, x.kind])].find(x => x[0] === iso)?.[1] || FIXD[md];
  return k && OCC[k] ? { kind: k, emoji: OCC[k][0], bn: OCC[k][1], en: OCC[k][2] } : null;
}
