// UI toolkit: DOM helpers, line icons, toast, sheets, router, count-up. No framework, no build step.
import { esc, setHtml } from './util.js';
import { L, fmtNum } from './i18n.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const acts = {}, inputs = {}, changes = {}, submits = {};      // data-act / data-input / data-change / data-submit handlers

/* ---------- icons (own set, 24px, round strokes) ---------- */
const P = {
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
  home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1z"/>',
  wallet: '<path d="M4 7a2 2 0 0 1 2-2h11v3"/><rect x="3" y="8" width="18" height="12" rx="3"/><circle cx="16.5" cy="14" r="1.2"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  back: '<path d="M14 5l-7 7 7 7"/>',
  next: '<path d="M10 5l7 7-7 7"/>',
  down: '<path d="M5 10l7 7 7-7"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeoff: '<path d="M4 4l16 16M9.8 6A9 9 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.6 3.3M6.2 7.6C3.8 9.3 2.5 12 2.5 12S6 18.5 12 18.5a9 9 0 0 0 3.7-.8M10 10a2.8 2.8 0 0 0 4 4"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/>',
  finger: '<path d="M12 4a6 6 0 0 0-6 6v2M12 4a6 6 0 0 1 6 6v3a8 8 0 0 1-1.5 4.5M9 12v2a6 6 0 0 0 1 3.5M12 9a2 2 0 0 0-2 2v2a9 9 0 0 0 2 5.5M12 9a2 2 0 0 1 2 2v2.5a12 12 0 0 1-.8 4"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  edit: '<path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z"/>',
  trash: '<path d="M4 7h16M10 7V4.5h4V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  download: '<path d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14"/>',
  upload: '<path d="M12 16V5m0 0L8 9m4-4l4 4M5 20h14"/>',
  print: '<path d="M7 9V4h10v5M7 17H5a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 5 9h14a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 19 17h-2"/><rect x="7" y="14" width="10" height="6" rx="1"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/>',
  user: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
  users: '<circle cx="9" cy="8.5" r="3.3"/><path d="M3 20a6 6 0 0 1 12 0M16 5.5a3.3 3.3 0 0 1 0 6M18 14a6 6 0 0 1 3 6"/>',
  archive: '<rect x="3.5" y="4" width="17" height="5" rx="1.5"/><path d="M5 9v9.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V9M10 13h4"/>',
  refresh: '<path d="M19.5 12A7.5 7.5 0 0 0 6.2 7.2M4.5 4v3.5H8M4.5 12a7.5 7.5 0 0 0 13.3 4.8M19.5 20v-3.5H16"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/>',
  share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>',
  out: '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 16l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  warn: '<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>',
  /* account kinds */
  bank: '<path d="M3 9l9-5 9 5M5 9v9M9.5 9v9M14.5 9v9M19 9v9M3 20h18"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="M14.5 9.2c-.6-.8-1.5-1.2-2.6-1.2-1.5 0-2.6.8-2.6 2s1 1.7 2.7 2c1.7.3 2.7.8 2.7 2s-1.1 2-2.7 2c-1.2 0-2.2-.5-2.8-1.4M12 6.5V8M12 16v1.5"/>',
  repeat: '<path d="M17 3l3 3-3 3M4 11V9.5A3.5 3.5 0 0 1 7.5 6H20M7 21l-3-3 3-3M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
  drop: '<path d="M12 3.5s6 6.3 6 10.5a6 6 0 0 1-12 0C6 9.800 12 3.500 12 3.500z"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5" transform="translate(0 -1)"/>',
  leaf: '<path d="M5 19C5 9 11 4 20 4c0 9-5 15-15 15zM5 19c3-5 6-8 10-10"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  safe: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="12" cy="12" r="3.5"/><path d="M12 8.5v1M12 14.5v1M8.5 12h1M14.5 12h1"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="M4 8l8 6 8-6"/>',
  piggy: '<path d="M5 12a7 6 0 0 1 12-3.500l3 .5v4l-2 1.500v2.500h-3v-1.500H10V18H7v-2.500A6 6 0 0 1 5 12zM15.500 11.500h.01M3 11v2"/>',
  card: '<rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="M3 10h18M7 15h3"/>',
  umbrella: '<path d="M3 12a9 8 0 0 1 18 0zM12 12v6.500a2 2 0 0 0 4 0"/>',
  heart: '<path d="M12 20s-8-4.500-8-10.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8 2.500C20 15.500 12 20 12 20z"/>',
  building: '<path d="M5 20V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v15M15 10h3a1 1 0 0 1 1 1v9M3 20h18M8.500 8h3M8.500 12h3M8.500 16h3"/>',
  doc: '<path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5M9 13h6M9 17h6"/>',
  fund: '<path d="M4 20V9M10 20V4M16 20v-8M22 20V7" transform="translate(-2 0)"/>',
  cart: '<path d="M3 4h2.5l2 11h10l2-8H7"/><circle cx="9.5" cy="19" r="1.4"/><circle cx="16.5" cy="19" r="1.4"/>',
  sell: '<path d="M4 20V10a1 1 0 0 1 1-1h6M20 4l-8 8M20 4h-5.5M20 4v5.5M14 20h6"/>',
  gift: '<rect x="3.5" y="9" width="17" height="11" rx="2"/><path d="M12 9v11M3.5 13.5h17M12 9C9 9 8 4.500 10.500 4.500 12.500 4.500 12 9 12 9zM12 9c3 0 4-4.500 1.500-4.500C11.500 4.500 12 9 12 9z"/>',
  play: '<circle cx="12" cy="12" r="8.5"/><path d="M10 8.500l5 3.500-5 3.500z"/>',
  split: '<path d="M12 4v5M12 9L6 20M12 9l6 11M4 20h4M16 20h4"/>',
  gold: '<path d="M7 7h10l3 10H4zM9.500 11.500h5"/>',
  silver: '<circle cx="9" cy="14" r="5.500"/><path d="M13.500 9.500A5.500 5.500 0 1 1 16 20M6.500 14h5"/>',
  usd: '<rect x="2.500" y="6" width="19" height="12" rx="2.500"/><circle cx="12" cy="12" r="2.800"/><path d="M6 9.500v.01M18 14.500v.01"/>',
  btc: '<circle cx="12" cy="12" r="9"/><path d="M10 7.500v9M9 8h4.200a2 2 0 0 1 0 4H9m4.500 0a2.200 2.200 0 0 1 0 4.500H9M11 6.500v1M13 6.500v1M11 16.500v1M13 16.500v1"/>',
  flat: '<rect x="5" y="3.500" width="14" height="17" rx="1.500"/><path d="M9 8h.01M15 8h.01M9 12h.01M15 12h.01M10 20.500v-4h4v4"/>',
  land: '<path d="M3 8l6-3 6 3 6-3v11l-6 3-6-3-6 3zM9 5v11M15 8v11"/>',
  fin: '<path d="M5 20V9M10 20V4M15 20v-7M20 20V7"/>',
  dots: '<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>',
};
export const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || P.dots}</svg>`;

/** one compact coloured row (icon tile, title + small lines, amount, optional progress ring) · used by lists everywhere */
export const crow = ({ ic = 'dots', logo = '', col = '#12b886', title = '', sub = '', note = '', amt = '', pct = null, to = '', act = 'go', late = false, initial = '', tag = '', stamp = '' }) => `<button class="acc crw${late ? ' late' : ''}" style="--tc:${col}" data-act="${act}" data-to="${esc(to)}"><span class="lgr">${pct != null ? ring(pct, { size: 52, color: col, late }) : ''}<span class="tic" style="--c:${col}">${logo ? `<img src="${logo}" alt="">` : initial ? `<b class="ini">${esc([...String(initial).trim()][0] || '?')}</b>` : icon(ic)}</span></span><span class="nm"><span class="tl"><b>${esc(title)}</b>${stamp}</span>${sub || tag ? `<small>${esc(sub)}${tag}</small>` : ''}${note ? `<small class="stt">${esc(note)}</small>` : ''}</span><span class="am"><b>${esc(amt)}</b></span><span class="gnx">${icon('next')}</span></button>`;

/** ▲▼ change chip: green when it is good news (assets up, liabilities down) */
export const delta = (d, text, goodWhenUp = true) => Math.abs(d) < 1 ? '' : `<span class="dchip ${(d > 0) === goodWhenUp ? 'g' : 'b'}">${d > 0 ? '▲' : '▼'} ${esc(text)}</span>`;

/* ---------- logo (also used for the app icons) ---------- */
let logoN = 0;
export const LOGO = (s = 56) => { const p = `lg${++logoN}`; return `<svg class="logo" width="${s}" height="${s}" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="${p}t" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#3a1c8c"/><stop offset="1" stop-color="#7b4dff"/></linearGradient><linearGradient id="${p}a" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#2ce5c0"/><stop offset="1" stop-color="#0c9c8a"/></linearGradient><linearGradient id="${p}b" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ff9d6c"/><stop offset="1" stop-color="#f0437a"/></linearGradient><linearGradient id="${p}c" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#dce3ff"/></linearGradient></defs><rect width="100" height="100" rx="24" fill="url(#${p}t)"/><rect x="26" y="20" width="48" height="32" rx="7" fill="url(#${p}a)" transform="rotate(-12 50 36)"/><rect x="24" y="31" width="52" height="34" rx="7" fill="url(#${p}b)" transform="rotate(-4 50 48)"/><rect x="21" y="44" width="58" height="37" rx="8" fill="url(#${p}c)"/><rect x="28" y="52" width="11" height="8" rx="2" fill="#f2b233"/><path d="M29 72l11-6 8 4 20-13" stroke="#4b2ac2" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`; };

