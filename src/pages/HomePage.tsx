import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Sparkles, ArrowRight, CheckCircle2, HelpCircle, Globe, RotateCcw } from "lucide-react";
import { CATEGORIES, TOOLS, TOP_PRIORITY_SLUGS, sortBySellerPriority, type ToolGroupId } from "../data/catalog";
import { SITE_DESCRIPTION, SITE_KEYWORDS, SITE_TITLE_DEFAULT } from "../constants/seo";
import { useSeo } from "../hooks/useSeo";
import { faqPageJsonLd, organizationJsonLd, websiteJsonLd } from "../services/seo/structured-data";
import { isStaticOnlyHost } from "../services/runtime";
import { ALL_COUNTRIES, TOP_ECOM_COUNTRIES, TOP_ECOM_GEOS, useCountryState } from "../engines/country";
import { ToolIcon } from "../components/ToolIcon";
import { ToolInfoTip } from "../components/ToolInfoTip";
import { CATEGORY_HINGLISH, UI_COPY, useLangMode } from "../i18n/translations";

const HOME_FAQS = [
  {
    question: "Is SellerKing free to use on Amazon, Flipkart, Meesho, and Shopify?",
    answer:
      "Yes. All 85 tools on SellerKing—including the 4x6 thermal label cropper, GST invoice maker, GSTR-1 JSON builder, BSR sales estimator, Country Google Trends finder, and Chrome Extension—are 100% free with no login wall.",
  },
  {
    question: "Do my shipping label PDFs or GST CSV files leave my device?",
    answer:
      "No. Shipping label cropping, barcode generation, payment reconciliation, GSTR-1 JSON creation, bank statement merging, and background removal run locally inside your browser.",
  },
  {
    question: "How do I install the SellerKing Chrome Extension without Chrome Web Store?",
    answer:
      "Click 'Add to Chrome' in the top navigation bar, download sellerking-chrome-extension.zip, unzip it into a folder, open chrome://extensions, turn on Developer mode, click 'Load unpacked', and select the extracted folder.",
  },
  {
    question: "How does Country Trending Product Finder work without paid API keys?",
    answer:
      "It fetches live daily Google Trends RSS feeds by country via SellerKing's PHP/Node endpoint, highlights shopping-intent queries, and opens country-specific Amazon Best Sellers for 1-click scanning with the SellerKing Chrome Extension.",
  },
];

const HOME_FAQS_HINGLISH = [
  {
    question: "Kya SellerKing Amazon, Flipkart, Meesho aur Shopify ke liye bilkul free hai?",
    answer:
      "Haan! Sabhi 85 tools — 4x6 label cropper, GST invoice maker, GSTR-1 JSON builder, BSR sales estimator, Country Trends finder aur Chrome Extension — 100% free hain, bina kisi login ke.",
  },
  {
    question: "Kya meri label PDFs, bank statements ya GST sheets server par jaati hain?",
    answer:
      "Bilkul nahi. Label cropping, barcode generation, payment matching, GSTR-1 JSON, bank CSV merger aur photo clean sab aapke apne browser mein chalta hai.",
  },
  {
    question: "SellerKing Chrome Extension Chrome mein kaise lagayein?",
    answer:
      "Top header mein Add to Chrome / Chrome Mein Lagayein par click karein, ZIP unzip karein, chrome://extensions par Developer Mode ON karein aur Load unpacked se folder select karein.",
  },
  {
    question: "Country Trending Product Finder bina kisi paid API ke kaise chalta hai?",
    answer:
      "Ye har desh ke daily Google Trends RSS data se aaj ki trending shopping queries dikhata hai aur seedhe us desh ka Amazon Best Sellers page khol deta hai.",
  },
];

