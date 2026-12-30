# Changelog

## v1.3.0 — Unified Copilot, SEO Engine & Pro Seller Audit

### Added
- **Tool #85 (`country-trending-product-finder`)**: Zero-API daily Google Trends country demand feed (`/api/trends?geo=`), interactive Google Shopping demand charts (`gprop=froogle`), and 10-country Amazon Best Sellers / Movers & Shakers / Flipkart / Meesho launchers.
- **Technical SEO System (`src/services/seo/`, `scripts/generate-seo-files.mjs`)**: Dynamic per-route titles, descriptions, canonicals, Open Graph (`public/og-image.png`), Twitter cards, schema.org JSON-LD (`Organization`, `WebSite`, `SoftwareApplication`, `BreadcrumbList`, `FAQPage`), plus automated `sitemap.xml` (`93` URLs) and `robots.txt`.
- **Unified Chrome Extension (`v1.3.0`)**: Single MV3 package (`extension/`) combining Amazon Best Sellers / Search scanning, product ASIN/BSR/price extraction, 10-country daily trends (`Load Today`), and 1-click seller panel SKU autofill.
- **Release & Container Automation**: GitHub Actions CI (`ci.yml`), GitHub Pages (`pages.yml`), and automated GHCR Container Package + ZIP Release workflow (`release.yml`).

### Fixed (Pro-Seller Audit)
- Static-host (`*.github.io`) graceful fallback across IFSC, GST verification, Trends, Ticket Writer, Listing Analyzer, Reconcile Summary, and OCR so live CDN hosting runs with zero broken API calls.
- GSTR-1 JSON portal export now derives dynamic POS codes, `INTRA`/`INTER` split (`camt`/`samt` vs `iamt`), and `hsn.data` `iamt` instead of hardcoded defaults.
- E-Way Bill JSON generator now handles `"URP"` B2C consignments cleanly and splits `CGST` + `SGST` on intra-state shipments.
- Bank reconciliation (`detectDuplicates` & `BankStatementMergerTool`) parses Indian `DD/MM/YYYY` / `DD-MMM-YYYY` dates and normalizes UPI/NEFT UTR strings accurately.
- Marketplace Profit Calculator blocks `>= 100%` combined Return+RTO rates cleanly instead of defaulting return drain to zero.
- Chrome Extension prioritizes structured product DOM price selectors before full-page banner text and isolates drawer CSS against marketplace stylesheets.
