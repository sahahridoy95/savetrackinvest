// National savings certificates (sanchayapatra): scheme presets, per-person limits, slab split by the
// person's outstanding holdings AT THE TIME OF PURCHASE, and the resulting year-wise rates / tax.
// Rates come from settings.sanchaya (copied from rules.json), so they can be updated without a new app version.
import { todayISO } from './util.js';
export const DEFAULT_SANCHAYA = {
  ver: '2026-11-22', effective: '2025-07-01', slabLimit: 750000,
  // the three non-pensioner certificates share one cap per National ID (single name / joint name); source: user-supplied limits table (verify with Bangladesh Bank)
  combined: { schemes: ['3m', '5y', 'fam'], single: 5000000, joint: 10000000 },
  family: { femaleOnly: true, maleMinAge: 65 }, pensionerOnly: ['pen'],
  // early encashment: reset profit rate by completed year (index 0 = end of 1st year), slab 1 = up to 7.5 lakh, slab 2 = above. Family certificate: table not verified, so none.
  early: { '5y': { s1: [9.74, 10.21, 10.72, 11.26, 11.83], s2: [9.72, 10.19, 10.70, 11.23, 11.80] }, '3m': { s1: [10.65, 11.22, 11.82], s2: [10.60, 11.16, 11.77] }, 'pen': { s1: [9.84, 10.32, 10.84, 11.39, 11.98], s2: [9.72, 10.19, 10.70, 11.23, 11.80] } },
  schemes: {
    '3m':  { years: 3, freq: 'quarterly', mode: 'payout',   limitSingle: 3000000, limitJoint: 6000000, s1: [11.82], s2: [11.77] },
    '5y':  { years: 5, freq: 'maturity',  mode: 'simple',   limitSingle: 3000000, limitJoint: 6000000, s1: [11.83], s2: [11.80] },
    'pen': { years: 5, freq: 'monthly',   mode: 'payout',   limitSingle: 5000000, limitJoint: null,    s1: [11.98], s2: [11.80], taxFreeUpTo: 500000 },
    'fam': { years: 5, freq: 'monthly',   mode: 'payout',   limitSingle: 4500000, limitJoint: null,    s1: [11.93], s2: [11.80] },
  },
};
export const SCHEME_KEYS = ['3m', '5y', 'pen', 'fam'];
const num = x => Number(x) || 0;
const norm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
export const isJoint = a => a.accType === 'joint';
/** who the certificate belongs to: one person, or a pair of joint holders (order does not matter) */
export const personKey = a => (isJoint(a) ? [norm(a.holder1), norm(a.holder2)].sort().join('+') : norm(a.holder1 || a.org));
const bucket = a => `${a.scheme}|${isJoint(a) ? 'j' : 's'}|${personKey(a)}`;
const addYears = (iso, y) => { const [Y, M, D] = iso.split('-').map(Number); const d = new Date(Date.UTC(Y + y, M - 1, D)); if (d.getUTCMonth() !== M - 1) d.setUTCDate(0); return d.toISOString().slice(0, 10); };
const endOf = (a, rules) => { const sc = rules.schemes[a.scheme]; const mat = sc ? addYears(a.start, sc.years) : a.start; return a.status === 'closed' && a.closedAt && a.closedAt < mat ? a.closedAt : mat; };
const before = (x, a) => x.start < a.start || (x.start === a.start && String(x.id) < String(a.id));

/** Certificates of the same scheme + same holder(s) that are still outstanding on a.start and were bought before a. */
export function priorHoldings(a, accs, rules) {
  return accs.filter(x => x.id !== a.id && x.type === 'sanchaya' && x.scheme === a.scheme && bucket(x) === bucket(a) && before(x, a) && endOf(x, rules) > a.start);
}
/** Same person, ANY certificate scheme · used for the tax threshold (first 5 lakh at the low rate). */
function priorAny(a, accs, rules) {
  return accs.filter(x => x.id !== a.id && (x.type === 'sanchaya' || x.type === 'postal') && personKey(x) === personKey(a) && before(x, a) && (x.scheme ? endOf(x, rules) : addYears(x.start, 5)) > a.start);
}
export const limitOf = (a, rules) => { const sc = rules.schemes[a.scheme]; return sc ? (isJoint(a) ? sc.limitJoint : sc.limitSingle) : null; };

/** Highest total outstanding in this bucket at any moment the new certificate is alive (start date, and later purchases that overlap). */
export function peakOutstanding(a, accs, rules) {
  const sc = rules.schemes[a.scheme]; if (!sc) return 0;
  const same = accs.filter(x => x.id !== a.id && x.type === 'sanchaya' && x.scheme === a.scheme && bucket(x) === bucket(a));
  const end = endOf(a, rules), pts = new Set([a.start]);
  for (const x of same) if (x.start > a.start && x.start < end) pts.add(x.start);
  let peak = 0;
  for (const d of pts) peak = Math.max(peak, num(a.principal) + same.filter(x => x.start <= d && endOf(x, rules) > d).reduce((s, x) => s + num(x.principal), 0));
  return peak;
}