export const HomePage: React.FC = () => {
  const [langMode] = useLangMode();
  const tCopy = UI_COPY[langMode];
  const country = useCountryState();
  const [activeGroup, setActiveGroup] = useState<ToolGroupId | "all">("all");
  const [query, setQuery] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get("q") || "";
    } catch {
      return "";
    }
  });
  const [totalUses, setTotalUses] = useState<number | null>(null);

  useSeo(
    {
      path: "/",
      title: SITE_TITLE_DEFAULT,
      description: SITE_DESCRIPTION,
      keywords: SITE_KEYWORDS,
    },
    [organizationJsonLd(), websiteJsonLd(), faqPageJsonLd(HOME_FAQS)],
  );

  useEffect(() => {
    if (isStaticOnlyHost()) return;
    fetch("/api/stats")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setTotalUses(Number(d.total) || 0))
      .catch(() => {});
  }, []);

  const filteredTools = TOOLS.filter((t) => {
    if (activeGroup !== "all" && t.group !== activeGroup) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      t.name.toLowerCase().includes(q) ||
      t.short.toLowerCase().includes(q) ||
      t.tagline.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.slug.toLowerCase().includes(q) ||
      t.tags.some((tg) => tg.toLowerCase().includes(q)) ||
      (t.markets || []).some((m) => m.toLowerCase().includes(q))
    );
  });

  const popularTools = sortBySellerPriority(TOOLS.filter((t) => t.popular));
  const coreTools = sortBySellerPriority(TOOLS.filter((t) => (TOP_PRIORITY_SLUGS as readonly string[]).includes(t.slug)));

  return (
    <div className="space-y-12 pb-14">
      {/* Hero Banner */}
      <section className="hero-navy text-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:py-16">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="chip bg-white/15 text-amber-300 ring-1 ring-white/20">
                  <Sparkles className="h-3.5 w-3.5" /> {tCopy.heroChipCount}
                </span>
                <span className="chip bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/30">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {tCopy.heroChipOpen}
                </span>
                {totalUses !== null && (
                  <span className="chip bg-white/10 text-slate-200">
                    {totalUses.toLocaleString("en-IN")} {tCopy.heroTasksSuffix}
                  </span>
                )}
              </div>

              <h1 className="text-3xl font-black leading-tight tracking-tight sm:text-5xl">
                {langMode === "hinglish" ? (
                  <>
                    Har Seller Tool Ek Jagah{" "}
                    <span className="text-accent">Sellers Ke Liye Bana</span>
                  </>
                ) : (
                  <>
                    Every Tool in One Place{" "}
                    <span className="text-accent">Build For Sellers</span>
                  </>
                )}
              </h1>

              <div className="flex flex-wrap gap-3">
                <div className="relative flex-1 min-w-[240px] max-w-lg">
                  <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={tCopy.heroSearchPlaceholder}
                    className="w-full rounded-xl bg-white py-3 pl-10 pr-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>
                <a href="#catalog" className="btn btn-accent px-5 py-3 text-sm">
                  {tCopy.heroBrowseBtn} <ArrowRight className="h-4 w-4" />
                </a>
              </div>

              {/* Auto Country Detection / Manual Selector + Marketplace Hubs */}
              <div className="space-y-2.5 pt-2">
                <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/15 bg-white/10 p-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                    <Globe className="h-3.5 w-3.5" />
                    {country.mode === "auto" ? tCopy.countryAutoLabel : tCopy.countryManualLabel}
                  </span>
                  <select
                    data-testid="home-country-select"
                    aria-label="Select country market (auto-detected or manual)"
                    value={country.geo}
                    onChange={(e) => country.selectCountry(e.target.value)}
                    className="rounded-lg border border-white/20 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white focus:border-accent focus:outline-none"
                  >
                    <optgroup label="Top E-Commerce Markets">
                      {TOP_ECOM_COUNTRIES.map((c) => (
                        <option key={`top-${c.geo}`} value={c.geo}>
                          {c.name} ({c.geo} · {c.currency})
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label={`All Countries (${ALL_COUNTRIES.length})`}>
                      {ALL_COUNTRIES.filter((c) => !(TOP_ECOM_GEOS as readonly string[]).includes(c.geo)).map((c) => (
                        <option key={`all-${c.geo}`} value={c.geo}>
                          {c.name} ({c.geo} · {c.currency})
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  <span className="rounded-md bg-white/10 px-2 py-1 font-semibold text-slate-200">
                    {country.meta.amazonDomain} · {country.meta.currency}
                  </span>
                  {country.mode === "manual" && (
                    <button
                      type="button"
                      data-testid="home-country-reset"
                      onClick={() => country.resetAuto()}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 font-bold text-emerald-200 transition hover:bg-white/25"
                    >
                      <RotateCcw className="h-3 w-3" /> {tCopy.countryResetAuto} ({country.detectedGeo})
                    </button>
                  )}
                  <Link
                    to="/tools/country-trending-product-finder"
                    className="ml-auto inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1 font-bold text-white transition hover:bg-accent-dark"
                  >
                    {tCopy.countryLiveTrendsBtn} ({country.geo}) <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-slate-400">{tCopy.heroMarketHubs}</span>
                  {[
                    { id: "meesho", label: "Meesho Tools" },
                    { id: "flipkart", label: "Flipkart Tools" },
                    { id: "amazon", label: "Amazon Tools" },
                    { id: "shopify", label: "D2C / Shopify" },
                  ].map((m) => (
                    <Link
                      key={m.id}
                      to={`/marketplace/${m.id}`}
                      className="rounded-lg bg-white/10 px-3 py-1.5 font-bold text-white transition hover:bg-white/20"
                    >
                      {m.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            {/* Quick Launch Popular Cards */}
            <div className="rounded-3xl border border-white/10 bg-white/5 p-5 backdrop-blur lg:col-span-5">
              <div className="mb-3 flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-amber-300">
                <span>{tCopy.popularTitle}</span>
                <span>{tCopy.popularAction}</span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {popularTools.slice(0, 8).map((tool, idx) => (
                  <div
                    key={tool.slug}
                    className="relative flex items-center gap-2.5 rounded-2xl bg-white/10 p-2.5 transition hover:bg-white/20"
                  >
                    <ToolIcon slug={tool.slug} group={tool.group} sizeClass="h-10 w-10" />
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/tools/${tool.slug}`}
                        className="block truncate text-xs font-extrabold text-white after:absolute after:inset-0 focus:outline-none"
                      >
                        {idx < 3 ? `${idx + 1}. ` : ""}{tool.short}
                      </Link>
                      <div className="truncate text-[11px] text-slate-300">{tool.tags[0]}</div>
                    </div>
                    <div className="relative z-20 shrink-0">
                      <ToolInfoTip tool={tool} size="xs" tone="dark" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Category Filter + Full 85-Tool Catalog */}
      <section id="catalog" className="mx-auto max-w-7xl space-y-6 px-4">
        {activeGroup === "all" && !query.trim() && (
          <div className="space-y-3" data-testid="top-core-tools">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-2">
              <div>
                <h2 className="text-xl font-black text-brand">{tCopy.coreToolsTitle}</h2>
                <p className="text-xs text-muted">{tCopy.coreToolsSub}</p>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {coreTools.map((tool, idx) => (
                <div
                  key={`core-${tool.slug}`}
                  className="card group relative flex items-start gap-4 border-accent/40 bg-gradient-to-br from-white to-cream/50 p-4 transition hover:-translate-y-0.5 hover:border-accent hover:shadow-md"
                >
                  <div className="relative shrink-0">
                    <ToolIcon slug={tool.slug} group={tool.group} sizeClass="h-12 w-12" />
                    <span className="absolute -left-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-brand text-[10px] font-black text-amber-300 shadow">
                      {idx + 1}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-brand group-hover:text-accent-dark">
                        <Link
                          to={`/tools/${tool.slug}`}
                          className="after:absolute after:inset-0 focus:outline-none"
                        >
                          {idx + 1}. {tool.short}
                        </Link>
                      </h3>
                      <div className="relative z-20 flex shrink-0 items-center gap-1.5">
                        <ToolInfoTip tool={tool} size="sm" />
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-accent" />
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-muted line-clamp-2">{tool.tagline}</p>
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {tool.tags.slice(0, 3).map((tag) => (
                        <span key={tag} className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700 ring-1 ring-line">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveGroup("all")}
            className={`btn text-xs ${activeGroup === "all" ? "btn-primary" : "btn-ghost"}`}
          >
            {tCopy.allCategoriesBtn} ({TOOLS.length})
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveGroup(cat.id)}
              className={`btn text-xs ${activeGroup === cat.id ? "btn-primary" : "btn-ghost"}`}
            >
              {langMode === "hinglish" ? CATEGORY_HINGLISH[cat.id].name : cat.name} ({TOOLS.filter((t) => t.group === cat.id).length})
            </button>
          ))}
        </div>

        {(activeGroup === "all" && !query.trim()
          ? CATEGORIES
          : CATEGORIES.filter((c) => activeGroup === "all" || c.id === activeGroup)
        ).map((cat) => {
          const groupTools = filteredTools.filter((t) => t.group === cat.id);
          if (!groupTools.length) return null;
          return (
            <div key={cat.id} className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-2">
                <div>
                  <h2 className="text-xl font-black text-brand">
                    {langMode === "hinglish" ? CATEGORY_HINGLISH[cat.id].name : cat.name}{" "}
                    <span className="text-sm font-bold text-accent-dark">({groupTools.length})</span>
                  </h2>
                  <p className="text-xs text-muted">
                    {langMode === "hinglish" ? CATEGORY_HINGLISH[cat.id].description : cat.description}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {groupTools.map((tool) => (
                  <div
                    key={tool.slug}
                    className="card group relative flex items-start gap-4 p-4 transition hover:-translate-y-0.5 hover:border-accent hover:shadow-md"
                  >
                    <ToolIcon slug={tool.slug} group={tool.group} sizeClass="h-12 w-12" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-brand group-hover:text-accent-dark">
                          <Link
                            to={`/tools/${tool.slug}`}
                            className="after:absolute after:inset-0 focus:outline-none"
                          >
                            {tool.name}
                          </Link>
                        </h3>
                        <div className="relative z-20 flex shrink-0 items-center gap-1.5">
                          <ToolInfoTip tool={tool} size="sm" />
                          <ArrowRight className="h-3.5 w-3.5 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-accent" />
                        </div>
                      </div>
                      <p className="mt-1 text-xs text-muted line-clamp-2">{tool.tagline}</p>
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {tool.tags.slice(0, 3).map((tag) => (
                          <span key={tag} className="rounded-md bg-soft px-2 py-0.5 text-[10px] font-bold text-slate-600">
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}

        {filteredTools.length === 0 && (
          <div className="card p-10 text-center text-sm text-muted">
            No matching tool for &ldquo;{query}&rdquo;. Clear search to view all 85 seller tools.
          </div>
        )}
      </section>

      {/* SEO FAQ Section (matches FAQPage JSON-LD 1:1) */}
      <section className="mx-auto max-w-7xl px-4">
        <div className="card space-y-4 p-6">
          <div className="flex items-center gap-2 text-brand">
            <HelpCircle className="h-5 w-5 text-accent" />
            <h2 className="text-xl font-black">{tCopy.faqTitle}</h2>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {(langMode === "hinglish" ? HOME_FAQS_HINGLISH : HOME_FAQS).map((f) => (
              <details key={f.question} open className="rounded-2xl border border-line bg-soft/50 p-4">
                <summary className="cursor-pointer text-sm font-extrabold text-brand">{f.question}</summary>
                <p className="mt-2 text-xs leading-relaxed text-slate-700">{f.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
