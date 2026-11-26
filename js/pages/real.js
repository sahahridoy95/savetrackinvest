// "At today's prices": what your total savings would buy — gold, dollars, Bitcoin from live public prices, and flat / land from prices the user types for their own area.
import { settings, saveSettings } from '../store.js';
import { L, fmtMoney, fmtNum } from '../i18n.js';
import { esc, parseNum, normDigits } from '../util.js';
import { acts, submits, icon, fld, sheet, closeSheet, toast } from '../ui.js';
import { totals } from '../data.js';
import { rerender } from '../main.js';
import { cachedRates, refreshRates, goldPerGram, goldPerBhori, rateHistory } from '../rates.js';

const n$ = v => { const x = parseNum(normDigits(String(v ?? ''))); return Number.isFinite(x) ? x : NaN; };
const row = (ic, t, v, sub) => `<div class="kv"><span>${icon(ic)} ${esc(t)}${sub ? `<small class="mut" style="display:block">${esc(sub)}</small>` : ''}</span><b>${esc(v)}</b></div>`;
function body() {
  const w = Math.round(totals().value), r = cachedRates(), rp = settings().realPrices || {};
  const when = r ? new Date(r.t).toLocaleString() : '';
  let h = `<section class="hero"><div class="lab">${esc(L('আপনার মোট সম্পদ (আজ)', 'YOUR TOTAL SAVINGS (TODAY)'))}</div><div class="big">${esc(fmtMoney(w))}</div><p class="mut sm" style="margin:6px 0 0">${esc(L('এই টাকায় আজকের দামে যা কেনা যেত', 'What this money would buy at today’s prices'))}</p></section>`;
  if (!w) return h + `<div class="card"><p class="mut sm">${esc(L('হিসাব যোগ করলে এখানে তুলনা দেখাবে।', 'Add accounts to see the comparison.'))}</p></div>`;
  h += `<section class="card" id="rvLive">`;
  if (r) {
    h += row('coin', L('সোনা (আন্তর্জাতিক দামে)', 'Gold (international price)'), fmtNum(w / goldPerBhori(r), 2) + L(' ভরি', ' bhori'), `${fmtNum(w / goldPerGram(r), 1)} ${L('গ্রাম', 'g')} · ${fmtMoney(Math.round(goldPerBhori(r)))}/${L('ভরি', 'bhori')}`)
      + row('bank', L('মার্কিন ডলার', 'US dollars'), '$' + fmtNum(w / r.usd, 0), `1 USD = ৳${fmtNum(r.usd, 2)}`)
      + row('sparkle', L('বিটকয়েন', 'Bitcoin'), fmtNum(w / r.btc, 4) + ' BTC', `1 BTC = ${fmtMoney(Math.round(r.btc))}`)
      + `<p class="mut sm" style="margin:8px 0 0">${esc(L('দামের সূত্র: open.er-api.com ও CoinGecko · আনা হয়েছে: ', 'Sources: open.er-api.com and CoinGecko · fetched: '))}${esc(when)}</p>`;
    const hist = rateHistory(), ks = Object.keys(hist).sort();
    if (ks.length > 1) { const o = hist[ks[0]], pc = (a, b) => ((a / b - 1) * 100); h += `<p class="mut sm" style="margin:6px 0 0">${esc(L(`${ks[0]} থেকে দামের বদল: সোনা ${fmtNum(pc(r.goldOz, o.goldOz), 1)}% · ডলার ${fmtNum(pc(r.usd, o.usd), 1)}% · বিটকয়েন ${fmtNum(pc(r.btc, o.btc), 1)}%`, `Since ${ks[0]}: gold ${fmtNum(pc(r.goldOz, o.goldOz), 1)}% · USD ${fmtNum(pc(r.usd, o.usd), 1)}% · BTC ${fmtNum(pc(r.btc, o.btc), 1)}%`))}</p>`; }
  } else h += `<p class="mut sm">${esc(L('দাম এখনো আনা হয়নি — ইন্টারনেট থাকলে নিজে আসবে।', 'Prices not loaded yet — they load by themselves when online.'))}</p>`;
  h += `</section><section class="card"><b>${esc(L('ফ্ল্যাট ও জমি', 'Flat and land'))}</b><p class="mut sm" style="margin:4px 0 8px">${esc(L('আপনার এলাকার দাম আপনি নিজে দেবেন — কোনো অনুমান বসানো হয় না।', 'You enter your own area’s price — nothing is guessed.'))}</p>`;
  if (rp.flat > 0) h += row('building', L(`ফ্ল্যাট${rp.area ? ' · ' + rp.area : ''}`, `Flat${rp.area ? ' · ' + rp.area : ''}`), fmtNum(w / rp.flat, 0) + L(' বর্গফুট', ' sq ft'), fmtMoney(rp.flat) + L('/বর্গফুট', '/sq ft'));
  if (rp.land > 0) h += row('leaf', L(`জমি${rp.area ? ' · ' + rp.area : ''}`, `Land${rp.area ? ' · ' + rp.area : ''}`), fmtNum(w / rp.land, 2) + L(' কাঠা', ' katha'), fmtMoney(rp.land) + L('/কাঠা', '/katha'));
  h += `<button class="btn soft" data-act="realPrices">${icon('edit')} ${esc(rp.flat > 0 || rp.land > 0 ? L('দাম বদলান', 'Change prices') : L('এলাকার দাম দিন', 'Enter area prices'))}</button></section>`;
  return h;
}
export const Real = { html() { return { title: L('আজকের দামে', 'At today’s prices'), body: body(), after: async () => { const before = cachedRates()?.t; const r = await refreshRates(); if (r && r.t !== before) rerender(); } }; } };
acts.realPrices = () => { const rp = settings().realPrices || {}; sheet(`<form data-submit="realSave"><h3>${esc(L('এলাকার দাম', 'Area prices'))}</h3>${fld(L('এলাকা (ঐচ্ছিক)', 'Area (optional)'), `<input name="area" value="${esc(rp.area || '')}" placeholder="${esc(L('যেমন: মিরপুর, ঢাকা', 'e.g. Mirpur, Dhaka'))}">`)}${fld(L('ফ্ল্যাট — প্রতি বর্গফুট (৳)', 'Flat — per sq ft (৳)'), `<input name="flat" inputmode="decimal" value="${esc(rp.flat || '')}">`)}${fld(L('জমি — প্রতি কাঠা (৳)', 'Land — per katha (৳)'), `<input name="land" inputmode="decimal" value="${esc(rp.land || '')}">`)}<button class="btn block" type="submit">${icon('check')} ${esc(L('সংরক্ষণ', 'Save'))}</button></form>`); };
submits.realSave = f => { const fl = n$(f.flat.value), ld = n$(f.land.value); saveSettings({ realPrices: { area: f.area.value.trim(), flat: fl > 0 ? fl : 0, land: ld > 0 ? ld : 0 } }); closeSheet(); toast(L('সংরক্ষিত ✓', 'Saved ✓')); rerender(); };
