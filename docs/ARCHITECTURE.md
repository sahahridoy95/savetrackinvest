# Architecture notes

## Shape of the app
* **No framework, no bundler.** Every file in `js/` is a native ES module loaded by `index.html`.
* **Hash router** in `js/main.js`: each screen is a module in `js/pages/` exporting `html(id)` → `{ title, body, after }`.
* **Delegated events:** markup carries `data-act / data-input / data-change / data-submit`; handlers live in the `acts / inputs / changes / submits` maps of `js/ui.js`.
* **Offline-first:** the data lives on the device (`js/store.js`, `js/db.js`); cloud sync and backup (`js/cloud.js`) are optional on top.
* **Service worker** (`sw.js`) caches the shell. `node tools/stamp.mjs` writes a new cache version (it lists every file in `js/` and `css/`), so a release always reaches users.

## Where things are
| Path | Purpose |
|---|---|
| `js/calc.js`, `loancalc.js`, `cardcalc.js`, `bondcalc.js` | interest, tax, excise, schedules, maturities |
| `js/data.js` | derived rows, totals, alerts, history used by all pages |
| `js/kit.js` | shared HTML helpers (large-number units, day tags, stamps, status icons, section heads) |
| `js/dse.js`, `rates.js`, `weather.js` | daily prices / rates / weather |
| `js/holidays.js` | Bangladesh bank holidays and next-working-day logic |
| `js/pages/` | one file per screen (home, detail, charts, calendar, settings …) |
| `css/sti.css` | base theme · `css/x-*.css` newer layers (kit, home, detail, forms, other, pages) |
| `tools/` | `check.mjs` (parse all modules), `stamp.mjs` (cache version), `clean.mjs` |

## Theming
Colours come from CSS variables (`--ac`, `--bg`, `--ink`, `--soft`, `--hero` …) switched by `html[data-accent]`, `[data-scheme]` and `[data-black]`. New UI must use these variables only — never fixed colours — so every theme stays readable.

## Release
Push to `main` → Vercel deploys the web app. The `apk` workflow builds the Android wrapper and commits `downloads/savetrackinvest.apk`.
