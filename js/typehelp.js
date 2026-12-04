/* one plain-language line per kind, shown when the small (?) next to a kind name is tapped */
import { L, typeName } from './i18n.js';
import { acts } from './ui.js';
import { esc } from './util.js';
const H = {
  savings: ['ব্যাংকে রাখা সাধারণ জমা। যখন খুশি তোলা যায়; সুদ প্রতিদিনের ব্যালেন্সের ওপর হিসাব হয়।', 'Everyday bank deposit; withdraw any time. Interest is worked out on each day’s balance.'],
  current: ['ব্যবসা বা দৈনন্দিন লেনদেনের হিসাব। সাধারণত সুদ নেই বা খুব কম।', 'For business or daily transactions. Usually no or very little interest.'],
  fdr: ['নির্দিষ্ট মেয়াদে একবারে টাকা জমা। মেয়াদ শেষে আসল ও সুদ ফেরত।', 'A lump sum locked for a fixed term; principal and interest come back at maturity.'],
  dps: ['প্রতি মাসে নির্দিষ্ট কিস্তি জমা দিয়ে মেয়াদ শেষে একসাথে আসল ও সুদ পাওয়া।', 'A fixed monthly deposit; you get everything back with interest at maturity.'],
  mis: ['একবারে টাকা রেখে প্রতি মাসে সুদ তুলে নেওয়ার স্কিম।', 'Deposit once and draw the interest every month.'],
  double: ['টার্ম বেনিফিট স্কিম: নির্দিষ্ট মেয়াদ পর জমার ১.৫, ২ বা ৩ গুণ ফেরত।', 'Term benefit scheme: a fixed multiple (1.5×, 2×, 3×) of your deposit at maturity.'],
  triple: ['টার্ম বেনিফিট স্কিম: মেয়াদ শেষে জমার ৩ গুণ।', 'Term benefit scheme: 3× at maturity.'],
  sanchaya: ['সরকারি সঞ্চয়পত্র। নির্দিষ্ট হারে মাসিক বা ত্রৈমাসিক মুনাফা; উৎসে কর কাটা হয়।', 'Government savings certificate. Fixed-rate monthly or quarterly profit with tax at source.'],
  prizebond: ['১০০ টাকার সরকারি বন্ড। সুদ নেই; প্রতি তিন মাসের ড্রতে পুরস্কার জিততে পারে।', 'A ৳100 government bond. No interest; may win in the quarterly draw.'],
  mfs: ['মোবাইল ব্যাংকিং (bKash, Nagad ইত্যাদি) অ্যাকাউন্টের ব্যালেন্স।', 'Balance in a mobile-money account (bKash, Nagad …).'],
  pf: ['প্রভিডেন্ট ফান্ড: চাকরিতে নিজের ও নিয়োগদাতার জমা, অবসরে পাওয়া যায়।', 'Provident fund: your and your employer’s contributions, paid out at retirement.'],
  pension: ['পেনশন স্কিম: মাসিক কিস্তি জমিয়ে নির্দিষ্ট বয়সে নিয়মিত আয়।', 'Pension scheme: monthly instalments for a regular income from a set age.'],
  insurance: ['বীমা: জীবন, স্বাস্থ্য, গাড়ি বা অন্য যেকোনো বীমা। নিয়মিত প্রিমিয়াম দিলে মেয়াদ শেষে বা ক্ষতি/মৃত্যুতে নির্দিষ্ট অঙ্ক।', 'Insurance: life, health, vehicle or any other policy. You pay premiums; it pays a sum at maturity or on loss/death.'],
  mfund: ['মিউচুয়াল ফান্ড: অনেকের টাকা একত্র করে বিশেষজ্ঞ বিনিয়োগ করে। দাম ওঠানামা করে।', 'Mutual fund: pooled money invested by experts. The price moves.'],
  share: ['কোম্পানির শেয়ার, BO অ্যাকাউন্টের মাধ্যমে। দাম ওঠানামা করে।', 'Company shares held through a BO account. The price moves.'],
  tbill: ['সরকারের ট্রেজারি বিল/বন্ড: নির্দিষ্ট মেয়াদে নির্দিষ্ট হারে আয়।', 'Government treasury bill/bond: a fixed return over a fixed term.'],
  loan: ['ব্যাংক বা প্রতিষ্ঠান থেকে নেওয়া ঋণ; কিস্তিতে শোধ করতে হয়।', 'A loan from a bank or institution, repaid in instalments.'],
};
export const hintBtn = k => H[k] ? `<span class="qh" role="button" tabindex="0" data-act="typeHelp" data-k="${esc(k)}" aria-label="${esc(L('এটা কী?', 'What is this?'))}">i</span>` : '';
acts.typeHelp = el => {
  const k = el.dataset.k, h = H[k]; document.getElementById('hbub')?.remove(); if (!h) return;
  const b = document.createElement('div'); b.id = 'hbub'; b.setAttribute('role', 'tooltip'); b.innerHTML = `<b>${esc(typeName(k))}</b><span>${esc(L(h[0], h[1]))}</span>`; document.body.appendChild(b);
  const r = el.getBoundingClientRect(), w = Math.min(280, innerWidth - 24); b.style.width = w + 'px';
  b.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + 'px';
  const below = r.bottom + b.offsetHeight + 16 < innerHeight; b.style.top = (below ? r.bottom + 10 : r.top - b.offsetHeight - 10) + 'px';
  b.style.setProperty('--ax', Math.max(14, Math.min(w - 14, r.left + r.width / 2 - parseFloat(b.style.left))) + 'px'); b.classList.toggle('up', !below);
  const off = e => { if (e.target.closest('#hbub')) return; b.remove(); document.removeEventListener('pointerdown', off, true); }; setTimeout(() => document.addEventListener('pointerdown', off, true), 0);
  setTimeout(() => { b.remove(); }, 7000);
};
