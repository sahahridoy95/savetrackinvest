// Entry: boot, router, shell (header + tabs), delegated events, lock, updates.
import { fixLogos, fixColors } from './logorepair.js';
import { autoRules, autoHolidays, initPull, dropMini, initMini, initOffline } from './shellextras.js';
import { refreshWeather } from './weather.js';
import { refreshDse } from './dse.js';
import { S, ui, setUi, profiles, profileById, on, resume, flush, flushUi, settings } from './store.js';
import { persist } from './db.js';
import { dev } from './device.js';
import { setLang, L, fmtMoney, setHide, isHidden, fmtNum } from './i18n.js';
import { esc, setHtml } from './util.js';
import { moveLegacyFunds, alerts, activeRows, nowOf, accTitle, bankShort, LIAB_TYPES } from './data.js';
import { sheet, $, acts, inputs, changes, submits, icon, LOGO, toast, countUp, finishMoney, closeSheet } from './ui.js';
import { setBrandOverrides } from './brand.js';
import { setHolidays } from './holidays.js';
import * as Auth from './pages/auth.js';
import * as Home from './pages/home.js';
import * as Accounts from './pages/accounts.js';
import * as Add from './pages/add.js';
import * as Detail from './pages/detail.js';
import * as More from './pages/more.js';
import * as Tax from './pages/tax.js';
import { Need } from './pages/extras.js';
import * as Nominee from './pages/nominee.js';
import * as Lock from './pages/lock.js';
import './fieldhints.js';
import './calcbar.js';
import { dateCheck } from './smsgoals.js';
import { startGuard } from './safetynets.js';
import * as Funds from './pages/funds.js';
import * as Charts from './pages/charts.js';
import * as Cards from './pages/cards.js';
import * as SearchP from './pages/search.js';
import { Clean } from './pages/clean.js';
import * as Hub from './pages/hub.js';
import * as Calendar from './pages/calendar.js';
import { autoBondCheck } from './bondcheck.js';
import './pages/real.js';
import { offerPush, syncPush } from './push.js';
import { autoBackup } from './autobak.js';
import * as People from './pages/people.js';
import { snapToday } from './snap.js';
import { startCloud, onCloud, cloud } from './cloud.js';
const paintDot = () => { const e = document.getElementById('sdot'); if (e) { e.dataset.s = cloud.state; e.title = ({ ok: L('সিঙ্ক হয়েছে', 'Synced'), syncing: L('সিঙ্ক হচ্ছে…', 'Syncing…'), offline: L('অফলাইন · ইন্টারনেট এলে নিজে সিঙ্ক হবে', 'Offline · will sync when online') })[cloud.state] || ''; } };
onCloud(paintDot); setInterval(paintDot, 3000);
import { initUpdates } from './update.js';

const MAIN = ['home', 'assets', 'liabs', 'accounts', 'funds', 'cards', 'loans', 'lends', 'borrows', 'menu', 'settings'];
const TAB = { balance: 'assets', dev: 'menu', accounts: 'assets', archive: 'assets', clean: 'menu', pstmt: 'assets', funds: 'assets', lends: 'assets', cards: 'liabs', loans: 'liabs', borrows: 'liabs', settings: 'menu' };            // which bottom tab stays lit on a sub-page
const CRUMB = { accounts: ['assets', 'সম্পদ', 'Assets'], funds: ['assets', 'সম্পদ', 'Assets'], cards: ['liabs', 'দায়', 'Liabilities'], loans: ['liabs', 'দায়', 'Liabilities'], borrows: ['liabs', 'দায়', 'Liabilities'], pstmt: ['assets', 'সম্পদ', 'Assets'], lends: ['assets', 'সম্পদ', 'Assets'] };
const PAGES = {
  home: Home, calendar: Calendar, assets: Hub.Assets, liabs: Hub.Liabs, balance: Hub.Balance, loans: Hub.Loans, lends: People.Lends, borrows: People.Borrows, pstmt: People.Pstmt, search: SearchP.Search, person: People.Person, accounts: Accounts, funds: Funds.Funds, navs: Funds.Navs, menu: More.Menu, add: Add, edit: Add, a: Detail, tax: Tax, nominee: Nominee, need: Need,
  archive: More.Archive, clean: Clean, backup: More.Backup, security: More.Backup, settings: More.Settings, profiles: More.Profiles, records: More.Records, about: More.About, chart: Charts, cards: Cards.Cards, card: Cards.Card,
};
let route = { name: 'home', id: '' }, lastKey = '';

