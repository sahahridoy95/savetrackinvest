// Small safety nets that apply to the whole app (no screen of its own):
//  · big amounts shrink to fit (never clipped) · keyboard never covers a sheet's Save button
//  · weak phones get a lighter look automatically · same-device tabs stay in step
import { on, reloadFromDisk } from './store.js';
import { L, fmtNum } from './i18n.js';
import { esc, todayISO } from './util.js';

/* big numbers: shrink the font until the amount fits its box */
let raf = 0;
export function fitAll() {
  raf = 0;
  for (const e of document.querySelectorAll('.hero .big, .today .big, .big-h, [data-fit]')) {
    e.style.fontSize = ''; const base = parseFloat(getComputedStyle(e).fontSize) || 16; let s = base;
    while (e.scrollWidth > e.clientWidth + 1 && s > 12) { s -= 1; e.style.fontSize = s + 'px'; }
  }
}
/* logo picture on its coloured tile: if the picture is dark / see-through-dark, put it on a white tile so it never vanishes */
const lumCache = new Map();
function lumOf(src) {
  if (lumCache.has(src)) return lumCache.get(src);
  const p = new Promise(res => { const im = new Image(); im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data; let t = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40) { t += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; n++; } res(n ? t / n : 1); } catch { res(1); } }; im.onerror = () => res(1); im.src = src; });
  lumCache.set(src, p); return p;
}
async function logoBack() { for (const i of document.querySelectorAll('.bk > img:not([data-lum])')) { i.dataset.lum = '1'; const l = await lumOf(i.src); if (l < 0.35) i.parentElement.style.background = '#fff'; } }
/* icon-only buttons get a spoken name (screen readers) from their title / tooltip / action name */
const ACT = { wOk: ['নিশ্চিত করুন', 'Confirm'], wNo: ['বাদ দিন', 'Skip'], pinChange: ['পিন বদলান', 'Change PIN'], deleteAll: ['সব মুছুন', 'Delete all'], boEdit: ['সম্পাদনা', 'Edit'], calNav: ['আগের / পরের মাস', 'Previous / next month'], fyNext: ['পরের বছর', 'Next year'], fyPrev: ['আগের বছর', 'Previous year'], closeSheet: ['বন্ধ', 'Close'], back: ['পিছনে', 'Back'], go: ['খুলুন', 'Open'], eye: ['টাকা দেখান/লুকান', 'Show or hide amounts'], toggleHide: ['টাকা দেখান/লুকান', 'Show or hide amounts'] };
function aria() { for (const e of document.querySelectorAll('select:not([aria-label]),input:not([aria-label]):not([type=hidden]):not([type=checkbox])')) { if (e.id && document.querySelector(`label[for="${e.id}"]`) || e.closest('label')) continue; const t = (e.closest('.set')?.querySelector('b') || e.closest('.fyrow')?.querySelector('span') || e.closest('.fld')?.querySelector('label,span'))?.textContent.trim(); if (t) e.setAttribute('aria-label', t); }
  document.querySelectorAll('.hero .big:not([aria-live]),.today .big:not([aria-live])').forEach(e => e.setAttribute('aria-live', 'polite'));
  const bn = document.documentElement.lang !== 'en'; for (const b of document.querySelectorAll('button:not([aria-label]),a[data-act]:not([aria-label])')) { if (b.textContent.trim() || !b.querySelector('svg,img,i')) continue; const t = b.getAttribute('title') || (ACT[b.dataset.act] || [])[bn ? 0 : 1] || (b.dataset.act || '').replace(/([A-Z])/g, ' $1').toLowerCase(); if (t) b.setAttribute('aria-label', t); } }

