# Hosting SellerKing on InfinityFree (`sellerking.free.je` / Apache + PHP)

InfinityFree uses **Apache + PHP 8.x** (no Node.js daemon needed!). SellerKing builds into a complete self-contained Apache + PHP package inside `dist/`.

## Step-by-Step Deployment

1. Build & verify the InfinityFree bundle locally:
   ```bash
   npm install
   npm run deploy:infinityfree
   ```
   This compiles the Vite frontend, bundles `sellerking-chrome-extension.zip`, copies `pdf.worker.min.js` as a `.js` file (preventing `.mjs` MIME errors), includes `.htaccess` + `api/*.php`, and checks every file is under InfinityFree's **10 MB** file-size limit.

2. Upload everything **inside** the `dist/` folder directly into your InfinityFree domain's `/htdocs/` folder (via FileZilla FTP or InfinityFree File Manager — make sure `.htaccess`, `index.html`, `sitemap.xml`, `robots.txt`, `og-image.png`, `assets/`, `api/`, and `downloads/` sit directly inside `htdocs/`):
   - `/htdocs/index.html`
   - `/htdocs/.htaccess`
   - `/htdocs/sitemap.xml` & `/htdocs/robots.txt`
   - `/htdocs/pdf.worker.min.js`
   - `/htdocs/assets/...`
   - `/htdocs/api/*.php`
   - `/htdocs/downloads/sellerking-chrome-extension.zip`

3. *(Optional AI & Live GST)* Edit `/htdocs/api/config.php` in File Manager to add a `GEMINI_API_KEY` or `GST_VERIFY_API_URL` if desired. Even without any keys, all **85 tools** work 100% free via browser engines + PHP fallbacks!

4. Verify your live site after upload:
   - Open `https://yourdomain.free.je/`
   - Open `https://yourdomain.free.je/api/health` → should return `{"ok":true,"hosting":"php-apache",...}`
   - Open `https://yourdomain.free.je/tools/sales-decoder` and `https://yourdomain.free.je/tools/label-cropper`
   - Click **Add to Chrome** → **Download Extension (.zip)** downloads cleanly from `/api/extension/download`.
