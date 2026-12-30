import { describe, expect, it } from "vitest";
import { TOOLS } from "../src/data/catalog";
import {
  buildMetadata,
  buildRobotsTxt,
  buildSitemapXml,
  canonicalUrl,
  sitemapEntries,
} from "../src/services/seo";
import {
  breadcrumbListJsonLd,
  faqPageJsonLd,
  organizationJsonLd,
  toolSoftwareJsonLd,
  websiteJsonLd,
} from "../src/services/seo/structured-data";
import { safeJsonResponse } from "../src/services/runtime";

describe("Frontend SEO System", () => {
  const base = "https://sellerking.free.je";

  it("canonicalizes URLs without duplicate slashes or trailing slashes", () => {
    expect(canonicalUrl("/", base)).toBe(base);
    expect(canonicalUrl("tools/label-cropper/", base)).toBe(`${base}/tools/label-cropper`);
    expect(canonicalUrl("/meesho-seller-tools//", base)).toBe(`${base}/meesho-seller-tools`);
  });

  it("builds consistent route metadata, OG tags, and Twitter cards", () => {
    const meta = buildMetadata(
      {
        path: "/tools/gst-invoice-generator",
        title: "GST Invoice Generator",
        description: "Free GST Tax Invoice maker for Indian sellers.",
        keywords: ["GST invoice", "Tax invoice"],
      },
      base,
    );
    expect(meta.title).toContain("SellerKing");
    expect(meta.canonical).toBe(`${base}/tools/gst-invoice-generator`);
    expect(meta.ogUrl).toBe(meta.canonical);
    expect(meta.ogImage).toBe(`${base}/og-image.png`);
    expect(meta.robots).toContain("index, follow");
  });

  it("generates deduplicated sitemap.xml and robots.txt covering all 85 tools", () => {
    const entries = sitemapEntries(TOOLS, base);
    expect(entries.length).toBe(TOOLS.length + 8); // home + 4 hubs + 3 info + 85 tools
    const xml = buildSitemapXml(entries);
    expect(xml).toContain(`<loc>${base}</loc>`);
    expect(xml).toContain(`<loc>${base}/tools/country-trending-product-finder</loc>`);
    const robots = buildRobotsTxt(base);
    expect(robots).toContain("Disallow: /api/");
    expect(robots).toContain(`Sitemap: ${base}/sitemap.xml`);
  });

  it("emits valid schema.org JSON-LD entities linked by @id", () => {
    const org = organizationJsonLd(base);
    const site = websiteJsonLd(base);
    const soft = toolSoftwareJsonLd(TOOLS[0], `/tools/${TOOLS[0].slug}`, base);
    const crumb = breadcrumbListJsonLd([
      { name: "Home", url: base },
      { name: TOOLS[0].name, url: canonicalUrl(`/tools/${TOOLS[0].slug}`, base) },
    ]);
    const faq = faqPageJsonLd([{ question: "Free?", answer: "Yes, 100% free." }]);

    expect(org["@id"]).toBe(`${base}/#org`);
    expect((site.publisher as Record<string, string>)["@id"]).toBe(`${base}/#org`);
    expect((soft.offers as Record<string, string>).price).toBe("0");
    expect((crumb.itemListElement as unknown[]).length).toBe(2);
    expect((faq.mainEntity as unknown[]).length).toBe(1);
  });

  it("handles non-JSON 404 responses safely on static hosting without throwing", async () => {
    const html404 = new Response("<!doctype html><html>404</html>", { status: 404 });
    expect(await safeJsonResponse(html404)).toBeNull();

    const badJson = new Response("not-json", { status: 200 });
    expect(await safeJsonResponse(badJson)).toBeNull();

    const validJson = new Response(JSON.stringify({ ok: true, count: 85 }), { status: 200 });
    expect(await safeJsonResponse<{ ok: boolean; count: number }>(validJson)).toEqual({ ok: true, count: 85 });
  });
});
