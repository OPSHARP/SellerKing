export type SchemaType =
  | "Organization"
  | "WebSite"
  | "WebPage"
  | "CollectionPage"
  | "SoftwareApplication"
  | "BreadcrumbList"
  | "FAQPage";

export interface RouteDescriptor {
  path: string;
  title: string;
  description: string;
  keywords?: string[];
  ogImage?: string;
  indexable?: boolean;
  type?: "website" | "article";
}

export interface SeoMetadata {
  title: string;
  description: string;
  keywords: string;
  canonical: string;
  ogTitle: string;
  ogDescription: string;
  ogUrl: string;
  ogImage: string;
  ogSiteName: string;
  ogLocale: string;
  ogType: "website" | "article";
  twitterCard: "summary_large_image";
  twitterTitle: string;
  twitterDescription: string;
  twitterImage: string;
  robots: string;
}

export interface SitemapEntry {
  url: string;
  lastModified: string;
  changeFrequency: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority: number;
}

export interface RobotsConfig {
  rules: Array<{ userAgent: string; allow?: string[]; disallow?: string[] }>;
  sitemap: string;
  host: string;
}

export interface JsonLd {
  "@context": "https://schema.org";
  "@type": SchemaType;
  [key: string]: unknown;
}
