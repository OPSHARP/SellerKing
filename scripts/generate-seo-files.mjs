import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const siteUrl = (process.env.VITE_SITE_URL || "https://sellerking.free.je").trim().replace(/\/+$/, "");
const catalogSrc = fs.readFileSync(path.join(root, "src", "data", "catalog.ts"), "utf-8");

const toolSlugs = [...new Set([...catalogSrc.matchAll(/\bslug:\s*"([^"]+)"/g)].map((m) => m[1]))];
const popularSlugs = new Set(
  [...catalogSrc.matchAll(/slug:\s*"([^"]+)"[\s\S]{0,400}?popular:\s*true/g)].map((m) => m[1]),
);

const today = new Date().toISOString().split("T")[0];
const urls = new Map();

const addUrl = (relPath, changefreq, priority) => {
  const clean = "/" + String(relPath || "").replace(/^\/+|\/+$/g, "");
  const full = clean === "/" ? siteUrl : `${siteUrl}${clean}`;
  if (!urls.has(full)) {
    urls.set(full, { loc: full, lastmod: today, changefreq, priority });
  }
};

addUrl("/", "daily", 1.0);
addUrl("/meesho-seller-tools", "weekly", 0.9);
addUrl("/flipkart-seller-tools", "weekly", 0.9);
addUrl("/amazon-seller-tools", "weekly", 0.9);
addUrl("/shopify-seller-tools", "weekly", 0.85);

for (const slug of toolSlugs) {
  addUrl(`/tools/${slug}`, "weekly", popularSlugs.has(slug) ? 0.9 : 0.8);
}

addUrl("/about", "monthly", 0.5);
addUrl("/privacy-policy", "monthly", 0.4);
addUrl("/contact", "monthly", 0.4);

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const sitemapXml =
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  [...urls.values()]
    .map(
      (u) =>
        `  <url>\n    <loc>${esc(u.loc)}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority.toFixed(2)}</priority>\n  </url>`,
    )
    .join("\n") +
  `\n</urlset>\n`;

const robotsTxt = [
  "User-agent: *",
  "Allow: /",
  "Disallow: /api/",
  "Disallow: /downloads/",
  "",
  "User-agent: Googlebot",
  "Allow: /",
  "",
  `Sitemap: ${siteUrl}/sitemap.xml`,
  "",
].join("\n");

const publicDir = path.join(root, "public");
fs.writeFileSync(path.join(publicDir, "sitemap.xml"), sitemapXml, "utf-8");
fs.writeFileSync(path.join(publicDir, "robots.txt"), robotsTxt, "utf-8");
console.log(`Generated sitemap.xml (${urls.size} URLs) and robots.txt for ${siteUrl}`);
