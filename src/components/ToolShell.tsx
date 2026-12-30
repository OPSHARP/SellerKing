import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, ShieldCheck, Star, Sparkles, LockOpen } from "lucide-react";
import { CATEGORIES, findTool, type ToolDef } from "../data/catalog";
import { useSeo } from "../hooks/useSeo";
import { canonicalUrl } from "../services/seo";
import { breadcrumbListJsonLd, toolSoftwareJsonLd } from "../services/seo/structured-data";
import { isStaticOnlyHost } from "../services/runtime";
import { ToolIcon } from "./ToolIcon";
import { ToolInfoTip } from "./ToolInfoTip";
import { HINGLISH_HINTS, NEXT_TOOL_CHAINS } from "../engines/sellerProfile";
import { UI_COPY, useLangMode } from "../i18n/translations";

interface ToolShellProps {
  tool: ToolDef;
  headingOverride?: string;
  children: React.ReactNode;
}

export const ToolShell: React.FC<ToolShellProps> = ({ tool, headingOverride, children }) => {
  const [stars, setStars] = useState(0);
  const [ratedInfo, setRatedInfo] = useState<string>("");
  const [langMode] = useLangMode();
  const tCopy = UI_COPY[langMode];

  const pageTitle = headingOverride || tool.name;
  const groupInfo = CATEGORIES.find((c) => c.id === tool.group);

  useSeo(
    {
      path: `/tools/${tool.slug}`,
      title: `${pageTitle} — Free Online Tool`,
      description: `${tool.description} Built for Amazon, Flipkart, Meesho & Indian D2C sellers — 100% free with no login.`,
      keywords: [tool.name, tool.short, ...tool.tags, ...(tool.markets || []).map((m) => `${m} seller tool`)],
    },
    [
      toolSoftwareJsonLd(tool, `/tools/${tool.slug}`),
      breadcrumbListJsonLd([
        { name: "All 85 Seller Tools", url: canonicalUrl("/") },
        ...(groupInfo ? [{ name: groupInfo.name, url: canonicalUrl("/") }] : []),
        { name: pageTitle, url: canonicalUrl(`/tools/${tool.slug}`) },
      ]),
    ],
  );

  const chains = NEXT_TOOL_CHAINS[tool.slug] || [];

  const submitRating = async (value: number) => {
    setStars(value);
    if (isStaticOnlyHost()) {
      setRatedInfo(`Thanks for rating ${value}★!`);
      return;
    }
    try {
      const res = await fetch("/api/stats/rating", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tool: tool.slug, stars: value }),
      });
      const data = await res.json();
      if (res.ok) {
        setRatedInfo(`Thanks! Average ${data.average}★ (${data.count} ratings)`);
      }
    } catch {
      setRatedInfo("Thanks for rating!");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <Link to="/" className="inline-flex items-center gap-1.5 font-bold text-slate-600 hover:text-accent-dark">
          <ArrowLeft className="h-3.5 w-3.5" /> {tCopy.toolAllBack}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <span className="chip bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200">
            <LockOpen className="h-3 w-3" /> {tCopy.toolFreeOpen}
          </span>
          <span className="chip bg-slate-100 text-slate-700 ring-1 ring-slate-200">
            <ShieldCheck className="h-3 w-3 text-emerald-600" />
            {tool.usesServerApi ? tCopy.tooltipHybrid : tCopy.tooltipBrowserOnly}
          </span>
        </div>
      </div>

      <div className="mb-6 flex flex-col gap-4 rounded-3xl border border-line bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <ToolIcon slug={tool.slug} group={tool.group} sizeClass="h-16 w-16" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-black tracking-tight text-brand sm:text-3xl">
              {headingOverride || tool.name}
            </h1>
            <ToolInfoTip tool={tool} size="sm" />
          </div>
          <p className="mt-1 text-sm text-muted">{tool.description}</p>
          {langMode === "hinglish" && HINGLISH_HINTS[tool.group] && (
            <div className="mt-2.5 rounded-xl border border-accent/40 bg-cream px-3 py-2 text-xs font-semibold text-accent-dark">
              {HINGLISH_HINTS[tool.group]}
            </div>
          )}
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {tool.tags.map((tag) => (
              <span key={tag} className="chip bg-soft text-slate-700">
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-6">{children}</div>

      {chains.length > 0 && (
        <div className="mt-8 rounded-2xl border border-line bg-white p-4">
          <div className="mb-2.5 text-xs font-extrabold uppercase tracking-wide text-muted">
            {tCopy.toolWorkflowHeading}
          </div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {chains.map((ch) => {
              const found = findTool(ch.slug);
              if (!found) return null;
              const target = found.tool;
              return (
                <div
                  key={ch.slug}
                  className="relative flex items-center justify-between gap-2 rounded-xl border border-line bg-soft/60 px-3 py-2.5 text-xs transition hover:border-accent hover:bg-cream/50"
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/tools/${ch.slug}`}
                      className="block truncate font-extrabold text-brand after:absolute after:inset-0 focus:outline-none"
                    >
                      {target.short}
                    </Link>
                    <div className="truncate text-[11px] text-muted">{ch.why}</div>
                  </div>
                  <div className="relative z-20 flex shrink-0 items-center gap-1.5">
                    <ToolInfoTip tool={target} size="xs" />
                    <ArrowRight className="h-4 w-4 text-accent-dark" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-white p-4 text-sm">
        <div className="flex items-center gap-2 font-bold text-slate-700">
          <Sparkles className="h-4 w-4 text-accent" /> {tCopy.toolRatePrefix} {tool.short}
        </div>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => submitRating(n)}
              aria-label={`Rate ${n} stars`}
              className="rounded-lg p-1 hover:bg-soft"
            >
              <Star className={`h-5 w-5 ${n <= stars ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />
            </button>
          ))}
          {ratedInfo && <span className="ml-2 text-xs font-semibold text-emerald-700">{ratedInfo}</span>}
        </div>
      </div>
    </div>
  );
};

export const StepWizard: React.FC<{
  titles: string[];
  step: number;
  onStep: (idx: number) => void;
  children: React.ReactNode[];
}> = ({ titles, step, onStep, children }) => (
  <div className="space-y-5">
    <nav aria-label="Tool steps" className="flex flex-wrap gap-2">
      {titles.map((title, idx) => (
        <button
          key={title}
          type="button"
          onClick={() => onStep(idx)}
          className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
            step === idx
              ? "bg-brand text-white shadow-xs"
              : idx < step
                ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                : "bg-white text-slate-600 ring-1 ring-line hover:bg-soft"
          }`}
        >
          <span
            className={`grid h-5 w-5 place-items-center rounded-full text-[11px] ${
              step === idx ? "bg-accent text-white" : "bg-soft text-slate-700"
            }`}
          >
            {idx + 1}
          </span>
          {title}
        </button>
      ))}
    </nav>
    <div>{children[step]}</div>
  </div>
);

export const SampleDataBanner: React.FC<{
  label: string;
  onLoadSample: () => void;
}> = ({ label, onLoadSample }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-200 bg-cream px-4 py-3 text-xs">
    <span className="font-semibold text-slate-800">{label}</span>
    <button type="button" onClick={onLoadSample} className="btn btn-accent px-3 py-1.5 text-xs">
      Load 1-Click Sample Data
    </button>
  </div>
);

export function trackToolCount(slug: string) {
  if (isStaticOnlyHost()) return;
  fetch("/api/stats/count", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tool: slug }),
  }).catch(() => {});
}
