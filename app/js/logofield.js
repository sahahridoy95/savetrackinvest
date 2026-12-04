// Logo picture inside the add/edit forms: tied to the NAME typed in the form (institution, brokerage, card issuer or person).
// Saved once per name (settings.bankLogos); every list, card, statement and PDF that uses the same name shows it automatically.
import { settings, saveSettings } from './store.js';
import { brandOf, bankKey, setBrandOverrides, colorsFromImage } from './brand.js';
import { readSmall } from './pages/extras.js';
import { L } from './i18n.js';
import { esc } from './util.js';
import { icon, changes, toast } from './ui.js';

export const logoOfName = name => name ? (settings().bankLogos || {})[bankKey(name)] || '' : '';
const tile = name => { const b = brandOf(name || ''), lg = logoOfName(name); return `<span class="lgt" style="--b1:${b.a};--b2:${b.b}">${lg ? `<img src="${lg}" alt="">` : esc(name ? b.mono : '＋')}</span>`; };
/** `src` = the name of the text input whose value the logo belongs to */
export const logoField = (src, name = '') => `<div class="lgfield" data-lgfor="${esc(src)}">${tile(name)}<label class="lgfb"><b>${esc(L('লোগো / ছবি', 'Logo / picture'))}</b><small class="mut">${esc(L('নামের সাথে জুড়ে থাকবে', 'Linked to the name'))}</small><input type="file" accept="image/*" hidden data-change="lgPick" data-src="${esc(src)}"></label></div>`;
const refresh = (form, src) => { const fl = form?.querySelector(`.lgfield[data-lgfor="${src}"]`), v = (form?.elements[src]?.value || '').trim(); if (fl) fl.querySelector('.lgt').outerHTML = tile(v); };
document.addEventListener('input', e => { const f = e.target.closest?.('form'); if (f && e.target.name && f.querySelector(`.lgfield[data-lgfor="${e.target.name}"]`)) refresh(f, e.target.name); });
changes.lgPick = async el => {
  const f = el.files[0], form = el.closest('form'), name = (form?.elements[el.dataset.src]?.value || '').trim(); el.value = ''; if (!f) return;
  if (!name) return toast(L('আগে নামটি লিখুন', 'Type the name first'));
  try {
    const small = await readSmall(f), col = await colorsFromImage(small), key = bankKey(name), st = settings();
    saveSettings({ bankLogos: { ...(st.bankLogos || {}), [key]: small }, bankColors: col ? { ...(st.bankColors || {}), [key]: col } : (st.bankColors || {}) });
    setBrandOverrides(settings().bankColors, settings().bankLogos); refresh(form, el.dataset.src); toast(L('লোগো বসেছে ✓', 'Logo set ✓'));
  } catch { toast(L('ছবিটি পড়া গেল না', 'Could not read that picture')); }
};
