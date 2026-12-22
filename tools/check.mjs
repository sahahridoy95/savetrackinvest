// Run before every push: every module must parse as an ES module. node tools/check.mjs
import fs from 'fs'; import path from 'path'; import os from 'os'; import { execFileSync } from 'child_process';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', 'app'), tmp = path.join(os.tmpdir(), 'sti-chk.mjs'); let bad = 0;
for (const d of ['js', 'js/pages']) for (const f of fs.readdirSync(path.join(root, d)).filter(x => x.endsWith('.js'))) {
  fs.copyFileSync(path.join(root, d, f), tmp);
  try { execFileSync('node', ['--check', tmp], { stdio: 'pipe' }); } catch (e) { bad++; console.log('BROKEN', d + '/' + f, String(e.stderr).split('\n').slice(0, 4).join(' ')); }
}
const UNUSED_MAX = 29; // ratchet: new unused names are refused; lower this number whenever old ones are cleaned up
/* undefined names / unused imports (the "whatsNewOnce is not defined" class of bug). Needs the internet once to fetch ESLint into the temp folder; skipped quietly if that is not possible. */
{ const dir = path.join(os.tmpdir(), 'sti-eslint'), bin = path.join(dir, 'node_modules', '.bin', 'eslint');
  try {
    if (!fs.existsSync(bin)) { fs.mkdirSync(dir, { recursive: true }); execFileSync('npm', ['i', '--prefix', dir, 'eslint@9', 'globals', '--silent', '--no-audit', '--no-fund'], { stdio: 'pipe' }); }
    fs.writeFileSync(path.join(dir, 'eslint.config.mjs'), `import globals from 'globals';\nexport default [{ files: ['**/*.js'], languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { ...globals.browser, ...globals.serviceworker } }, rules: { 'no-undef': 'error', 'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', vars: 'local' }] } }];`);
    const out = (() => { try { return { code: 0, text: execFileSync(bin, ['-c', path.join(dir, 'eslint.config.mjs'), 'app/js', 'app/sw.js', '-f', 'json'], { cwd: path.join(root, '..'), stdio: 'pipe' }).toString() }; } catch (e) { return { code: e.status, text: String(e.stdout) }; } })();
    const res = JSON.parse(out.text), msgs = res.flatMap(f => f.messages.map(m => ({ ...m, file: path.relative(path.join(root, '..'), f.filePath) }))), errs = msgs.filter(m => m.severity === 2), warns = msgs.length - errs.length;
    errs.forEach(m => console.log('PROBLEM', m.file + ':' + m.line, m.message)); bad += errs.length; if (process.env.VERBOSE) msgs.filter(m => m.severity === 1).forEach(m => console.log('unused', m.file + ':' + m.line, m.message)); if (warns) console.log(warns + ' unused name(s) (limit ' + UNUSED_MAX + ': may only go down)'); if (warns > UNUSED_MAX) { console.log('PROBLEM more unused names than before: ' + warns + ' > ' + UNUSED_MAX + ' — remove the new ones (or, after cleaning old ones, lower UNUSED_MAX)'); bad++; }
  } catch { console.log('(name check skipped — ESLint could not be fetched)'); } }
console.log(bad ? bad + ' broken file(s) — do not push' : 'all modules parse'); process.exit(bad ? 1 : 0);
