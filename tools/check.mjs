// Run before every push: every module must parse as an ES module. node tools/check.mjs
import fs from 'fs'; import path from 'path'; import os from 'os'; import { execFileSync } from 'child_process';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', 'app'), tmp = path.join(os.tmpdir(), 'sti-chk.mjs'); let bad = 0;
for (const d of ['js', 'js/pages']) for (const f of fs.readdirSync(path.join(root, d)).filter(x => x.endsWith('.js'))) {
  fs.copyFileSync(path.join(root, d, f), tmp);
  try { execFileSync('node', ['--check', tmp], { stdio: 'pipe' }); } catch (e) { bad++; console.log('BROKEN', d + '/' + f, String(e.stderr).split('\n').slice(0, 4).join(' ')); }
}
console.log(bad ? bad + ' broken file(s) — do not push' : 'all modules parse'); process.exit(bad ? 1 : 0);
