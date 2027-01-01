# Changelog

## v1.0.0 — Public Release (85 Free Unlimited Tools + Unified Extension + Full SEO)

### Included in v1.0.0
- **100% Free & Unlimited Forever**: Every tool and Chrome Extension feature has zero paywalls, zero license keys, zero subscriptions, unlimited batch photo resizing & image-to-PDF conversion, full-page extension scanning (up to 120 items per page), and up to 1,000 MRP / 500 Serial sticker exports.
- **85 Free Browser-First Seller Tools** across 11 categories, starting with the top requested tools:
  1. **Shipping Label Cropper** (`LabelCropPro`-parity multi-carrier auto-detection for Meesho, Flipkart, Amazon & Mixed PDFs + live canvas previews before printing/downloading)
  2. **Price Calculator** (Amazon, Flipkart, Meesho fee tiers with GST ITC & Return/RTO safety guard)
  3. **Profit & Loss Calculator** + 82 more specialized seller utilities including **Country Trending Product Finder** (zero-API live Google Trends widget across 10 countries), **Return Unboxing / Packing Proof Video Recorders** with camera auto-detection, **Hinglish/English instant language switch**, and per-tool **`?` help tooltips**.
- **Single Unified Chrome Extension (`v1.3.0`)**: One MV3 Chrome Extension ([`extension/`](extension/)) combining Amazon Best Sellers / search scanning (`Export CSV`), product page price/BSR extraction into Sales Decoder, 10-country daily trends (`Load Today`), and 1-click seller panel SKU autofill across Amazon, Flipkart, Meesho, Myntra, Shopify & WooCommerce.
- **Technical SEO System (`src/services/seo/`, `scripts/generate-seo-files.mjs`)**: Auto-generated `sitemap.xml` (93 routes), `robots.txt`, dynamic canonicals, Open Graph (`public/og-image.png`), Twitter cards, and typed JSON-LD (`Organization`, `WebSite` Sitelinks `SearchAction`, `SoftwareApplication`, `BreadcrumbList`, `FAQPage`).
- **Dual Production Deployment**:
  - **InfinityFree Apache + PHP 8 Bundle (`https://sellerking.free.je`)**: Full PHP `/api/*` endpoints (`/api/trends`, `/api/gst-verify`, `/api/ifsc`, `/api/ai/*`, `/api/stats`) with all files strictly under 10 MB.
  - **GitHub Pages Static Mirror (`https://opsharp.github.io/SellerKing/`) + Docker GHCR Package (`ghcr.io/opsharp/sellerking`)**: Graceful client fallbacks when running on static CDN hosts.
- **Pro-Seller Math & Compliance Verification**:
  - Dynamic GSTR-1 portal JSON POS code & `INTRA`/`INTER` split (`camt`/`samt` vs `iamt`), E-Way Bill `"URP"` B2C handling, Mod-36 GSTIN 13–14th char check, Indian `DD/MM/YYYY` & UPI/NEFT UTR duplicate detection, `>= 100%` Return+RTO safety guard, and DOM-first multi-currency (`₹`/`$`) extension extraction.
