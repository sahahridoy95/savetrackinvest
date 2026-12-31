# Changelog

## 31 Dec 2026 (1.0.6)
- Back button: two presses to leave.
- The app shows the release date, not a version number; the "what is new" screens are gone.
- Android system bars and splash use the app's background colour.
- Fix: SIP field alignment, backup buttons touching, empty months in the maturity ladder, BO card edit button.

## 1.0.5 (30 Dec 2026)
- Fix: PDF export printed the app page behind the paper, plus blank pages.
- Fix: tax-year paper stacks on narrow screens and is titled by assessment year with the income period.
- Fix: double-escaped apostrophe in the SIP estimate; calculator keys no longer appear on rate/year fields.

## 1.0.4 (30 Dec 2026)
- Fix: EMI loans said "Matures in N days" for the next instalment and listed them as interest payouts; the loan page called the principal "Deposited".
- Fix: broken rows on Update NAVs and off-screen Rate change button at 320px.

## 1.0.3 (30 Dec 2026)
- Fix: overlapping name/amount in pending rows; legend dot over lakh/crore; unstyled logo picker.
- Fix: maturity preview, 30-day spending summary, calculator keys, long names on narrow screens, duplicate step bars.
- Tax screen labels the year as the assessment year.

## 1.0.2 (29 Dec 2026)
- Fix: assets/debts bars on the debt balance sheet were invisible.
- Fix: at 320px, broken words (mode, layout), header name, treemap labels, to-do row and touching cards.
- Fix: Bangla digits for tax year and cloud sync time; share text no longer tells people to install.

## 1.0.1 (26 Dec 2026)
- New app logo and icons (stacked cards).

## 1.0.0 (26 Dec 2026)
- Version numbering restarts here; earlier entries below used an internal numbering.
- Signed Android app published under Releases.
- Removed "Install as an app" from Settings.

## 3.16.0
- Fix: the Lent to people card opens the lent list (it went to Home since 3.14.0).
- Fix: lend/borrow statement table, row amounts and card spacing.
- Fix: the offline strip no longer covers the header.
- Removed: Financial health card and "You open often".

## 3.15.0
- Balance sheet split into assets and debts sides.
- Vivid group cards, static shine and depth.
- Full app name on small phones.

## 3.14.0
- Fix: duress view is re-rendered on unlock and survives a restart.
- Statements stay a single-row table on phones; group cards lose their progress bars; health card collapses; income ladder is a list; deleted-items rows no longer run together.

