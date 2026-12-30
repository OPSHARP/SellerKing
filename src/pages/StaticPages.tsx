import React from "react";
import { ShieldCheck, Mail, LockOpen, Chrome } from "lucide-react";
import { useSeo } from "../hooks/useSeo";
import { canonicalUrl } from "../services/seo";
import { breadcrumbListJsonLd } from "../services/seo/structured-data";

export const AboutPage: React.FC = () => {
  useSeo(
    {
      path: "/about",
      title: "About SellerKing — 85 Free Indian E-Commerce Seller Tools",
      description: "Learn how SellerKing offers 85 browser-first shipping, GST, payment recon, ASIN research & Chrome Extension tools free without login.",
    },
    [breadcrumbListJsonLd([{ name: "Home", url: canonicalUrl("/") }, { name: "About", url: canonicalUrl("/about") }])],
  );
  return (
  <div className="mx-auto max-w-4xl space-y-6 px-4 py-10">
    <div className="card space-y-4 p-8">
      <div className="chip bg-cream text-accent-dark">About SellerKing</div>
      <h1 className="text-3xl font-black text-brand">85 Precision Tools for Indian E-Commerce Sellers</h1>
      <p className="text-sm leading-relaxed text-slate-700">
        SellerKing combines 85 specialized logistics, GST compliance, financial reconciliation, packaging, Legal Metrology label, MarketBaaz-grade ASIN, country shopping trend &amp; keyword research, brand kit builder, and catalog design utilities built specifically for Meesho, Flipkart, Amazon India, Myntra, and D2C sellers.
      </p>
      <div className="grid gap-4 pt-2 sm:grid-cols-3">
        <div className="rounded-2xl bg-soft p-4">
          <LockOpen className="h-5 w-5 text-accent" />
          <div className="mt-2 font-extrabold text-brand">Zero Login Walls</div>
          <p className="mt-1 text-xs text-muted">Every tool, AI draft, barcode, and PDF crop runs cleanly without gating or paywalls.</p>
        </div>
        <div className="rounded-2xl bg-soft p-4">
          <ShieldCheck className="h-5 w-5 text-emerald-600" />
          <div className="mt-2 font-extrabold text-brand">Browser-First Privacy</div>
          <p className="mt-1 text-xs text-muted">Label PDFs, payment ledgers, and bank statements stay on your device; never stored on servers.</p>
        </div>
        <div className="rounded-2xl bg-soft p-4">
          <Chrome className="h-5 w-5 text-sky-600" />
          <div className="mt-2 font-extrabold text-brand">Chrome Extension Sync</div>
          <p className="mt-1 text-xs text-muted">Works across Amazon, Flipkart, Meesho, Shopify, WooCommerce, and custom seller panels.</p>
        </div>
      </div>
    </div>
  </div>
  );
};

export const PrivacyPage: React.FC = () => {
  useSeo(
    {
      path: "/privacy-policy",
      title: "Privacy Policy & 100% Local Processing Guarantee",
      description: "SellerKing processes label PDFs, GST CSVs, bank statements & product images directly inside your browser without storing files.",
    },
    [breadcrumbListJsonLd([{ name: "Home", url: canonicalUrl("/") }, { name: "Privacy Policy", url: canonicalUrl("/privacy-policy") }])],
  );
  return (
  <div className="mx-auto max-w-4xl space-y-6 px-4 py-10">
    <div className="card space-y-4 p-8 text-sm leading-relaxed text-slate-700">
      <h1 className="text-3xl font-black text-brand">Privacy Policy &amp; Data Handling</h1>
      <p>
        SellerKing processes uploaded shipping PDFs, bank statements, GST reconciliation files, and product images <strong>100% locally in your browser</strong> via JavaScript, Canvas 2D, SheetJS, pdf-lib, and PDF.js.
      </p>
      <ul className="list-disc space-y-2 pl-5">
        <li><strong>No Document Retention:</strong> PDFs, spreadsheets, and camera recordings never leave your browser unless you explicitly trigger an optional server AI or GST/IFSC lookup endpoint.</li>
        <li><strong>AI &amp; Registry Endpoints:</strong> Only the specific snippet sent to <code>/api/ai/*</code>, <code>/api/gst-verify/*</code>, or <code>/api/ifsc/*</code> is forwarded to configure verification providers in real time with zero disk logging.</li>
        <li><strong>Local Storage:</strong> Saved autofill listing templates are stored only in your browser&apos;s <code>localStorage</code> and Chrome Extension <code>chrome.storage.local</code>.</li>
      </ul>
    </div>
  </div>
  );
};

export const ContactPage: React.FC = () => {
  useSeo(
    {
      path: "/contact",
      title: "Contact & Self-Hosting Support",
      description: "Self-host SellerKing on InfinityFree, Docker, or Node.js, configure Chrome Extension Web App URLs, or contribute on GitHub.",
    },
    [breadcrumbListJsonLd([{ name: "Home", url: canonicalUrl("/") }, { name: "Contact", url: canonicalUrl("/contact") }])],
  );
  return (
  <div className="mx-auto max-w-4xl space-y-6 px-4 py-10">
    <div className="card space-y-4 p-8">
      <div className="flex items-center gap-2 text-accent-dark font-bold text-xs uppercase">
        <Mail className="h-4 w-4" /> Contact &amp; Self-Hosting Support
      </div>
      <h1 className="text-3xl font-black text-brand">Need Custom Marketplace Integrations?</h1>
      <p className="text-sm text-slate-700">
        Have feedback on a marketplace fee formula, bulk catalog schema, or custom Chrome Extension selector? Reach out or submit improvements directly from your self-hosted SellerKing instance.
      </p>
      <div className="rounded-2xl bg-soft p-5 text-xs space-y-2">
        <div><strong>Server Health Endpoint:</strong> <code>/api/health</code></div>
        <div><strong>Extension ZIP Endpoint:</strong> <code>/api/extension/download</code></div>
        <div><strong>Supported Portals:</strong> Amazon.in, Flipkart, Meesho, Myntra, JioMart, Snapdeal, Shopify &amp; custom panels.</div>
      </div>
    </div>
  </div>
  );
};
