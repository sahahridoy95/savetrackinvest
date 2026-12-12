// Automatic overlap / overflow check:  node tools/layout-check.mjs [routes] [widths] [themes]
// Opens every page at phone widths in several themes (with demo data) and reports horizontal overflow,
// elements that stick out of the screen, and text cut off by its own box. Needs playwright (not part of the app).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '../app'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };
/* the same security headers the live site sends (vercel.json "/(.*)"), so a blocked script/style shows up here first */
const HDR = Object.fromEntries((JSON.parse(fs.readFileSync(path.resolve(root, '../vercel.json'), 'utf8')).headers.find(h => h.source === '/(.*)')?.headers || []).map(h => [h.key.toLowerCase(), h.value]));
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(path.join(root, p), (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(p)] || 'application/octet-stream', ...HDR }); r.end(d); }); }).listen(0);
const port = srv.address().port, routes = (process.argv[2] || 'home,assets,funds,menu,tax,records,calendar,lends,borrows,loans,wallet,cards').split(','), widths = (process.argv[3] || '360,320').split(',').map(Number), themes = (process.argv[4] || 'emerald:light,sapphire:dark,gold:light,rose:dark').split(',');
let bad = 0;
const SCALE = Number(process.env.SCALE || 100);        // SCALE=130 or 200 → big-text check (phone "font size" setting)

for (const w of widths) {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: w, height: 780 } }), errs = [];
  await c.route('**/rest/v1/rpc/*', r => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '"ok"' }));
  const p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (/Content Security Policy|violat/i.test(m.text())) errs.push('CSP: ' + m.text().slice(0, 160)); });
  if (SCALE !== 100) await p.addInitScript(k => { document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = k + '%'; }); }, SCALE);
  await p.goto(`http://localhost:${port}/`); await p.waitForSelector('[data-act=introNext],[data-act=authMode]');
  if (await p.$('[data-act=introNext]')) { await p.waitForTimeout(2800); for (let i = 0; i < 3; i++) await p.click('[data-act=introNext]'); }
  await p.waitForSelector('[data-act=authMode]'); await p.click('[data-act=authMode][data-m=signup]');
  await p.fill('input[name=u]', 'layouttest'); await p.fill('input[name=e]', 'l@example.com'); await p.fill('input[name=p]', 'Abcd123!x'); await p.fill('input[name=p2]', 'Abcd123!x');
  await p.click('form[data-submit=auth] button[type=submit]'); await p.waitForSelector('#sheet [data-act=closeSheet]'); await p.click('#sheet [data-act=closeSheet]'); await p.waitForTimeout(600);
  await p.fill('input[name=n]', 'Test'); await p.click('form[data-submit=firstProf] button[type=submit]'); await p.waitForTimeout(1500);
  for (let i = 0; i < 3; i++) await p.click('[data-act=introNext]', { timeout: 1500 }).catch(() => {});
  await p.click('[data-act=demoAdd]', { timeout: 2500 }).catch(() => console.log('no demo button')); await p.waitForTimeout(1500);
  for (const th of themes) {
    const [a, s] = th.split(':'); await p.evaluate(([a, s]) => { document.documentElement.dataset.accent = a; document.documentElement.dataset.scheme = s; }, [a, s]);
    for (const r of routes) {
      await p.evaluate(r => { location.hash = '#/' + r; }, r); await p.waitForTimeout(600);
      const o = await p.evaluate(() => {
        const W = innerWidth, vis = e => { const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && e.getBoundingClientRect().width > 0; };
        const out = [...document.querySelectorAll('#app *')].filter(e => vis(e) && !e.closest('[aria-hidden=true],.dock,svg') && e.getBoundingClientRect().right > W + 1).slice(0, 4).map(e => (e.className || e.tagName).toString().slice(0, 30));
        const cut = [...document.querySelectorAll('#app b,#app span,#app small,#app p,#app h3,#app button')].filter(e => vis(e) && e.children.length === 0 && e.scrollWidth > e.clientWidth + 2 && ['hidden', 'clip'].includes(getComputedStyle(e).overflowX) && getComputedStyle(e).textOverflow !== 'ellipsis').slice(0, 4).map(e => (e.className || e.tagName).toString().slice(0, 30));
        return { over: document.documentElement.scrollWidth > W, out, cut };
      });
      const flag = o.over || o.out.length || o.cut.length; if (flag) bad++;
      console.log(w, th, r, flag ? 'PROBLEM ' + (o.over ? 'page-overflow ' : '') + (o.out.length ? 'outside:' + o.out.join(',') + ' ' : '') + (o.cut.length ? 'cut:' + o.cut.join(',') : '') : 'ok');
    }
  }
  if (errs.length) { bad++; console.log('script errors:', errs.slice(0, 5)); } await b.close();
}
srv.close(); console.log(bad ? `\n${bad} problem(s)` : '\nall clean'); process.exit(bad ? 1 : 0);
