// Entry: boot, router, shell (header + tabs), delegated events, lock, updates.
import { emo } from './faces.js';
import { fixLogos, fixColors } from './translit.js';
import { autoRules, autoHolidays, initPull, dropMini } from './extras2.js';
import { refreshWeather } from './weather.js';
import { S, ui, setUi, profiles, profileById, on, resume, flush, flushUi, hasAnyUser, settings, live, loadUi, put, newId } from './store.js';
import { db, persist } from './db.js';
import { dev } from './device.js';
import { setLang, getLang, L, fmtMoney, fmtShort, setHide, isHidden, fmtNum } from './i18n.js';
import { esc, todayISO } from './util.js';
import { moveLegacyFunds, find } from './data.js';
import { sheet, $, $$, acts, inputs, changes, submits, icon, LOGO, toast, countUp, closeSheet } from './ui.js';
import { setBrandOverrides } from './brand.js';
import { setHolidays } from './holidays.js';
import * as Auth from './pages/auth.js';
import * as Home from './pages/home.js';
import * as Accounts from './pages/accounts.js';
import * as Add from './pages/add.js';
import * as Detail from './pages/detail.js';
import * as More from './pages/more.js';
import * as Tax from './pages/tax.js';
import { autoFlow, autoBar } from './pages/wallet.js';
import { Need } from './pages/extras.js';
import * as Nominee from './pages/nominee.js';
import * as Lock from './pages/lock.js';
import * as Funds from './pages/funds.js';
import * as Charts from './pages/charts.js';
import * as Cards from './pages/cards.js';
import { snapToday } from './snap.js';
import { startCloud } from './cloud.js';
import { initUpdates } from './update.js';

const MAIN = ['home', 'accounts', 'funds', 'cards', 'menu', 'settings'];
const PEEK = {
  backup: ['shield', 'আপনার ডেটা আমি আগলে রাখি', 'I keep your data safe'], security: ['shield', 'লক ঠিক রাখুন, নিশ্চিন্তে থাকুন', 'Keep the lock on and relax'],
  settings: ['fix', 'নিজের মতো সাজিয়ে নিন', 'Make it yours'], tax: ['write', 'করের হিসাব আমি টুকে রাখছি', 'I am noting down your tax'],
  nominee: ['write', 'দরকারি তথ্য গুছিয়ে লিখছি', 'Writing everything down neatly'], navs: ['count', 'ফান্ডের দাম গুনে নিই', 'Counting your fund prices'],
  need: ['think', 'কোনটা ভাঙলে ক্ষতি কম, ভাবছি…', 'Thinking what is cheapest to break…'],
  archive: ['search', 'পুরোনো হিসাব খুঁজে দেখুন', 'Look through old accounts'],
};
const peek = n => { const k = PEEK[n]; return k ? `<div class="pg-peek">${emo(k[0], 56)}<p class="mut sm">${esc(L(k[1], k[2]))}</p></div>` : ''; };
const PAGES = {
  home: Home, accounts: Accounts, funds: Funds.Funds, navs: Funds.Navs, menu: More.Menu, add: Add, edit: Add, a: Detail, tax: Tax, nominee: Nominee, need: Need,
  archive: More.Archive, backup: More.Backup, security: More.Backup, settings: More.Settings, profiles: More.Profiles, records: More.Records, about: More.About, chart: Charts, cards: Cards.Cards, card: Cards.Card,
};
let route = { name: 'home', id: '' }, lastKey = '';

