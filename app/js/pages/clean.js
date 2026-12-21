// Menu → Data check: one list of mistakes and gaps, each row opens that account's edit page. Read-only.
import { L } from '../i18n.js';
import { esc } from '../util.js';
import { icon } from '../ui.js';
import { activeRows, accTitle, bankShort } from '../data.js';
import { dataIssues } from '../health.js';
import { emo } from '../faces.js';

export const Clean = { html() {
  const list = activeRows(), byId = new Map(list.map(x => [x.a.id, x.a])), issues = dataIssues(list);
  const body = issues.length
    ? `<p class="mut sm">${esc(L('এগুলো শুধু দেখানো হচ্ছে, কিছু নিজে থেকে বদলায়নি। চাপলে ঠিক করার পাতা খুলবে।', 'Shown only; nothing was changed. Tap a row to fix it.'))}</p><div class="grp">${issues.map(i => { const a = byId.get(i.id); return `<button class="card navrow" data-act="go" data-to="edit/${esc(i.id)}"><i class="tic" style="--c:var(--${i.level === 'bad' ? 'bad' : 'ac'});font-style:normal">${icon('warn')}</i><div style="flex:1;min-width:0;text-align:left"><b>${esc(accTitle(a))}${a.bank ? ' · ' + esc(bankShort(a.bank)) : ''}${a.start ? ' · ' + esc(a.start) : ''}</b><small class="mut" style="display:block">${esc(L(i.bn, i.en))}</small></div>${icon('next')}</button>`; }).join('')}</div>`
    : `<div class="card empty">${emo('happy', 104)}<h3>${esc(L('সব ঠিক আছে', 'All clear'))}</h3><p class="mut">${esc(L('কোনো ভুল বা অসম্পূর্ণ তথ্য পাওয়া যায়নি।', 'No mistakes or gaps found.'))}</p></div>`;
  return { title: L('তথ্য যাচাই', 'Data check'), body };
} };
