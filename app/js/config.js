// ============================================================
//  config.js · everything you are likely to tweak lives here.
//  * Add / remove a scheme type: edit TYPES + TYPE_ORDER (+ the
//    "type.<key>" label in js/locales/bn.js and en.js).
//  * Change default tax / excise numbers: DEFAULT_SETTINGS.
// ============================================================

export const APP_VERSION = '1.0.7';
export const APP_DATE = '2027-01-01';

// Optional: put your Google OAuth Web Client ID here to pre-enable Drive sync
// for everyone using this build. Users can also paste it in Settings.

export const PBKDF2_ITER = 600000;      // new accounts only: every account keeps the count it was made with (stored in its record)

// Cloud backup/sync (Supabase). The publishable key is meant to be public; data is encrypted on the device first.
export const SUPA_URL = 'https://fresjgsgonnbozlusgan.supabase.co';
export const SUPA_KEY = 'sb_publishable_MDA2yD0SOMqNzJdu7vtC0Q_YtyPbZuK';

// Interest crediting / compounding frequency
export const FREQS = ['daily', 'monthly', 'quarterly', 'halfyearly', 'yearly', 'maturity'];
export const FREQ_MONTHS = { monthly: 1, quarterly: 3, halfyearly: 6, yearly: 12 };


/*
 kind:
   lump     one deposit, one maturity
   multiple one deposit that becomes N x at maturity (double / triple benefit)
   inst     monthly installments (DPS / SIP)
   open     open-ended balance (savings account) · yearly projection
   loan     EMI loan (a liability, not counted as savings)
 tax:    'bank' (TIN rule) | 'sanchaya' (savings-certificate rule) | 'none'
 excise: true if bank excise duty normally applies
*/
export const TYPES = {
  fdr:      { kind: 'lump',     tax: 'bank',     excise: true,  freq: 'maturity', compound: true },
  lumpsum:  { kind: 'lump',     tax: 'bank',     excise: true,  freq: 'maturity', compound: true },
  mis:      { kind: 'lump',     tax: 'bank',     excise: true,  freq: 'monthly',  compound: false },
  double:   { kind: 'multiple', tax: 'bank',     excise: true,  freq: 'maturity', compound: true, mult: 2 },
  triple:   { kind: 'multiple', tax: 'bank',     excise: true,  freq: 'maturity', compound: true, mult: 3 },
  dps:      { kind: 'inst',     tax: 'bank',     excise: true,  freq: 'maturity', compound: true },
  sip:      { kind: 'inst',     tax: 'bank',     excise: true,  freq: 'maturity', compound: true },
  sanchaya: { kind: 'lump',     tax: 'sanchaya', excise: true,  freq: 'maturity', compound: true },
  postal:   { kind: 'lump',     tax: 'sanchaya', excise: false, freq: 'maturity', compound: true },
  savings:  { kind: 'open',     tax: 'bank',     excise: true,  freq: 'halfyearly', compound: true },
  tbill:    { kind: 'lump',     tax: 'bank',     excise: false, freq: 'maturity', compound: true },
  prizebond:{ kind: 'bond',     tax: 'none',     excise: false, freq: 'maturity', compound: false },
  insurance:{ kind: 'inst',     tax: 'none',     excise: false, freq: 'yearly',   compound: true },
  pension:  { kind: 'inst',     tax: 'none',     excise: false, freq: 'maturity', compound: true },
  mfund:    { kind: 'market',   tax: 'none',     excise: false, freq: 'maturity', compound: true },
  share:    { kind: 'market',   tax: 'none',     excise: false, freq: 'maturity', compound: true },
  nbfi:     { kind: 'lump',     tax: 'bank',     excise: true,  freq: 'maturity', compound: true },
  current:  { kind: 'open',     tax: 'bank',     excise: true,  freq: 'halfyearly', compound: true },
  mfs:      { kind: 'open',     tax: 'none',     excise: false, freq: 'yearly',   compound: false },
  pf:       { kind: 'inst',     tax: 'none',     excise: false, freq: 'yearly',   compound: true },
  tbond:    { kind: 'lump',     tax: 'bank',     excise: false, freq: 'halfyearly', compound: false },
  sukuk:    { kind: 'lump',     tax: 'bank',     excise: false, freq: 'maturity', compound: true },
  cbond:    { kind: 'lump',     tax: 'bank',     excise: false, freq: 'halfyearly', compound: true },
  loan:     { kind: 'loan',     tax: 'none',     excise: false, freq: 'monthly',  compound: true },
  other:    { kind: 'lump',     tax: 'bank',     excise: true,  freq: 'maturity', compound: true },
};
export const HIDDEN_TYPES = ['triple', 'lumpsum', 'sip', 'nbfi', 'postal', 'other'];   // kept only so old records still open
export const TYPE_ORDER = ['fdr', 'lumpsum', 'mis', 'double', 'triple', 'dps', 'sip', 'mfund', 'share', 'sanchaya', 'postal', 'savings', 'current', 'tbill', 'tbond', 'sukuk', 'cbond', 'prizebond', 'nbfi', 'insurance', 'pension', 'pf', 'mfs', 'loan', 'other'];

// Excise duty on bank/FI account balance (highest balance during the year).
// FY 2026-27, effective 1 July 2026 (verified against the revised-rate summary
// published by IDLC and news reports of the passed Finance Bill).
// upTo: null means "no upper limit".
export const DEFAULT_SLABS = [
  { upTo: 400000,   duty: 0 },
  { upTo: 500000,   duty: 150 },
  { upTo: 1000000,  duty: 500 },
  { upTo: 5000000,  duty: 3000 },
  { upTo: 10000000, duty: 5000 },
  { upTo: 20000000, duty: 10000 },
  { upTo: 50000000, duty: 20000 },
  { upTo: null,     duty: 50000 },
];

export const DEFAULT_SETTINGS = {
  fyStartMonth: 7,                 // financial year starts in this month (7 = July → Jul–Jun). Change in Settings if the rule changes
  reminderDays: 7,                 // "coming soon" window for reminders
  exciseMode: 'yearly',            // 'yearly' = duty for every calendar year the scheme spans, 'once' = only at maturity
  tax: {
    withTin: 10,                   // % when TIN certificate + return submitted
    withoutTin: 15,                // % otherwise
    // Savings certificates (sanchayapatra / post office): 5% up to the threshold
    // (total held), 10% above. Per NBR clarification of Feb 2026 · editable.
    sanchayaLow: 5,
    sanchayaHigh: 10,
    sanchayaThreshold: 500000,
  },
  slabs: DEFAULT_SLABS,
};

export const VAPID_PUB = 'BBCqsO5XRRXY_4XRbeLZSbZbou46qTkiKunKWbMMw9jQg0UcwVqsOCAETrF0ZoOJX1VnOdEQjcX0mpO4mQ0bU_8';   // public half only
