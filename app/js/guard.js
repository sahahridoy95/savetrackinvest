// Small safety nets that apply to the whole app (no screen of its own):
//  · big amounts shrink to fit (never clipped) · keyboard never covers a sheet's Save button
//  · weak phones get a lighter look automatically · same-device tabs stay in step
import { on, reloadFromDisk } from './store.js';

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
const ACT = { closeSheet: ['বন্ধ', 'Close'], back: ['পিছনে', 'Back'], go: ['খুলুন', 'Open'], eye: ['টাকা দেখান/লুকান', 'Show or hide amounts'], toggleHide: ['টাকা দেখান/লুকান', 'Show or hide amounts'] };
function aria() { document.querySelectorAll('.hero .big:not([aria-live]),.today .big:not([aria-live])').forEach(e => e.setAttribute('aria-live', 'polite'));
  const bn = document.documentElement.lang !== 'en'; for (const b of document.querySelectorAll('button:not([aria-label]),a[data-act]:not([aria-label])')) { if (b.textContent.trim() || !b.querySelector('svg,img,i')) continue; const t = b.getAttribute('title') || (ACT[b.dataset.act] || [])[bn ? 0 : 1] || (b.dataset.act || '').replace(/([A-Z])/g, ' $1').toLowerCase(); if (t) b.setAttribute('aria-label', t); } }
const queue = () => { if (!raf) raf = requestAnimationFrame(() => { fitAll(); logoBack(); aria(); }); };

/* keyboard: lift the sheet by the keyboard height (visualViewport) and keep the focused field in view */
function keyboard() {
  const vv = window.visualViewport; if (!vv) return;
  const set = () => document.documentElement.style.setProperty('--kb', Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) + 'px');
  vv.addEventListener('resize', set); vv.addEventListener('scroll', set); set();
  document.addEventListener('focusin', e => { if (e.target.closest?.('#sheet') && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) setTimeout(() => e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 280); });
}

/* weak phone (≤2 GB memory) or Data Saver: fewer gradients, shadows and animations — decided by the app, no switch */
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
  new MutationObserver(queue).observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
  addEventListener('resize', queue);
}
