// Demo data so every feature can be tried right away. Demo accounts carry demo:true and can be removed in one tap.
import { S, live, put, remove, addSugg, newId } from './store.js';
import { addDays, addMonths, todayISO } from './util.js';

export function addDemo(profileId) {
  const today = todayISO();
  const base = { profileId, accType: 'single', demo: true, status: 'active', tin: true };
  const day = Number(today.slice(8, 10));
  const demo = [
    { type: 'fdr', bank: 'ডাচ-বাংলা ব্যাংক / Dutch-Bangla Bank', holder1: 'Demo Holder', accNo: '1011234567', nominee: 'Demo Nominee', principal: 500000, rate: 9.5, freq: 'maturity', start: addMonths(today, -8), term: { y: 0, m: 12, d: 0 } },
    { type: 'fdr', bank: 'সোনালী ব্যাংক / Sonali Bank', holder1: 'Demo Holder', principal: 300000, rate: 8.75, freq: 'quarterly', start: addMonths(addDays(today, -1), -6), term: { y: 0, m: 6, d: 0 }, tin: false },       // matured yesterday -> decision card
    { type: 'dps', bank: 'ব্র্যাক ব্যাংক / BRAC Bank', holder1: 'Demo Holder', principal: 10000, rate: 9, freq: 'quarterly', start: addMonths(today, -14), term: { y: 5, m: 0, d: 0 }, dueDay: Math.min(28, (day + 3) % 28 || 1) },
    { type: 'dps', bank: 'সিটি ব্যাংক / City Bank', holder1: 'Demo Holder', principal: 5000, rate: 10, freq: 'monthly', start: addMonths(today, -3), term: { y: 3, m: 0, d: 0 }, dueDay: Math.min(28, (day + 10) % 28 || 1) },
    { type: 'sanchaya', bank: 'বাংলাদেশ সঞ্চয়পত্র / National Savings', holder1: 'Demo Holder', principal: 400000, rate: 11.52, freq: 'maturity', start: addMonths(today, -20), term: { y: 5, m: 0, d: 0 } },
    { type: 'mis', bank: 'ইসলামী ব্যাংক / Islami Bank', accType: 'joint', holder1: 'Demo Holder', holder2: 'Demo Spouse', principal: 1000000, rate: 8.5, freq: 'monthly', start: addMonths(today, -2), term: { y: 3, m: 0, d: 0 } },
    { type: 'double', bank: 'মিউচুয়াল ট্রাস্ট ব্যাংক / MTB', accType: 'corporate', org: 'Demo Traders Ltd.', principal: 200000, rate: 0, start: addMonths(today, -10), term: { y: 8, m: 4, d: 0 }, mult: 2 },
    { type: 'savings', bank: 'ডাচ-বাংলা ব্যাংক / Dutch-Bangla Bank', holder1: 'Demo Holder', principal: 150000, rate: 4, freq: 'halfyearly', start: addMonths(today, -24) },
    { type: 'loan', bank: 'ব্র্যাক ব্যাংক / BRAC Bank', holder1: 'Demo Holder', nick: 'Demo EMI loan', principal: 600000, rate: 13, start: addMonths(today, -5), term: { y: 3, m: 0, d: 0 }, dueDay: Math.min(28, (day + 5) % 28 || 1) },
  ];
  demo.push({ type: 'current', bank: 'ডাচ-বাংলা ব্যাংক / Dutch-Bangla Bank', holder1: 'Demo Holder', nick: 'Demo current', principal: 60000, rate: 0, start: addMonths(today, -3) });
  demo.push({ type: 'mfund', bank: 'ডেমো অ্যাসেট ম্যানেজমেন্ট / Demo AMC', holder1: 'Demo Holder', nick: 'Demo fund SIP', principal: 5000, start: addMonths(today, -4), units: 480, price: 11.2, priceDate: today, lots: [{ d: addMonths(today, -4), amt: 5000, units: 480 }, { d: addMonths(today, -2), amt: 2000, units: 190 }] });
  const made = [];
  for (const d of demo) {
    const a = put('accounts', { id: newId(), ...base, ...d });
    made.push(a);
    addSugg('bank', a.bank);
    for (const n of [a.holder1, a.holder2, a.nominee]) addSugg('person', n);
    addSugg('org', a.org);
  }
  // show the linking: instalments come out of the savings account, MIS interest goes into it
  const sv = made.find(a => a.type === 'savings');
  if (sv) for (const a of made) {
    if (['dps', 'sip', 'loan'].includes(a.type)) put('accounts', { ...a, payFrom: sv.id });
    if (a.type === 'mis') put('accounts', { ...a, payTo: sv.id, matPay: 'principal' });
  }
}
export const demoCount = pid => live('accounts').filter(a => a.demo && a.profileId === pid).length;
export function removeDemo(pid) { for (const a of live('accounts')) if (a.demo && a.profileId === pid) remove('accounts', a.id); }
