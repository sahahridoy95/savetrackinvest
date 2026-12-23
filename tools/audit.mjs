// One command, run before every push:  node tools/audit.mjs
// Static guards that catch the mistakes which hurt most in this project. Each check prints PASS/FAIL; any FAIL exits 1.
//   1 styles   every class the JS writes into the page still has a CSS rule (the "CSS deleted but still used" bug)
//   2 actions  every data-act / data-input / data-change / data-submit in the markup has a handler
//   3 budget   JS / CSS / font size limits (keeps the app light)
//   4 css      !important, blur/glass, hard-coded colours outside the token block, cascade layers present
//   5 secrets  no private keys or service tokens in tracked files
//   6 colours  runs tools/tokens.mjs (contrast of all 12 palettes)
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { execFileSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), APP = path.join(ROOT, 'app');
const walk = (d, ext) => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name), ext) : ext.some(x => e.name.endsWith(x)) ? [path.join(d, e.name)] : []);
const read = f => fs.readFileSync(f, 'utf8');
const js = walk(path.join(APP, 'js'), ['.js']), css = walk(path.join(APP, 'css'), ['.css']), html = [path.join(APP, 'index.html')];
const jsText = js.map(read).join('\n'), cssText = css.map(read).join('\n'), cssNoComments = cssText.replace(/\/\*[\s\S]*?\*\//g, '');
let failed = 0; const out = (ok, name, detail = '') => { if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); };

/* 1 — styles */
{
  const known = new Set([...cssNoComments.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)].map(m => m[1]));
  const used = new Map();
  const add = (c, f) => { if (/^[A-Za-z_][\w-]*$/.test(c) && !used.has(c)) used.set(c, f); };
  for (const f of [...js, ...html]) {
    const t = read(f), rel = path.relative(APP, f);
    for (const m of t.matchAll(/class="([^"]*)"/g)) for (const c of m[1].replace(/\$\{[^}]*\}/g, ' ').split(/\s+/)) add(c, rel);
    for (const m of t.matchAll(/classList\.(?:add|toggle|remove)\(\s*'([\w-]+)'/g)) add(m[1], rel);
    for (const m of t.matchAll(/className\s*=\s*'([^'$]*)'/g)) for (const c of m[1].split(/\s+/)) add(c, rel);
  }
  const missing = [...used].filter(([c]) => !known.has(c)).map(([c, f]) => c);
  const MAX = 6;   /* classes that are only JS hooks or built from parts (afill, s, s-, sti-, words, z): may go DOWN, never up */
  out(missing.length <= MAX, 'styles', `${missing.length} class names used by JS have no CSS rule (limit ${MAX})`);
  if (process.env.VERBOSE) console.log(missing.sort().join(' '));
}

