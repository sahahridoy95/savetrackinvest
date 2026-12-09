// A short daily "stories" view: 3 full-screen slides (wealth, coming up, one note). Tap to go on; ✕ to skip. Shown once a day.
import { dev } from './device.js';
import { L, fmtMoney, fmtShort, fmtNum } from './i18n.js';
import { esc, todayISO } from './util.js';
import { totals, history, alerts, accTitle, activeRows } from './data.js';
export function maybeStories() {
  const t = todayISO(); if (dev.get().storySeen === t || document.getElementById('story') || !activeRows().length) return;
  dev.set({ storySeen: t });
  const tot = totals(), h = history(2), d = h.length > 1 ? h[1].v - h[0].v : 0, soon = alerts().sort((a, b) => a.days - b.days).slice(0, 3);
  const S = [
    `<small>${esc(L('আজকের সম্পদ', 'Your wealth today'))}</small><b class="big">${esc(fmtShort(tot.value))}</b><p>${esc(d >= 0 ? L(`গত মাসে ▲ ${fmtMoney(Math.round(d))}`, `Up ${fmtMoney(Math.round(d))} last month`) : L(`গত মাসে ▼ ${fmtMoney(Math.round(-d))}`, `Down ${fmtMoney(Math.round(-d))} last month`))}</p>`,
    `<small>${esc(L('সামনে যা আছে', 'Coming up'))}</small>${soon.length ? soon.map(i => `<p class="row"><b>${esc(accTitle(i.a))}</b><span>${esc(i.days === 0 ? L('আজ', 'Today') : L(`${fmtNum(i.days)} দিন পরে`, `in ${i.days} days`))}</span></p>`).join('') : `<p>${esc(L('আগামী দিনগুলোতে কিছু নেই — সব ঠিক আছে ✓', 'Nothing coming up — all good ✓'))}</p>`}`,
    `<small>${esc(L('গত ১২ মাসে', 'Last 12 months'))}</small><b class="big">${esc(pct12())}</b><p>${esc(L('সম্পদের বৃদ্ধি (টাকার অঙ্ক ছাড়া)', 'Wealth growth (no amounts)'))}</p><button class="sshare" data-share="1">${esc(L('ছবি হিসেবে শেয়ার', 'Share as picture'))}</button>`,
    `<small>${esc(L('আজ পর্যন্ত আয়', 'Earned so far'))}</small><b class="big">${esc((tot.earned >= 0 ? '+ ' : '− ') + fmtShort(Math.abs(tot.earned)))}</b><p>${esc(L(`আপনি জমা দিয়েছেন ${fmtShort(tot.invested)}`, `You put in ${fmtShort(tot.invested)}`))}</p>`];
  if (new Date().getDate() <= 3) { const n = alerts().filter(i => i.days <= 31).length; S.push(`<small>${esc(L('নতুন মাস', 'A new month'))}</small><b class="big">${esc(fmtNum(n))}</b><p>${esc(n ? L('এই মাসে সামনে আসছে এমন কাজ/মেয়াদ', 'things coming up this month') : L('এই মাসে কোনো মেয়াদ বা কিস্তি নেই', 'nothing due this month'))}</p>`); }
  let i = 0; const el = document.createElement('div'); el.id = 'story';
  const draw = () => { el.innerHTML = `<div class="bars">${S.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div><button class="sx" aria-label="x">✕</button><div class="sb">${S[i]}</div><div class="hint">${esc(L('ট্যাপ করে পরেরটা', 'Tap for next'))}</div>`; };
  el.addEventListener('click', e => { if (e.target.closest('[data-share]')) { e.stopPropagation(); shareCard(); return; } if (e.target.closest('.sx') || i >= S.length - 1) { el.remove(); return; } i++; draw(); });
  draw(); document.body.appendChild(el);
}

function pct12() { const h = history(12), a = h[0].v, b = h[h.length - 1].v; return a > 0 ? (b >= a ? '+' : '−') + fmtNum(Math.abs((b - a) / a * 100).toFixed(0)) + '%' : '—'; }
async function shareCard() {
  const c = document.createElement('canvas'); c.width = 900; c.height = 900; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 900, 900); g.addColorStop(0, '#064e3b'); g.addColorStop(1, '#0a8a73'); x.fillStyle = g; x.fillRect(0, 0, 900, 900);
  x.fillStyle = '#fff'; x.font = '600 44px sans-serif'; x.fillText(L('আমার ১২ মাস', 'My 12 months'), 70, 140);
  x.fillStyle = '#fff3c4'; x.font = '800 230px sans-serif'; x.fillText(pct12(), 60, 470);
  x.fillStyle = '#fff'; x.font = '500 42px sans-serif'; x.fillText(L('সম্পদ বৃদ্ধি', 'wealth growth'), 70, 560);
  x.font = '600 34px sans-serif'; x.globalAlpha = .85; x.fillText('Save, Track, & Invest', 70, 830);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')), file = new File([blob], 'my-year.png', { type: 'image/png' });
  try { if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'my-year.png'; a.click(); } } catch { /* cancelled */ }
}