/* ---------- theme (per profile + per device) ---------- */
export function applyLook() {
  const p = profileById(S.profileId), d = dev.get(), h = document.documentElement;
  const accents = ['gold', 'emerald', 'sapphire', 'rose', 'violet', 'slate'];
  h.dataset.accent = accents.includes(p?.theme) ? p.theme : 'gold';
  const mode = p?.mode || 'dark';
  h.dataset.scheme = mode === 'dark' || mode === 'black' || (mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light'; h.dataset.black = mode === 'black' ? 'on' : '';
  { const hr = new Date().getHours(); h.dataset.tod = hr >= 5 && hr < 11 ? 'morning' : hr < 16 ? 'day' : hr < 19 ? 'eve' : 'night'; }
  { const mo = new Date().getMonth() + 1; h.dataset.season = mo >= 6 && mo <= 9 ? 'rain' : mo === 12 || mo <= 2 ? 'winter' : 'summer'; }
  h.dataset.size = 'm'; h.dataset.motion = 'on';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', h.dataset.scheme === 'dark' ? '#050816' : '#f5f2ea');
}

/* ---------- router ---------- */
const parse = () => { const [n = 'home', id = ''] = location.hash.replace(/^#\/?/, '').split('/'); return { name: PAGES[n] ? n : 'home', id: decodeURIComponent(id) }; };
export const go = (path, { replace = false } = {}) => { const [pn, pid] = path.split('/'); PAGES[pn]?.enter?.(pn, decodeURIComponent(pid || '')); const h = '#/' + path; if (replace) history.replaceState(null, '', h); else if (location.hash !== h) history.pushState(null, '', h); render(); window.scrollTo(0, 0); };
export const back = () => (history.length > 1 ? history.back() : go('home', { replace: true }));
export const rerender = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };
window.addEventListener('popstate', () => { if ($('#sheet')) closeSheet(); render(); });
window.addEventListener('stiwx', () => { if (!$('#sheet') && (location.hash === '' || location.hash === '#/' || location.hash.startsWith('#/home'))) rerender(); });
acts.go = el => go(el.dataset.to);
acts.homeRefresh = () => { closeSheet(); go('home'); refreshWeather(true); import('./cloud.js').then(m => m.syncNow()).catch(() => {}); };
acts.back = () => back();

/* ---------- shell ---------- */
function header() {
  const p = profileById(S.profileId), name = p?.name || '';
  if (MAIN.includes(route.name)) {
    return `<header class="top"><button class="brandmark" data-act="homeRefresh" aria-label="${esc(L('হোমে যান', 'Go home'))}">${LOGO(34)}<b class="gold">Save, Track, &amp; Invest</b></button>
      <button class="ib" data-act="toggleHide" aria-label="${esc(L('অঙ্ক লুকান', 'Hide amounts'))}">${icon(isHidden() ? 'eyeoff' : 'eye')}</button>
      <button class="ib" data-act="lockNow" aria-label="${esc(L('লক করুন', 'Lock'))}">${icon('lock')}</button>
      <button class="avatar" data-act="go" data-to="profiles" aria-label="${esc(L('প্রোফাইল', 'Profile'))}" style="${p?.photo ? `background:url(${esc(p.photo)}) center/cover;color:transparent` : ''}">${esc([...name][0] || '?')}</button></header>`;
  }
  return `<header class="top"><button class="ib" data-act="back" aria-label="${esc(L('পেছনে', 'Back'))}">${icon('back')}</button><div class="ttl" id="pgTitle"></div><button class="ib bare" data-act="homeRefresh" aria-label="${esc(L('হোমে যান', 'Go home'))}">${LOGO(28)}</button></header>`;
}
const tab = (to, ic, bn, en) => `<button class="t ${route.name === to ? 'on' : ''}" data-act="go" data-to="${to}">${icon(ic)}<span>${esc(L(bn, en))}</span></button>`;
/* the + button stays fixed in the middle; the other tabs scroll sideways (same bar on phone and computer) */
const dock = () => `<nav class="dock"><div class="dsc">${tab('home', 'home', 'ড্যাশবোর্ড', 'Dashboard')}${tab('accounts', 'wallet', 'হিসাব', 'Accounts')}<i class="gap"></i>${tab('funds', 'fund', 'ফান্ড', 'Funds')}${tab('cards', 'card', 'কার্ড', 'Cards')}${tab('menu', 'grid', 'বিবিধ', 'Misc')}${tab('settings', 'sliders', 'সেটিংস', 'Settings')}</div><button class="plus" data-act="go" data-to="add" aria-label="${esc(L('নতুন যোগ করুন', 'Add new'))}">${icon('plus')}</button></nav>`;
/* five slots are visible; the active tab always stays in view (never under the fixed +); a gentle nudge every 5 minutes shows that the bar scrolls */
const dockFocus = () => { const sc = document.querySelector('.dsc'); if (!sc) return; const kids = [...sc.children], i = kids.findIndex(k => k.classList.contains('on')), w = sc.clientWidth / 5, start = i >= 5 ? 2 : 0; sc.style.scrollSnapType = 'none'; sc.scrollLeft = start * w; sc.style.scrollSnapType = ''; };
let nudgeAt = 0;
const dockNudge = () => { const sc = document.querySelector('.dsc'); if (!sc || document.hidden || document.getElementById('sheet') || Date.now() - nudgeAt < 20000) return; const home = sc.scrollLeft, w = sc.clientWidth / 5, to = home > w * 1.5 ? 0 : w * 2; sc.style.scrollSnapType = 'none'; sc.scrollTo({ left: to, behavior: 'smooth' }); setTimeout(() => { sc.scrollTo({ left: home, behavior: 'smooth' }); setTimeout(() => { sc.style.scrollSnapType = ''; }, 600); }, 1100); };
setInterval(dockNudge, 5 * 60 * 1000); setTimeout(dockNudge, 7000);
document.addEventListener('touchstart', e => { if (e.target.closest?.('.dsc')) nudgeAt = Date.now(); }, { passive: true }); document.addEventListener('wheel', e => { if (e.target.closest?.('.dsc')) nudgeAt = Date.now(); }, { passive: true });
function render() {
  route = parse();
  const root = $('#app');
  if (!S.user) return Auth.show();
  if (!S.profileId) return Auth.pickProfile();
  hideAuth();
  const mod = PAGES[route.name]; if (route.name !== 'home') dropMini();
  const out = mod.html(route.id), key = route.name + '/' + route.id, fresh = key !== lastKey; lastKey = key;
  root.innerHTML = header() + `<main class="page${fresh ? ' stg' : ''}" style="${fresh ? '' : 'animation:none'}">${peek(route.name)}${out.body}</main>`  + (MAIN.includes(route.name) ? dock() : '');
  const t = $('#pgTitle'); if (t) t.textContent = out.title || '';
  document.title = (out.title ? out.title + ' · ' : '') + 'Save, Track, & Invest';
  out.after?.($('main'));
  dockFocus();
  countUp(root, v => fmtMoney(Math.round(v)));
}
function hideAuth() { $('#authRoot').innerHTML = ''; }

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = acts[el.dataset.act]; if (!fn) return;
  if (el.tagName === 'A') e.preventDefault();
  Promise.resolve().then(() => fn(el, e)).catch(err => { console.error(err); toast(L('কিছু একটা ভুল হয়েছে', 'Something went wrong')); });
});
document.addEventListener('input', e => { const el = e.target.closest('[data-input]'); if (el) inputs[el.dataset.input]?.(el, e); });
document.addEventListener('change', e => { const el = e.target.closest('[data-change]'); if (el) changes[el.dataset.change]?.(el, e); });
document.addEventListener('submit', e => { const f = e.target.closest('[data-submit]'); if (!f) return; e.preventDefault(); Promise.resolve().then(() => submits[f.dataset.submit]?.(f, e)).catch(err => { console.error(err); toast(L('কিছু একটা ভুল হয়েছে', 'Something went wrong')); }); });
acts.toggleHide = () => { setHide(!isHidden()); rerender(); };

