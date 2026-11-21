// Gender, date of birth and pensioner flag: birthday greeting and sanchayapatra eligibility/limits. Minimum age 16.
import { L } from './i18n.js';
import { esc } from './util.js';
import { fld } from './ui.js';
const z = n => String(n).padStart(2, '0');
export const maxDob = () => { const d = new Date(); d.setFullYear(d.getFullYear() - 16); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
export const profFields = (p = {}) => `${fld(L('আপনি', 'You are'), `<div class="seg">${[['m', L('ছেলে', 'Male')], ['f', L('মেয়ে', 'Female')], ['', L('বলতে চাই না', 'Prefer not to say')]].map(([v, t]) => `<label class="segl"><input type="radio" name="sex" value="${v}" ${(p.sex || '') === v ? 'checked' : ''} hidden><span>${esc(t)}</span></label>`).join('')}</div>`, L('সঞ্চয়পত্রের যোগ্যতা ও সীমা ঠিকমতো দেখাতে লাগে', 'Needed to check sanchayapatra eligibility and limits'))}
${fld(L('জন্মতারিখ', 'Date of birth'), `<input type="date" name="dob" value="${esc(p.dob || '')}" min="1900-01-01">`, L('কমপক্ষে ১৬ বছর। জন্মদিনে শুভেচ্ছা জানানো হবে', 'At least 16 years. You will get a greeting on your birthday'))}
<label class="set" style="margin-top:4px"><div><b>${esc(L('আমি সরকারি পেনশনভোগী', 'I am a government pensioner'))}</b><small>${esc(L('পেনশনার সঞ্চয়পত্রের জন্য', 'For the pensioner certificate'))}</small></div><input type="checkbox" name="pen" ${p.pen ? 'checked' : ''}></label>`;
/** read + validate; returns {sex,dob} or {err} */
export function readProf(f) {
  const sex = f.querySelector('input[name=sex]:checked')?.value || '', dob = f.dob?.value || '';
  if (dob && dob > maxDob()) return { err: L('এই অ্যাপ ১৬ বছর বা তার বেশি বয়সীদের জন্য। জন্মতারিখটা আরেকবার দেখবেন?', 'This app is for age 16 and up. Mind checking the birth date?') };
  return { sex, dob, pen: !!f.querySelector('input[name=pen]')?.checked };
}