# Contributing to SellerKing

We welcome pull requests, calculation refinements, GST/tax rule updates, and marketplace Chrome Extension selectors!

## Development Setup

```bash
git clone https://github.com/OPSHARP/SellerKing.git
cd SellerKing
npm install
npm run dev:server   # Terminal 1: API + PHP-parity backend on :3000
npm run dev          # Terminal 2: Vite React app on :5173
```

## Required Checks Before Opening a PR

1. `npm run typecheck` — Strict TypeScript check (`0` errors)
2. `npm test` — All Vitest unit tests (calculators, compliance, recon, SEO, Chrome extension)
3. `npm run deploy:infinityfree` — Confirms all `dist/` assets fit under InfinityFree's 10 MB per-file limit, generates `sitemap.xml` & `robots.txt`, and builds `sellerking-chrome-extension.zip`

## Architecture Notes

- **Calculators & Compliance Engines**: Keep pure business logic in `src/engines/` so both UI components and `tests/` can test functions directly.
- **PHP Parity**: Any `/api/*` endpoint in `server/` must maintain an equivalent PHP 8 handler in `public/api/` + rewrite rule in `public/.htaccess`.
- **Single Extension Policy**: Keep all extension capabilities inside `extension/` (`manifest.json` MV3).