/* 2 — actions */
{
  const kinds = { act: 'acts', input: 'inputs', change: 'changes', submit: 'submits' }, bad = [];
  for (const [attr, obj] of Object.entries(kinds)) {
    const used = new Set(); for (const f of [...js, ...html]) for (const m of read(f).matchAll(new RegExp(`data-${attr}="([A-Za-z_][\\w]*)"`, 'g'))) used.add(m[1]);
    const defined = new Set();
    for (const m of jsText.matchAll(new RegExp(`\\b${obj}\\.([A-Za-z_]\\w*)\\s*=`, 'g'))) defined.add(m[1]);
    for (const m of jsText.matchAll(new RegExp(`\\b${obj}\\[\\s*['"\`]([\\w]+)['"\`]\\s*\\]\\s*=`, 'g'))) defined.add(m[1]);
    for (const m of jsText.matchAll(new RegExp(`Object\\.assign\\(\\s*${obj}\\s*,\\s*\\{([\\s\\S]*?)\\n\\}\\s*\\)`, 'g'))) for (const k of m[1].matchAll(/(?:^|[,{\n])\s*(?:async\s+)?([A-Za-z_]\w*)\s*(?::|\()/g)) defined.add(k[1]);
    for (const m of jsText.matchAll(new RegExp(`\\b${obj}\\s*\\[[^\\]]+\\]\\s*=`, 'g'))) defined.add('*');   /* dynamic registration present */
    for (const u of used) if (!defined.has(u) && !defined.has('*')) bad.push(`${attr}:${u}`);
    console.log(`     data-${attr}: ${used.size} used, ${defined.size} registered`);
  }
  out(bad.length === 0, 'actions', bad.length ? 'no handler for: ' + bad.join(', ') : 'every action in the markup has a handler');
}

/* 3 — budget (bytes) */
{
  const size = fs => fs.reduce((a, f) => a + fs_(f), 0), fs_ = f => fs.statSync(f).size, gz = fl => fl.reduce((a, f) => a + zlib.gzipSync(fs.readFileSync(f)).length, 0);
  const fonts = walk(path.join(APP, 'fonts'), ['.woff2']), B = { js: [js, 925_000], css: [css, 125_000], fonts: [fonts, 160_000] };
  for (const [k, [fl, max]] of Object.entries(B)) out(size(fl) <= max, 'budget ' + k, `${(size(fl) / 1024).toFixed(0)} KB raw, ${(gz(fl) / 1024).toFixed(0)} KB gzip (limit ${(max / 1024).toFixed(0)} KB raw)`);
}

/* 4 — css rules */
{
  const imp = (cssNoComments.match(/!important/g) || []).length;
  out(imp <= 6, 'css !important', `${imp} (limit 6: [hidden], reduced-motion, print)`);
  out(!/backdrop-filter|-webkit-backdrop-filter/.test(cssNoComments), 'css no glass blur');
  out(/@layer\s+base\s*,\s*components\s*,\s*pages\s*,\s*overrides\s*;/.test(cssText) && /@layer pages\s*\{/.test(read(path.join(APP, 'css/pages.css'))), 'css layers', 'base, components, pages, overrides');
  const noTok = cssText.replace(/@tokens:begin[\s\S]*?@tokens:end/g, '').replace(/\/\*[\s\S]*?\*\//g, ''), hex = (noTok.match(/#[0-9a-fA-F]{3,8}\b/g) || []).length, MAXH = 80;
  out(hex <= MAXH, 'css hard-coded colours', `${hex} hex values outside the token block (ratchet, limit ${MAXH}: pages being redone move their colours into tokens, the limit then comes down)`);
}

/* 4b — "today" must be the Dhaka date (todayISO), never the UTC date: between 00:00 and 06:00 in Dhaka the UTC date is still yesterday */
{
  const files = execFileSync('git', ['ls-files', 'app/js'], { cwd: ROOT }).toString().split('\n').filter(f => f.endsWith('.js')), hits = [];
  for (const f of files) { const t = fs.readFileSync(path.join(ROOT, f), 'utf8'); if (/new Date\(\)\.toISOString\(\)\.slice\(0, ?10\)|new Date\(Date\.now\(\)[^)]*\)\.toISOString\(\)\.slice\(0, ?10\)/.test(t)) hits.push(f); }
  out(hits.length === 0, 'dates use the Dhaka day', hits.length ? 'UTC "today" found in: ' + hits.join(', ') + ' (use todayISO / addDays)' : 'no UTC "today" in app code');
}

/* 4c — every relative import points at a file that exists (a renamed or moved module must not leave a dangling import) */
{
  const files = execFileSync('git', ['ls-files', 'app/js'], { cwd: ROOT }).toString().split('\n').filter(f => f.endsWith('.js')), bad = [];
  for (const f of files) { const t = fs.readFileSync(path.join(ROOT, f), 'utf8'); for (const m of t.matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)) if (!fs.existsSync(path.join(ROOT, path.dirname(f), m[1]))) bad.push(f + ' → ' + m[1]); }
  out(bad.length === 0, 'imports resolve', bad.length ? bad.join('; ') : files.length + ' modules, every relative import found');
}

/* 5 — secrets */
{
  const files = execFileSync('git', ['ls-files'], { cwd: ROOT }).toString().split('\n').filter(f => /\.(js|mjs|json|html|css|md|yml|yaml|webmanifest|txt)$/.test(f)), hits = [];
  const pats = [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, /sb_secret_[A-Za-z0-9_-]{10,}/, /service_role['"\s:=]+eyJ/, /\bre_[A-Za-z0-9]{24,}\b/, /\bsk_(live|test)_[A-Za-z0-9]{16,}/, /ghp_[A-Za-z0-9]{30,}/];
  for (const f of files) { const t = fs.readFileSync(path.join(ROOT, f), 'utf8'); for (const p of pats) if (p.test(t)) hits.push(f); }
  out(hits.length === 0, 'secrets', hits.length ? 'found in: ' + hits.join(', ') : `${files.length} tracked text files clean (the Supabase publishable key in config.js is public by design)`);
}

/* 6 — colours */
try { execFileSync('node', [path.join(ROOT, 'tools/tokens.mjs')], { stdio: 'pipe' }); out(true, 'colours', 'all 12 palettes meet their contrast targets'); }
catch (e) { out(false, 'colours', String(e.stdout).split('\n').filter(l => l.startsWith('FAIL')).slice(0, 4).join(' | ')); }

console.log(failed ? `\n${failed} check(s) failed — do not push` : '\nall checks passed'); process.exit(failed ? 1 : 0);
