import { OG_IMAGE_PATH, REPO_URL, SITE_DESCRIPTION, SITE_NAME } from "../../constants/seo";
import type { ToolDef } from "../../data/catalog";
import type { JsonLd } from "../../types/seo";
import { canonicalUrl, resolveSiteUrl, structuredData } from "./index";

export function organizationJsonLd(baseUrl?: string): JsonLd {
  const siteUrl = resolveSiteUrl(baseUrl);
  return structuredData("Organization", {
    "@id": `${siteUrl}/#org`,
    name: SITE_NAME,
    url: siteUrl,
    logo: canonicalUrl("/favicon.svg", siteUrl),
    sameAs: [REPO_URL],
    description: SITE_DESCRIPTION,
  });
}

export function websiteJsonLd(baseUrl?: string): JsonLd {
  const siteUrl = resolveSiteUrl(baseUrl);
  return structuredData("WebSite", {
    "@id": `${siteUrl}/#website`,
    url: siteUrl,
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    publisher: { "@id": `${siteUrl}/#org` },
    inLanguage: "en-IN",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${siteUrl}/?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  });
}

export function breadcrumbListJsonLd(items: Array<{ name: string; url: string }>): JsonLd {
  return structuredData("BreadcrumbList", {
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  });
}

export function faqPageJsonLd(faqs: Array<{ question: string; answer: string }>): JsonLd {
  return structuredData("FAQPage", {
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: f.answer,
      },
    })),
  });
}

export function toolSoftwareJsonLd(tool: ToolDef, path: string, baseUrl?: string): JsonLd {
  const siteUrl = resolveSiteUrl(baseUrl);
  const url = canonicalUrl(path, siteUrl);
  return structuredData("SoftwareApplication", {
    "@id": `${url}#app`,
    name: tool.name,
    description: tool.description,
    url,
    image: canonicalUrl(OG_IMAGE_PATH, siteUrl),
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web Browser, Google Chrome Extension",
    publisher: { "@id": `${siteUrl}/#org` },
    keywords: tool.tags.join(", "),
    isAccessibleForFree: true,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "INR",
    },
  });
}
