import {
  DEFAULT_SITE_URL,
  OG_IMAGE_PATH,
  SITE_DESCRIPTION,
  SITE_KEYWORDS,
  SITE_LOCALE,
  SITE_NAME,
  SITE_TITLE_DEFAULT,
  SITE_TITLE_TEMPLATE,
} from "../../constants/seo";
import type { ToolDef } from "../../data/catalog";
import type { JsonLd, RobotsConfig, RouteDescriptor, SchemaType, SeoMetadata, SitemapEntry } from "../../types/seo";

export function resolveSiteUrl(explicitBase?: string): string {
  const envUrl =
    typeof import.meta !== "undefined" && import.meta.env?.VITE_SITE_URL
      ? String(import.meta.env.VITE_SITE_URL).trim()
      : "";
  const raw =
    explicitBase?.trim() ||
    envUrl ||
    (typeof window !== "undefined" && window.location?.origin && !window.location.origin.startsWith("file:")
      ? window.location.origin
      : DEFAULT_SITE_URL);
  return raw.replace(/\/+$/, "");
}

/** Single canonical trailing-slash normalization rule (no trailing slash on subpaths). */
export function canonicalUrl(path: string, baseUrl?: string): string {
  const base = resolveSiteUrl(baseUrl);
  const clean = "/" + String(path || "").replace(/^\/+|\/+$/g, "");
  return clean === "/" ? base : `${base}${clean}`;
}

export function formatTitle(pageTitle: string): string {
  const clean = pageTitle.trim();
  if (!clean || clean === SITE_TITLE_DEFAULT) return SITE_TITLE_DEFAULT;
  if (clean.includes(SITE_NAME)) return clean;
  return SITE_TITLE_TEMPLATE.replace("%s", clean);
}

export function buildMetadata(route: RouteDescriptor, baseUrl?: string): SeoMetadata {
  const title = formatTitle(route.title);
  const description = (route.description || SITE_DESCRIPTION).slice(0, 300);
  const canonical = canonicalUrl(route.path, baseUrl);
  const ogImage = canonicalUrl(route.ogImage || OG_IMAGE_PATH, baseUrl);
  const keywords = [...new Set([...(route.keywords || []), ...SITE_KEYWORDS.slice(0, 8)])].join(", ");
  const robots =
    route.indexable === false
      ? "noindex, follow"
      : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";

  return {
    title,
    description,
    keywords,
    canonical,
    ogTitle: title,
    ogDescription: description,
    ogUrl: canonical,
    ogImage,
    ogSiteName: SITE_NAME,
    ogLocale: SITE_LOCALE,
    ogType: route.type || "website",
    twitterCard: "summary_large_image",
    twitterTitle: title,
    twitterDescription: description,
    twitterImage: ogImage,
    robots,
  };
}

export function sitemapEntries(tools: Pick<ToolDef, "slug" | "popular">[], baseUrl?: string): SitemapEntry[] {
  const seen = new Set<string>();
  const out: SitemapEntry[] = [];
  const today = new Date().toISOString().split("T")[0];

  const add = (path: string, changeFrequency: SitemapEntry["changeFrequency"], priority: number) => {
    const url = canonicalUrl(path, baseUrl);
    if (!seen.has(url)) {
      seen.add(url);
      out.push({ url, lastModified: today, changeFrequency, priority });
    }
  };

  add("/", "daily", 1.0);
  add("/meesho-seller-tools", "weekly", 0.9);
  add("/flipkart-seller-tools", "weekly", 0.9);
  add("/amazon-seller-tools", "weekly", 0.9);
  add("/shopify-seller-tools", "weekly", 0.85);

  for (const t of tools) {
    add(`/tools/${t.slug}`, "weekly", t.popular ? 0.9 : 0.8);
  }

  add("/about", "monthly", 0.5);
  add("/privacy-policy", "monthly", 0.4);
  add("/contact", "monthly", 0.4);
  return out;
}

export function buildSitemapXml(entries: SitemapEntry[]): string {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const rows = entries
    .map(
      (e) =>
        `  <url>\n    <loc>${esc(e.url)}</loc>\n    <lastmod>${e.lastModified}</lastmod>\n    <changefreq>${e.changeFrequency}</changefreq>\n    <priority>${e.priority.toFixed(2)}</priority>\n  </url>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows}\n</urlset>\n`;
}

export function robotsConfig(baseUrl?: string): RobotsConfig {
  const host = resolveSiteUrl(baseUrl);
  return {
    rules: [
      { userAgent: "*", allow: ["/"], disallow: ["/api/", "/downloads/"] },
      { userAgent: "Googlebot", allow: ["/"] },
    ],
    sitemap: `${host}/sitemap.xml`,
    host,
  };
}

export function buildRobotsTxt(baseUrl?: string): string {
  const cfg = robotsConfig(baseUrl);
  const blocks = cfg.rules
    .map((r) => {
      const lines = [`User-agent: ${r.userAgent}`];
      (r.allow || []).forEach((p) => lines.push(`Allow: ${p}`));
      (r.disallow || []).forEach((p) => lines.push(`Disallow: ${p}`));
      return lines.join("\n");
    })
    .join("\n\n");
  return `${blocks}\n\nSitemap: ${cfg.sitemap}\n`;
}

export function structuredData(type: SchemaType, data: Record<string, unknown>): JsonLd {
  return { "@context": "https://schema.org", "@type": type, ...data };
}
