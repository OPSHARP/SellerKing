import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Emulates public/.htaccess rewrites for php -S built-in server so dist/ behaves identically to InfinityFree Apache
const routerCode = `<?php
$uri = urldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));
$docRoot = $_SERVER['DOCUMENT_ROOT'];
if (preg_match('#^/api/extension/download/?$#', $uri)) {
  $zip = $docRoot . '/downloads/sellerking-chrome-extension.zip';
  header('Content-Type: application/zip');
  readfile($zip);
  return true;
}
if (preg_match('#^/api/stats/(count|rating)/?$#', $uri, $m)) {
  $_GET['op'] = $m[1];
  include $docRoot . '/api/stats.php';
  return true;
}
if (preg_match('#^/api/gst-verify/([A-Za-z0-9]+)/?$#', $uri, $m)) {
  $_GET['gstin'] = $m[1];
  include $docRoot . '/api/gst-verify.php';
  return true;
}
if (preg_match('#^/api/ifsc/([A-Za-z0-9]+)/?$#', $uri, $m)) {
  $_GET['code'] = $m[1];
  include $docRoot . '/api/ifsc.php';
  return true;
}
if (preg_match('#^/api/ai/(ticket|listing|reconcile-summary|ocr)/?$#', $uri, $m)) {
  $_GET['action'] = $m[1];
  include $docRoot . '/api/ai.php';
  return true;
}
if (preg_match('#^/api/(health|stats|trends)/?$#', $uri, $m)) {
  include $docRoot . '/api/' . $m[1] . '.php';
  return true;
}
$filePath = $docRoot . $uri;
if ($uri !== '/' && is_file($filePath)) {
  return false;
}
readfile($docRoot . '/index.html');
return true;
`;

async function waitUp(url) {
  for (let i = 0; i < 30; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("PHP test server failed to start");
}

async function main() {
  const routerPath = path.join(os.tmpdir(), "sk_apache_sim_router.php");
  fs.writeFileSync(routerPath, routerCode);

  const phpProc = spawn("php", ["-S", "127.0.0.1:8099", "-t", path.join(process.cwd(), "dist"), routerPath], {
    stdio: "ignore",
  });

  try {
    await waitUp("http://127.0.0.1:8099/api/health");

    const checks = [
      { url: "http://127.0.0.1:8099/", expect: "SellerKing" },
      { url: "http://127.0.0.1:8099/tools/sales-decoder", expect: "SellerKing" },
      { url: "http://127.0.0.1:8099/robots.txt", expect: "Sitemap:" },
      { url: "http://127.0.0.1:8099/sitemap.xml", expect: "country-trending-product-finder" },
      { url: "http://127.0.0.1:8099/og-image.png", expectLen: 50000 },
      { url: "http://127.0.0.1:8099/pdf.worker.min.js", expectLen: 10000 },
      { url: "http://127.0.0.1:8099/api/health", json: (d) => d.ok === true && d.hosting === "php-apache" },
      { url: "http://127.0.0.1:8099/api/trends?geo=US", json: (d) => d.ok === true && d.geo === "US" && Array.isArray(d.items) && d.items.length >= 1 },
      { url: "http://127.0.0.1:8099/api/gst-verify/27AAPFU0939F1ZV", json: (d) => d.ok === true && d.stateCode === "27" },
      { url: "http://127.0.0.1:8099/api/ifsc/SBIN0000691", json: (d) => d.ok === true || d.fallbackBrowser === true },
      { url: "http://127.0.0.1:8099/api/stats", json: (d) => typeof d.total === "number" && d.total >= 14820 },
      {
        url: "http://127.0.0.1:8099/api/stats/count",
        method: "POST",
        body: { tool: "sales-decoder" },
        json: (d) => d.ok === true && typeof d.total === "number",
      },
      {
        url: "http://127.0.0.1:8099/api/ai/ticket",
        method: "POST",
        body: { marketplace: "Meesho", category: "wrong_return", orderId: "ORD123", issue: "Received brick inside return packet" },
        json: (d) => typeof d.subject === "string" && String(d.description || "").includes("ORD123"),
      },
      {
        url: "http://127.0.0.1:8099/api/ai/listing",
        method: "POST",
        body: { market: "amazon", title: "Cotton Printed Kurti for Women Daily Office Wear", bullets: ["100% Cotton"], description: "Soft fabric" },
        json: (d) => typeof d.suggested_title === "string" && (Array.isArray(d.keywords) || d.mode === "rule-engine"),
      },
      { url: "http://127.0.0.1:8099/api/extension/download", expectZip: true },
    ];

    for (const c of checks) {
      const res = await fetch(c.url, c.method ? {
        method: c.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(c.body),
      } : undefined);
      if (!res.ok) throw new Error(`HTTP ${res.status} on ${c.url}`);
      if (c.expectZip) {
        const buf = new Uint8Array(await res.arrayBuffer());
        if (buf[0] !== 0x50 || buf[1] !== 0x4b || buf.length < 2000) {
          throw new Error(`Invalid ZIP magic/size on ${c.url}: ${buf.length}`);
        }
        console.log(`PASS ZIP ${c.url} (${buf.length} bytes)`);
      } else if (c.json) {
        const data = await res.json();
        if (!c.json(data)) throw new Error(`JSON assertion failed on ${c.url}: ${JSON.stringify(data)}`);
        console.log(`PASS JSON ${c.url}`);
      } else if (c.expectLen) {
        const txt = await res.text();
        if (txt.length < c.expectLen) throw new Error(`Asset too small on ${c.url}: ${txt.length}`);
        console.log(`PASS ASSET ${c.url} (${txt.length} bytes)`);
      } else {
        const txt = await res.text();
        if (!txt.includes(c.expect)) throw new Error(`Missing "${c.expect}" on ${c.url}`);
        console.log(`PASS HTML ${c.url}`);
      }
    }
    console.log("ALL INFINITYFREE PHP + DIST STATIC ASSET CHECKS PASSED!");
  } finally {
    phpProc.kill();
    try { fs.unlinkSync(routerPath); } catch {}
  }
}

main().catch((err) => {
  console.error("PHP DIST CHECK FAILED:", err);
  process.exit(1);
});