/* ---------- session / profile ---------- */
export const offers = () => { if (!S.profileId || $('#sheet')) return; More.bioOffer(); };
/** Three quiet cards, once per device: what the app does, in pictures. */
export function introOnce() {
  if (dev.get().introSeen) return offers(); dev.set({ introSeen: true });
  const pages = [['wallet', L('সব সঞ্চয় এক জায়গায়', 'All savings in one place'), L('এফডিআর, ডিপিএস, সঞ্চয়পত্র, ফান্ড — যোগ করলেই হিসাব নিজে হয়।', 'FDR, DPS, certificates, funds — add them and the maths is done for you.')], ['bell', L('সময়মতো মনে করায়', 'Reminds you in time'), L('কিস্তি, সুদ, মেয়াদ — হোমে শুধু আজকের কাজ দেখায়।', 'Instalments, interest, maturity — Home shows only what needs doing today.')], ['lock', L('আপনার তথ্য আপনার কাছেই', 'Your data stays with you'), L('পিন বা আঙুলের ছাপে বন্ধ, কোথাও পাঠানো হয় না।', 'Locked with PIN or fingerprint. Nothing is sent anywhere.')]];
  let i = 0; const draw = () => { const [ic, h, t] = pages[i]; sheet(`<div style="text-align:center"><div class="tic" style="--c:#e9c46a;width:72px;height:72px;margin:0 auto 14px">${icon(ic)}</div><h3>${esc(h)}</h3><p class="mut" style="margin:8px 0 18px">${esc(t)}</p><div class="steps" style="justify-content:center;margin-bottom:16px">${pages.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div><button class="btn block" data-act="introNext">${esc(i < 2 ? L('পরের', 'Next') : L('শুরু করি', "Let's start"))}</button></div>`); };
  acts.introNext = () => { if (i < 2) { i++; draw(); } else { closeSheet(); setTimeout(offers, 600); } }; draw();
}
export function enterProfile(id) {
  const p = profileById(id); if (!p) return false;
  S.profileId = id; setUi({ profileId: id });
  setLang(p.lang || 'bn'); applyLook(); try { fixLogos(); fixColors(); refreshWeather(); autoRules(); autoHolidays(); } catch (e) { console.error(e); }
  setBrandOverrides(settings().bankColors, settings().bankLogos); setHolidays(settings().holidays);
  go('home', { replace: true }); return true;
}
export function afterLogin() {
  const list = profiles();
  const want = ui.profileId && profileById(ui.profileId) ? ui.profileId : null;
  if (want) enterProfile(want);
  else if (list.length === 1) enterProfile(list[0].id);
  else render();
  moveLegacyFunds().then(n => { if (n) { toast(L(`${fmtNum(n)}টি SIP/Lump sum এখন ফান্ড সেকশনে`, `${fmtNum(n)} SIP/lump sum moved to Funds`)); rerender(); } }).catch(() => {});
  { const n = autoFlow(); if (n) { autoBar(n); rerender(); } }
  snapToday(); setTimeout(offers, 2500);
}
/* another device saved something: refresh what is on screen — unless you are typing or a sheet is open (then it is applied when you finish) */
let pendingRemote = false;
const idle = () => !document.getElementById('sheet') && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
const applyRemote = () => { if (!pendingRemote || !S.user || !idle()) return; pendingRemote = false; rerender(); };
setInterval(applyRemote, 1500);
on(ev => { if (ev === 'remote') { pendingRemote = true; applyRemote(); } });
on(ev => { if (ev === 'login') afterLogin(); if (ev === 'logout') { S.profileId = null; setLang(dev.get().lang); applyLook(); location.hash = ''; render(); } });

