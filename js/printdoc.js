// Shows a paper (statement, tax sheet, financial record) full-screen INSIDE the app, then prints / saves as PDF.
// It never opens a second window, so it works offline and keeps every style.
// Pass a function to let the reader switch the paper's language (বাংলা / English) without changing the app language.
import { getLang, setLang } from './i18n.js';
export function printDoc(src, title = 'Save, Track & Invest') {
  closeDoc();
  const fn = typeof src === 'function', app = getLang();
  const make = l => { if (!fn) return src; setLang(l); try { return src(); } finally { setLang(app); } };
  const d = document.createElement('div'); d.id = 'pdoc';
  d.innerHTML = `<div class="pbar"><button class="btn" data-pdoc="print">🖨 PDF</button>${fn ? '<span class="seg pl"><button data-pdoc="bn">বাংলা</button><button data-pdoc="en">English</button></span>' : ''}<button class="btn soft" data-pdoc="close">✕</button></div><div class="pbody"></div>`;
  const body = d.querySelector('.pbody'), show = l => { body.innerHTML = make(l); d.querySelectorAll('.pl button').forEach(b => b.classList.toggle('on', b.dataset.pdoc === l)); };
  d.addEventListener('click', e => { const t = e.target.closest('[data-pdoc]')?.dataset.pdoc; if (t === 'close') closeDoc(); else if (t === 'print') { try { window.print(); } catch { /* the user can still screenshot */ } } else if (t === 'bn' || t === 'en') show(t); });
  document.body.appendChild(d); document.documentElement.classList.add('pdoc-on'); show(app);
  d._prev = document.title; document.title = String(title).replace(/[<>&]/g, '');
}
export function closeDoc() { const d = document.getElementById('pdoc'); if (!d) return; if (d._prev) document.title = d._prev; d.remove(); document.documentElement.classList.remove('pdoc-on'); }
window.addEventListener('hashchange', closeDoc);
