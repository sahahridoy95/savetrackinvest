// "At today's prices": sits inside the Home "Your wealth today" card — what total savings would buy in gold, silver, dollars, Bitcoin, flat and land.
// Gold / silver = Bangladesh 22-carat price per bhori (goldbd.org); flat / land = editable estimates of average Dhaka prime-area prices.
import { settings, saveSettings } from '../store.js';
import { L, fmtMoney, fmtNum, isHidden } from '../i18n.js';
import { esc, parseNum, normDigits } from '../util.js';
import { acts, submits, icon, fld, sheet, closeSheet, toast } from '../ui.js';
import { cachedRates, refreshRates } from '../rates.js';
import { refreshDse } from '../dse.js';
import { rerender } from '../main.js';

export const DEF = { flat: 18000, land: 9000000 };            // ৳ per sq ft / per শতাংশ (decimal) — rough Dhaka prime-area averages (user can change)
const n$ = v => { const x = parseNum(normDigits(String(v ?? ''))); return Number.isFinite(x) ? x : NaN; };
const HK = 'sti_rate_hist';
/** remembers one reading per day (on this phone) so a tile can say whether it rose or fell since yesterday */
function prevOf(r, key) {
  let h = {}; try { h = JSON.parse(localStorage.getItem(HK) || '{}'); } catch { /* ignore */ }
  const day = new Date().toISOString().slice(0, 10), cur = { gold22: r?.gold22, silver22: r?.silver22, usd: r?.usd, btc: r?.btc };
  if (r && !h[day]) { h[day] = cur; for (const d of Object.keys(h).sort().slice(0, -10)) delete h[d]; try { localStorage.setItem(HK, JSON.stringify(h)); } catch { /* ignore */ } }
  const before = Object.keys(h).filter(d => d < day).sort().pop(); return before ? h[before]?.[key] : null;
}
const chg = (now, was) => { if (!(now > 0) || !(was > 0)) return ''; const d = (now - was) / was * 100; if (Math.abs(d) < 0.05) return `<span class="pd">● ${esc(L('অপরিবর্তিত', 'unchanged'))}</span>`; return `<span class="pd ${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'} ${esc(fmtNum(Math.abs(d).toFixed(1)))}%</span>`; };
const row = (ic, t, v, sub, unit = '', dl = '') => `<div class="ptl"><span class="ph"><i class="tpi">${icon(ic)}</i><b>${esc(t)}</b></span><span class="pv">${esc(isHidden() && !/^(flat|land)$/.test(ic) ? '••••' : v)}${unit ? `<em>${esc(unit)}</em>` : ''}</span>${dl}<small>${esc(sub)}</small></div>`;
export function todayPrices(w) {
  if (!(w > 0)) return '';
  const r = cachedRates(), rp = settings().realPrices || {}, fl = rp.flat > 0 ? rp.flat : DEF.flat, ld = rp.landS > 0 ? rp.landS : rp.land > 0 ? Math.round(rp.land / 1.6529) : DEF.land, own = rp.flat > 0 || rp.landS > 0 || rp.land > 0;
  let h = '';
  if (r?.gold22) h += row('gold', L('সোনা (২২ ক্যারেট)', 'Gold (22k)'), fmtNum(w / r.gold22, 2), `1 ${L('ভরি', 'bhori')} = ${fmtMoney(Math.round(r.gold22))}`, L('ভরি', 'bhori'), chg(r.gold22, prevOf(r, 'gold22')));
  if (r?.silver22) h += row('silver', L('রুপা (২২ ক্যারেট)', 'Silver (22k)'), fmtNum(w / r.silver22, 1), `1 ${L('ভরি', 'bhori')} = ${fmtMoney(Math.round(r.silver22))}`, L('ভরি', 'bhori'), chg(r.silver22, prevOf(r, 'silver22')));
  if (r?.usd) h += row('usd', L('মার্কিন ডলার', 'US dollars'), '$' + fmtNum(w / r.usd, 0), `1 USD = ৳${fmtNum(r.usd, 2)}`, 'USD', chg(r.usd, prevOf(r, 'usd')));
  if (r?.btc) h += row('btc', L('বিটকয়েন', 'Bitcoin'), fmtNum(w / r.btc, 4), `1 BTC = ${fmtMoney(Math.round(r.btc))}`, 'BTC', chg(r.btc, prevOf(r, 'btc')));
  h += row('flat', L('ফ্ল্যাট', 'Flat'), fmtNum(w / fl, 0), fmtMoney(fl) + L('/বর্গফুট', '/sq ft'), L('বর্গফুট', 'sq ft'));
  h += row('land', L('জমি', 'Land'), fmtNum(w / ld, 2), fmtMoney(ld) + L('/শতাংশ', '/shatak') + ` · ${fmtNum(w / ld / 1.6529, 2)}${L(' কাঠা', ' katha')}`, L('শতাংশ', 'shatak'));
  const src = r ? `${L('সোনা-রুপা: goldbd.org (বাজুস দর) · ডলার: open.er-api.com · বিটকয়েন: CoinGecko · আনা হয়েছে: ', 'Gold/silver: goldbd.org (BAJUS) · USD: open.er-api.com · BTC: CoinGecko · fetched: ')}${new Date(r.t).toLocaleString()}` : L('দাম এখনো আনা হয়নি — ইন্টারনেট থাকলে নিজে আসবে।', 'Prices not loaded yet — they load by themselves when online.');
  return `<details class="tp"><summary>${icon('coin')} ${esc(L('আজকের দামে এই টাকায় কী কেনা যেত', 'What this would buy at today’s prices'))}</summary><div class="ptg">${h}</div><p class="tpn">${esc(src)}</p><p class="tpn">${esc(own ? L('ফ্ল্যাট ও জমির দাম আপনার দেওয়া।', 'Flat and land prices are the ones you entered.') : L('ফ্ল্যাট ও জমির দাম ঢাকার অভিজাত এলাকার মোটামুটি গড় ধরা (অনুমান) — নিজের এলাকার দাম দিতে পারেন।', 'Flat and land use rough average prices of prime Dhaka areas (an estimate) — you can enter your own area’s price.'))}</p><button class="btn soft sm" data-act="realPrices">${icon('edit')} ${esc(L('ফ্ল্যাট/জমির দাম বদলান', 'Change flat/land prices'))}</button></details>`;
}
export async function refreshToday() { const before = cachedRates()?.t; const r = await refreshRates(); const k = await refreshDse(); if ((r && r.t !== before) || k) rerender(); }
acts.realPrices = () => { const rp = settings().realPrices || {}; sheet(`<form data-submit="realSave"><h3>${esc(L('ফ্ল্যাট ও জমির দাম', 'Flat and land prices'))}</h3>${fld(L('ফ্ল্যাট — প্রতি বর্গফুট (৳)', 'Flat — per sq ft (৳)'), `<input name="flat" inputmode="decimal" value="${esc(rp.flat > 0 ? rp.flat : '')}" placeholder="${DEF.flat}">`)}${fld(L('জমি — প্রতি শতাংশ (৳)', 'Land — per shatak/decimal (৳)'), `<input name="land" inputmode="decimal" value="${esc(rp.landS > 0 ? rp.landS : '')}" placeholder="${DEF.land}">`)}<p class="mut sm">${esc(L('ফাঁকা রাখলে ঢাকার গড় অনুমান ব্যবহার হবে।', 'Leave empty to use the Dhaka average estimate.'))}</p><div class="actions"><button class="btn" type="submit">${esc(L('সংরক্ষণ', 'Save'))}</button></div></form>`); };
submits.realSave = f => { const fl = n$(f.flat.value), ld = n$(f.land.value); saveSettings({ realPrices: { flat: fl > 0 ? fl : 0, landS: ld > 0 ? ld : 0 } }); closeSheet(); toast(L('সংরক্ষিত ✓', 'Saved ✓')); rerender(); };
