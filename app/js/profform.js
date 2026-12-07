// Gender, date of birth and pensioner flag: birthday greeting and sanchayapatra eligibility/limits. Minimum age 16.
import { L } from './i18n.js';
import { esc } from './util.js';
import { fld, acts, changes, toast } from './ui.js';
const z = n => String(n).padStart(2, '0');
export const maxDob = () => { const d = new Date(); d.setFullYear(d.getFullYear() - 16); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
/** Round avatar: the profile photo when there is one, else the first letter. */
export const avatarHtml = (p, cls = 'avatar', style = '') => `<span class="${cls}" style="${p?.photo ? `background:url(${esc(p.photo)}) center/cover;color:transparent;` : p?.color ? `background:${esc(p.color)};color:#fff;` : ''}${style}">${esc([...(p?.name || '?')][0] || '?')}</span>`;
const photoField = p => `<div class="fld"><span class="lb">${esc(L('ছবি (ঐচ্ছিক)', 'Photo (optional)'))}</span><div class="phrow"><span class="avatar big" id="phPrev" style="${p.photo ? `background:url(${esc(p.photo)}) center/cover;color:transparent` : ''}">${esc([...(p.name || '+')][0])}</span><input type="hidden" name="photo" value="${esc(p.photo || '')}"><label class="btn xs soft" for="phFile">${esc(L('ছবি বাছুন', 'Choose'))}</label><input id="phFile" type="file" accept="image/*" hidden data-change="photoPick"><button type="button" class="btn xs soft" data-act="photoClear">${esc(L('সরান', 'Remove'))}</button></div></div>`;
function shrink(file, px = 256) {
  return new Promise((ok, no) => { const im = new Image(), u = URL.createObjectURL(file); im.onload = () => { const k = Math.min(1, px / Math.min(im.width, im.height)), w = im.width * k, h = im.height * k, c = document.createElement('canvas'); c.width = c.height = Math.min(px, Math.min(w, h)); const x = c.getContext('2d'); x.drawImage(im, (im.width - c.width / k) / 2, (im.height - c.height / k) / 2, c.width / k, c.height / k, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .8)); }; im.onerror = no; im.src = u; });
}
changes.photoPick = async el => { const f = el.files?.[0]; if (!f) return; try { const d = await shrink(f), form = el.closest('form'); form.photo.value = d; const pv = document.getElementById('phPrev'); pv.style.background = `url(${d}) center/cover`; pv.style.color = 'transparent'; } catch { toast(L('ছবিটি পড়া গেল না', 'Could not read the photo')); } };
acts.photoClear = el => { const form = el.closest('form'); form.photo.value = ''; const pv = document.getElementById('phPrev'); pv.style.background = ''; pv.style.color = ''; };
const PCOL = ['', '#12b886', '#4c6ef5', '#7950f2', '#e64980', '#f76707', '#f08c00', '#0c8599', '#495057'];
const colField = p => fld(L('প্রোফাইলের রঙ', 'Profile colour'), `<div class="pcols">${PCOL.map(c => `<label class="pcol"><input type="radio" name="pcol" value="${c}" ${(p.color || '') === c ? 'checked' : ''} hidden><i style="${c ? `background:${c}` : ''}">${c ? '' : 'A'}</i></label>`).join('')}</div>`);
export const profFields = (p = {}) => `${photoField(p)}${colField(p)}${fld(L('আপনি', 'You are'), `<div class="seg">${[['m', L('ছেলে', 'Male')], ['f', L('মেয়ে', 'Female')], ['', L('বলতে চাই না', 'Prefer not to say')]].map(([v, t]) => `<label class="segl"><input type="radio" name="sex" value="${v}" ${(p.sex || '') === v ? 'checked' : ''} hidden><span>${esc(t)}</span></label>`).join('')}</div>`, L('সঞ্চয়পত্রের যোগ্যতা ও সীমা ঠিকমতো দেখাতে লাগে', 'Needed to check sanchayapatra eligibility and limits'))}
${fld(L('জন্মতারিখ', 'Date of birth'), `<input type="date" name="dob" value="${esc(p.dob || '')}" min="1900-01-01">`, L('কমপক্ষে ১৬ বছর। জন্মদিনে শুভেচ্ছা জানানো হবে', 'At least 16 years. You will get a greeting on your birthday'))}
<label class="set" style="margin-top:4px"><div><b>${esc(L('আমি সরকারি পেনশনভোগী', 'I am a government pensioner'))}</b><small>${esc(L('পেনশনার সঞ্চয়পত্রের জন্য', 'For the pensioner certificate'))}</small></div><input type="checkbox" name="pen" ${p.pen ? 'checked' : ''}></label>`;
/** read + validate; returns {sex,dob} or {err} */
export function readProf(f) {
  const sex = f.querySelector('input[name=sex]:checked')?.value || '', dob = f.dob?.value || '';
  if (dob && dob > maxDob()) return { err: L('এই অ্যাপ ১৬ বছর বা তার বেশি বয়সীদের জন্য। জন্মতারিখটা আরেকবার দেখবেন?', 'This app is for age 16 and up. Mind checking the birth date?') };
  return { sex, dob, pen: !!f.querySelector('input[name=pen]')?.checked, photo: f.photo?.value || '', color: f.querySelector('input[name=pcol]:checked')?.value || '' };
}