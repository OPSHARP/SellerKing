import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";

const root = process.cwd();
const extDir = path.join(root, "extension");
const outDir = path.join(root, "public", "downloads");
const outFile = path.join(outDir, "sellerking-chrome-extension.zip");

if (!fs.existsSync(extDir)) {
  console.error("Extension directory missing:", extDir);
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
const zip = new JSZip();

function walk(dir, rel = "") {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const zipPath = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      walk(full, zipPath);
    } else {
      zip.file(zipPath, fs.readFileSync(full));
    }
  }
}

walk(extDir);
const buf = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
fs.writeFileSync(outFile, buf);
console.log(`Built ${outFile} (${buf.length} bytes)`);

// Copy PDF.js worker as .js (avoids .mjs MIME issues on InfinityFree/shared Apache hosts)
const workerSrc = path.join(root, "node_modules", "pdfjs-dist", "build", "pdf.worker.min.mjs");
const workerDest = path.join(root, "public", "pdf.worker.min.js");
if (fs.existsSync(workerSrc)) {
  fs.copyFileSync(workerSrc, workerDest);
  console.log(`Copied PDF worker -> ${workerDest} (${fs.statSync(workerDest).size} bytes)`);
}
