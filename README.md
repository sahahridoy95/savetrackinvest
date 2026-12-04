<div align="center">

<img src="app/icons/icon-192.png" width="80" alt="Save, Track, & Invest">

# Save, Track, & Invest

**সঞ্চয়, বিনিয়োগ আর দেনার হিসাব — এক অ্যাপে, ইন্টারনেট ছাড়াও।**
*Savings, investments and debts in one app — works offline too.*

[🌐 Web](https://savetrackinvest.vercel.app) · [📱 Android (.apk)](app/downloads/savetrackinvest.apk) · [💻 Windows (.exe)](app/downloads/savetrackinvest.exe)

<img src="docs/screenshots/home.jpg" width="200" alt="Dashboard"> <img src="docs/screenshots/detail.jpg" width="200" alt="Account detail"> <img src="docs/screenshots/wealth.jpg" width="200" alt="Wealth chart">

</div>

## কেন বানানো হয়েছে
ব্যাংকের এফডিআর, ডিপিএস, সঞ্চয়পত্র, শেয়ার, ঋণ, কার্ড আর ধার-দেনা — সব আলাদা খাতা, আলাদা তারিখ, আলাদা হিসাব। এই অ্যাপের কাজ ঝামেলাটা কমানো: আপনি শুধু মূল তথ্য দেন, সুদ, কর, মেয়াদ ও কিস্তি অ্যাপ নিজেই হিসাব করে মনে করিয়ে দেয়।

*Why: savings, loans and dues live in many places with many dates. This app keeps them in one place and does the interest, tax and due-date maths for you.*

## মূল কাজ · Core functions
- **সব সম্পদ ও দেনা এক নজরে** — মোট সম্পদ, দায়, নিট, কোথায় কত রাখা আছে · *total wealth, debts and net worth at a glance*
- **স্বয়ংক্রিয় হিসাব** — সুদ, কর (TDS), মেয়াদ, কিস্তি · *automatic interest, tax, maturity, instalments*
- **রিমাইন্ডার ও ক্যালেন্ডার** — মেয়াদ, কিস্তি, ব্যাংক ছুটি · *reminders and a bank-holiday calendar*
- **ধার-দেনার হালখাতা** — কাকে কত দিয়েছেন বা কার কাছে কত নিয়েছেন · *lend/borrow ledger*
- **শেয়ার ও ফান্ডের দাম নিজে আসে** · *daily share prices and fund NAV, fetched automatically*
- **ব্যাকআপ ও সিংক, পিন/আঙুলের ছাপ লক** · *backup, sync and app lock*
- **বাংলা ও English, সব থিমে হালকা/গাঢ়** · *Bangla and English, light and dark themes*

## তিনভাবে চলে · Three ways to use it
ওয়েব, Android আর Windows — তিনটিই একই অ্যাপ। আপডেট, তথ্য, সিংক ও ব্যাকআপ সব জায়গায় একই।
*Web, Android and Windows are the same app, so updates, data, sync and backup are identical everywhere.*

## ফোল্ডার · Folders
| | |
|---|---|
| `app/` | the app itself (HTML, JS, CSS) — this is what the website serves |
| `android/` | Android wrapper (builds the `.apk`) |
| `desktop/` | Windows wrapper (builds the `.exe`) |
| `docs/` | architecture note and screenshots |
| `tools/` | small build helpers |

Technical notes: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
