// Check a bank statement against the app: CSV / pasted text / PDF / photo (read on this device, nothing is uploaded).
// The app only shows what matches and what doesn't. It changes nothing until the user taps ✓.
import { put } from '../store.js';
import { L, fmtMoney, fmtDate } from '../i18n.js';
import { esc, todayISO } from '../util.js';
import { icon, acts, changes, toast } from '../ui.js';
import { walletRows, flowEvents, accRows } from '../data.js';
import { walletView, balDateOf, withBalance, balanceOf } from '../flow.js';
import { parseStatement, matchStatement } from '../statement.js';
import { applyFlow } from './wallet.js';
import { rerender, go } from '../main.js';
import { readFile } from '../reader.js';
import { walletLabel } from '../linkpick.js';

const st = { wid: '', text: '', rows: null, busy: '', err: '' };
const wallet = () => walletRows().find(x => x.a.id === st.wid)?.a;
const money = n => fmtMoney(Math.round(n * 100) / 100);

const status = t => { st.busy = t; const e = document.getElementById('stBusy'); if (e) e.textContent = t; };
changes.stFile = async el => {
  const f = el.files[0]; el.value = ''; if (!f) return;
  st.err = ''; st.rows = null; status(L('পড়া হচ্ছে…', 'Reading…')); rerender();
  try { st.text = await readFile(f, status); st.rows = parseStatement(st.text); }
  catch (e) { st.err = /load|wasm|worker/i.test(String(e)) ? L('ছবি/PDF পড়ার অংশটি চালু হয়নি। ইন্টারনেট একবার চালু করে অ্যাপ আপডেট করুন, বা CSV/লেখা পেস্ট করুন।', 'The reader did not start. Update the app once online, or paste the text / use CSV.') : L('ফাইলটি পড়া গেল না।', 'Could not read this file.'); }
  status(''); rerender();
};
acts.stOpen = el => { st.wid = el.dataset.id; st.rows = null; st.text = ''; go('stmt'); };
changes.stWallet = el => { st.wid = el.value; st.rows = null; rerender(); };
acts.stRead = () => { const t = document.getElementById('stText')?.value || ''; st.text = t; st.err = ''; st.rows = parseStatement(t); rerender(); };
acts.stClear = () => { st.rows = null; st.text = ''; st.err = ''; rerender(); };

const ctx = () => {
  const w = wallet(); if (!w) return null;
  const today = todayISO(), evs = flowEvents().get(w.id) || [], from = balDateOf(w);
  const others = accRows().filter(x => x.a.payFrom === w.id || x.a.payTo === w.id).map(x => ({ id: x.a.id, accNo: x.a.accNo, name: x.a.nick || x.a.bank }));
  const m = matchStatement(st.rows, w, evs, others, today, walletView(w, evs, today).expected);
  for (const it of m.items) if (it.state === 'match' && it.ev.date <= from) it.state = 'done';
  return { w, m, others, evs };
};
const evOf = (c, key) => c.evs.find(e => e.key === key);
acts.stOk = el => { const c = ctx(); const e = c && evOf(c, el.dataset.k); if (!e) return; applyFlow(c.w, e, true); toast(L('নিশ্চিত করা হলো ✓', 'Confirmed ✓')); rerender(); };
acts.stNo = el => { const c = ctx(); const e = c && evOf(c, el.dataset.k); if (!e) return; applyFlow(c.w, e, false); rerender(); };
acts.stAll = () => { const c = ctx(); if (!c) return; let n = 0, w = c.w; for (const it of c.m.items.filter(i => i.state === 'match')) { const cur = walletRows().find(x => x.a.id === w.id).a; applyFlow(cur, it.ev, true); n++; } toast(L(n + 'টি নিশ্চিত ✓', n + ' confirmed ✓')); rerender(); };
acts.stBal = () => { const c = ctx(); if (!c?.m.balance) return; put('accounts', withBalance(c.w, c.m.balance.bank, todayISO())); toast(L('ব্যালেন্স ব্যাংকের সংখ্যায় ঠিক করা হলো ✓', 'Balance set to the bank figure ✓')); rerender(); };