/* ---------- lock ---------- */
let locked = false;
export const isLocked = () => locked;
export function lockNow() { if (!S.user || locked) return; locked = true; Lock.show(() => { locked = false; touch(); }); }
const touch = () => dev.set({ lastActive: Date.now() });
let tt = 0; ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => { if (Date.now() - tt > 5000) { tt = Date.now(); if (!locked) touch(); } }, { passive: true }));
const mins = () => Number(dev.get().lockMinutes) || 0;
function maybeLock() { if (S.user && !locked && mins() > 0 && Date.now() - (dev.get().lastActive || 0) > mins() * 60000) lockNow(); }
const cover = on_ => { let c = document.getElementById('cover'); if (on_ && S.user) { if (!c) { c = document.createElement('div'); c.id = 'cover'; c.innerHTML = LOGO(64); document.body.appendChild(c); } } else c?.remove(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { cover(true); flush(); flushUi(); touch(); } else { cover(false); maybeLock(); } });
setInterval(maybeLock, 20000);
acts.lockNow = () => lockNow();

/* ---------- boot ---------- */
(async function boot() {
  await dev.hydrate(); persist();
  const d = dev.get(); setLang(d.lang); applyLook();
  initUpdates(); startCloud(); initPull(() => { refreshWeather(true); rerender(); });
  let ok = false;
  try { ok = await resume(); } catch (e) { console.error(e); }
  const t0 = performance.now(), done = () => { const b = $('#boot'); const wait = Math.max(300, 2600 - (performance.now() - (window.__t0 || 0))); setTimeout(() => b?.classList.add('off'), wait); setTimeout(() => b?.remove(), wait + 700); };
  if (ok) { afterLogin(); maybeLock(); } else render();
  done();
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyLook);
  if (!('serviceWorker' in navigator)) return;
  try { await navigator.serviceWorker.register('sw.js'); } catch { /* offline mode unavailable */ }
})();