/* ---------- toast ---------- */
let toastT;
export function toast(msg) {
  let el = $('#toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  const ok = /✓\s*$/.test(msg), warn = !ok && /(পাইনি|পারেনি|ভুল|দিন|আগে|দরকার|না$|Couldn't|Can't|Cannot|Enter |Add |Wrong|Invalid|first|failed|Failed|error)/.test(msg);
  const ico = ok ? '<path d="M7 12.5l3.4 3.4L17 9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' : warn ? '<path d="M12 7v6M12 16.6v.4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>' : '<path d="M12 11v5M12 7.6v.4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>';
  el.className = ''; el.innerHTML = `<svg class="ttk ${ok ? 'ok' : warn ? 'wn' : 'in'}" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".35"/>${ico}</svg><span></span><i class="tline"></i>`;
  el.children[1].textContent = msg.replace(/\s*✓\s*$/, ''); void el.offsetWidth; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2600);
}

/* ---------- bottom sheet ---------- */
export function sheet(html, { onClose } = {}) {
  closeSheet();
  const w = document.createElement('div'); w.id = 'sheet'; setHtml(w, `<div class="sh-bg" data-act="closeSheet"></div><div class="sh-box" role="dialog" aria-modal="true"><i class="sh-grab"></i>${html}</div>`);
  w._onClose = onClose; w._from = document.activeElement; document.body.appendChild(w); finishMoney(w);
  w.querySelector('.sh-box').setAttribute('tabindex', '-1');
  { const box = w.querySelector('.sh-box'), g = w.querySelector('.sh-grab'); let y0 = 0, dy = 0, on = false;
    const st = e => { on = true; y0 = e.clientY; dy = 0; box.style.transition = 'none'; try { g.setPointerCapture(e.pointerId); } catch {} };
    const mv = e => { if (!on) return; dy = Math.max(0, e.clientY - y0); box.style.transform = `translateY(${dy}px)`; };
    const en = () => { if (!on) return; on = false; box.style.transition = ''; if (dy > 90) closeSheet(); else box.style.transform = ''; };
    g.addEventListener('pointerdown', st); g.addEventListener('pointermove', mv); g.addEventListener('pointerup', en); g.addEventListener('pointercancel', en); } document.body.classList.add('noscroll');
  requestAnimationFrame(() => w.classList.add('on'));
  const f = $('input:not([type=hidden]),select', w); if (f && matchMedia('(pointer:fine)').matches) f.focus(); else w.querySelector('.sh-box').focus({ preventScroll: true });
}
/* keyboard: Esc closes the sheet, Tab stays inside it */
document.addEventListener('keydown', e => {
  const w = $('#sheet'); if (!w) return;
  if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
  if (e.key !== 'Tab') return;
  const f = [...w.querySelectorAll('a[href],button:not([disabled]),input:not([type=hidden]):not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x => x.offsetParent);
  if (!f.length) return; const a = f[0], z = f[f.length - 1];
  if (e.shiftKey && (document.activeElement === a || document.activeElement === w.querySelector('.sh-box'))) { e.preventDefault(); z.focus(); }
  else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
});
export function closeSheet() { const w = $('#sheet'); if (!w) return; w._onClose?.(); const from = w._from; w.remove(); document.body.classList.remove('noscroll'); try { if (from && from.isConnected && from !== document.body) from.focus({ preventScroll: true }); } catch {} }
acts.closeSheet = closeSheet;
export function confirmSheet({ title, text, ok, danger = false, item = '', amt = '', days = 0 }) {
  return new Promise(res => {
    let done = false; const fin = v => { if (done) return; done = true; res(v); };
    sheet(`<h3>${esc(title)}</h3>${item ? `<div class="cfitem"><b>${esc(item)}</b>${amt ? `<span>${esc(amt)}</span>` : ''}</div>` : ''}${text ? `<p class="mut">${esc(text)}</p>` : ''}${days ? `<div class="cfdays"><span class="ring3"><b>${esc(fmtNum(days))}</b></span><small>${esc(L(`দিন রিসাইকেল বিনে থাকবে · চাইলে ফিরিয়ে আনতে পারবেন`, `days in the recycle bin · you can restore it`))}</small></div>` : ''}<div class="row2"><button class="btn soft" data-act="cfNo">${esc('×')}</button><button class="btn ${danger ? 'bad' : ''}" data-act="cfYes">${esc(ok)}</button></div>`, { onClose: () => fin(false) });
    acts.cfYes = () => { fin(true); closeSheet(); }; acts.cfNo = () => closeSheet();
  });
}

/* ---------- small html helpers ---------- */
export const fld = (label, inner, hint = '') => `<label class="fld"><span class="lb">${esc(label)}</span>${inner}${hint ? `<span class="hi">${esc(hint)}</span>` : ''}</label>`;
export const kv = (k, v, cls = '') => `<div class="kv ${cls}"><span>${esc(k)}</span><b>${v}</b></div>`;
export const bar = (pct, late) => `<div class="bar${late ? ' late' : ''}"><i style="width:${Math.max(2, Math.min(100, Math.round(pct * 100)))}%"></i></div>`;

/* ---------- count-up numbers: <b data-count="123456">…</b> ---------- */
/* a money string drawn the banking way: small raised ৳, paisa small and light */
const MONEY = /^(−?)৳([০-৯\d,]+)(\.[০-৯\d]{1,2})?$/;
export function moneyHTML(t) { const m = MONEY.exec(t); return m ? `${m[1]}<span class="cur">৳</span>${m[2]}${m[3] ? `<span class="ps">${m[3]}</span>` : ''}` : esc(t); }
const PAISA = /(৳\s?[০-৯\d,]+)(\.[০-৯\d]{2})(?![০-৯\d])/g;
export function finishMoney(root) {
  for (const el of $$('main b, main .big, main .gm, main .am', root)) { if (el.firstElementChild) continue; const t = el.textContent.trim(); if (MONEY.test(t)) el.innerHTML = moneyHTML(t); }
  /* every other ৳ amount in the page: the two paisa digits become small and light (text nodes only, so markup and attributes stay untouched) */
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), hits = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) { PAISA.lastIndex = 0; if (PAISA.test(n.nodeValue) && !n.parentElement.closest('svg,script,style,textarea,option,.ps,.cur')) hits.push(n); }
  for (const n of hits) {
    const frag = document.createDocumentFragment(), t = n.nodeValue; let i = 0; PAISA.lastIndex = 0;
    for (let m = PAISA.exec(t); m; m = PAISA.exec(t)) { frag.append(t.slice(i, m.index) + m[1]); const s = document.createElement('span'); s.className = 'ps'; s.textContent = m[2]; frag.append(s); i = m.index + m[0].length; }
    frag.append(t.slice(i)); n.replaceWith(frag);
  }
}
export function countUp(root, fmt) {
  if (document.documentElement.dataset.motion !== 'on') return;
  for (const el of $$('[data-count]', root)) {
    const to = Number(el.dataset.count) || 0, t0 = performance.now(), dur = 700;
    const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.innerHTML = moneyHTML(fmt(k < 1 ? Math.round(to * e) : to)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
}

/* ---------- progress ring: pct 0..1 ---------- */
export const ring = (pct, { size = 44, color = '', late = false, label = '' } = {}) => `<span class="ring${late ? ' late' : ''}" style="--s:${size}px;--p:${(131.9 * Math.max(0.02, Math.min(1, pct || 0))).toFixed(1)}${color ? `;--c:${color}` : ''}"><svg viewBox="0 0 50 50"><circle class="tr" cx="25" cy="25" r="21"/><circle class="pg" cx="25" cy="25" r="21"/></svg>${label ? `<b>${label}</b>` : ''}</span>`;
export const tickSvg = '<svg viewBox="0 0 64 64" width="66" height="66"><circle cx="32" cy="32" r="30" fill="var(--ok)" opacity=".18"/><circle cx="32" cy="32" r="30" fill="none" stroke="var(--ok)" stroke-width="3"/><path class="tick" d="M19 33l9 9 17-19" fill="none" stroke="var(--ok)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';


export function stamp(t) { const e = document.createElement('div'); e.className = 'stamp'; e.textContent = t; document.body.appendChild(e); setTimeout(() => e.remove(), 1300); }

