// Assets and Liabilities: the two hub pages behind the bottom bar. A group card appears only once something of that group exists.
import { setUi, live } from '../store.js';
import { L, fmtMoney, fmtNum, typeName } from '../i18n.js';
import { esc } from '../util.js';
import { icon, acts } from '../ui.js';
import { emo } from '../faces.js';
import { GROUPS, activeRows, nowOf, typeUI, profile } from '../data.js';
import { outstanding, available } from '../cardcalc.js';
import { go } from '../main.js';

const GICON = { bank: ['bank', '#5b7cff'], scheme: ['umbrella', '#18c0d6'], fund: ['fund', '#8b6bff'] };
const groupData = () => GROUPS.map(g => { const xs = activeRows().filter(x => g.types.includes(x.a.type)), by = {}; xs.forEach(x => { by[x.a.type] = (by[x.a.type] || 0) + 1; }); return { g, n: xs.length, v: xs.reduce((s, x) => s + (nowOf(x).value || 0), 0), by }; }).filter(d => d.n);
const gcard = (ic, col, title, count, total, sub, act, to) => `<button class="gcard" style="--tc:${col}" data-act="${act}" data-to="${esc(to)}"><span class="tic" style="--c:${col}">${icon(ic)}</span><span class="gm"><b>${esc(title)}</b><small>${esc(count)}</small>${sub ? `<span class="gchips">${sub}</span>` : ''}</span><span class="gv"><b>${esc(fmtMoney(Math.round(total)))}</b><i>${icon('next')}</i></span></button>`;
const empty = (t, p) => `<div class="card empty">${emo('think', 104)}<h3>${esc(t)}</h3><p class="mut">${esc(p)}</p><button class="btn" data-act="go" data-to="add">${icon('plus')} ${esc(L('নতুন যোগ করুন', 'Add new'))}</button></div>`;

export const Assets = { html() {
  const gs = groupData(), tot = gs.reduce((s, d) => s + d.v, 0), cnt = gs.reduce((s, d) => s + d.n, 0);
  if (!cnt) return { title: '', body: empty(L('এখনো কোনো সম্পদ নেই', 'No assets yet'), L('নিচের (+) চেপে প্রথম সম্পদ যোগ করুন।', 'Tap (+) below to add your first asset.')) };
  const hero = `<section class="hero"><div class="lab">${esc(L('মোট সম্পদ আজ', 'TOTAL ASSETS TODAY'))}</div><div class="big" data-count="${Math.round(tot)}">${esc(fmtMoney(Math.round(tot)))}</div><div class="cmeta"><span>${esc(L(`${fmtNum(cnt)}টি এন্ট্রি`, `${cnt} entries`))}</span></div></section>`;
  const list = gs.map(d => { const [ic, col] = GICON[d.g.id] || ['dots', '#9aa6c4']; return gcard(ic, col, L(d.g.bn, d.g.en), L(`${fmtNum(d.n)}টি`, `${d.n} entries`), d.v, Object.entries(d.by).map(([k, n]) => `<em>${esc(typeName(k))} ${esc(fmtNum(n))}</em>`).join(''), 'assetGroup', d.g.id); }).join('');
  return { title: '', body: `${hero}<button class="btn soft block" style="margin:10px 0" data-act="go" data-to="need">${icon('coin')} ${esc(L('টাকা লাগবে? কোনটা ভাঙলে কম ক্ষতি', 'Need money? What to use first'))}</button><div class="sec"><h3>${esc(L('সম্পদের ভাগ', 'Asset groups'))}</h3></div>${list}` };
} };

const myCards = () => live('cards').filter(c => c.profileId === profile()?.id && c.status !== 'closed');
export const Liabs = { html() {
  const cs = myCards(), owed = cs.reduce((s, c) => s + Math.max(0, outstanding(c)), 0), tot = owed;
  if (!cs.length) return { title: '', body: empty(L('এখনো কোনো দায় নেই', 'No liabilities yet'), L('(+) চেপে ক্রেডিট কার্ড যোগ করুন।', 'Tap (+) to add a credit card.')) };
  const hero = `<section class="hero"><div class="lab">${esc(L('মোট দায় আজ', 'TOTAL LIABILITIES TODAY'))}</div><div class="big" data-count="${Math.round(tot)}">${esc(fmtMoney(Math.round(tot)))}</div><div class="cmeta"><span>${esc(L('সম্পদের হিসাবে ধরা হয় না', 'Not subtracted from the asset total'))}</span></div></section>`;
  const t = new Date().toISOString().slice(0, 10), avail = cs.reduce((s, c) => s + Math.max(0, available(c, t)), 0);
  const list = gcard('card', '#7048e8', L('কার্ড', 'Cards'), L(`${fmtNum(cs.length)}টি ক্রেডিট কার্ড · ব্যবহারযোগ্য ${fmtMoney(Math.round(avail))}`, `${cs.length} credit card(s) · available ${fmtMoney(Math.round(avail))}`), owed, '', 'go', 'cards');
  return { title: '', body: `${hero}<div class="sec"><h3>${esc(L('দায়ের ভাগ', 'Liability groups'))}</h3></div>${list}` };
} };

acts.assetGroup = el => { const id = el.dataset.to; if (id === 'fund') return go('funds'); setUi({ filter: { cat: id } }); go('accounts'); };