## 3.13.0
- Weekly summary push (#23), reminder hour follows usage (#22), module preload (#33/N53).

## 3.12.0
- Security page asks for the PIN again after 5 minutes (N47).

## 3.11.0
- Money flow diagram (N38) on the balance sheet.

## 3.10.2
- Design consistency: one icon family (no emoji as icons), shared chart colour tokens, dark-theme shadows.

## 3.10.1
- Fix: year image threw RangeError (bad fmtNum argument). Fix: statement amounts wrapped under 480px; price rows alignment; day dial off centre.
- Group cards label their share; health card lists checks. Removed: Charts tab, 7-day strip, Developer page.

## 3.10.0
- Calculator row under money boxes (`calcbar.js`, `sumExpr` + test). Balance: emergency-fund months (user-entered spending), in/out by month, reconcile list. Goals can follow an account. Local problem log on About.

## 3.9.5
- Fix: the open counter ignored a return visit to the same account. Fix: reminder cards with a day dial are no longer cramped on narrow screens.

## 3.9.4
- Deposit protection meter (Deposit Protection Act 2026: ৳2 lakh per depositor per bank; NBFIs from July 2028). SIP projection at a user-entered rate. DPS late-fine estimate from the entered per-৳100 term.

## 3.9.3
- Balance: net-rate ranking (top 5) and monthly net dividends. Home: frequent accounts (local open counter), season art; Today card now includes overdue items (matches the dock badge).
- Long-press on Assets/Liabilities dock tabs lists accounts; account header carries the type colour with a card-to-detail view transition; maturity compare shows from 30 days before.
- CI runs the layout check.

## 3.9.2
- New `insights.js` on the balance page: change since month-end by type, risk split, interest by source, shareable year image (canvas).
- Loan simulator: lump-sum comparison (shorter term vs lower EMI). Goals: monthly amount needed by the target date.
- Lock screen: due-task count (local, per user) and optional lost-phone card (plain localStorage, visible to anyone by design).

## 3.9.1
- Dock: active label stacks under the icon (no clipping). Goals + SMS paste moved from Settings to the add page (`addShortcuts`); Data check row removed from Menu.
- Spacing: adjacent card rule in `overrides`; paper tables compact under 480px; `.ent h4 small` block; `.mb.two` renamed `.mb.lbl2` (clashed with `.today>.two`).
- New: maturity ladder (home schedule tab), last-5-opens log (local, in check-up), weather skeleton, hero stack shadow, ticket divider on reminders.

## 3.9.0
- Money: `fmtMoney` always 2 decimals; `finishMoney` wraps paisa in `.ps` (small, light) in every text node; countUp ends exact.
- New Balance page (`#/balance`): net, assets vs liabilities beam, type treemap, lists. Archive rewritten as a file drawer with year tabs.
- Depth language: keycap buttons, inset inputs, pill switches, thicker account spine, `dial()` day ring, 7-day strip, `.rowin` list stagger, view transitions.
- Detail: urgent-first reminder card, bank-match date, maturity compare sheet. Cards: reward points + expiry. Funds: gain %. Charts: 3Y/5Y.
- Security: duress code with decoy profile (`live()` filter, vault settings), security check-up card.
- Goals merged into the wealth ladder; first-run tour; layout-check now also runs at 375px.

## 3.8.0
- One reminder engine: `remindersOf` now also yields savings/current interest (`kind:'interest'`, due or upcoming, `intSkip`) and MIS payouts (`kind:'payout'`); home, calendar, badge and push read it. Old `intDueCard` removed; `remTitle` gives one title everywhere.
- Home: one celebration slot (`wishCard || milestone || yearEnd || cheer`).
- Security: server-side rate limit (`cloud_rl`, `_ok` counts failures per user/IP, register/push-register caps); wrong-PIN wait that survives reload; `setHtml` sanitizer on the main HTML sinks; CSP `img-src` no longer allows `https:`; PBKDF2 600000 for new accounts only (existing keep their stored count).
- `fyReport` rounds each event before summing so tax totals equal statement totals (test tolerance 0.005).
- Files renamed by purpose: words->fieldhints, translit->logorepair, extras2->shellextras, tools2->smsgoals, cls->incomeladder, boost->sharedbits, art->heroart, kit->uiparts, guard->safetynets.
- CI now runs all tests, stamp and audit.
- Fixed a quote typo in the email-recovery paragraph that broke cloud.js parsing (caught by check.mjs).

## 3.7.13
- calc.js `termParts` now accepts `null` (a default parameter only covers `undefined`); fuzzed `analyze` over all account types with junk input, only `term: null` failed. Regression test added.

## 3.7.12
- The daily restore points of snap.js (7 days + before-delete-all + before-restore) had no way to be used. They now appear in Security -> "Deleted by mistake?" next to the cloud versions, with the same what-would-change message and "current state saved first". Works without internet. Cloud listing failure no longer hides the local points.
- cloud.js: diff and message shared (`diffVault`, `diffMsg`) between cloud and local restore (one function, not two).

## 3.7.11
- Add account: one typed line fills the form (js/oneline.js `parseLine`, tests/oneline.test.mjs). Only words that were really written are used; a text without a type word fills nothing.
- Home hero: short size line (reuses `fmtShort`).
- Tooling: check.mjs refuses MORE unused names than the limit (42 → 32 after removing dead lines, incl. leftovers of the removed calendar export); audit checks that every relative import resolves; `node tools/deadcss.mjs` lists CSS classes no script mentions (report only).
- Renamed js/extras4.js → js/extrafields.js; header comments of boost.js and extras2.js now describe what they really contain.

## 3.7.10
- New page Menu → Data check (js/health.js pure `dataIssues`, js/pages/clean.js, tests/health.test.mjs): read-only list of zero amounts, missing rates, maturity before start, duplicates, broken payTo/payFrom/lien links, negative balances.
- faces.js `emo()` now draws a round line-icon badge (explicit emoji such as a festival's is still honoured).
- Dock tab "বিবিধ/Misc" renamed "মেনু/Menu"; the last odd menu tile spans the row.

## 3.7.9
- Schedule tab: a card asks for the bank's real interest when a savings account's last interest period ended 1-10 days ago and nothing was written for it (skip with "Not paid this time"). The form opens pre-filled with THAT period's estimate (each day's balance rebuilt from all transactions, so a later deposit never leaks into an earlier day) and dated on the period's last day.
- float.js: new periodInterest() and intDue() (pure, tested).

## 3.7.8
- Fixed: five places used the UTC date as "today" (early-break loss projection, price-day key, savings-certificate eligibility fallback, credit-card available limit, the 7-day hide of the incomplete-info hint), so between 00:00 and 06:00 in Dhaka they saw yesterday. They now use the Dhaka day.
- New checks: the audit refuses UTC-today code; new tests make statement totals equal tax-year totals for 60 random accounts, matured FDR payout equal the detail page, month-end/leap-year dates, interest periods tiling the calendar, and Dhaka midnight.

## 3.7.7
- Tax page: accounts without a TIN (and no manual tax rate) are listed with the extra tax already cut this year (interest x the difference between the two rates). Read-only; no calculation changed.

## 3.7.6
- Overdue list rows: the left edge turns red (rows already carried the overdue flag; it only changed the ring before).

## 3.7.5
- Accessibility pass (scanned 18 pages): spoken names for icon buttons were raw action names ("w ok", "pin change"), now proper Bangla/English; prev/next labels localised; unlabeled selects and inputs get their label; small buttons raised from 36px to 44px.

## 3.7.4
- Home Schedule: the to-do rows are one card with hairline dividers (was one card per row).

## 3.7.3
- Add account: type tiles are 2 columns, icon beside the name (was 3 columns of identical round tiles); the Liabilities heading uses the liability colour.
- Account page: overdue instalments are listed before the facts card; the "details complete" nudge moved to the bottom.

## 3.7.2
- Linked accounts: confirming a maturity credit into a savings/current account now closes the deposit (unless only the interest is taken), so the same money is not counted in the deposit and the wallet.
- New tests (tests/flow.test.mjs): wallet credit equals the deposit's net, instalments add up to the deposit, confirming moves the balance once, payouts plus final credit equal principal plus net interest.
- Home: last tax-year summary card for the first 14 days of a new tax year (same numbers as the tax page).
- Security: Content-Security-Policy connect-src lists the six hosts the app uses instead of every https site.

## 3.7.1
- Savings: interest the bank really paid (entered with "Bank paid interest") replaces the estimate in statements and the tax-year report; estimates now follow the account's own monthly/quarterly/half-yearly/yearly cycle. Test added.
- Interest & hold rules: one compact switch card on the page instead of a sheet.
- Deposit page: payouts are listed once ("Interest payouts"); the separate history only keeps maturity/closing receipts.
- Removed: partial withdraw, the assets-vs-debts bar chart, the profile block at the top of Menu.
- Switch control drawn properly (track and knob); charts show more dotted range lines; statement table cells, tier tiles and price units no longer run together.

## 3.7.0
- Home: the Calendar / Records / Charts buttons became one Insights card (with the alert count); the three tabs live inside it.
- List rows carry a 4px edge in the account type colour; removed the unused quick-button styles.

## 3.6.6
- Money amounts: the taka sign is small and raised, paisa are small and light (one shared helper, applied after every render and inside the count-up).
- Copy: spaced em-dashes in interface text became "·"; celebratory emoji removed from toasts.

## 3.6.5
- Person page: if the same person appears both as someone you lent to and someone you borrowed from, a small card shows what they owe, what you owe, and the net.

## 3.6.4
- Calendar, Records and Charts share one tab bar, so they work as one analysis place.
- New test file tests/vault.test.mjs: an old backup opens without losing records, and merging two devices keeps both.

## 3.6.3
- Assets and Liabilities group cards use theme colours (generated, contrast-checked): assets in the accent family, debts in warm brick, funds in the complementary hue. Gradients and decorative circles removed.

## 3.6.2
- Home: the hero shows only net worth (assets minus liabilities when there are any); assets, liabilities, money put in and earnings sit under a "Details" fold. A one-line ribbon shows the nearest coming date.
- Today's tasks are one "To do today" card on Overview; the second tab list now holds only coming and overdue items. Tabs renamed Overview / Growth / Schedule.
- Removed the decorative circles from every hero.

## 3.6.1
- Intro, login and lock screens redrawn: the floating icon chips and ring ornaments are gone; the intro has three two-colour line drawings and its text sits on the page below the curve.
- Sign-up: four-step password strength bar. Lock: bigger keypad, six PIN circles, one-method users go straight to the keypad, red error pill.

## 3.6.0
- Foundation for the redesign: all CSS sits in explicit cascade layers (base, components, pages, overrides), which also fixed the home pill tabs losing their active state.
- Colours: 6 themes × light/dark now generated from OKLCH by tools/tokens.mjs; every text/background pair is derived to meet its contrast target; dark mode lighter.
- Net-worth figure uses a self-hosted serif digit face; tabular numerals; new split-coin logo and app icons.
- Restored lost styles: add-form step bar and Back/Next, holiday note, field error line.
- New guards: tools/audit.mjs (styles, actions, size budget, CSS rules, secrets, contrast) and app/style-guide.html.

## 3.5.2
- Lend/borrow detail: three clear action tiles; borrow side gets the missing "forgave it" action with its own wording.

## 3.5.1
- Restored styles lost in the redesign: print/PDF paper, date wheel, update, offline, error and undo bars, what is new list, ledger book columns.
- Settings tabs in English; milestone dots stand out on the detail hero.

## 3.5.0
- Illustrated intro and login (curved hero, orbit rings, floating icons, readable tagline).
- Dark palettes lifted per theme so surfaces and the 6 themes are distinct.
- Backup banner and folded card text spacing; add-page group headings as bands.

## 3.4.0
- Settings page split into filing tabs (Look, Tools); each section appears once.

## 3.3.1
- Type/list icon tiles use the theme tint instead of per-type vivid colours; calendar legend holiday swatch; default theme for new profiles is sapphire (indigo).

## 3.3.0
- Themes fixed: CSS used accent names slate/gold/rose while Settings stores ash/sand/ruby, so three themes never applied. Each theme now sets a complete palette (neutrals, accent, hero, dock, status) for light and dark.
- Calmer palette (no lime highlight), vertical hero gradient (no seam under the top bar), gradient '+' button, darker card faces, readable badges (--on-bad), removed page mascots.

## 3.2.1
- Assets and Liabilities hubs: group deck of coloured gradient cards with alternating corner shapes and share/ratio bars (replaces the plain list).

## 3.2.0
- Charts page: range chips, tap tooltip with dotted drop line, hatched estimate bars, month switcher, day-grouped items.
- Misc page: profile hero card + varied tiles; lock screen with curved header; dual-tone header on Cards; financial-health score gauge on Home Insights.
- Fixed Settings section headings squeezed to 22px; removed duplicate entry points (Add/Search from Home quick row; Calendar/Records from Misc).

## 3.1.0
- Home split into Overview / To do / Insights pill tabs with a quick-action row; wealth trend moved to a wave card.
- Wealth ladder, allocation donut (inverse card), detail-page pager/actions/milestone fixes; missing icons fixed (calendar, filter).

## 3.0.0
- Design rewritten from scratch: old stylesheets (sti.css, x-*.css) deleted; css/ui.css (tokens, shell, shared components) + css/pages.css (page components). Solid theme colours, 6 accents x light/dark.
- Wave hero with half-card, filing-tab cards, ticket stubs, notch stack, jar/ring/donut, capsule bars, bookend bottom bar.
- Treasury bill (days: 91/182/364) and Treasury bond are separate types; bill, bond, sukuk, corporate bond live in the Fund category.
- Removed the "Recent" section of the add-account picker.

## 2.0.0
- New look layer (css/x-look.css): two-tone hero with half-card, solid theme-aware cards, bookend bottom bar with notch "+" button, flat capsule bars.
- New types: treasury bond (BGTB), sukuk, corporate bond (group "Bonds & sukuk") with eligibility/limit notes and issuer/holding-ID fields.
- DPS: optional target amount solves the monthly instalment (calc.solveInstalment).
- Certificate check: compare the bank certificate's maturity amount with the app's figure (More tab).

## 1.9.0
- Withdraw part of a fixed deposit (split into closed clone + reduced original; wallet credit and early-close rules apply to the clone).
- Shared press/focus/shadow tokens.

## Tools (no app change)
- tools/layout-check.mjs: SHOTS=1 keeps a screenshot of every page and reports pages that look different from the previous run (pixel diff).

## 1.8.0
- Savings: balance rise ≈ estimated half-year interest (gross or after tax) → one-tap "record as interest"; the ratio real/estimated is kept per account and refines later estimates (clamped 0.8–1.2).
- Wealth-over-time: change breakdown (money added / interest & gains / debt paid down); history points now carry invested amount.

## 1.7.1
- Soft scroll-edge on sideways rows (.tix, .rail).

## 1.7.0
- Scroller (wheel) date picker replaces the calendar in every date and month field (forms and sheets): month · day · year columns, Today, Done/Cancel, Esc closes only the picker; min/max respected. One shared piece in guard.js; existing forms unchanged (value stays YYYY-MM-DD).

## 1.6.0
- Update meter: percentage bar with steps (safety copy, cloud backup, clearing old files, downloading new files, restart).
- Hide mode: compact lakh/crore amounts, the wealth-in-gold/dollars panel and the live earnings counter now hide too (checked on 15 pages).
- Milestones: every point keeps its label (a second line is used when two would touch).
- "Next 30 days" tickets use the theme accent; "More details (optional)" row aligned left; top bar solid.
- Printed statements: striped rows, repeating header, rows never split, page x / y footer (browsers that support page margin boxes).
- aria-live on the main wealth figure.

## 1.5.0
- Shorthand amounts (5k, 2L, 1.5cr, ২ লাখ); "today" anchored to Asia/Dhaka; keyboard-aware sheets; Esc / focus trap / return focus in sheets; edit-save "what is changing"; toast with timer line and kind icon.
- Accounts: joint share %, loan true cost (APR from up-front fees), instalment punctuality, fund total fees, insurance grace/lapse line, average rate gap on the debt card, move account to another profile, new-FY notice, hidden-mode direction arrow, "Need money?" merged into the liquid-money card (Settings row removed), cash-in-hand coverage months.
- Self-checks: invariants at open and orphan-photo sweeper (silent, counts only), richer error report, permissions & storage page (status only).
- Platform: security headers (CSP etc.) in vercel.json, share_target in manifest, two-tab sync (BroadcastChannel), colour-mix fallbacks for older phones, auto lite mode on weak phones, forced-colors, Bangla line-height, content-visibility on long lists, auto logo backing tile, aria-labels for icon buttons.
- Tools: tools/check.mjs now also runs ESLint (undefined names); layout-check applies the live headers and supports SCALE=130/200; random/property tests (22 tests); 105 unused imports removed.

## 1.4.0
- One instalment-confirm engine (js/inst.js): home Done, wallet tick, account page and "mark all paid" all use it. Done sheet with paid date, amount and late fee; wallet debited on the real date; Undo; taking a tick back reverses the wallet.
- The next-instalment logic now respects what is already paid, so the Done card disappears.
- Balance-gap and pasted-SMS amounts that equal a pending instalment offer "Mark Done" instead of a new entry.
- Notification "✓ Done" button (opens the Done sheet; nothing about the account is sent to the server).
- Home: reminders + anomalies merged into one "Keep an eye on" card; one-time inactive-account hint; one-line encouragement when every instalment this month is in.
- "This month" compares with the same days of last month; "Change" row aligned; "1 days" grammar fixed.
- Restore preview (accounts back / changed / gone); phone-date sanity warning; Back keeps scroll and open sections.
- Stories removed. Dark cards slightly lighter; automatic higher contrast; type/spacing tokens.
- tools/layout-check.mjs: automatic overlap/overflow check across pages, widths and themes.

## 1.3.0
- Layout fixes from phone screenshots: detail rows wrap instead of clipping, receipt lines, calendar day sheet, lend/borrow statement table.
- Settings > Tools: Savings goals, Paste a message, Need money. Error report merged into About > Report a problem.
- NAV chart: daily history (saved whenever a price updates), green/red segments, min/max labels, change %.
- BO number and linked-bank number masked until tapped.

## 1.2.0
- Home reminders: month-end real balance, income-tax return season (15 Oct–30 Nov).
- Undo button after confirming a due instalment/payment.
- Bonus shares (free units) on share accounts.
- Photo/slip per account (kept on the phone only).
- One-tap error report file (no money data) in More.
- Lien note explains how it counts in net wealth.
- Extra story slide in the first 3 days of a month.
- Tests: MIS, bonus shares, real SIP case (16 tests).

## 1.1.0
- Opens with amounts hidden (eye button reveals); account numbers masked to last 4, tap to reveal.
- Paste an SMS (bank/card/MFS) to propose a transaction; savings-goal tracker on home.
- Deleting a fund buy returns the money to the linked account.
- Wallet: entering the bank's balance shows any mismatch with the app's expected balance.
- Home "Please check these" list: stale price, future-dated entry, buy without units, double SIP in a month.
- Removed: calculator page, heat-map, inflation maths, tax rebate meter.

## 1.0.1
- Fund units and gain/loss fixes; fund purchases deducted from linked savings; wealth chart lines labelled.