const chip = (cls, t) => `<span class="hchip ${cls}">${esc(t)}</span>`;
function review() {
  if (!st.rows) return '';
  if (!st.rows.length) return `<div class="card"><p><b>${esc(L('কোনো লেনদেন পড়া গেল না', 'No transactions could be read'))}</b></p><p class="mut sm" style="margin-top:8px">${esc(L('কী করবেন: (১) ব্যাংক অ্যাপ/ওয়েবসাইট থেকে CSV বা PDF স্টেটমেন্ট নিন; (২) ছবি হলে পুরো পাতা সোজা ও পরিষ্কার তুলুন; (৩) অথবা লেনদেনের লেখা কপি করে নিচে পেস্ট করুন। না মিললে হাতে মিলিয়ে নিন — অ্যাপ নিজে কিছু বদলায়নি।', 'Try: (1) a CSV or PDF statement from the bank app/site; (2) for a photo, shoot the whole page straight and clear; (3) or copy the text and paste it below. Nothing was changed in the app.'))}</p></div>`;
  const c = ctx(); if (!c) return '';
  const { items, missing, balance } = c.m, nm = items.filter(i => i.state === 'match').length, nu = items.filter(i => i.state === 'unmatched').length;
  const guess = st.rows.some(r => r.guess);
  const bal = balance ? (Math.abs(balance.diff) < 0.51
    ? `<div class="card"><div class="row">${chip('ok', '✓')}<b>${esc(L('ব্যালেন্স মিলেছে', 'Balance matches'))}</b></div><p class="mut sm" style="margin-top:6px">${esc(L('ব্যাংক', 'Bank'))} ${esc(money(balance.bank))} · ${esc(L('অ্যাপ', 'App'))} ${esc(money(balance.app))}</p></div>`
    : `<div class="card"><div class="row">${chip('bad', '✕')}<b>${esc(L('ব্যালেন্স মেলেনি', 'Balance differs'))}</b></div><p class="mut sm" style="margin:6px 0 10px">${esc(L('ব্যাংক', 'Bank'))} (${esc(fmtDate(balance.date))}) ${esc(money(balance.bank))} · ${esc(L('অ্যাপ', 'App'))} ${esc(money(balance.app))} · ${esc(L('পার্থক্য', 'Gap'))} ${esc(money(balance.diff))}</p><button class="btn soft" data-act="stBal">${esc(L('অ্যাপের ব্যালেন্স ব্যাংকের সংখ্যায় করুন', 'Set app balance to the bank figure'))}</button></div>`) : '';
  const row = it => {
    const r = it.row, amt = (r.debit ? '−' : '+') + money(r.debit || r.credit), who = it.acc ? ` · ${esc(it.acc.name)}` : '';
    const tag = { match: chip('ok', L('অ্যাপের সাথে মিলেছে', 'Matches app')), done: chip('ok', L('আগেই লেখা আছে', 'Already recorded')), skipped: chip('warn', L('আপনি "হয়নি" দিয়েছিলেন', 'You marked "not done"')), fee: chip('warn', L('কর/চার্জ', 'Tax / fee')), unmatched: chip('bad', L('অ্যাপে নেই', 'Not in app')) }[it.state];
    const act = it.state === 'match' ? `<span class="b"><button class="btn xs" data-act="stOk" data-k="${esc(it.ev.key)}">${icon('check')}</button></span>` : '';
    return `<div class="flr ${r.debit ? 'out' : 'in'}"><span class="d">${esc(fmtDate(r.date))}</span><span class="n"><b>${esc(r.text || '—')}</b><small>${tag}${who}</small></span><span class="a">${esc(amt)}</span>${act}</div>`;
  };
  const nBad = nu + missing.length + (balance && Math.abs(balance.diff) >= 0.51 ? 1 : 0);
  const sum = `<div class="card ${nBad ? 'hotcard' : ''}"><div class="row">${chip(nBad ? 'bad' : 'ok', nBad ? '✕' : '✓')}<b>${esc(nBad ? L(`${nBad}টি গড়মিল পাওয়া গেছে`, `${nBad} mismatch(es) found`) : L('স্টেটমেন্টের সাথে সব মিলেছে', 'Everything matches the statement'))}</b></div>
    ${nBad ? `<ul class="mut sm" style="margin:8px 0 0;padding-left:18px">${balance && Math.abs(balance.diff) >= 0.51 ? `<li>${esc(L('ব্যালেন্সে ব্যবধান আছে — নিচের বোতামে ব্যাংকের অঙ্কে ঠিক করুন।', 'The balance differs — fix it to the bank figure below.'))}</li>` : ''}${nu ? `<li>${esc(L(`ব্যাংকে ${nu}টি লেনদেন আছে যা অ্যাপে নেই — সংশ্লিষ্ট হিসাবে জমা/কাটা তোলা আছে কি দেখুন, না থাকলে যোগ করুন।`, `${nu} bank line(s) are not in the app — check the related account and add them.`))}</li>` : ''}${missing.length ? `<li>${esc(L(`অ্যাপ ${missing.length}টি লেনদেন ধরেছিল যা ব্যাংকে নেই — ব্যাংকে আসলে হয়েছে কি না দেখুন, না হলে অ্যাপে "হয়নি" দিন।`, `The app expected ${missing.length} item(s) the bank does not show — if they did not happen, mark them "not done".`))}</li>` : ''}</ul>` : ''}</div>`;
  return `${sum}${bal}
  <div class="card"><div class="row2"><div><b>${items.length}</b><small class="mut"> ${esc(L('লেনদেন পড়া হয়েছে', 'rows read'))}</small></div><div>${chip('ok', nm + ' ✓')} ${nu ? chip('bad', nu + ' ✕') : ''}</div></div>
    ${guess ? `<p class="mut sm" style="margin-top:8px">${esc(L('কিছু লাইনে জমা/খরচ আন্দাজে ধরা — মিলিয়ে দেখুন।', 'Debit/credit was a guess on some lines — please check.'))}</p>` : ''}
    ${nm ? `<button class="btn" style="margin-top:12px;width:100%" data-act="stAll">${icon('check')} ${esc(L(`মেলা ${nm}টি সব নিশ্চিত করুন`, `Confirm all ${nm} matched`))}</button>` : ''}</div>
  <div class="card">${items.map(row).join('')}</div>
  ${missing.length ? `<div class="sec"><h3>${esc(L('অ্যাপ ধরেছিল, ব্যাংকে দেখা যায়নি', 'App expected, bank does not show'))}</h3></div><div class="card">${missing.slice(-8).map(e => `<div class="flr ${e.amt < 0 ? 'out' : 'in'}"><span class="d">${esc(fmtDate(e.date))}</span><span class="n"><b>${esc(e.name)}</b><small>${chip('warn', L('এখনো হয়নি?', 'Not done yet?'))}</small></span><span class="a">${esc((e.amt < 0 ? '−' : '+') + money(Math.abs(e.amt)))}</span><span class="b"><button class="btn xs soft" data-act="stNo" data-k="${esc(e.key)}">${icon('x')} ${esc(L('হয়নি', 'Not done'))}</button></span></div>`).join('')}${missing.length > 8 ? `<p class="mut sm" style="margin-top:8px">${esc(L('আরও ' + (missing.length - 8) + 'টি পুরনো আছে — স্টেটমেন্টের তারিখ ছোট করে দিন।', (missing.length - 8) + ' older ones not shown — use a shorter statement period.'))}</p>` : ''}</div>` : ''}
  <button class="btn soft" style="width:100%;margin-top:12px" data-act="stClear">${esc(L('আবার নতুন স্টেটমেন্ট', 'Start again'))}</button>`;
}

