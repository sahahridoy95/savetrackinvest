// Typed names stay exactly as the user typed them (no automatic Bangla <-> English conversion).
// This stub only keeps old imports working and repairs institution logos that were attached to the other-language spelling.
import { live, put, settings, saveSettings } from './store.js';
import { brandOf, colorsFromImage, setBrandOverrides } from './brand.js';
export const convertText = s => s;
export const syncNames = () => {};
export const NAME_FIELDS = [];
/** logos/colours the user set earlier are keyed by the spelling at that time — make them follow every spelling an account has used */
export function fixLogos() {
  try {
    const st = settings(), logos = { ...(st.bankLogos || {}) }, cols = { ...(st.bankColors || {}) }; let ch = false;
    for (const a of live('accounts')) {
      const vs = new Set([a.bank, ...Object.values(a.nm?.bank || {})].filter(Boolean)), keys = [...vs].map(v => brandOf(v).key), own = brandOf(a.bank).key;
      for (const k of keys) {
        if (k !== own && logos[k] && !logos[own]) { logos[own] = logos[k]; ch = true; }
        if (k !== own && cols[k] && !cols[own]) { cols[own] = cols[k]; ch = true; }
      }
    }
    if (ch) saveSettings({ bankLogos: logos, bankColors: cols });
  } catch { /* nothing to repair */ }
}

/** any institution logo without a colour yet (added by the user, restored from a backup…) → work out its dominant colour now, no app update needed */
export async function fixColors() {
  try {
    const st = settings(), logos = st.bankLogos || {}, cols = { ...(st.bankColors || {}) }; let ch = false;
    for (const [k, src] of Object.entries(logos)) if (!cols[k] && src) { const c = await colorsFromImage(src).catch(() => null); if (c) { cols[k] = c; ch = true; } }
    if (ch) { saveSettings({ bankColors: cols }); setBrandOverrides(cols, logos); window.dispatchEvent(new Event('stiwx')); }
  } catch { /* leave as is */ }
}