/* ---------- scroller (wheel) date picker: replaces the calendar everywhere ---------- */
const H = 40, pad2 = n => String(n).padStart(2, '0'), dIn = (y, m) => new Date(y, m, 0).getDate();
const num = n => fmtNum(n, 0).replace(/,/g, '');
function upgradeDates() {
  for (const i of document.querySelectorAll('input[type=date]:not([data-w]),input[type=month]:not([data-w])')) {
    const t = i.type, v = i.value; i.dataset.w = t; i.type = 'text'; i.inputMode = 'none'; i.value = v; i.classList.add('wheelin'); i.autocomplete = 'off';
    if (!v) i.placeholder = t === 'month' ? L('মাস বেছে নিন', 'Pick a month') : L('তারিখ বেছে নিন', 'Pick a date');
  }
}
function openWheel(inp) {
  if (document.getElementById('wheel')) return;
  const month = inp.dataset.w === 'month', now = todayISO(), cur = /^\d{4}-\d{2}(-\d{2})?/.test(inp.value) ? inp.value : now;
  let y = +cur.slice(0, 4), m = +cur.slice(5, 7), d = month ? 1 : (+cur.slice(8, 10) || 1);
  const y0 = Math.min(+((inp.min || '1950').slice(0, 4)), y), y1 = Math.max(+((inp.max || '2100').slice(0, 4)), y), MN = L('জানুয়ারি,ফেব্রুয়ারি,মার্চ,এপ্রিল,মে,জুন,জুলাই,আগস্ট,সেপ্টেম্বর,অক্টোবর,নভেম্বর,ডিসেম্বর', 'January,February,March,April,May,June,July,August,September,October,November,December').split(',');
  const w = document.createElement('div'); w.id = 'wheel';
  const col = (k, items) => `<div class="wcol" data-k="${k}"><div class="wp"></div>${items.map(([v, t]) => `<div class="wi" data-v="${v}">${esc(t)}</div>`).join('')}<div class="wp"></div></div>`;
  const days = () => Array.from({ length: dIn(y, m) }, (_, i) => [i + 1, num(i + 1)]);
  w.innerHTML = `<div class="wbg"></div><div class="wbox" role="dialog" aria-modal="true"><div class="wbar"><button type="button" class="btn soft xs" data-w="x">${esc(L('বাতিল', 'Cancel'))}</button><b>${esc(inp.closest('label')?.querySelector('.lb')?.textContent || L('তারিখ', 'Date'))}</b><button type="button" class="btn xs" data-w="ok">${esc(L('ঠিক আছে', 'Done'))}</button></div>
    <div class="wrow"><div class="wband"></div>${col('m', MN.map((t, i) => [i + 1, t]))}${month ? '' : col('d', days())}${col('y', Array.from({ length: y1 - y0 + 1 }, (_, i) => [y0 + i, num(y0 + i)]))}</div>
    <button type="button" class="btn soft block" data-w="today" style="margin-top:8px">${esc(L('আজ', 'Today'))}</button></div>`;
  document.body.appendChild(w);
  const C = k => w.querySelector(`[data-k=${k}]`), go = (k, v, smooth) => { const c = C(k); if (!c) return; const idx = [...c.querySelectorAll('.wi')].findIndex(e => +e.dataset.v === v); if (idx >= 0) c.scrollTo({ top: idx * H, behavior: smooth ? 'smooth' : 'auto' }); };
  const read = k => { const c = C(k); if (!c) return null; const e = c.querySelectorAll('.wi')[Math.max(0, Math.min(c.querySelectorAll('.wi').length - 1, Math.round(c.scrollTop / H)))]; return e ? +e.dataset.v : null; };
  const rebuildDays = () => { const c = C('d'); if (!c) return; const n = dIn(y, m); if (c.querySelectorAll('.wi').length === n) return; const keep = Math.min(d, n); c.innerHTML = '<div class="wp"></div>' + days().map(([v, t]) => `<div class="wi" data-v="${v}">${esc(t)}</div>`).join('') + '<div class="wp"></div>'; d = keep; c.scrollTop = (keep - 1) * H; };
  const timers = {}; w.addEventListener('scroll', e => { const c = e.target, k = c.dataset?.k; if (!k) return; clearTimeout(timers[k]); timers[k] = setTimeout(() => { const v = read(k); if (v == null) return; if (k === 'y') y = v; if (k === 'm') m = v; if (k === 'd') d = v; if (k !== 'd') rebuildDays(); }, 90); }, true);
  const close = () => { w.remove(); document.removeEventListener('keydown', esc2, true); }, esc2 = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  document.addEventListener('keydown', esc2, true);
  w.addEventListener('click', e => {
    const wi = e.target.closest('.wi'); if (wi) { const c = wi.parentElement; go(c.dataset.k, +wi.dataset.v, true); return; }
    const b = e.target.closest('[data-w]'); if (e.target.classList.contains('wbg') || b?.dataset.w === 'x') return close();
    if (b?.dataset.w === 'today') { y = +now.slice(0, 4); m = +now.slice(5, 7); d = +now.slice(8, 10); go('y', y); go('m', m); rebuildDays(); go('d', d); return; }
    if (b?.dataset.w === 'ok') {
      y = read('y') ?? y; m = read('m') ?? m; d = month ? 1 : Math.min(read('d') ?? d, dIn(y, m));
      let v = month ? `${y}-${pad2(m)}` : `${y}-${pad2(m)}-${pad2(d)}`; if (inp.min && v < inp.min.slice(0, v.length)) v = inp.min.slice(0, v.length); if (inp.max && v > inp.max.slice(0, v.length)) v = inp.max.slice(0, v.length);
      inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); close();
    }
  });
  requestAnimationFrame(() => { go('m', m); go('d', d); go('y', y); });
}
document.addEventListener('beforeinput', e => { if (e.target?.matches?.('input[data-w]')) e.preventDefault(); }, true);
document.addEventListener('click', e => { const i = e.target.closest?.('input[data-w]'); if (i) { e.preventDefault(); openWheel(i); } }, true);
document.addEventListener('focusin', e => { const i = e.target; if (i?.matches?.('input[data-w]')) { i.blur(); openWheel(i); } });

const queue = () => { if (!raf) raf = requestAnimationFrame(() => { upgradeDates(); fitAll(); logoBack(); aria(); }); };

/* keyboard: lift the sheet by the keyboard height (visualViewport) and keep the focused field in view */
function keyboard() {
  const vv = window.visualViewport; if (!vv) return;
  const set = () => document.documentElement.style.setProperty('--kb', Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) + 'px');
  vv.addEventListener('resize', set); vv.addEventListener('scroll', set); set();
  document.addEventListener('focusin', e => { if (e.target.closest?.('#sheet') && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) setTimeout(() => e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 280); });
}

/* weak phone (≤2 GB memory) or Data Saver: fewer gradients, shadows and animations · decided by the app, no switch */
function lite() { const n = navigator; if ((n.deviceMemory && n.deviceMemory <= 2) || n.connection?.saveData) document.documentElement.dataset.lite = '1'; }

/* the same app open in two tabs of one browser: a change in one shows in the other */
function tabs() {
  if (!('BroadcastChannel' in window)) return;
  const ch = new BroadcastChannel('sti-tabs'), id = Math.random().toString(36).slice(2);
  on(ev => { if (ev === 'saved') ch.postMessage({ id }); });
  ch.onmessage = m => { if (m.data?.id !== id) reloadFromDisk(); };
}

export function startGuard() {
  keyboard(); lite(); tabs(); queue();
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
  addEventListener('resize', queue);
}
