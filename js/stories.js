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
    `<small>${esc(L('আজ পর্যন্ত আয়', 'Earned so far'))}</small><b class="big">${esc((tot.earned >= 0 ? '+ ' : '− ') + fmtShort(Math.abs(tot.earned)))}</b><p>${esc(L(`আপনি জমা দিয়েছেন ${fmtShort(tot.invested)}`, `You put in ${fmtShort(tot.invested)}`))}</p>`];
  let i = 0; const el = document.createElement('div'); el.id = 'story';
  const draw = () => { el.innerHTML = `<div class="bars">${S.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div><button class="sx" aria-label="x">✕</button><div class="sb">${S[i]}</div><div class="hint">${esc(L('ট্যাপ করে পরেরটা', 'Tap for next'))}</div>`; };
  el.addEventListener('click', e => { if (e.target.closest('.sx') || i >= S.length - 1) { el.remove(); return; } i++; draw(); });
  draw(); document.body.appendChild(el);
}
