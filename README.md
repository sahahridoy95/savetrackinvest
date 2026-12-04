<div align="center">

<img src="icons/icon-192.png" width="84" alt="Save, Track, & Invest">

# Save, Track, & Invest

**সঞ্চয়, বিনিয়োগ আর দেনার হিসাব — এক অ্যাপে, ফোনেই, ইন্টারনেট ছাড়াও।**
*Your savings, investments and debts in one app — on your phone, even offline.*

[🌐 Open the app](https://savetrackinvest.vercel.app) · [📱 Android APK](downloads/savetrackinvest.apk) · [বাংলা](#-বাংলায়-সংক্ষেপে) · [English](#-in-english)

</div>

<p align="center">
  <img src="docs/screenshots/home.jpg" width="190" alt="Dashboard">
  <img src="docs/screenshots/detail.jpg" width="190" alt="Account detail">
  <img src="docs/screenshots/wealth.jpg" width="190" alt="Wealth chart">
  <img src="docs/screenshots/calendar.jpg" width="190" alt="Calendar">
</p>
<p align="center"><sub>Screenshots use built-in demo data.</sub></p>

---

## 🇧🇩 বাংলায় সংক্ষেপে

ব্যাংকের এফডিআর, ডিপিএস, এমআইএস, সঞ্চয়পত্র, শেয়ার, মিউচুয়াল ফান্ড, ঋণ, ক্রেডিট কার্ড, ধার-দেনা — সব এক জায়গায় লিখে রাখার ডায়েরি। অ্যাপ নিজেই সুদ, কর (TDS), আবগারি শুল্ক, মেয়াদ ও কিস্তির হিসাব করে; আপনাকে শুধু মূল তথ্যটুকু দিতে হয়।

### কী কী করা যায়
- **সব সম্পদ এক নজরে** — মোট সম্পদ, সম্পদ-দায়-নিট গ্রাফ (টাকার রেখাসহ), কোথায় কত রাখা আছে, টাকা কতটা হাতের কাছে।
- **সামনে কী আসছে** — ১২ মাসে কত টাকা আসবে, মেয়াদ ও কিস্তির রিমাইন্ডার, মাসের ক্যালেন্ডার (ব্যাংক ছুটিসহ)।
- **নিজে নিজে হিসাব** — সুদ, উৎসে কর, আবগারি শুল্ক, মেয়াদপূর্তি, কিস্তির তালিকা; ছুটির দিনে পরের কর্মদিবসের ইঙ্গিত।
- **দৈনিক দাম নিজে আসে** — DSE/CSE শেয়ার দাম, মিউচুয়াল ফান্ডের NAV, সোনা-রুপা, ডলার; হাতে লিখতে হয় না।
- **দেনার ছবি** — ঋণ, ক্রেডিট কার্ড, ধার-দেনা (চ্যাটের মতো ইতিহাস ও শোধের বার), দেনার চাপ মিটার।
- **ডকুমেন্ট** — হিসাব বিবরণী, কর-বছরের রিপোর্ট ও স্টেটমেন্ট প্রিন্ট/PDF।
- **নিরাপত্তা** — পাসওয়ার্ড / পিন / আঙুলের ছাপ, অটো-লক, ব্যাকআপ সুরক্ষা কার্ড, ৩ দিনের রিসাইকেল বিন।
- **একাধিক ইউজার/প্রোফাইল**, ছয়টি রঙের থিম, হালকা/গাঢ়/কালো মোড, বাংলা ও English।
- **অফলাইন-ফার্স্ট** — তথ্য আগে ফোনেই সেভ হয়; ইন্টারনেট থাকলে ক্লাউড ব্যাকআপ ও সিঙ্ক।

### ব্যবহার
1. ব্রাউজারে [savetrackinvest.vercel.app](https://savetrackinvest.vercel.app) খুলুন, বা [APK](downloads/savetrackinvest.apk) ইনস্টল করুন।
2. অ্যাকাউন্ট খুলে প্রোফাইল বানান — চাইলে ডেমো তথ্য দিয়ে ঘুরে দেখুন।
3. নিচের **+** চেপে হিসাব যোগ করুন; বাকি কাজ অ্যাপ করবে।

> ⚠️ অ্যাপের হিসাব সহায়ক মাত্র; চূড়ান্ত অঙ্কের জন্য ব্যাংকের নিজস্ব বিবরণীই প্রামাণ্য।

---

## 🇬🇧 In English

A personal finance diary for Bangladeshi savers and investors: FDR, DPS, MIS, savings certificates, shares, mutual funds, loans, credit cards and personal lending/borrowing in one place. The app calculates interest, source tax (TDS), excise duty, maturity dates and instalments — you only enter the basics.

### Highlights
| Area | What you get |
|---|---|
| Dashboard | Total wealth, assets / debts / net graph with ৳ gridlines, allocation bar, liquidity split, debt-pressure meter |
| Planning | 12-month money-coming summary, maturity & instalment reminders, month calendar with bank holidays |
| Automatic maths | Interest, TDS, excise, maturities, instalment schedules, next-working-day hints |
| Auto prices | DSE / CSE share prices, mutual-fund NAV, gold, silver, USD — no typing |
| Debts | Loans, credit cards, lend/borrow with chat-style history and repayment bar |
| Documents | Account statements, tax-year report, print / PDF |
| Security | Password / PIN / fingerprint, auto-lock, backup status card, 3-day recycle bin |
| Everything else | Multi-profile, 6 colour themes + dark/black, Bangla & English, installable PWA, Android app |

### Tech
Plain **vanilla ES modules** (no framework, no build step) · offline-first PWA with a service worker · hosted on **Vercel** · **Supabase** for sign-in, cloud backup and price edge-functions · Android app is a WebView wrapper built by **GitHub Actions**.

### Run locally
```bash
git clone https://github.com/sahahridoy95/savetrackinvest.git
cd savetrackinvest
npx serve .            # or: python3 -m http.server 8080
node tools/check.mjs   # syntax check of every module
```

### Repository map
```
index.html · sw.js · manifest.webmanifest   app shell (must stay in the root for hosting)
js/            application code (pages/ = one file per screen)
css/           styles (sti.css base, x-*.css feature layers)
fonts/ icons/  bundled assets
tools/         check · stamp (cache version) · clean
android/       Android wrapper project   ·   downloads/  latest APK
docs/          architecture notes and screenshots
.github/       CI: syntax check and APK build
```
More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

<sub>A personal project by Hridoy Saha.</sub>