/** Everything the calculator and form need for one certificate. */
export function plan(a, accs, rules, settings) {
  const sc = rules.schemes[a.scheme]; if (!sc) return null;
  const P = num(a.principal), prior = priorHoldings(a, accs, rules).reduce((s, x) => s + num(x.principal), 0);
  const s1 = Math.min(P, Math.max(0, rules.slabLimit - prior)), s2 = P - s1;
  const yrs = Math.max(sc.s1.length, sc.s2.length);
  const at = (arr, i) => arr[Math.min(i, arr.length - 1)];
  const yr = Array.from({ length: sc.years }, (_, i) => (P > 0 ? (s1 * at(sc.s1, i) + s2 * at(sc.s2, i)) / P : at(sc.s1, i)));
  // tax: first `threshold` of the person's holdings at the low rate, the rest at the high rate (pensioner scheme: 0% up to its own limit)
  const T = settings.tax, priorTax = priorAny(a, accs, rules).reduce((s, x) => s + num(x.principal), 0);
  const lowRoom = Math.max(0, num(T.sanchayaThreshold) - priorTax), lowPart = Math.min(P, lowRoom);
  const lowRate = sc.taxFreeUpTo != null ? 0 : num(T.sanchayaLow);
  const taxRate = P > 0 ? (lowPart * lowRate + (P - lowPart) * num(T.sanchayaHigh)) / P : lowRate;
  const lim = limitOf(a, rules), peak = peakOutstanding(a, accs, rules);
  return { scheme: a.scheme, sc, prior, s1, s2, yr, years: sc.years, freq: sc.freq, mode: sc.mode, taxRate, limit: lim, peak, over: lim != null && peak > lim, room: lim != null ? Math.max(0, lim - (peak - P)) : null, slabLimit: rules.slabLimit, priorTax };
}
/** The fields analyze() reads, derived from a certificate that has a scheme. */
export function applyPlan(a, accs, rules, settings) {
  const p = plan(a, accs, rules, settings); if (!p) return a;
  const out = { ...a, term: { y: p.years, m: 0, d: 0 }, rate: p.yr[0], yr: p.yr, freq: p.freq, taxRate: a.taxRate, _sTax: p.taxRate };
  if (p.mode === 'simple') { out.simple = true; out.payout = undefined; } else { out.payout = true; out.simple = undefined; }
  return out;
}
/** A rules file saved earlier than the built-in table is ignored, so a new app version brings its newer official rates. */
export const rulesOf = settings => { const s = settings.sanchaya; return s && String(s.ver || '') >= DEFAULT_SANCHAYA.ver ? s : DEFAULT_SANCHAYA; };

/** Peak outstanding of the same person across a SET of schemes while the new certificate is alive (for the shared cap). */
export function combinedPeak(a, accs, rules) {
  const c = rules.combined; if (!c || !c.schemes.includes(a.scheme)) return null;
  const same = accs.filter(x => x.id !== a.id && x.type === 'sanchaya' && c.schemes.includes(x.scheme) && isJoint(x) === isJoint(a) && personKey(x) === personKey(a));
  const end = endOf(a, rules), pts = new Set([a.start]);
  for (const x of same) if (x.start > a.start && x.start < end) pts.add(x.start);
  let peak = 0; for (const d of pts) peak = Math.max(peak, num(a.principal) + same.filter(x => x.start <= d && endOf(x, rules) > d).reduce((t, x) => t + num(x.principal), 0));
  const limit = isJoint(a) ? c.joint : c.single; return { peak, limit, over: limit != null && peak > limit, room: Math.max(0, limit - (peak - num(a.principal))) };
}
const ageOn = (dob, iso) => { if (!dob) return null; const y = Number(iso.slice(0, 4)) - Number(dob.slice(0, 4)); return iso.slice(5) < dob.slice(5) ? y - 1 : y; };
/** Who may buy what: gentle messages only (bn/en pairs). Unknown gender / age → no message. */
export function eligibility(a, prof, rules) {
  const out = [];
  if (!a.scheme || !prof) return out;
  if (a.scheme === 'fam' && rules.family?.femaleOnly && prof.sex === 'm') { const age = ageOn(prof.dob, a.start || todayISO()); if (age == null || age < (rules.family.maleMinAge || 65)) out.push(['পরিবার সঞ্চয়পত্র সাধারণত নারীদের জন্য (পুরুষ হলে ৬৫ বছরের বেশি বয়স লাগে)।', 'Family sanchayapatra is for women (men need to be over 65).']); }
  if ((rules.pensionerOnly || []).includes(a.scheme)) { if (!prof.pen) out.push(['পেনশনার সঞ্চয়পত্র শুধু সরকারি পেনশনভোগীদের জন্য। প্রোফাইলে “পেনশনভোগী” টিক দেওয়া নেই।', 'The pensioner certificate is only for government pensioners. Your profile is not marked as a pensioner.']); if (isJoint(a)) out.push(['পেনশনার সঞ্চয়পত্র যৌথ নামে কেনা যায় না।', 'The pensioner certificate cannot be bought in a joint name.']); }
  return out;
}

/** Early encashment of a certificate on `today` (before maturity): the reset rate of the completed year, blended over the slab split.
 *  Returns null when the scheme has no verified table (family certificate). */
export function earlyRate(a, accs, rules, settings, today) {
  const t = rules.early?.[a.scheme]; if (!t || !a.start) return null;
  const p = plan(a, accs, rules, settings); if (!p) return null;
  let done = 0; while (done < p.years && addYears(a.start, done + 1) <= today) done++;
  if (done < 1) return { rate: 0, years: 0, p };
  const at = (arr, k) => arr[Math.min(k, arr.length - 1)], P = num(a.principal), i = done - 1;
  return { rate: P > 0 ? (p.s1 * at(t.s1, i) + p.s2 * at(t.s2, i)) / P : at(t.s1, i), years: done, p };
}