/* ---------- theme (per profile + per device) ---------- */
export function applyLook() {
  const p = profileById(S.profileId), d = dev.get(), h = document.documentElement;
  const accents = ['emerald', 'sapphire', 'violet', 'ash', 'sand', 'ruby'];
  let kept = null; try { kept = JSON.parse(localStorage.getItem('sti_look') || 'null'); } catch { /* ignore */ }
  const th = p ? (p.theme === 'slate' ? 'ash' : p.theme) : kept?.a; h.dataset.accent = accents.includes(th) ? th : 'sapphire';
  const mode = p ? (p.mode || 'light') : (kept ? (kept.b === 'on' ? 'black' : kept.s) : 'light');
  h.dataset.scheme = mode === 'dark' || mode === 'black' || (mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light'; h.dataset.black = mode === 'black' ? 'on' : '';
  { const mo = new Date().getMonth() + 1; h.dataset.season = mo >= 6 && mo <= 9 ? 'rain' : mo === 12 || mo <= 2 ? 'winter' : 'summer'; }
  h.dataset.motion = (matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.deviceMemory && navigator.deviceMemory <= 2)) ? 'off' : 'on';
  try { localStorage.setItem('sti_look', JSON.stringify({ a: h.dataset.accent, s: h.dataset.scheme, b: h.dataset.black })); } catch { /* ignore */ }
  { let c = h.dataset.scheme === 'dark' ? '#0a1b19' : '#eef5ef'; try { const t = document.createElement('i'); t.style.cssText = 'position:fixed;width:1px;height:1px;background:var(--bg)'; document.body.appendChild(t); const k = getComputedStyle(t).backgroundColor; t.remove(); const cv = document.createElement('canvas'); cv.width = cv.height = 1; const x = cv.getContext('2d'); x.fillStyle = k; x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; c = '#' + [...d].slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join(''); } catch { /* keep default */ } document.querySelector('meta[name=theme-color]')?.setAttribute('content', c); }
  try { screen.orientation?.lock?.('portrait').catch(() => {}); } catch {}
}

