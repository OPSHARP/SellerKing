import fs from "node:fs";
import path from "node:path";

const distDir = path.join(process.cwd(), "dist");
if (!fs.existsSync(distDir)) {
  console.error("dist/ directory missing. Run npm run build first.");
  process.exit(1);
}

const required = [
  "index.html",
  ".htaccess",
  "robots.txt",
  "sitemap.xml",
  "og-image.png",
  "pdf.worker.min.js",
  "downloads/sellerking-chrome-extension.zip",
  "api/health.php",
  "api/trends.php",
  "api/stats.php",
  "api/gst-verify.php",
  "api/ifsc.php",
  "api/ai.php",
  "api/config.php",
];

let missing = 0;
for (const rel of required) {
  const full = path.join(distDir, rel);
  if (!fs.existsSync(full)) {
    console.error("MISSING in dist/:", rel);
    missing++;
  }
}

const MAX_BYTES = 10 * 1024 * 1024; // InfinityFree 10 MB hard per-file limit
let oversized = 0;
let fileCount = 0;
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else {
      fileCount++;
      const size = fs.statSync(full).size;
      if (size > MAX_BYTES) {
        console.error(`OVERSIZED for InfinityFree (>10MB): ${path.relative(distDir, full)} (${(size / 1048576).toFixed(2)} MB)`);
        oversized++;
      }
    }
  }
}
walk(distDir);

if (missing || oversized) {
  process.exit(1);
}
console.log(`InfinityFree check PASSED: ${fileCount} files in dist/, all under 10 MB, .htaccess + PHP API + extension zip ready.`);
