// Removes leftovers (screenshots, logs, backups, zips, editor temp) before every push, so the app stays small.
import { readdirSync, statSync, rmSync } from 'node:fs';
import { join } from 'node:path';
const JUNK = /(\.log|\.bak|\.orig|\.tmp|\.zip|~|\.DS_Store)$|^(screenshot|shot|tmp)[-_.]/i;
let n = 0;
(function walk(d) { for (const f of readdirSync(d)) { if (f === '.git' || f === 'node_modules') continue; const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (JUNK.test(f)) { rmSync(p); n++; console.log('removed', p); } } })('.');
console.log(n ? `clean: ${n} file(s) removed` : 'clean: nothing to remove');
