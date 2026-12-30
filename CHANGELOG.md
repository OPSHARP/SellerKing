# Changelog

## v1.0.0 — Initial Public Release (85 Free Tools + Unified Extension + Full SEO)

### Included in v1.0.0
- **85 Free Browser-First Seller Tools** across 11 categories: Shipping & Logistics (`13`), Packaging (`4`), Labels/Barcodes (`6`), Marketing (`3`), Support (`2`), Business Launch (`3`), Profit & Costing (`10`), Billing/GST/Banking (`20`), Compliance & IP (`7`), Catalog/Images/AI (`9`), and Product Research & Launch OS (`8`, including **Country Trending Product Finder** via zero-API Google Trends RSS + 10-country Best Sellers).
- **Single Unified Chrome Extension**: One MV3 Chrome Extension ([`extension/`](extension/)) combining Amazon Best Sellers / search scanning, product page price/BSR extraction, 10-country daily trends (`Load Today`), and 1-click seller panel SKU autofill.
- **Technical SEO System (`src/services/seo/`, `scripts/generate-seo-files.mjs`)**: Auto-generated `sitemap.xml` (93 routes), `robots.txt`, dynamic canonicals, Open Graph (`public/og-image.png`), Twitter cards, and typed JSON-LD (`Organization`, `WebSite` Sitelinks `SearchAction`, `SoftwareApplication`, `BreadcrumbList`, `FAQPage`).
- **Dual Production Deployment**:
  - **InfinityFree Apache + PHP 8 Bundle (`https://sellerking.free.je`)**: Full PHP `/api/*` endpoints (`/api/trends`, `/api/gst-verify`, `/api/ifsc`, `/api/ai/*`, `/api/stats`) with all files strictly under 10 MB.
  - **GitHub Pages Static Mirror + Docker GHCR Package (`ghcr.io/opsharp/sellerking`)**: Graceful client fallbacks when running on static CDN hosts.
- **Pro-Seller Math & Compliance Verification**:
  - Dynamic GSTR-1 portal JSON POS code & `INTRA`/`INTER` split (`camt`/`samt` vs `iamt`), E-Way Bill `"URP"` B2C handling, Mod-36 GSTIN 13–14th char check, Indian `DD/MM/YYYY` & UPI/NEFT UTR duplicate detection, `>= 100%` Return+RTO safety guard, and DOM-first extension price extraction.
