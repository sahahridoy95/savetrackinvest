# Changelog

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
