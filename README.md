<div align="center">

<img src="public/og-image.png" alt="SellerKing — 85 Free E-Commerce Seller Tools & Chrome Extension" width="100%" />

# SellerKing v1.0.0 — 85 Free E-Commerce Seller Tools OS

[![CI Verification](https://github.com/OPSHARP/SellerKing/actions/workflows/ci.yml/badge.svg)](https://github.com/OPSHARP/SellerKing/actions/workflows/ci.yml)
[![GitHub Pages](https://github.com/OPSHARP/SellerKing/actions/workflows/pages.yml/badge.svg)](https://opsharp.github.io/SellerKing/)
[![GitHub Release](https://img.shields.io/github/v/release/OPSHARP/SellerKing?color=f0663b)](https://github.com/OPSHARP/SellerKing/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)

**Free, no-login browser OS for Indian & global marketplace sellers on Amazon, Flipkart, Meesho, Myntra, JioMart & Shopify D2C.**

### Live Site: [https://sellerking.free.je](https://sellerking.free.je)

[Open Live App (sellerking.free.je)](https://sellerking.free.je) · [GitHub Pages Mirror](https://opsharp.github.io/SellerKing/) · [Releases & ZIPs (v1.0.0)](https://github.com/OPSHARP/SellerKing/releases) · [Docker Package](https://github.com/OPSHARP/SellerKing/pkgs/container/sellerking)

</div>

---

## Key Highlights

- **85 Specialized Tools — Zero Login, Zero Paywall**: Every utility opens immediately with 1-click sample data and exports to `.pdf`, `.xlsx`, `.csv`, `.json`, `.doc`, `.jpg`, `.png`, `.webm`, and `.ics`.
- **Browser-First Privacy**: Label PDFs, GST tax spreadsheets, bank statements, and product photos stay inside your browser via `pdf-lib`, `pdfjs-dist`, SheetJS (`xlsx`), Canvas 2D, and pure JS SVG barcode encoders.
- **Full Technical SEO Built In**: Auto-generated 93-URL `sitemap.xml`, `robots.txt`, dynamic canonicals, Open Graph (`public/og-image.png`), Twitter cards, and typed JSON-LD (`Organization`, `WebSite`, `SoftwareApplication`, `BreadcrumbList`, `FAQPage`).
- **One Unified Chrome Extension**: Single **Add to Chrome** button in the top header powers Amazon Best Sellers scanning, product ASIN/BSR extraction, 10-country daily Google Trends lookup, and 1-click listing autofill.
- **Deploy Anywhere**: Production **InfinityFree PHP 8 + Apache bundle** live at [**sellerking.free.je**](https://sellerking.free.je), **GitHub Pages** static mirror, **Node.js**, or **Docker (`ghcr.io/opsharp/sellerking`)**.

---

## All 11 Tool Categories (85 Free Tools)

| Category | Highlight Tools |
|---|---|
| **Shipping & Logistics (13)** | 4×6 Label Cropper (Meesho/Flipkart/Amazon), Daily Handover Manifest PDF, Dispatch Scan Checker, Packing/Return Video Recorder, 43 Couriers Rate Matrix, Volumetric Calculator, COD WhatsApp Verifier, Export Cost Calc |
| **Packaging & Carton (4)** | Polybag Size Finder, Carton Box 3D Optimizer, Bubble Wrap Roll Estimator, Packaging Material Guide |
| **Labels, Tags & Barcodes (6)** | Legal Metrology MRP Tags, Code128 / EAN-13 / QR Sticker Sheet PDF, Serial Warranty Seals, FSSAI Food Label Maker, SKU Matrix Generator, Wash Care Labels |
| **Marketing & Retention (3)** | Personalized Thank-You Insert Cards, Festival Sale Poster Studio, WhatsApp Order Link & QR Maker |
| **Customer Support (2)** | Safe-T / SPF / Meesho Escalation Ticket Writer, Official vs. Phishing Domain Checker |
| **Business Launch & Vault (3)** | Dispatch Hardware Budget Planner, Official `.gov.in` Directory, Entity & GST/Enrolment Docs Checklist |
| **Profit, Finance & Costing (10)** | ITC-Adjusted Marketplace Profit Calculator, Payment Settlement Reconciler, Return Loss & Ads ACOS Auditor, Courier Weight Dispute Claim Finder, Warehouse Zone Planner, ROAS, Garment Costing, Fabric GSM Yield, China Import Duty & Landed Cost |
| **Billing, GST & Banking (20)** | GST Tax Invoice PDF + UPI QR, HSN Code Finder, GSTR-1 Table 7/12 & Portal JSON Maker, TDS (`194O` 0.1%) & TCS (`0.5%`) Calculator, DRC-01B Mismatch Checker, Job Work Rule 55 Challan, IFSC Branch Lookup, Bank Statement Analyzer & Tally CSV, Duplicate Payment Detector, PDF Editor/Signer, Stamp & Letterpad Maker |
| **Compliance & IP (7)** | Mod-36 GSTIN Validator, E-Way Bill Threshold & Bulk JSON Builder, Brand NOC Letter, Trademark Class Finder (Hinglish + 45 Classes), Product Documentary Requirements |
| **Catalog, Images & AI (9)** | Auto Listing AI Autofill + Chrome Sync, Meesho/Flipkart Bulk `.xlsx` Studio, Listing SEO Analyzer, Meesho Floodfill BG Photo Optimizer, Size Chart & Infographic 1500px Studio, Weight/Dimensions Recorder |
| **Product Research & Launch OS (8)** | 10-Report ASIN Sales Decoder, Global BSR Sales Estimator, Reverse ASIN Keywords & 249-Byte Backend Packer, Category Share Insights, Indian Cluster Supplier Directory, Brand Machine Kit `.zip`, 90-Day Launch `.ics`, **Country Trending Product Finder** |

---

## Install the Unified Chrome Extension

1. Visit [**https://sellerking.free.je**](https://sellerking.free.je) and click **Add to Chrome** in the top header (or download `sellerking-chrome-extension-v1.0.0.zip` from [**Releases**](https://github.com/OPSHARP/SellerKing/releases)) and unzip it — *or* use [`extension/`](extension/) from this repository.
2. Open `chrome://extensions` in Chrome (or `edge://extensions` in Edge).
3. Turn ON **Developer mode** (top-right).
4. Click **Load unpacked** and select the extracted folder containing [`manifest.json`](extension/manifest.json).
5. Pin **SellerKing Copilot**, open its popup, and verify **SellerKing Web App URL** at the bottom is `https://sellerking.free.je`.

---

## Prebuilt Releases & Docker Packages (`v1.0.0`)

- **GitHub Releases**: Download ready-to-use `sellerking-chrome-extension-v1.0.0.zip` and zero-build `sellerking-infinityfree-dist-v1.0.0.zip` from [**Releases**](https://github.com/OPSHARP/SellerKing/releases).
- **GitHub Container Package (`ghcr.io`)**:
  ```bash
  docker pull ghcr.io/opsharp/sellerking:v1.0.0
  docker run -d -p 3000:3000 --name sellerking ghcr.io/opsharp/sellerking:v1.0.0
  ```

---

## Self-Hosting & InfinityFree PHP Deployment

```bash
git clone https://github.com/OPSHARP/SellerKing.git
cd SellerKing
npm install
cp .env.example .env

# Run locally
npm run dev:server   # Express API on http://localhost:3000
npm run dev          # Vite frontend on http://localhost:5173

# Build InfinityFree Apache + PHP 8 bundle (all files < 10 MB)
VITE_SITE_URL=https://sellerking.free.je npm run deploy:infinityfree
```

Upload everything inside `dist/` (`.htaccess`, `index.html`, `sitemap.xml`, `robots.txt`, `og-image.png`, `pdf.worker.min.js`, `assets/`, `api/*.php`, `downloads/`) directly into InfinityFree `/htdocs/`. Optional AI or GST keys (`GEMINI_API_KEY`, `GST_VERIFY_API_URL`) live in `/htdocs/api/config.php` or [`.env.example`](.env.example).

### Verification Commands

```bash
npm run typecheck    # Strict TypeScript check
npm test             # Vitest suite (calculators, GSTIN/compliance, recon, SEO, extension)
npm run release:pack # Builds extension, InfinityFree PHP dist/, SEO files & v1.0.0 ZIP packages
```

---

## License

MIT License — see [LICENSE](LICENSE).
