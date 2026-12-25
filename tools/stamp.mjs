import './clean.mjs';
// Stamps sw.js (cache version + file list), js/build.js and version.json. Run: node tools/stamp.mjs
import fs from 'fs'; import path from 'path'; import crypto from 'crypto';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const skip = new Set(['tools', 'README-bn.md', '_headers', 'version.json', 'sw.js']);
const old = fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), prevFiles = [...old.matchAll(/"(\.\/[^"]*)"/g)].map(m => m[1]);
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => { const p = path.join(d, e.name), r = path.relative(root, p); if (skip.has(r.split(path.sep)[0]) && !r.startsWith('js')) return []; return e.isDirectory() ? walk(p) : [r.split(path.sep).join('/')]; });
const files = walk(root).filter(f => f !== 'js/build.js' || true).map(f => './' + f).sort();
/* preload every module main.js imports statically, so first load does not discover them one level at a time */
{ const seen = new Set(), visit = f => { const src = fs.readFileSync(path.join(root, f), 'utf8'); for (const m of src.matchAll(/^(?:import|export)\s[^'"\n]*?from\s+'(\.[^']+)'|^import\s+'(\.[^']+)'/gm)) { const t = path.posix.join(path.posix.dirname(f), m[1] || m[2]); if (!seen.has(t)) { seen.add(t); visit(t); } } };
  visit('js/main.js'); seen.delete('js/main.js');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/\n<link rel="modulepreload"[^>]*>/g, '');
  fs.writeFileSync(path.join(root, 'index.html'), html.replace('</head>', () => [...seen].sort().map(f => `<link rel="modulepreload" href="${f}">\n`).join('') + '</head>').replace(/(pages\.css">)\n+/, '$1\n')); }
const keep = new Set(prevFiles.filter(f => f === './' || fs.existsSync(path.join(root, f))));
const list = ['./', './rules.json', './whatsnew.json', ...files.filter(f => keep.has(f) || /^\.\/(js|css)\//.test(f))].filter((v, i, a) => a.indexOf(v) === i);
const h = crypto.createHash('sha1'); for (const f of list) if (f !== './' && f !== './js/build.js') h.update(fs.readFileSync(path.join(root, f)));
const build = h.digest('hex').slice(0, 10);
fs.writeFileSync(path.join(root, 'js/build.js'), `// Written by tools/stamp.mjs — identifies this exact build so the app can notice a newer one on the server.\nexport const BUILD = '${build}';\n`);
let sw = old.replace(/const VERSION = '[^']*';/, `const VERSION = '${build}';`).replace(/const FILES = \[[\s\S]*?\n\];/, `const FILES = [\n${list.map(f => `  ${JSON.stringify(f)}`).join(',\n')}\n];`);
fs.writeFileSync(path.join(root, 'sw.js'), sw);
const v = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')); v.build = build; fs.writeFileSync(path.join(root, 'version.json'), JSON.stringify(v));
console.log('sw.js stamped: version', build, ',', list.length, 'files');
