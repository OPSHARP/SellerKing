import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf-8"));
const version = process.env.RELEASE_TAG || `v${pkg.version}`;
const outDir = path.join(root, "release-artifacts");
fs.mkdirSync(outDir, { recursive: true });

async function zipDirectory(sourceDir, destZip) {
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
  walk(sourceDir);
  const buf = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  fs.writeFileSync(destZip, buf);
  console.log(`Packaged ${path.basename(destZip)} (${buf.length} bytes)`);
}

await zipDirectory(
  path.join(root, "extension"),
  path.join(outDir, `sellerking-chrome-extension-${version}.zip`),
);

const distDir = path.join(root, "dist");
if (fs.existsSync(distDir)) {
  await zipDirectory(
    distDir,
    path.join(outDir, `sellerking-infinityfree-dist-${version}.zip`),
  );
} else {
  console.warn("dist/ not found — run npm run deploy:infinityfree before packaging dist ZIP.");
}
