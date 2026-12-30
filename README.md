# SellerKing — 85 Free E-Commerce Seller Tools + Universal Chrome Extension

Full-stack **TypeScript + React + Express + InfinityFree PHP** platform offering **85 free browser-first & AI seller tools** (including 4×6 shipping label cropping, GST tax invoicing, GSTR-1 JSON & E-Way Bill generation, payment reconciliation, weight dispute finder, MarketBaaz-grade ASIN Sales Decoder, BSR sales & revenue estimator, 10-country daily Google Trends & Amazon Best Sellers explorer, Brand Machine ZIP & 90-day launch planner) for **Amazon, Flipkart, Meesho, Myntra, JioMart, Shopify & D2C sellers** — paired with a single unified **Manifest V3 Chrome Extension (`v1.3.0`)**.

- **Zero Login Walls**: Every tool works immediately without registration or daily usage caps.
- **Browser-First Privacy**: Label PDFs, GST CSVs, bank statements, and product photos process locally inside your browser using `pdf-lib`, `pdfjs-dist`, SheetJS (`xlsx`), Canvas 2D, and SVG barcode generators.
- **Full Technical SEO Built In**: Dynamic per-route `<title>`, `<meta name="description">`, canonical URLs, Open Graph (`og:image`), Twitter/X cards, schema.org JSON-LD (`Organization`, `WebSite` Sitelinks `SearchAction`, `SoftwareApplication`, `BreadcrumbList`, `FAQPage`), plus auto-generated `sitemap.xml` (all 93 routes) and `robots.txt`.
- **Single Header "Add to Chrome" + Unified Extension**: One MV3 Chrome Extension ([`extension/`](extension/)) handles Best Sellers/search scanning, product page price/BSR extraction, 10-country daily Google Trends lookup, and 1-click SKU autofill across seller portals.

---

## How to Install the Chrome Extension (20-Second Setup)

Because self-hosted / open-source extensions are loaded unpacked (until published on Chrome Web Store with `VITE_CHROME_STORE_URL`):

1. **Download / Get the Extension Folder**:
   - On the live website, click the **Add to Chrome** button in the top header bar and download [`sellerking-chrome-extension.zip`](public/downloads/sellerking-chrome-extension.zip), **then unzip it** into a permanent folder (e.g. `Documents/sellerking-extension`).
   - *Or* if you cloned this GitHub repo, directly use the built-in [`extension/`](extension/) folder (no zip extraction needed).
2. **Open Chrome Extensions Page**:
   - Visit `chrome://extensions` in Google Chrome (or `edge://extensions` in Microsoft Edge).
3. **Enable Developer Mode**:
   - Toggle **Developer mode** ON (top-right switch).
4. **Load Unpacked**:
   - Click **Load unpacked** (top-left) and select the folder containing [`manifest.json`](extension/manifest.json).
5. **Pin & Connect to Your Website URL**:
   - Click Chrome's Puzzle icon → Pin **SellerKing Copilot**.
   - Open the popup and check **SellerKing Web App URL** at the bottom — set it to your hosted URL (e.g. `https://sellerking.free.je` or `http://localhost:3000` for local dev).

> **Note:** On Amazon, Flipkart, or Meesho pages that show login or CAPTCHA prompts, complete sign-in/verification normally in your Chrome tab first and then click **Scan Sales & BSR** or **Autofill**.

---

## Quick Start (Local Development)

```bash
git clone https://github.com/OPSHARP/SellerKing.git
cd SellerKing
npm install
cp .env.example .env
npm run dev:server   # Terminal 1: Express API + trends + extension zip on http://localhost:3000
npm run dev          # Terminal 2: Vite frontend dev server on http://localhost:5173
```

---

## Production Build & InfinityFree Hosting (PHP 8 + Static `dist/`)

See [INFINITYFREE_DEPLOY.md](INFINITYFREE_DEPLOY.md) for the complete upload walkthrough.

```bash
npm install
# Set your custom domain for sitemap.xml, robots.txt & canonical tags (optional, defaults to https://sellerking.free.je)
VITE_SITE_URL=https://yourdomain.com npm run deploy:infinityfree
```

Upload every file inside `dist/` (including `.htaccess`, `sitemap.xml`, `robots.txt`, `og-image.png`, `api/*.php`, and `downloads/`) into InfinityFree's `htdocs/` folder. After deploying, submit `https://yourdomain.com/sitemap.xml` inside **Google Search Console** to index all 85 tool pages quickly.

### Node.js / Docker Hosting

```bash
npm run build        # Generates extension zip, sitemap.xml, robots.txt & production dist/
npm start            # Runs Express server on PORT (default 3000)

# Or via Docker:
docker build -t sellerking .
docker run -d -p 3000:3000 --env-file .env --name sellerking sellerking
```

---

## Environment Variables (`.env`)

All external keys are **optional** — SellerKing runs with deterministic fallbacks without requiring paid APIs:

| Variable | Purpose |
|---|---|
| `PORT` | HTTP port for Express server (default `3000`) |
| `VITE_SITE_URL` | Base domain used in `sitemap.xml`, `robots.txt`, and canonical URLs |
| `VITE_CHROME_STORE_URL` | Optional Chrome Web Store URL after publishing; when unset, top **Add to Chrome** opens the ZIP download & setup modal |
| `GEMINI_API_KEY` | Enables Gemini AI in Ticket Writer, Listing Analyzer, Reconcile Summary & OCR |
| `OPENAI_API_KEY` | Optional OpenAI fallback when `GEMINI_API_KEY` is omitted |
| `ANTHROPIC_API_KEY` | Optional Claude fallback when Gemini/OpenAI are omitted |
| `GST_VERIFY_API_URL` / `GST_VERIFY_API_KEY` | Optional live GSTN API lookup proxy |

---

## Verification Commands

```bash
npm run typecheck           # Strict TypeScript compilation check
npm test                    # Vitest suite (engines, SEO builders, Chrome extension handlers)
npm run deploy:infinityfree # Builds ZIP, SEO files, dist/ & checks <10MB InfinityFree limits
```

---

## License

Released under the [MIT License](LICENSE).