/* ---------- router ---------- */
const parse = () => { const [n = 'home', id = ''] = location.hash.replace(/^#\/?/, '').split('/'); return { name: PAGES[n] && !(S.decoy && ['security', 'backup', 'clean'].includes(n)) ? n : 'home', id: decodeURIComponent(id) }; };
let depth = history.state?.n || 0; // in-app steps taken, so Back can return to where the user came from
const scrollMem = new Map(), openMem = new Map();
const saveView = () => { try { if (!lastKey) return; scrollMem.set(lastKey, window.scrollY); openMem.set(lastKey, [...document.querySelectorAll('main details')].map(d => d.open)); } catch { /* ignore */ } };
/* page changes cross-fade where the browser can (View Transitions); elsewhere they simply switch */
/* press and hold Assets / Debts in the bottom bar: a quick look at the biggest accounts, one tap to open */
document.addEventListener('contextmenu', e => {
  const t = e.target.closest?.('.dock .t[data-to]'); if (!t || !['assets', 'liabs'].includes(t.dataset.to)) return; e.preventDefault();
  const debt = t.dataset.to === 'liabs', list = activeRows().filter(x => LIAB_TYPES.includes(x.a.type) === debt).map(x => ({ x, v: nowOf(x).value })).sort((a, b) => b.v - a.v).slice(0, 6);
  if (!list.length) return;
  sheet(`<h3>${esc(debt ? L('বড় দায়গুলো', 'Biggest debts') : L('বড় হিসাবগুলো', 'Biggest accounts'))}</h3>${list.map(({ x, v }) => `<button class="rank" data-act="peekGo" data-id="${esc(x.a.id)}"><span>${esc([accTitle(x.a), bankShort(x.a.bank)].filter(Boolean).join(' · '))}</span><b>${esc(fmtMoney(v))}</b></button>`).join('')}`);
});
acts.peekGo = el => { closeSheet(); go('a/' + el.dataset.id); };
/* the tapped account card grows into the detail header */
document.addEventListener('click', e => { const c = e.target.closest?.('.acc.crw'); if (c) c.style.viewTransitionName = 'acard'; }, true);
const vt = fn => (document.startViewTransition && document.documentElement.dataset.motion === 'on' ? document.startViewTransition(fn) : fn());
export const go = (path, { replace = false } = {}) => { saveView(); const [pn, pid] = path.split('/'); PAGES[pn]?.enter?.(pn, decodeURIComponent(pid || '')); const h = '#/' + path; if (replace) history.replaceState({ n: depth }, '', h); else if (location.hash !== h) history.pushState({ n: ++depth }, '', h); vt(() => { render(); window.scrollTo(0, 0); }); };
export const back = (to) => (depth > 0 ? history.back() : go(to || 'home', { replace: true }));
export const rerender = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };
/* leaving takes two Back presses. The guard entry is added on a tap: browsers skip history entries made without one. */
let armed = false;
const arm = () => { if (armed || depth > 0) return; history.replaceState({ n: 0, root: 1 }, ''); history.pushState({ n: 0 }, ''); armed = true; };
document.addEventListener('click', arm, true);
window.addEventListener('popstate', e => {
  if (!e.state?.root) return;
  e.stopImmediatePropagation(); armed = false; depth = 0;
  if ($('#sheet')) { closeSheet(); arm(); } else if (parse().name !== 'home') { go('home', { replace: true }); arm(); } else toast(L('বের হতে আবার ব্যাক চাপুন', 'Press back again to exit'));
});
window.addEventListener('popstate', e => { depth = e.state?.n || 0; if ($('#sheet')) closeSheet(); saveView(); render(); const y = scrollMem.get(lastKey), od = openMem.get(lastKey); if (od) document.querySelectorAll('main details').forEach((d, i) => { if (od[i]) d.open = true; }); if (y) requestAnimationFrame(() => window.scrollTo(0, y)); });
window.addEventListener('stiwx', () => { if (!$('#sheet') && (location.hash === '' || location.hash === '#/' || location.hash.startsWith('#/home'))) rerender(); });
acts.go = el => go(el.dataset.to);
acts.homeRefresh = () => { closeSheet(); go('home'); refreshWeather(true); import('./cloud.js').then(m => m.syncNow()).catch(() => {}); };
acts.back = el => back(el?.dataset?.to);

/* ---------- shell ---------- */
function header() {
  const p = profileById(S.profileId), name = p?.name || '';
  if (MAIN.includes(route.name)) {
    return `<header class="top"><button class="brandmark" data-act="homeRefresh" aria-label="${esc(L('হোমে যান', 'Go home'))}">${LOGO(34)}<b class="gold">Save, Track, &amp; Invest</b><i id="sdot" class="sdot"></i></button>
      <button class="ib" data-act="toggleHide" aria-label="${esc(L('অঙ্ক লুকান', 'Hide amounts'))}">${icon(isHidden() ? 'eyeoff' : 'eye')}</button>
      <button class="ib" data-act="openSearch" aria-label="${esc(L('খুঁজুন', 'Search'))}">${icon('search')}</button>
      <button class="avatar" data-act="go" data-to="profiles" aria-label="${esc(L('প্রোফাইল', 'Profile'))}" style="${p?.photo ? `background:url(${esc(p.photo)}) center/cover;color:transparent` : p?.color ? `background:${esc(p.color)};color:#fff` : ''}">${esc([...name][0] || '?')}</button></header>`;
  }
  return `<header class="top"><button class="ib" data-act="back" aria-label="${esc(L('পেছনে', 'Back'))}">${icon('back')}</button><div class="ttl" id="pgTitle"></div><button class="ib bare" data-act="homeRefresh" aria-label="${esc(L('হোমে যান', 'Go home'))}">${LOGO(28)}</button></header>`;
}
const pillVars = n => `--c:${n > 2 ? n - 1 : n};--o:${n > 2 ? 1 : 0}`; let lastSlot = -1; const SLOT = { home: 0, assets: 1, liabs: 3, menu: 4 };
const tabOf = () => (route.name === 'balance' && route.id === 'd' ? 'liabs' : TAB[route.name] || route.name);
const tab = (to, ic, bn, en, badge = 0) => `<button class="t ${(tabOf()) === to ? 'on' : ''}" data-act="go" data-to="${to}">${icon(ic)}<span>${esc(L(bn, en))}</span>${badge > 0 ? `<u class="nb">${esc(fmtNum(Math.min(99, badge)))}</u>` : ''}</button>`;
/* five fixed slots: Dashboard, Assets, +, Liabilities, Misc */
const dock = () => { const cur = SLOT[tabOf()] ?? -1, from = lastSlot < 0 ? cur : lastSlot; lastSlot = cur; let nb = 0; try { nb = alerts().filter(i => i.days <= 0).length; } catch { /* ignore */ } return `<nav class="dock">${cur >= 0 ? `<i class="dpill" data-to="${cur}" style="--i:${from}"></i>` : ''}${tab('home', 'home', 'হোম', 'Home', nb)}${tab('assets', 'wallet', 'সম্পদ', 'Assets')}<button class="plus" data-act="go" data-to="add" aria-label="${esc(L('নতুন যোগ করুন', 'Add new'))}">${icon('plus')}</button>${tab('liabs', 'card', 'দায়', 'Liabilities')}${tab('menu', 'grid', 'মেনু', 'Menu')}</nav>`; };
const crumb = () => { const c = route.name === 'balance' && route.id === 'd' ? ['liabs', 'দায়', 'Debts'] : CRUMB[route.name]; return c ? `<button class="crumb" data-act="back" data-to="${c[0]}">${icon('back')} ${esc(depth > 0 ? L('পেছনে', 'Back') : L(c[1], c[2]))}</button>` : ''; };
/* calendar and records are two tabs of one analysis place; the wealth chart opens from its card on Home */
const INS = [['calendar', 'ক্যালেন্ডার', 'Calendar'], ['records', 'রেকর্ড', 'Records']];
const insTabs = () => INS.some(t => t[0] === route.name) ? `<div class="seg stb ins">${INS.map(([n, b, e]) => `<button class="${route.name === n ? 'on' : ''}" data-act="go" data-to="${n}">${esc(L(b, e))}</button>`).join('')}</div>` : '';
function render() {
  route = parse();
  const root = $('#app');
  if (!S.user) return Auth.show();
  if (!S.profileId) return Auth.pickProfile();
  hideAuth();
  const mod = PAGES[route.name]; dropMini(); document.getElementById('app').dataset.pg = route.name;
  const out = ['backup', 'security'].includes(route.name) && Lock.stale() ? Lock.reauthPage() : mod.html(route.id), key = route.name + '/' + route.id, fresh = key !== lastKey; lastKey = key;
  setHtml(root, header() + `<main class="page${fresh ? ' stg' : ''}" style="${fresh ? '' : 'animation:none'}">${crumb()}${insTabs()}${out.body}</main>`  + (MAIN.includes(route.name) ? dock() : ''));
  const t = $('#pgTitle'); if (t) t.textContent = out.title || '';
  document.title = (out.title ? out.title + ' · ' : '') + 'Save, Track, & Invest';
  document.querySelectorAll('main .hero, main .today').forEach(h => { h.classList.add('hpat'); h.querySelectorAll(':scope>.big').forEach(b => b.classList.add('ser')); });
  { const p = document.querySelector('.dock .dpill'); if (p) requestAnimationFrame(() => requestAnimationFrame(() => p.setAttribute('style', pillVars(Number(p.dataset.to))))); }
  out.after?.($('main'));
  finishMoney(root);
  countUp(root, v => fmtMoney(v));
  if (!window.__guard) { window.__guard = 1; startGuard(); }
  if (route.name === 'home') setTimeout(() => waitCoach(0), 3400);
  setTimeout(() => { try { dateCheck(); autoBondCheck(); syncPush(); autoBackup(); More.purgeArchive(); if (!location.hash.replace('#', '').startsWith('/add')) offerPush(); } catch (e) { console.error(e); } }, 4000);
}
/* first-time coach marks: three short spotlight steps, shown once */
let coachStep = -1;
const waitCoach = n => { if (coachStep >= 0) return; try { if (localStorage.getItem('sti_coach') === '1') return; } catch {} if (document.querySelector('#sheet,.screen,#coach')) { if (n < 24) setTimeout(() => waitCoach(n + 1), 1500); return; } coach(); };
const COACH = () => [['.dock .plus', L('এখান থেকে নতুন হিসাব যোগ করুন · FDR, DPS, ঋণ, কার্ড সব।', 'Add any new account from here · FDR, DPS, loans, cards.')], ['.dock button.t:nth-child(2)', L('সম্পদ পাতায় সব হিসাব সাজানো থাকে।', 'All your assets are listed on this page.')], ['.hero', L('এখানে আপনার মোট সম্পদ ও গত ১২ মাসের গতি দেখা যায়।', 'Your total wealth and 12-month trend live here.')]];
function coach() {
  let seen = true; try { seen = localStorage.getItem('sti_coach') === '1'; } catch {}
  if (seen && coachStep < 0) return; if (coachStep < 0) coachStep = 0;
  document.getElementById('coach')?.remove();
  const st = COACH()[coachStep]; if (!st) { try { localStorage.setItem('sti_coach', '1'); } catch {} coachStep = -1; return; }
  const t = document.querySelector(st[0]); if (!t) { coachStep++; return coach(); }
  const r = t.getBoundingClientRect(), d = document.createElement('div'); d.id = 'coach';
  const below = r.top < innerHeight / 2;
  d.innerHTML = `<i class="cspot" style="left:${r.left - 6}px;top:${r.top - 6}px;width:${r.width + 12}px;height:${r.height + 12}px"></i><div class="ctip" style="${below ? `top:${r.bottom + 16}px` : `bottom:${innerHeight - r.top + 16}px`}"><p>${esc(st[1])}</p><div><small>${coachStep + 1}/3</small><button class="btn xs soft" data-act="coachSkip">${esc(L('বাদ', 'Skip'))}</button><button class="btn xs" data-act="coachNext">${esc(coachStep === 2 ? L('বুঝেছি', 'Got it') : L('পরের', 'Next'))}</button></div></div>`;
  document.body.appendChild(d);
}
acts.coachNext = () => { coachStep++; coach(); };
acts.coachSkip = () => { coachStep = 3; coach(); };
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
document.addEventListener('submit', e => { const f = e.target.closest('[data-submit]'); if (!f) return; e.preventDefault();
  if (Date.now() - (f._t || 0) < 900) return; f._t = Date.now();                       // a double tap must not save twice
  for (const n of ['amt', 'amount', 'pay']) { const el = f.elements?.[n]; if (el && /^\s*[-−]/.test(el.value || '')) { toast(L('টাকার অঙ্ক ঋণাত্মক হতে পারে না', 'The amount cannot be negative')); return; } }
  const sb = f.querySelector('button[type=submit]'); if (sb) { sb.disabled = true; setTimeout(() => { sb.disabled = false; }, 900); } Promise.resolve().then(() => submits[f.dataset.submit]?.(f, e)).catch(err => { console.error(err); toast(L('কিছু একটা ভুল হয়েছে', 'Something went wrong')); }); });
acts.toggleHide = () => { setHide(!isHidden()); rerender(); };

/* ---------- session / profile ---------- */
export const offers = () => { if (!S.profileId || $('#sheet')) return; Home.dayPopup(); if ($('#sheet')) return; More.bioOffer(); };
/** Three quiet cards, once per device: what the app does, in pictures. */
export function introOnce() {
  if (dev.get().introSeen) return offers(); dev.set({ introSeen: true });
  const pages = [['wallet', L('সব সঞ্চয় এক জায়গায়', 'All savings in one place'), L('এফডিআর, ডিপিএস, সঞ্চয়পত্র, ফান্ড · যোগ করলেই হিসাব নিজে হয়।', 'FDR, DPS, certificates, funds · add them and the maths is done for you.')], ['bell', L('সময়মতো মনে করায়', 'Reminds you in time'), L('কিস্তি, সুদ, মেয়াদ · হোমে শুধু আজকের কাজ দেখায়।', 'Instalments, interest, maturity · Home shows only what needs doing today.')], ['lock', L('আপনার তথ্য আপনার কাছেই', 'Your data stays with you'), L('পিন বা আঙুলের ছাপে বন্ধ, কোথাও পাঠানো হয় না।', 'Locked with PIN or fingerprint. Nothing is sent anywhere.')]];
  let i = 0; const draw = () => { const [ic, h, t] = pages[i]; sheet(`<div style="text-align:center"><div class="tic" style="--c:#e9c46a;width:72px;height:72px;margin:0 auto 14px">${icon(ic)}</div><h3>${esc(h)}</h3><p class="mut" style="margin:8px 0 18px">${esc(t)}</p><div class="steps" style="justify-content:center;margin-bottom:16px">${pages.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div><button class="btn block" data-act="introNext">${esc(i < 2 ? L('পরের', 'Next') : L('শুরু করি', "Let's start"))}</button></div>`); };
  acts.introNext = () => { if (i < 2) { i++; draw(); } else { closeSheet(); setTimeout(offers, 600); } }; draw();
}
export function enterProfile(id, keep = false) {
  const p = profileById(id); if (!p) return false;
  S.profileId = id; if (!S.decoy) setUi({ profileId: id });
  setLang(p.lang || 'bn'); applyLook(); try { fixLogos(); fixColors(); refreshWeather(); autoRules(); autoHolidays(); } catch (e) { console.error(e); }
  setBrandOverrides(settings().bankColors, settings().bankLogos); setHolidays(settings().holidays);
  if (keep && location.hash.replace(/^#\/?/, '')) render(); else go('home', { replace: true }); return true;
}
export function afterLogin(switched) {
  const list = profiles(), pid = S.decoy ? S.profileId : ui.profileId;
  const want = pid && profileById(pid) ? pid : null;
  if (want) enterProfile(want, !switched);
  else if (list.length === 1) enterProfile(list[0].id, !switched);
  else render();
  if (switched) return; // coming back from the duress view: only the profile changes, the start-up jobs already ran
  moveLegacyFunds().then(n => { if (n) { toast(L(`${fmtNum(n)}টি SIP/Lump sum এখন ফান্ড সেকশনে`, `${fmtNum(n)} SIP/lump sum moved to Funds`)); rerender(); } }).catch(() => {});
  snapToday(); setTimeout(offers, 2500);
  // share prices + open-end fund NAV: every app start (4h cache inside), and again when the app comes back to the front
  const px = () => refreshDse().then(n => { if (n && !$('#sheet')) rerender(); }).catch(() => {});
  setTimeout(px, 1200); document.addEventListener('visibilitychange', () => { if (!document.hidden && S.user) px(); });
}
/* another device saved something: refresh what is on screen · unless you are typing or a sheet is open (then it is applied when you finish) */
let pendingRemote = false;
const idle = () => !document.getElementById('sheet') && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
const applyRemote = () => { if (!pendingRemote || !S.user || !idle()) return; pendingRemote = false; rerender(); };
setInterval(applyRemote, 1500);
on(ev => { if (ev === 'remote') { pendingRemote = true; applyRemote(); } });
on(ev => { if (ev === 'login') afterLogin(); if (ev === 'logout') { S.profileId = null; setLang(dev.get().lang); applyLook(); location.hash = ''; render(); } });

/* ---------- lock ---------- */
let locked = false;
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
  initUpdates(); startCloud(); initPull(() => { refreshWeather(true); rerender(); }); initMini(); initOffline();
  let ok = false;
  try { ok = await resume(); } catch (e) { console.error(e); }
  const t0 = performance.now(), done = () => { const b = $('#boot'); const wait = Math.max(300, 2600 - (performance.now() - (window.__t0 || 0))); setTimeout(() => b?.classList.add('off'), wait); setTimeout(() => b?.remove(), wait + 700); };
  if (ok) { afterLogin(); if (S.decoy) lockNow(); else maybeLock(); } else render();
  done();
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyLook);
  if (!('serviceWorker' in navigator)) return;
  try { await navigator.serviceWorker.register('sw.js'); } catch { /* offline mode unavailable */ }
})();

