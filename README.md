<div align="center">

<img src="app/icons/icon-192.png" width="84" alt="Save, Track, & Invest">

# Save, Track, & Invest

**সঞ্চয়, বিনিয়োগ আর দেনার হিসাব — এক অ্যাপে, ইন্টারনেট ছাড়াও।**
*Savings, investments and debts in one app — works offline too.*

### [savetrackinvest.vercel.app](https://savetrackinvest.vercel.app)

<img src="docs/screenshots/home.jpg" width="200" alt="Dashboard"> <img src="docs/screenshots/assets.jpg" width="200" alt="Assets"> <img src="docs/screenshots/liabs.jpg" width="200" alt="Liabilities"> <img src="docs/screenshots/balance.jpg" width="200" alt="Balance sheet"> <img src="docs/screenshots/calendar.jpg" width="200" alt="Calendar">

<sub>স্ক্রিনশটের সব তথ্য নমুনা (ডেমো) · All figures shown are demo data.</sub>

</div>

## কী ও কেন
এফডিআর, ডিপিএস, সঞ্চয়পত্র, শেয়ার, ঋণ, কার্ড আর ধার-দেনা — সব আলাদা খাতা, আলাদা তারিখ। আপনি শুধু মূল তথ্য দেন; সুদ, কর, মেয়াদ ও কিস্তি অ্যাপ নিজে হিসাব করে মনে করিয়ে দেয়।

*Savings, loans and dues live in many places with many dates. Enter the basics once; the app does the interest, tax and due-date maths and reminds you.*

## মূল কাজ · Core functions
- **এক নজরে সব** — মোট সম্পদ, দায়, নিট, কোথায় কত · *wealth, debts and net worth at a glance*
- **স্বয়ংক্রিয় হিসাব** — সুদ, কর, মেয়াদ, কিস্তি · *interest, tax, maturity, instalments*
- **রিমাইন্ডার ও ছুটির ক্যালেন্ডার** · *reminders and bank-holiday calendar*
- **ব্যালান্স শিট** — সম্পদ (ভাগ, প্রবাহ, সুরক্ষা) আর দায় আলাদা · *balance sheet, assets and debts apart*
- **স্টেটমেন্ট ও PDF** — হিসাবভিত্তিক বিবরণী · *per-account statements, print to PDF*
- **জরুরি (ডুরেস) কোড** — চাপের মুখে আলাদা নমুনা প্রফাইল খোলে · *a second code that opens a decoy profile*
- **ধার-দেনার হালখাতা** · *lend/borrow ledger*
- **শেয়ার ও ফান্ডের দাম নিজে আসে** · *share prices and fund NAV fetched automatically*
- **ব্যাকআপ, সিংক ও লক** (পিন/আঙুলের ছাপ) · *backup, sync and app lock*
- **বাংলা ও English, হালকা/গাঢ় থিম** · *Bangla and English, light and dark*

## ইনস্টল · Install

ব্রাউজারে খুলে "Install app" / "Add to Home Screen" চাপুন। আপডেট নিজে নিজে আসে, আবার ডাউনলোড লাগে না।
*Open in a browser and choose “Install app” / “Add to Home Screen”. Updates arrive by themselves.*

**Android:** [APK ডাউনলোড · Download APK](https://github.com/sahahridoy95/savetrackinvest/releases/latest/download/savetrackinvest.apk)

## ফোল্ডার · Folders
| | |
|---|---|
| `app/` | the app (HTML, JS, CSS) that the site serves |
| `docs/` | architecture note and screenshots |
| `android/` | Android package (Trusted Web Activity) built by GitHub Actions |
| `tests/` | calculation tests |
| `tools/` | small scripts: check, audit (styles/actions/size/secrets), tokens (colours + contrast), stamp a release, clean, layout-check |

*Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)*
