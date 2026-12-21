// Lists CSS class names that no JS / HTML file mentions (candidates for removal). Report only: classes built from pieces (`'k-' + x`) can look unused here, so check before deleting.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const css = walk(path.join(root, 'css')).filter(f => f.endsWith('.css')), src = [...walk(path.join(root, 'js')), path.join(root, 'index.html')].map(f => fs.readFileSync(f, 'utf8')).join('\n');
const found = new Map();
for (const f of css) { const t = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{[^{}]*\}/g, m => m.includes('{') ? m : '{}'); for (const m of t.matchAll(/\.([a-zA-Z][\w-]*)/g)) if (!found.has(m[1])) found.set(m[1], path.basename(f)); }
const dead = [...found].filter(([c]) => !new RegExp('(^|[^\\w-])' + c.replace(/[-]/g, '\\-') + '($|[^\\w-])').test(src) && !src.includes(c.replace(/\d+$/, '')) );
console.log(dead.length + ' class name(s) in CSS that no script mentions' + (dead.length ? ':' : ''));
for (const [c, f] of dead.slice(0, process.env.ALL ? 9999 : 40)) console.log('  .' + c + '  (' + f + ')');