export function html() {
  const ws = walletRows(); if (!st.wid || !ws.some(x => x.a.id === st.wid)) st.wid = ws[0]?.a.id || '';
  const head = L('স্টেটমেন্ট মেলান', 'Check statement');
  if (!ws.length) return { title: head, body: `<div class="card"><p>${esc(L('আগে একটি সেভিংস বা চলতি হিসাব যোগ করুন — স্টেটমেন্ট তার সাথেই মেলানো হয়।', 'Add a savings or current account first — statements are checked against it.'))}</p></div>` };
  return { title: head, body: `<div class="card">
    <label class="fld"><span class="lb">${esc(L('কোন হিসাবের স্টেটমেন্ট?', 'Statement of which account?'))}</span><select data-change="stWallet">${ws.map(x => `<option value="${esc(x.a.id)}" ${x.a.id === st.wid ? 'selected' : ''}>${esc(walletLabel(x.a))}</option>`).join('')}</select></label>
    <label class="btn" style="width:100%;cursor:pointer">${icon('upload')} ${esc(L('ফাইল বা ছবি দিন', 'Choose file or photo'))}<input type="file" accept=".csv,.txt,.pdf,image/*" data-change="stFile" hidden></label>
    <p class="mut sm" style="margin:8px 0 14px">${esc(L('CSV, PDF, লেখা বা স্ক্রিনশট। সবকিছু এই ফোনেই পড়া হয় — কোথাও যায় না।', 'CSV, PDF, text or a screenshot. Everything is read on this device — nothing is uploaded.'))}</p>
    <label class="fld" style="margin-bottom:10px"><span class="lb">${esc(L('অথবা লেখা পেস্ট করুন', 'Or paste the text'))}</span><textarea id="stText" rows="4" style="width:100%">${esc(st.text)}</textarea></label>
    <button class="btn soft" data-act="stRead">${esc(L('পড়ুন ও মেলান', 'Read & compare'))}</button>
    <p id="stBusy" class="mut sm" style="margin-top:10px">${esc(st.busy)}</p>${st.err ? `<p class="mut sm" style="color:var(--bad);margin-top:8px">${esc(st.err)}</p>` : ''}</div>${review()}` };
}
