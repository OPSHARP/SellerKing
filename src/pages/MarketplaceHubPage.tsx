import React from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { TOOLS } from "../data/catalog";
import { useSeo } from "../hooks/useSeo";
import { canonicalUrl, structuredData } from "../services/seo";
import { breadcrumbListJsonLd } from "../services/seo/structured-data";
import { ToolIcon } from "../components/ToolIcon";

const MARKET_META: Record<
  string,
  { title: string; badge: string; blurb: string; quickSlugs: Array<{ slug: string; label: string }> }
> = {
  meesho: {
    title: "Meesho Supplier Toolkit",
    badge: "Zero Commission · Smart Catalog",
    blurb: "Crop 4×6 Valmo/Delhivery labels, cut catalog shipping slabs, fill bulk Excel files, track Bad-Rating Quality zones, and reconcile Meesho settlements.",
    quickSlugs: [
      { slug: "meesho-shipping-label-cropper", label: "Meesho Label Cropper" },
      { slug: "meesho-bulk-listing-file-maker", label: "Meesho Bulk Listing Maker" },
      { slug: "meesho-shipping-charge-reducer", label: "Shipping Charge Reducer" },
      { slug: "meesho-quality-score-calculator", label: "Quality Score Calculator" },
      { slug: "meesho-payment-reconciliation", label: "Meesho Payment Reco" },
      { slug: "meesho-gstr-1-report", label: "Meesho GSTR-1 Maker" },
    ],
  },
  flipkart: {
    title: "Flipkart Seller Hub Toolkit",
    badge: "Ekart · SPF Claims · Growth",
    blurb: "Crop Flipkart thermal labels, batch-fill Flipkart bulk catalog templates, draft SPF return claims, audit ad ACOS, and build GSTR-1 reports.",
    quickSlugs: [
      { slug: "flipkart-shipping-label-cropper", label: "Flipkart Label Cropper" },
      { slug: "flipkart-bulk-listing-file-maker", label: "Flipkart Bulk Listing Maker" },
      { slug: "flipkart-payment-reconciliation", label: "Flipkart Payment Reco" },
      { slug: "flipkart-gstr-1-report", label: "Flipkart GSTR-1 Maker" },
    ],
  },
  amazon: {
    title: "Amazon.in Seller Central Toolkit",
    badge: "Easy Ship · FBA · SAFE-T",
    blurb: "Crop Easy Ship labels & FNSKU barcodes, reconcile MTR GST reports, write SAFE-T reimbursement claims, and audit Sponsored Products ACOS.",
    quickSlugs: [
      { slug: "amazon-shipping-label-cropper", label: "Amazon Label Cropper" },
      { slug: "amazon-payment-reconciliation", label: "Amazon Payment Reco" },
      { slug: "amazon-gstr-1-filing", label: "Amazon MTR GSTR-1 Maker" },
      { slug: "sales-decoder", label: "Sales Decoder (10 Reports)" },
      { slug: "bsr-sales-revenue-estimator", label: "BSR Sales Estimator" },
      { slug: "brand-machine-kit", label: "Brand Machine ZIP" },
    ],
  },
  shopify: {
    title: "D2C & Shopify Seller Toolkit",
    badge: "WhatsApp COD · RTO Shield · Courier Matrix",
    blurb: "Validate COD addresses before shipping, send 1-click Hinglish/Hindi WhatsApp confirmations, compare 43 couriers & aggregators, and scale profitable ROAS.",
    quickSlugs: [
      { slug: "cod-confirmation-tool", label: "COD Confirmation Tool" },
      { slug: "address-pincode-checker", label: "Address & RTO Checker" },
      { slug: "courier-aggregator-comparison", label: "43 Couriers Matrix" },
      { slug: "roas-calculator", label: "ROAS Profit Calculator" },
    ],
  },
};

export const MarketplaceHubPage: React.FC<{ fixedMarket?: string }> = ({ fixedMarket }) => {
  const { market = "meesho" } = useParams();
  const key = (fixedMarket || market).toLowerCase();
  const meta = MARKET_META[key] || MARKET_META.meesho;
  const tools = TOOLS.filter((t) => t.markets?.includes(key as "meesho" | "flipkart" | "amazon" | "shopify"));
  const hubPath = `/${key}-seller-tools`;

  useSeo(
    {
      path: hubPath,
      title: `${meta.title} (${tools.length} Free Tools)`,
      description: `${meta.blurb} Access ${tools.length} browser-first seller utilities 100% free with zero login.`,
      keywords: [meta.title, `${key} seller tools`, `${key} label cropper`, `${key} profit calculator`],
    },
    [
      structuredData("CollectionPage", {
        name: meta.title,
        description: meta.blurb,
        url: canonicalUrl(hubPath),
      }),
      breadcrumbListJsonLd([
        { name: "Home", url: canonicalUrl("/") },
        { name: meta.title, url: canonicalUrl(hubPath) },
      ]),
    ],
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <div className="hero-navy rounded-3xl p-8 text-white">
        <div className="chip bg-white/15 text-amber-300">{meta.badge}</div>
        <h1 className="mt-3 text-3xl font-black sm:text-4xl">{meta.title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-300">{meta.blurb}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {meta.quickSlugs.map((q) => (
            <Link key={q.slug} to={`/tools/${q.slug}`} className="btn btn-accent py-2 text-xs">
              {q.label} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map((t) => (
          <Link key={t.slug} to={`/tools/${t.slug}`} className="card flex items-start gap-4 p-4 transition hover:border-accent">
            <ToolIcon slug={t.slug} group={t.group} sizeClass="h-12 w-12" />
            <div className="min-w-0 flex-1">
              <div className="font-extrabold text-brand">{t.name}</div>
              <div className="mt-0.5 text-xs text-muted">{t.tagline}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};
