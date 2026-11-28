// Year recap: a shareable card with the last 12 months in a few numbers (amounts only shared if the user taps "with amounts").
import { L, fmtMoney, fmtNum } from '../i18n.js';
import { esc } from '../util.js';
import { icon, acts, toast, LOGO, triTabs } from '../ui.js';
import { history, activeRows, profile } from '../data.js';
import { liabParts, liabHistory } from './hub.js';

const calc = () => { const p = history(12), a = p[0].v, b = p[p.length - 1].v, d = b - a, pc = a > 0 ? d / a * 100 : 0, dl = liabHistory([p[0].d, p[p.length - 1].d]); return { a, b, d, pc, n: activeRows().length, ld: dl[1] - dl[0] }; };
const text = (c, amt) => amt ? L(`আমার গত ১২ মাস: সম্পদ ${fmtMoney(Math.round(c.a))} থেকে ${fmtMoney(Math.round(c.b))} (${c.d >= 0 ? '+' : '−'}${fmtMoney(Math.round(Math.abs(c.d)))}) — Save, Track, & Invest`, `My last 12 months: wealth ${fmtMoney(Math.round(c.a))} → ${fmtMoney(Math.round(c.b))} — Save, Track, & Invest`) : L(`আমার গত ১২ মাসে সম্পদ ${c.pc >= 0 ? 'বেড়েছে' : 'কমেছে'} ${fmtNum(Math.abs(c.pc).toFixed(1))}% — Save, Track, & Invest`, `My wealth ${c.pc >= 0 ? 'grew' : 'fell'} ${Math.abs(c.pc).toFixed(1)}% in the last 12 months — Save, Track, & Invest`);
acts.recapShare = async el => { const t = text(calc(), el.dataset.amt === '1'); try { if (navigator.share) { await navigator.share({ text: t }); return; } } catch { return; } try { await navigator.clipboard.writeText(t); toast(L('কপি হয়েছে', 'Copied')); } catch { toast(t); } };

export const Recap = { html() {
  const c = calc(), up = c.d >= 0;
  return { title: L('বছরের সারাংশ', 'Year recap'), body: triTabs('recap') + `<section class="recap"><div class="rcl">${LOGO(34)}<b>${esc(profile()?.name || '')}</b></div><small>${esc(L('গত ১২ মাসে আমার সম্পদ', 'My wealth in the last 12 months'))}</small><div class="rcb">${up ? '▲' : '▼'} ${esc(fmtNum(Math.abs(c.pc).toFixed(1)))}%</div><div class="rcg"><div><small>${esc(L('১২ মাস আগে', '12 months ago'))}</small><b>${esc(fmtMoney(Math.round(c.a)))}</b></div><div><small>${esc(L('আজ', 'Today'))}</small><b>${esc(fmtMoney(Math.round(c.b)))}</b></div><div><small>${esc(L('এন্ট্রি', 'Entries'))}</small><b>${esc(fmtNum(c.n))}</b></div><div><small>${esc(L('দায়ের পরিবর্তন', 'Liability change'))}</small><b>${c.ld <= 0 ? '▼' : '▲'} ${esc(fmtMoney(Math.round(Math.abs(c.ld))))}</b></div></div></section>
  <div class="acts3" style="margin-top:14px"><button class="act" data-act="recapShare" data-amt="1">${icon('share')}${esc(L('অঙ্কসহ শেয়ার', 'Share with amounts'))}</button><button class="act" data-act="recapShare" data-amt="0">${icon('share')}${esc(L('অঙ্ক ছাড়া শেয়ার', 'Share without amounts'))}</button></div>` };
} };
