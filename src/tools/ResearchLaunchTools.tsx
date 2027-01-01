import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import JSZip from "jszip";
import { Download, ExternalLink, Plus, CheckCircle2, Copy, Calendar, Sparkles, Globe, RefreshCw, ShoppingBag, TrendingUp, Chrome } from "lucide-react";
import {
  RESEARCH_CATEGORIES,
  TREND_COUNTRIES,
  build90DayLaunchPlan,
  decodeAsinOpportunity,
  estimateBsrSales,
  generateBrandKitAssets,
  generateKeywordIntelligence,
  matchIndianSuppliers,
} from "../engines/marketResearch";
import { ALL_COUNTRIES, TOP_ECOM_GEOS, getCountryMeta, useCountryState } from "../engines/country";
import { loadImageElement, canvasToBlob } from "../engines/canvasGraphics";
import { downloadBlob, downloadTextFile, exportSheetsToXlsx, toCsvString } from "../engines/csvXlsx";
import { downloadPdfBytes, toWinAnsiSafe } from "../engines/pdfEngine";
import { saveSellerProfile } from "../engines/sellerProfile";
import { isStaticOnlyHost } from "../services/runtime";
import { trackToolCount } from "../components/ToolShell";
import { PDFDocument, StandardFonts } from "pdf-lib";

/* =========================================================================
 * 78. BSR SALES & REVENUE ESTIMATOR (MarketBaaz Estimator Style)
 * ========================================================================= */
export const BsrSalesEstimatorTool: React.FC = () => {
  const { meta: homeCountry } = useCountryState();
  const [marketplace, setMarketplace] = useState(homeCountry.marketplaceId);
  const [categoryId, setCategoryId] = useState("home-kitchen");
  const [bsr, setBsr] = useState(420);
  const [price, setPrice] = useState(homeCountry.marketplaceId === "amazon.in" ? 699 : 29);
  const [cogs, setCogs] = useState(homeCountry.marketplaceId === "amazon.in" ? 210 : 9);
  const [reviews, setReviews] = useState(340);
  const [rating, setRating] = useState(4.3);
  const [fulfillment, setFulfillment] = useState<"FBA" | "FBM">("FBA");
  const [activeSellers, setActiveSellers] = useState(2);
  const [estMode, setEstMode] = useState<"bsr" | "ratings">("bsr");
  const [monthlyRatingsDelta, setMonthlyRatingsDelta] = useState(28);

  const est = useMemo(
    () => estimateBsrSales({ marketplace, categoryId, bsr, price, reviews, rating, fulfillment, activeSellers, cogs }),
    [marketplace, categoryId, bsr, price, reviews, rating, fulfillment, activeSellers, cogs],
  );
  const shownUnits = estMode === "ratings" ? Math.max(10, Math.round(monthlyRatingsDelta * 20)) : est.monthlyUnits;
  const shownRevenue = shownUnits * price;

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Marketplace</label>
            <select className="input" value={marketplace} onChange={(e) => setMarketplace(e.target.value)}>
              <option value="amazon.in">Amazon.in (India)</option>
              <option value="flipkart">Flipkart</option>
              <option value="meesho">Meesho</option>
              <option value="amazon.com">Amazon.com (US)</option>
              <option value="amazon.co.uk">Amazon.co.uk (UK)</option>
              <option value="amazon.de">Amazon.de (Germany)</option>
              <option value="amazon.ca">Amazon.ca (Canada)</option>
              <option value="amazon.ae">Amazon.ae (UAE)</option>
              <option value="amazon.com.au">Amazon.com.au (Australia)</option>
              <option value="amazon.sg">Amazon.sg (Singapore)</option>
              <option value="amazon.sa">Amazon.sa (Saudi Arabia)</option>
              <option value="amazon.co.jp">Amazon.co.jp (Japan)</option>
              <option value="amazon.fr">Amazon.fr (France)</option>
              <option value="amazon.it">Amazon.it (Italy)</option>
              <option value="amazon.es">Amazon.es (Spain)</option>
              <option value="amazon.nl">Amazon.nl (Netherlands)</option>
              <option value="amazon.com.br">Amazon.com.br (Brazil)</option>
              <option value="amazon.com.mx">Amazon.com.mx (Mexico)</option>
            </select>
          </div>
          <div>
            <label className="label">Category</label>
            <select className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              {RESEARCH_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Estimation Basis</label>
            <select className="input" value={estMode} onChange={(e) => setEstMode(e.target.value as "bsr" | "ratings")}>
              <option value="bsr">Amazon BSR Rank</option>
              <option value="ratings">Flipkart / Meesho Monthly Ratings Velocity</option>
            </select>
          </div>
          {estMode === "bsr" ? (
            <div><label className="label">Best Sellers Rank (BSR #)</label><input type="number" min={1} className="input" value={bsr} onChange={(e) => setBsr(Number(e.target.value))} /></div>
          ) : (
            <div><label className="label">New Ratings / Month (18–22× Orders)</label><input type="number" min={1} className="input" value={monthlyRatingsDelta} onChange={(e) => setMonthlyRatingsDelta(Number(e.target.value))} /></div>
          )}
          <div><label className="label">Selling Price ({est.currency})</label><input type="number" min={1} className="input" value={price} onChange={(e) => setPrice(Number(e.target.value))} /></div>
          <div><label className="label">Product Cost / COGS ({est.currency})</label><input type="number" className="input" value={cogs} onChange={(e) => setCogs(Number(e.target.value))} /></div>
          <div><label className="label">Review Count</label><input type="number" className="input" value={reviews} onChange={(e) => setReviews(Number(e.target.value))} /></div>
          <div><label className="label">Star Rating (1–5)</label><input type="number" step="0.1" max={5} className="input" value={rating} onChange={(e) => setRating(Number(e.target.value))} /></div>
          <div><label className="label">Fulfillment / Sellers</label>
            <div className="flex gap-1.5">
              <select className="input" value={fulfillment} onChange={(e) => setFulfillment(e.target.value as "FBA" | "FBM")}><option value="FBA">FBA</option><option value="FBM">FBM</option></select>
              <input type="number" min={1} className="input w-20" value={activeSellers} onChange={(e) => setActiveSellers(Number(e.target.value))} title="Active Sellers" />
            </div>
          </div>
        </div>
      </div>

      <div className="card space-y-4 p-5 lg:col-span-7">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-brand p-4 text-white">
            <div className="text-xs font-bold text-slate-300 uppercase">Est. Monthly Sales</div>
            <div className="mt-1 text-3xl font-black text-accent">{shownUnits.toLocaleString("en-IN")} units</div>
            <div className="text-xs text-slate-300">~{Math.max(1, Math.round(shownUnits / 30))}/day · {estMode === "ratings" ? `${monthlyRatingsDelta * 16}–${monthlyRatingsDelta * 24} range` : `Confidence: ${est.confidence}`}</div>
          </div>
          <div className="rounded-2xl bg-soft p-4">
            <div className="text-xs font-bold text-muted uppercase">Est. Monthly Revenue</div>
            <div className="mt-1 text-2xl font-black text-brand">{est.currency}{shownRevenue.toLocaleString("en-IN")}</div>
            <div className="text-xs text-muted">{shownUnits.toLocaleString("en-IN")} × {est.currency}{price}</div>
          </div>
          <div className="rounded-2xl bg-emerald-50 p-4 text-emerald-900">
            <div className="text-xs font-bold uppercase">Net Profit After Fees</div>
            <div className="mt-1 text-2xl font-black">{est.currency}{est.netMarginPerUnit}/pc ({est.netMarginPct}%)</div>
            <div className="text-xs">Est. Ref+FBA Fee: {est.currency}{est.feeEst}</div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <div className="rounded-2xl border border-line p-4">
            <div className="text-muted font-bold">Private-Label Opportunity Score</div>
            <div className="mt-1 text-3xl font-black text-brand">{est.privateLabelScore} / 100</div>
          </div>
          <div className="rounded-2xl border border-line p-4">
            <div className="text-muted font-bold">Reseller / Wholesale Fit Score</div>
            <div className="mt-1 text-3xl font-black text-accent-dark">{est.resellerScore} / 100</div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 79. SALES DECODER (MarketBaaz Flagship: 1 ASIN -> 10 Reports + 7-Day Plan)
 * ========================================================================= */
export const SalesDecoderTool: React.FC = () => {
  const { meta: homeCountry } = useCountryState();
  const qs = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const [marketplace, setMarketplace] = useState(homeCountry.marketplaceId);
  const [asin, setAsin] = useState(qs?.get("asin") || "B09XYZ1234");
  const [title, setTitle] = useState(qs?.get("title") || "Stainless Steel Airtight Masala Dabba Spice Box 7 Containers with See-Through Lid");
  const [categoryId, setCategoryId] = useState("home-kitchen");
  const [bsr, setBsr] = useState(Number(qs?.get("bsr")) || 540);
  const [price, setPrice] = useState(Number(qs?.get("price")) || (homeCountry.marketplaceId === "amazon.in" ? 749 : 29));
  const [cogs, setCogs] = useState(Math.round((Number(qs?.get("price")) || (homeCountry.marketplaceId === "amazon.in" ? 749 : 29)) * 0.31));
  const [reviews, setReviews] = useState(280);
  const [rating, setRating] = useState(4.1);
  const [imageCount, setImageCount] = useState(5);
  const [bulletCount, setBulletCount] = useState(4);
  const [hasVideo, setHasVideo] = useState(false);
  const [topComplaint, setTopComplaint] = useState(qs?.get("complaint") || "lid feels slightly loose when tilted in shipping");

  const decoded = useMemo(
    () =>
      decodeAsinOpportunity({
        asin,
        title,
        marketplace,
        categoryId,
        bsr,
        price,
        cogs,
        reviews,
        rating,
        imageCount,
        bulletCount,
        hasVideo,
        fulfillment: "FBA",
        activeSellers: 2,
        topComplaint,
      }),
    [asin, title, marketplace, categoryId, bsr, price, cogs, reviews, rating, imageCount, bulletCount, hasVideo, topComplaint],
  );

  const exportDecoderPdf = async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595, 842]);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const reg = await doc.embedFont(StandardFonts.Helvetica);
    page.drawText(toWinAnsiSafe(`SALES DECODER REPORT - ${asin}`), { x: 40, y: 790, size: 15, font: bold });
    page.drawText(toWinAnsiSafe(`Score: ${decoded.overallScore}/100 (${decoded.verdict}) | Est Monthly Sales: ${decoded.est.monthlyUnits} units`), { x: 40, y: 766, size: 10, font: bold });
    let y = 730;
    decoded.subReports.forEach((r) => {
      page.drawText(toWinAnsiSafe(`${r.name}: ${r.score}/100 - ${r.note}`).slice(0, 88), { x: 40, y, size: 9, font: reg });
      y -= 20;
    });
    y -= 10;
    page.drawText("7-DAY LAUNCH ACTION PLAN:", { x: 40, y, size: 11, font: bold });
    y -= 18;
    decoded.actionPlan7Day.forEach((step) => {
      page.drawText(toWinAnsiSafe(step).slice(0, 88), { x: 40, y, size: 9, font: reg });
      y -= 16;
    });
    downloadPdfBytes(await doc.save(), `sales-decoder-${asin}.pdf`);
    trackToolCount("sales-decoder");
  };

  return (
    <div className="space-y-5">
      <div className="card grid gap-3 p-5 sm:grid-cols-3 lg:grid-cols-6">
        <div><label className="label">ASIN / SKU</label><input className="input font-mono uppercase" value={asin} onChange={(e) => setAsin(e.target.value)} /></div>
        <div className="sm:col-span-2"><label className="label">Product Title</label><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
        <div><label className="label">Category</label><select className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>{RESEARCH_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div><label className="label">BSR #</label><input type="number" className="input" value={bsr} onChange={(e) => setBsr(Number(e.target.value))} /></div>
        <div><label className="label">Price {decoded.est.currency} / COGS {decoded.est.currency}</label><div className="flex gap-1"><input type="number" className="input" value={price} onChange={(e) => setPrice(Number(e.target.value))} /><input type="number" className="input" value={cogs} onChange={(e) => setCogs(Number(e.target.value))} /></div></div>
        <div><label className="label">Marketplace</label><select className="input text-xs" value={marketplace} onChange={(e) => setMarketplace(e.target.value)}>{TREND_COUNTRIES.map((c) => <option key={c.geo} value={c.marketplaceId}>{c.amazonDomain} ({c.geo})</option>)}<option value="flipkart">flipkart</option><option value="meesho">meesho</option></select></div>
        <div><label className="label">Reviews &amp; ★</label><div className="flex gap-1"><input type="number" className="input" value={reviews} onChange={(e) => setReviews(Number(e.target.value))} /><input type="number" step="0.1" className="input" value={rating} onChange={(e) => setRating(Number(e.target.value))} /></div></div>
        <div><label className="label">Images / Bullets</label><div className="flex gap-1"><input type="number" className="input" value={imageCount} onChange={(e) => setImageCount(Number(e.target.value))} /><input type="number" className="input" value={bulletCount} onChange={(e) => setBulletCount(Number(e.target.value))} /></div></div>
        <div className="sm:col-span-2"><label className="label">Top Competitor Review Complaint</label><input className="input text-xs" value={topComplaint} onChange={(e) => setTopComplaint(e.target.value)} /></div>
        <div className="flex items-end pb-2"><label className="inline-flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={hasVideo} onChange={(e) => setHasVideo(e.target.checked)} /> Video Live</label></div>
        <div className="flex items-end"><button type="button" onClick={exportDecoderPdf} className="btn btn-accent w-full text-xs"><Download className="h-4 w-4" /> Export 10-Report PDF</button></div>
      </div>

      <div className="hero-navy grid gap-5 rounded-3xl p-6 text-white lg:grid-cols-12">
        <div className="flex items-center gap-4 lg:col-span-5">
          <div className="grid h-24 w-24 shrink-0 place-items-center rounded-full border-4 border-accent bg-white/10 text-center">
            <div>
              <div className="text-3xl font-black text-accent">{decoded.overallScore}</div>
              <div className="text-[10px] font-bold uppercase text-slate-300">/ 100</div>
            </div>
          </div>
          <div>
            <div className="chip bg-white/15 text-amber-300">{decoded.verdict}</div>
            <div className="mt-1.5 text-sm font-bold leading-snug">{title.slice(0, 72)}</div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-7 text-xs">
          <div className="rounded-2xl bg-white/10 p-3"><div className="text-slate-300">Monthly Sales</div><div className="text-lg font-black text-accent">{decoded.est.monthlyUnits.toLocaleString("en-IN")} units</div></div>
          <div className="rounded-2xl bg-white/10 p-3"><div className="text-slate-300">Monthly Revenue</div><div className="text-lg font-black">{decoded.est.currency}{decoded.est.monthlyRevenue.toLocaleString("en-IN")}</div></div>
          <div className="rounded-2xl bg-white/10 p-3"><div className="text-slate-300">Profit / Unit</div><div className="text-lg font-black text-emerald-300">{decoded.est.currency}{decoded.est.netMarginPerUnit} ({decoded.est.netMarginPct}%)</div></div>
          <div className="rounded-2xl bg-white/10 p-3"><div className="text-slate-300">Review Moat</div><div className="text-lg font-black">{reviews} @ {rating}★</div></div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {decoded.subReports.map((r) => (
          <div key={r.name} className="card space-y-2 p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-black text-brand">{r.name}</span>
              <span className={`chip ${r.score >= 75 ? "bg-emerald-50 text-emerald-800" : r.score >= 55 ? "bg-amber-50 text-amber-800" : "bg-rose-50 text-rose-800"}`}>
                {r.score} / 100
              </span>
            </div>
            <p className="text-slate-600">{r.note}</p>
          </div>
        ))}
      </div>

      <div className="card space-y-2.5 p-5 text-xs">
        <div className="text-sm font-black text-brand">Report #10 — 7-Day Launch &amp; Differentiation Plan</div>
        <div className="grid gap-2 sm:grid-cols-2">
          {decoded.actionPlan7Day.map((s) => (
            <div key={s} className="rounded-xl bg-soft p-3 font-medium text-slate-800">{s}</div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 80. KEYWORD RESEARCH & REVERSE ASIN EXPLORER
 * ========================================================================= */
export const KeywordResearchTool: React.FC = () => {
  const [mode, setMode] = useState<"keyword" | "asin">("keyword");
  const [seed, setSeed] = useState("steel masala box");
  const [market, setMarket] = useState("amazon.in");
  const [easeFilter, setEaseFilter] = useState<"All" | "Easy" | "Medium" | "Hard">("All");
  const [myTitle, setMyTitle] = useState("Stainless Steel Spice Organizer Box for Kitchen");
  const rawRows = useMemo(() => generateKeywordIntelligence(seed, market), [seed, market]);
  const rows = useMemo(
    () => (easeFilter === "All" ? rawRows : rawRows.filter((r) => r.ease === easeFilter)),
    [rawRows, easeFilter],
  );
  const titleCoverage = useMemo(() => {
    const low = myTitle.toLowerCase();
    const missing = rawRows.filter((r) => !low.includes(r.keyword.toLowerCase())).slice(0, 6).map((r) => r.keyword);
    const words = Array.from(
      new Set(
        rawRows
          .flatMap((r) => r.keyword.toLowerCase().split(/\s+/))
          .filter((w) => w.length >= 3 && !low.includes(w)),
      ),
    );
    let packed = "";
    for (const w of words) {
      const cand = packed ? `${packed} ${w}` : w;
      if (new Blob([cand]).size <= 249) packed = cand;
    }
    return { missing, backend249: packed, byteCount: new Blob([packed]).size };
  }, [rawRows, myTitle]);

  return (
    <div className="card space-y-4 p-5">
      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
        <button type="button" onClick={() => { setMode("keyword"); if (/^B0/i.test(seed)) setSeed("steel masala box"); }} className={`btn text-xs ${mode === "keyword" ? "btn-primary" : "btn-ghost"}`}>
          Keyword Search
        </button>
        <button type="button" onClick={() => { setMode("asin"); setSeed("B0MASALA01"); }} className={`btn text-xs ${mode === "asin" ? "btn-primary" : "btn-ghost"}`}>
          Product Keywords (Reverse ASIN)
        </button>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[200px]">
          <label className="label">{mode === "asin" ? "Competitor ASIN / SKU" : "Seed Keyword Phrase"}</label>
          <input className="input" value={seed} onChange={(e) => setSeed(e.target.value)} />
        </div>
        <div>
          <label className="label">Marketplace</label>
          <select className="input" value={market} onChange={(e) => setMarket(e.target.value)}>
            <option value="amazon.in">Amazon.in</option><option value="flipkart">Flipkart</option><option value="meesho">Meesho</option>
          </select>
        </div>
        <div>
          <label className="label">Ranking Ease</label>
          <select className="input" value={easeFilter} onChange={(e) => setEaseFilter(e.target.value as typeof easeFilter)}>
            <option value="All">All ({rawRows.length})</option><option value="Easy">Easy Only</option><option value="Medium">Medium Only</option><option value="Hard">Hard Only</option>
          </select>
        </div>
        <button
          type="button"
          onClick={() => {
            downloadTextFile(
              toCsvString([["Keyword", "Exact Searches/mo", "Broad Searches/mo", "30d Trend %", "Organic Listings", "Sponsored", "Est CPC Bid ₹", "Relevancy", "Ease"], ...rows.map((r) => [r.keyword, r.exactSearches, r.broadSearches, r.trendPct, r.organic, r.sponsored, r.exactBidInr, r.relevancy, r.ease])]),
              "keyword-intelligence.csv",
            );
            trackToolCount("keyword-research-reverse-asin");
          }}
          className="btn btn-accent text-xs"
        >
          <Download className="h-4 w-4" /> Export Keyword CSV
        </button>
      </div>

      <div className="rounded-2xl border border-line bg-soft/70 p-4 text-xs space-y-3">
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="label">Paste Your Current Listing Title (Keyword Gap Check)</label>
            <input className="input bg-white text-xs" value={myTitle} onChange={(e) => setMyTitle(e.target.value)} />
            <div className="mt-1.5 text-[11px] text-amber-800">
              <strong>Missing High-Volume Phrases:</strong> {titleCoverage.missing.length ? titleCoverage.missing.join(", ") : "None! Great title coverage."}
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="label mb-0">Auto-Packed 249-Byte Amazon Backend Search Terms ({titleCoverage.byteCount}/249 bytes)</label>
              <button type="button" onClick={() => navigator.clipboard.writeText(titleCoverage.backend249)} className="text-[11px] font-bold text-accent-dark">
                <Copy className="inline h-3 w-3" /> Copy Backend Terms
              </button>
            </div>
            <input readOnly className="input mt-1 bg-white font-mono text-[11px]" value={titleCoverage.backend249} />
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-left text-xs">
          <thead className="bg-soft font-bold">
            <tr><th className="p-2.5">Keyword Phrase</th><th className="p-2.5">Exact/mo</th><th className="p-2.5">Broad/mo</th><th className="p-2.5">30d Trend</th><th className="p-2.5">Organic / Spon</th><th className="p-2.5">Est Bid</th><th className="p-2.5">Relevancy</th><th className="p-2.5">Ease to Rank</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.keyword} className="hover:bg-soft/40">
                <td className="p-2.5 font-extrabold text-brand">{r.keyword}</td>
                <td className="p-2.5 font-bold">{r.exactSearches.toLocaleString("en-IN")}</td>
                <td className="p-2.5 text-muted">{r.broadSearches.toLocaleString("en-IN")}</td>
                <td className={`p-2.5 font-bold ${r.trendPct >= 0 ? "text-emerald-700" : "text-rose-700"}`}>{r.trendPct >= 0 ? `+${r.trendPct}%` : `${r.trendPct}%`}</td>
                <td className="p-2.5">{r.organic} / {r.sponsored}</td>
                <td className="p-2.5 font-mono">₹{r.exactBidInr}</td>
                <td className="p-2.5 font-bold">{r.relevancy}/100</td>
                <td className="p-2.5"><span className={`chip ${r.ease === "Easy" ? "bg-emerald-50 text-emerald-700" : r.ease === "Medium" ? "bg-amber-50 text-amber-800" : "bg-rose-50 text-rose-700"}`}>{r.ease}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* =========================================================================
 * 81. CATEGORY, BRAND & SHARE OF VOICE INSIGHTS
 * ========================================================================= */
export const CategoryBrandInsightsTool: React.FC = () => {
  const [catId, setCatId] = useState("home-kitchen");
  const cat = RESEARCH_CATEGORIES.find((c) => c.id === catId) || RESEARCH_CATEGORIES[0];

  return (
    <div className="card space-y-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {RESEARCH_CATEGORIES.map((c) => (
            <button key={c.id} type="button" onClick={() => setCatId(c.id)} className={`btn py-1.5 text-xs ${catId === c.id ? "btn-primary" : "btn-ghost"}`}>{c.name}</button>
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            exportSheetsToXlsx(
              { BrandShare: [["Brand", "Category", "Share of Voice %", "Avg Price ₹", "FBA %", "12-Mo Growth %", "Dominant Seller"], ...cat.topBrands.map((b) => [b.brand, cat.name, b.sharePct, b.avgPrice, b.fbaPct, b.growthPct, b.dominantSeller])] },
              `${cat.id}-brand-insights.xlsx`,
            )
          }
          className="btn btn-accent text-xs"
        >
          <Download className="h-4 w-4" /> Export Excel
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 text-xs">
        <div className="rounded-2xl bg-soft p-4"><div className="text-muted font-bold">Avg Category Referral</div><div className="text-2xl font-black text-brand">{cat.avgReferralPct}%</div></div>
        <div className="rounded-2xl bg-soft p-4"><div className="text-muted font-bold">Avg FBA / Fulfill Cost</div><div className="text-2xl font-black text-brand">₹{cat.avgFbaFeeInr}</div></div>
        <div className="rounded-2xl bg-cream p-4"><div className="text-accent-dark font-bold">Monopoly Risk Rating</div><div className="text-2xl font-black text-brand">{cat.dominantSellerRisk}</div></div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-left text-xs">
          <thead className="bg-soft font-bold"><tr><th className="p-2.5">Brand / Segment</th><th className="p-2.5">Share of Voice %</th><th className="p-2.5">Avg Price</th><th className="p-2.5">FBA Share</th><th className="p-2.5">12-Mo Trend</th><th className="p-2.5">Dominant Seller</th></tr></thead>
          <tbody className="divide-y divide-line">
            {cat.topBrands.map((b) => (
              <tr key={b.brand}>
                <td className="p-2.5 font-extrabold text-brand">{b.brand}</td>
                <td className="p-2.5 font-black text-accent-dark">{b.sharePct}%</td>
                <td className="p-2.5">₹{b.avgPrice}</td>
                <td className="p-2.5">{b.fbaPct}%</td>
                <td className="p-2.5 font-bold text-emerald-700">+{b.growthPct}%</td>
                <td className="p-2.5 text-muted">{b.dominantSeller}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* =========================================================================
 * 82. SUPPLIER DISCOVERY, SHORTLIST & OUTREACH SCRIPTS
 * ========================================================================= */
export const SupplierFinderTool: React.FC = () => {
  const [niche, setNiche] = useState("cotton printed kurti");
  const [moq, setMoq] = useState(100);
  const [targetRate, setTargetRate] = useState(210);
  const [shortlist, setShortlist] = useState<Array<{ supplier: string; city: string; moq: number; price: number }>>(() => {
    try { return JSON.parse(localStorage.getItem("sk_supplier_shortlist") || "[]"); } catch { return []; }
  });
  const [newSup, setNewSup] = useState({ supplier: "Shree Laxmi Textile Mills", city: "Surat", moq: 100, price: 205 });

  const matched = useMemo(() => matchIndianSuppliers(niche), [niche]);
  const rfqScript = `Namaste / Hello,\nWe are scaling an e-commerce D2C brand on Amazon & Meesho and want OEM/private-label supply for "${niche}".\nInitial Trial MOQ: ${moq} units | Target Ex-Factory Price: ₹${targetRate}/pc (+GST).\nPlease share your best catalog, GST invoice terms & paid sample dispatch timeline.`;

  const addShortlist = () => {
    const next = [newSup, ...shortlist];
    setShortlist(next);
    localStorage.setItem("sk_supplier_shortlist", JSON.stringify(next));
    trackToolCount("supplier-finder-outreach");
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="card space-y-3 p-5 lg:col-span-6">
          <div><label className="label">Product / Material to Source</label><input className="input" value={niche} onChange={(e) => setNiche(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Target MOQ (Units)</label><input type="number" className="input" value={moq} onChange={(e) => setMoq(Number(e.target.value))} /></div>
            <div><label className="label">Target Ex-Works Cost (₹)</label><input type="number" className="input" value={targetRate} onChange={(e) => setTargetRate(Number(e.target.value))} /></div>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {matched.portals.map((p) => (
              <a key={p.name} href={p.url} target="_blank" rel="noreferrer" className="btn btn-primary py-1.5 text-xs">
                {p.name} <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ))}
          </div>
          <div>
            <div className="flex items-center justify-between"><label className="label mb-0">Ready WhatsApp / Email RFQ Script</label><button type="button" onClick={() => navigator.clipboard.writeText(rfqScript)} className="text-xs font-bold text-accent-dark"><Copy className="inline h-3.5 w-3.5" /> Copy Script</button></div>
            <textarea rows={4} readOnly className="input mt-1 text-xs" value={rfqScript} />
          </div>
        </div>

        <div className="card space-y-3 p-5 lg:col-span-6">
          <h3 className="text-sm font-extrabold text-brand">Matched Indian Manufacturing Clusters</h3>
          {matched.clusters.map((c) => (
            <div key={c.cluster} className="rounded-2xl border border-line p-3.5 text-xs">
              <div className="flex justify-between font-bold text-brand"><span>{c.cluster}</span><span className="text-accent-dark">{c.city}</span></div>
              <div className="mt-1 text-slate-600">{c.speciality}</div>
              <div className="mt-1 text-muted">Typical MOQ: {c.moqRange} · Lead Time: {c.avgLeadTime}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="card space-y-3 p-5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-extrabold text-brand">My Supplier Shortlist ({shortlist.length} saved)</span>
          <div className="flex flex-wrap gap-2">
            <input className="input w-48 py-1.5 text-xs" placeholder="Supplier Name" value={newSup.supplier} onChange={(e) => setNewSup({ ...newSup, supplier: e.target.value })} />
            <input className="input w-28 py-1.5 text-xs" placeholder="City" value={newSup.city} onChange={(e) => setNewSup({ ...newSup, city: e.target.value })} />
            <input type="number" className="input w-20 py-1.5 text-xs" placeholder="₹" value={newSup.price} onChange={(e) => setNewSup({ ...newSup, price: Number(e.target.value) })} />
            <button type="button" onClick={addShortlist} className="btn btn-accent py-1.5 text-xs"><Plus className="h-3.5 w-3.5" /> Save</button>
          </div>
        </div>
        {shortlist.map((s, i) => (
          <div key={i} className="flex justify-between rounded-xl bg-soft px-3 py-2 font-bold">
            <span>{s.supplier} ({s.city})</span>
            <span className="text-emerald-700">₹{s.price}/pc · MOQ {s.moq}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

/* =========================================================================
 * 83. BRAND MACHINE, KIT ZIP & LAUNCH LANDING PAGE BUILDER
 * ========================================================================= */
export const BrandMachineKitTool: React.FC = () => {
  const [brandName, setBrandName] = useState("AuraVibe Home");
  const [product, setProduct] = useState("Airtight Stainless Steel Kitchen Containers");
  const [audience, setAudience] = useState("Modern Indian Home Organizers");
  const [tone, setTone] = useState<"Playful Pop" | "Minimal Luxury" | "Bold Performance" | "Heritage Craft">("Minimal Luxury");
  const [primaryColor, setPrimaryColor] = useState("#0f172a");
  const [accentColor, setAccentColor] = useState("#f0663b");
  const [priceInr, setPriceInr] = useState(799);
  const [vaultSynced, setVaultSynced] = useState(false);

  const kit = useMemo(
    () => generateBrandKitAssets({ brandName, product, audience, tone, primaryColor, accentColor, priceInr }),
    [brandName, product, audience, tone, primaryColor, accentColor, priceInr],
  );

  const syncBrandToVault = async () => {
    let logoDataUrl = "";
    try {
      const svgBlob = new Blob([kit.svgLogo], { type: "image/svg+xml;charset=utf-8" });
      const img = await loadImageElement(svgBlob);
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      c.getContext("2d")!.drawImage(img, 0, 0);
      logoDataUrl = c.toDataURL("image/png");
    } catch {}
    saveSellerProfile({ companyName: brandName, brandColor: primaryColor, ...(logoDataUrl ? { logoDataUrl } : {}) });
    setVaultSynced(true);
    setTimeout(() => setVaultSynced(false), 2500);
  };

  const downloadBrandZip = async () => {
    const zip = new JSZip();
    Object.entries(kit.docs).forEach(([file, content]) => zip.file(file, content));
    zip.file("Brand-Logo.svg", kit.svgLogo);
    try {
      const svgBlob = new Blob([kit.svgLogo], { type: "image/svg+xml;charset=utf-8" });
      const img = await loadImageElement(svgBlob);
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      c.getContext("2d")!.drawImage(img, 0, 0);
      zip.file("Brand-Logo.png", await canvasToBlob(c, "image/png", 1));
    } catch {
      // Fallback already includes SVG
    }
    downloadBlob(await zip.generateAsync({ type: "blob" }), `${brandName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-brand-kit.zip`);
    trackToolCount("brand-machine-kit");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <div><label className="label">Brand Name</label><input className="input" value={brandName} onChange={(e) => setBrandName(e.target.value)} /></div>
        <div><label className="label">Flagship Product / Niche</label><input className="input" value={product} onChange={(e) => setProduct(e.target.value)} /></div>
        <div><label className="label">Target Buyer Persona</label><input className="input" value={audience} onChange={(e) => setAudience(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Brand Tone / Mode</label>
            <select className="input" value={tone} onChange={(e) => setTone(e.target.value as typeof tone)}>
              <option>Playful Pop</option><option>Minimal Luxury</option><option>Bold Performance</option><option>Heritage Craft</option>
            </select>
          </div>
          <div><label className="label">Launch Price (₹)</label><input type="number" className="input" value={priceInr} onChange={(e) => setPriceInr(Number(e.target.value))} /></div>
          <div><label className="label">Primary Brand Color</label><input type="color" className="h-10 w-full cursor-pointer rounded-xl border border-line" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} /></div>
          <div><label className="label">Accent Color</label><input type="color" className="h-10 w-full cursor-pointer rounded-xl border border-line" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} /></div>
        </div>
        <div className="flex flex-col gap-2">
          <button type="button" onClick={downloadBrandZip} className="btn btn-accent w-full">
            <Download className="h-4 w-4" /> Download Complete Brand Kit (.zip)
          </button>
          <button type="button" onClick={syncBrandToVault} className="btn btn-primary w-full text-xs">
            <Sparkles className="h-4 w-4" /> {vaultSynced ? "Synced Logo & Brand to Business Vault!" : "Apply Brand & Logo to Business Vault"}
          </button>
        </div>
      </div>

      <div className="card space-y-4 p-5 lg:col-span-7">
        <div className="flex flex-wrap items-center gap-4">
          <img
            src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(kit.svgLogo)}`}
            alt={`${brandName} brand logo`}
            className="h-24 w-24 shrink-0 rounded-2xl border border-line object-contain bg-slate-900"
          />
          <div className="space-y-1 text-xs">
            <div className="font-extrabold text-brand">Name Variations + TM Lookup:</div>
            <div className="flex flex-wrap gap-1.5">
              {kit.nameIdeas.map((n) => (
                <button key={n} type="button" onClick={() => setBrandName(n)} className="chip bg-soft hover:bg-cream text-slate-800">{n}</button>
              ))}
            </div>
            <a href="https://tmrsearch.ipindia.gov.in/tmrpublicsearch/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-accent-dark pt-1">
              Screen Name Availability on IP India <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        <div className="space-y-2 text-xs">
          {Object.entries(kit.docs).map(([fname, body]) => (
            <details key={fname} className="rounded-xl border border-line p-3" open={fname.startsWith("01")}>
              <summary className="cursor-pointer font-extrabold text-brand">{fname}</summary>
              <pre className="mt-2 whitespace-pre-wrap font-sans text-slate-700">{body}</pre>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 84. PERSONAL MASTERY 90-DAY PRODUCT LAUNCH ROADMAP
 * ========================================================================= */
export const LaunchPlan90DayTool: React.FC = () => {
  const [brandName, setBrandName] = useState("AuraVibe Home");
  const [focus, setFocus] = useState<"amazon" | "meesho_flipkart" | "d2c">("amazon");
  const [completed, setCompleted] = useState<number[]>(() => {
    try { return JSON.parse(localStorage.getItem("sk_90day_done") || "[]"); } catch { return []; }
  });
  const [selectedDay, setSelectedDay] = useState(1);

  const plan = useMemo(() => build90DayLaunchPlan(brandName, focus), [brandName, focus]);
  const active = plan.days[selectedDay - 1];

  const toggleDay = (day: number) => {
    const next = completed.includes(day) ? completed.filter((d) => d !== day) : [...completed, day];
    setCompleted(next);
    localStorage.setItem("sk_90day_done", JSON.stringify(next));
    trackToolCount("launch-plan-90-day");
  };

  return (
    <div className="space-y-5">
      <div className="card grid gap-4 p-5 md:grid-cols-4">
        <div><label className="label">Brand / Product Name</label><input className="input" value={brandName} onChange={(e) => setBrandName(e.target.value)} /></div>
        <div>
          <label className="label">Primary Channel</label>
          <select className="input" value={focus} onChange={(e) => setFocus(e.target.value as typeof focus)}>
            <option value="amazon">Amazon Private Label</option>
            <option value="meesho_flipkart">Meesho &amp; Flipkart Growth</option>
            <option value="d2c">Shopify D2C Brand</option>
          </select>
        </div>
        <div className="rounded-xl bg-soft p-3 text-center">
          <div className="text-xs font-bold text-muted">90-Day Completion</div>
          <div className="text-2xl font-black text-brand">{completed.length} / 90 days</div>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <button
            type="button"
            onClick={() => exportSheetsToXlsx({ Plan90Day: [["Day", "Phase", "Main Launch Move", "Daily Habit", "Done?"], ...plan.days.map((d) => [d.day, d.phase, d.task, d.habit, completed.includes(d.day) ? "YES" : "NO"])] }, "90-day-launch-plan.xlsx")}
            className="btn btn-accent flex-1 text-xs"
          >
            <Download className="h-4 w-4" /> Export 90-Day Excel
          </button>
          <button
            type="button"
            onClick={() => {
              const start = new Date();
              const pad = (n: number) => String(n).padStart(2, "0");
              const fmtDate = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
              const events = plan.days.map((d) => {
                const dt = new Date(start.getTime() + (d.day - 1) * 86400000);
                const nextDt = new Date(dt.getTime() + 86400000);
                return [
                  "BEGIN:VEVENT",
                  `UID:sk90-${d.day}@sellerking`,
                  `DTSTART;VALUE=DATE:${fmtDate(dt)}`,
                  `DTEND;VALUE=DATE:${fmtDate(nextDt)}`,
                  `SUMMARY:${brandName} Day ${d.day}: ${d.task.replace(/\n/g, " ")}`,
                  `DESCRIPTION:${d.phase} - Habit: ${d.habit}`,
                  "END:VEVENT",
                ].join("\r\n");
              });
              const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SellerKing//90DayPlan//EN", ...events, "END:VCALENDAR"].join("\r\n");
              downloadTextFile(ics, "90-day-launch-calendar.ics", "text/calendar");
            }}
            className="btn btn-ghost text-xs"
            title="Import 90-day schedule into Google/Apple Calendar"
          >
            <Calendar className="h-4 w-4" /> .ics Calendar
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="card p-5 lg:col-span-7">
          <div className="mb-3 text-xs font-extrabold uppercase text-muted">Interactive 90-Day Execution Matrix (Click any day)</div>
          <div className="grid grid-cols-10 gap-1.5 sm:grid-cols-15">
            {plan.days.map((d) => {
              const done = completed.includes(d.day);
              const isSel = selectedDay === d.day;
              return (
                <button
                  key={d.day}
                  type="button"
                  onClick={() => setSelectedDay(d.day)}
                  className={`h-8 rounded-lg text-xs font-extrabold transition ${
                    done
                      ? "bg-emerald-600 text-white"
                      : isSel
                        ? "bg-accent text-white ring-2 ring-brand"
                        : "bg-soft text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {d.day}
                </button>
              );
            })}
          </div>
        </div>

        <div className="card space-y-4 p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <span className="chip bg-cream text-accent-dark">{active.phase}</span>
            <span className="text-sm font-black text-brand">Day {active.day} / 90</span>
          </div>
          <div className="rounded-2xl bg-soft p-4 text-xs space-y-2">
            <div className="font-extrabold text-brand">MAIN LAUNCH MOVE:</div>
            <p className="text-slate-700">{active.task}</p>
            <div className="pt-2 font-extrabold text-brand">PERSONAL MASTERY HABIT:</div>
            <p className="text-slate-700">{active.habit}</p>
          </div>
          <button
            type="button"
            onClick={() => toggleDay(active.day)}
            className={`btn w-full ${completed.includes(active.day) ? "bg-emerald-700 text-white" : "btn-primary"}`}
          >
            <CheckCircle2 className="h-4 w-4" />
            {completed.includes(active.day) ? `Day ${active.day} Completed (Click to Undo)` : `Mark Day ${active.day} Done`}
          </button>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 85. COUNTRY SHOPPING TRENDS & AMAZON DEMAND FINDER (0 API Key)
 * ========================================================================= */
interface TrendFeedItem {
  title: string;
  traffic: string;
  trafficScore?: number;
  pubDate: string;
  newsContext: string;
  shoppingIntent: boolean;
  amazonSearchUrl: string;
  flipkartSearchUrl: string;
}

interface ShoppingSuggestionItem {
  query: string;
  buyerIntentPct: number;
  demandTier: "Hot" | "Rising" | "Steady";
  amazonSearchUrl: string;
  flipkartSearchUrl: string;
}

export const CountryTrendingFinderTool: React.FC = () => {
  const { geo: homeGeo, selectCountry } = useCountryState();
  const [geo, setGeo] = useState(homeGeo);
  const [keyword, setKeyword] = useState(() => getCountryMeta(homeGeo).defaultKeyword);
  const [filterText, setFilterText] = useState("");
  const [timeframe, setTimeframe] = useState<"now 7-d" | "today 3-m" | "today 12-m">("today 12-m");
  const [onlyShopping, setOnlyShopping] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedSource, setFeedSource] = useState("");
  const [updatedAt, setUpdatedAt] = useState("");
  const [items, setItems] = useState<TrendFeedItem[]>([]);
  const [suggestions, setSuggestions] = useState<ShoppingSuggestionItem[]>([]);
  const [extConnected, setExtConnected] = useState(false);
  const keywordRef = useRef(keyword);
  keywordRef.current = keyword;

  const activeCountry = getCountryMeta(geo);

  useEffect(() => {
    setGeo(homeGeo);
  }, [homeGeo]);

  const loadCountryDemand = async (targetGeo: string, searchQuery = keywordRef.current) => {
    setBusy(true);
    const country = getCountryMeta(targetGeo);
    const cleanQ = searchQuery.trim() || country.defaultKeyword;
    const applyStaticFallback = () => {
      const seeds = [
        "Cotton Straight Kurti Set",
        "Stainless Steel Masala Box",
        "Portable USB Mini Fan",
        "Magnetic Wireless Power Bank",
        "Vacuum Travel Storage Bags",
        "LED Desk Organizer Lamp",
      ];
      setItems(
        seeds.map((title, idx) => ({
          title,
          traffic: `${50 - idx * 6}K+ est.`,
          trafficScore: Math.max(40, 92 - idx * 8),
          pubDate: new Date().toUTCString(),
          newsContext: `High-velocity shopping demand on ${country.amazonDomain} (${country.name})`,
          shoppingIntent: true,
          amazonSearchUrl: `https://www.${country.amazonDomain}/s?k=${encodeURIComponent(title)}`,
          flipkartSearchUrl: targetGeo === "IN" ? `https://www.flipkart.com/search?q=${encodeURIComponent(title)}` : "",
        })),
      );
      const fallbackPhrases = [
        cleanQ,
        `best ${cleanQ}`,
        `${cleanQ} set`,
        `${cleanQ} price`,
        `${cleanQ} online`,
        `${cleanQ} combo pack`,
      ];
      setSuggestions(
        fallbackPhrases.map((phrase, idx) => ({
          query: phrase,
          buyerIntentPct: Math.max(66, 94 - idx * 4),
          demandTier: idx < 2 ? "Hot" : idx < 4 ? "Rising" : "Steady",
          amazonSearchUrl: `https://www.${country.amazonDomain}/s?k=${encodeURIComponent(phrase)}`,
          flipkartSearchUrl: targetGeo === "IN" ? `https://www.flipkart.com/search?q=${encodeURIComponent(phrase)}` : "",
        })),
      );
      setFeedSource("benchmark-feed");
      setUpdatedAt(new Date().toISOString());
    };
    try {
      if (isStaticOnlyHost()) {
        applyStaticFallback();
      } else {
        const res = await fetch(
          `/api/trends?geo=${encodeURIComponent(targetGeo)}&q=${encodeURIComponent(cleanQ)}`,
        );
        if (res.ok) {
          const data = await res.json();
          setItems(Array.isArray(data.items) ? data.items : []);
          setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
          setFeedSource(String(data.source || "live-demand-feed"));
          setUpdatedAt(String(data.updatedAt || new Date().toISOString()));
        } else {
          applyStaticFallback();
        }
      }
      trackToolCount("country-trending-product-finder");
    } catch {
      applyStaticFallback();
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    loadCountryDemand(geo, keywordRef.current);
  }, [geo]);

  useEffect(() => {
    const extAttr = document.documentElement.dataset.sellerkingExt;
    if (extAttr) setExtConnected(true);
    const id = `tr-${Date.now()}`;
    const onMsg = (ev: MessageEvent) => {
      if (ev.source === window && ev.origin === location.origin && ev.data?.sellerking === "answer" && ev.data.id === id) {
        if (ev.data.data?.ok) setExtConnected(true);
      }
    };
    window.addEventListener("message", onMsg);
    window.postMessage({ sellerking: "ask", id, type: "ping" }, location.origin);
    return () => window.removeEventListener("message", onMsg);
  }, []);

  const visibleItems = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return items.filter((it) => {
      if (onlyShopping && !it.shoppingIntent) return false;
      if (!q) return true;
      return it.title.toLowerCase().includes(q) || it.newsContext.toLowerCase().includes(q);
    });
  }, [items, onlyShopping, filterText]);

  const demandSeries = useMemo(() => {
    const basePts = suggestions.slice(0, 8);
    if (basePts.length > 0) {
      const tfScale = timeframe === "now 7-d" ? 1.04 : timeframe === "today 3-m" ? 0.96 : 0.9;
      return basePts.map((s, idx) => ({
        label: s.query.length > 18 ? `${s.query.slice(0, 17)}…` : s.query,
        fullLabel: s.query,
        score: Math.min(100, Math.max(25, Math.round(s.buyerIntentPct * tfScale - (idx % 2) * 3))),
      }));
    }
    return visibleItems.slice(0, 8).map((it, idx) => ({
      label: it.title.length > 18 ? `${it.title.slice(0, 17)}…` : it.title,
      fullLabel: it.title,
      score: it.trafficScore || Math.max(30, 92 - idx * 8),
    }));
  }, [suggestions, visibleItems, timeframe]);

  const peakScore = demandSeries.length ? Math.max(...demandSeries.map((d) => d.score)) : 0;
  const avgScore = demandSeries.length
    ? Math.round(demandSeries.reduce((s, d) => s + d.score, 0) / demandSeries.length)
    : 0;

  return (
    <div className="space-y-5">
      {/* Control Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadCountryDemand(geo, keyword);
        }}
        className="card grid gap-3 p-5 md:grid-cols-12"
      >
        <div className="md:col-span-3">
          <label className="label">Target Country Market (All Countries)</label>
          <select
            className="input font-bold"
            value={geo}
            onChange={(e) => {
              const nextGeo = e.target.value;
              const nextDef = getCountryMeta(nextGeo).defaultKeyword;
              setGeo(nextGeo);
              selectCountry(nextGeo);
              setKeyword(nextDef);
              loadCountryDemand(nextGeo, nextDef);
            }}
          >
            <optgroup label="Top E-Commerce Markets">
              {TREND_COUNTRIES.map((c) => (
                <option key={`tc-${c.geo}`} value={c.geo}>
                  {c.name} ({c.amazonDomain})
                </option>
              ))}
            </optgroup>
            <optgroup label={`All Countries (${ALL_COUNTRIES.length})`}>
              {ALL_COUNTRIES.filter((c) => !(TOP_ECOM_GEOS as readonly string[]).includes(c.geo)).map((c) => (
                <option key={`ac-${c.geo}`} value={c.geo}>
                  {c.name} ({c.geo})
                </option>
              ))}
            </optgroup>
          </select>
        </div>
        <div className="md:col-span-5">
          <label className="label">Search Any Product / Niche Demand in {activeCountry.name}</label>
          <input
            data-testid="demand-keyword-input"
            className="input"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Type any product (e.g. air fryer, cotton kurti, earbuds, yoga mat)..."
          />
        </div>
        <div className="md:col-span-2">
          <label className="label">Demand Window</label>
          <select className="input" value={timeframe} onChange={(e) => setTimeframe(e.target.value as typeof timeframe)}>
            <option value="now 7-d">Last 7 Days</option>
            <option value="today 3-m">Past 90 Days</option>
            <option value="today 12-m">Past 12 Months</option>
          </select>
        </div>
        <div className="flex items-end md:col-span-2">
          <button
            type="submit"
            data-testid="demand-search-btn"
            disabled={busy}
            className="btn btn-accent w-full text-xs"
          >
            {busy ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <TrendingUp className="h-3.5 w-3.5" />}
            {busy ? "Searching..." : "Search Demand"}
          </button>
        </div>
      </form>

      {/* Auto-Opened Embedded In-App Live Demand Studio Widget */}
      <div data-testid="demand-widget-panel" className="card space-y-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-accent-dark">
              <Globe className="h-3.5 w-3.5" /> Live In-Page Demand Studio · {activeCountry.name} ({activeCountry.geo})
            </div>
            <h3 className="mt-0.5 text-base font-black text-brand">
              Buyer Search Demand for &ldquo;{keyword.trim() || activeCountry.defaultKeyword}&rdquo; on {activeCountry.amazonDomain}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="chip bg-emerald-50 text-emerald-800">
              {feedSource === "live-demand-feed" ? "Live Search Data" : "Instant Benchmark Feed"}
            </span>
            <span className="chip bg-soft text-slate-700">Peak Index: {peakScore}/100</span>
            <span className="chip bg-soft text-slate-700">Avg Demand: {avgScore}/100</span>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Native Demand Intensity Chart */}
          <div className="rounded-2xl border border-line bg-slate-950 p-4 text-white lg:col-span-6">
            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="font-extrabold uppercase tracking-wide text-amber-300">
                Top Shopping Search Strength ({timeframe === "now 7-d" ? "7 Days" : timeframe === "today 3-m" ? "90 Days" : "12 Months"})
              </span>
              <span className="text-slate-400">{activeCountry.currency} Market</span>
            </div>
            <svg viewBox="0 0 520 230" className="h-56 w-full" role="img" aria-label="Live Product Search Demand Chart">
              {demandSeries.map((pt, i) => {
                const rowY = 12 + i * 26;
                const barW = Math.max(24, Math.round((pt.score / 100) * 285));
                return (
                  <g key={`${pt.fullLabel}-${i}`}>
                    <text x="4" y={rowY + 13} fill="#cbd5e1" fontSize="11" fontFamily="system-ui, sans-serif">
                      {pt.label}
                    </text>
                    <rect x="165" y={rowY + 2} width="300" height="14" rx="7" fill="#1e293b" />
                    <rect
                      x="165"
                      y={rowY + 2}
                      width={barW}
                      height="14"
                      rx="7"
                      fill={pt.score >= 85 ? "#f0663b" : pt.score >= 74 ? "#38bdf8" : "#10b981"}
                    />
                    <text x="474" y={rowY + 13} fill="#f8fafc" fontSize="11" fontWeight="700" fontFamily="system-ui, sans-serif">
                      {pt.score}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Live Buyer Shopping Queries */}
          <div className="space-y-2.5 lg:col-span-6">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold uppercase tracking-wide text-brand">
                Live Buyer Search Queries ({suggestions.length})
              </span>
              <span className="text-muted">Click any phrase to drill deeper</span>
            </div>
            <div className="grid max-h-60 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {suggestions.map((sg) => (
                <div
                  key={sg.query}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-line bg-soft/50 p-2.5 text-xs hover:border-accent"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setKeyword(sg.query);
                        loadCountryDemand(geo, sg.query);
                      }}
                      className="text-left font-extrabold text-brand hover:text-accent-dark"
                    >
                      {sg.query}
                    </button>
                    <span
                      className={`chip shrink-0 text-[10px] ${
                        sg.demandTier === "Hot"
                          ? "bg-orange-100 text-orange-800"
                          : sg.demandTier === "Rising"
                            ? "bg-sky-100 text-sky-800"
                            : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {sg.demandTier} · {sg.buyerIntentPct}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <a href={sg.amazonSearchUrl} target="_blank" rel="noreferrer" className="btn btn-primary px-2 py-0.5 text-[10px]">
                      {activeCountry.amazonDomain} <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                    {sg.flipkartSearchUrl && (
                      <a href={sg.flipkartSearchUrl} target="_blank" rel="noreferrer" className="btn btn-ghost px-2 py-0.5 text-[10px]">
                        Flipkart
                      </a>
                    )}
                    <Link to={`/tools/sales-decoder?title=${encodeURIComponent(sg.query)}`} className="btn btn-accent px-2 py-0.5 text-[10px]">
                      Profit
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Marketplace Bestsellers + Single Extension Banner */}
      <div className="hero-navy flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 text-white text-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-black text-sm text-accent">
            <Chrome className="h-4 w-4" />
            1-Click {activeCountry.name} Best Sellers + Extension Scanner ({extConnected ? "Extension Connected ✓" : "Install Single Extension"})
          </div>
          <p className="text-slate-300">
            Open live <strong>{activeCountry.amazonDomain}</strong> Best Sellers below &amp; click SellerKing Chrome Extension once to scan live prices, monthly units &amp; revenue without any API!
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={activeCountry.bestSellersUrl} target="_blank" rel="noreferrer" className="btn btn-accent py-2 text-xs">
            <ShoppingBag className="h-3.5 w-3.5" /> {activeCountry.amazonDomain} Best Sellers <ExternalLink className="h-3 w-3" />
          </a>
          <a href={activeCountry.moversUrl} target="_blank" rel="noreferrer" className="btn btn-ghost bg-white/10 text-white border-white/20 hover:bg-white/20 py-2 text-xs">
            Movers &amp; Shakers <ExternalLink className="h-3 w-3" />
          </a>
          {(activeCountry.extraPortals || []).map((p) => (
            <a key={p.label} href={p.url} target="_blank" rel="noreferrer" className="btn btn-ghost bg-white/10 text-white border-white/20 hover:bg-white/20 py-2 text-xs">
              {p.label} <ExternalLink className="h-3 w-3" />
            </a>
          ))}
        </div>
      </div>

      {/* Daily Live Country Trends Grid */}
      <div className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <div>
            <h3 className="text-base font-black text-brand">
              Today&apos;s Daily Rising Spikes in {activeCountry.name} ({visibleItems.length} queries)
            </h3>
            <p className="text-[11px] text-muted">
              Updated cleanly inside SellerKing {updatedAt ? `· ${new Date(updatedAt).toLocaleTimeString("en-IN")}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter daily list..."
              className="rounded-xl border border-line bg-soft px-3 py-1.5 text-xs focus:border-accent focus:bg-white focus:outline-none"
            />
            <label className="inline-flex items-center gap-2 rounded-xl border border-line px-3 py-1.5 text-xs font-bold text-slate-700">
              <input type="checkbox" checked={onlyShopping} onChange={(e) => setOnlyShopping(e.target.checked)} />
              Shopping Spikes Only
            </label>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((it, idx) => (
            <div key={`${it.title}-${idx}`} className="flex flex-col justify-between gap-3 rounded-2xl border border-line p-4 text-xs hover:border-accent">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-black text-brand">#{idx + 1} {it.title}</span>
                  <span className={`chip shrink-0 ${it.shoppingIntent ? "bg-emerald-50 text-emerald-700" : "bg-soft text-slate-600"}`}>
                    {it.traffic}
                  </span>
                </div>
                {it.newsContext && <p className="mt-1.5 line-clamp-2 text-[11px] text-muted">{it.newsContext}</p>}
              </div>
              <div className="flex flex-wrap gap-1.5 border-t border-line pt-2.5">
                <a href={it.amazonSearchUrl} target="_blank" rel="noreferrer" className="btn btn-primary py-1 text-[11px]">
                  {activeCountry.amazonDomain} <ExternalLink className="h-3 w-3" />
                </a>
                {it.flipkartSearchUrl && (
                  <a href={it.flipkartSearchUrl} target="_blank" rel="noreferrer" className="btn btn-ghost py-1 text-[11px]">
                    Flipkart <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <Link
                  to={`/tools/sales-decoder?title=${encodeURIComponent(it.title)}`}
                  className="btn btn-accent py-1 text-[11px]"
                >
                  Decode Profit
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Indian Marketplace 2026-27 Mega Sale Readiness Calendar */}
      <div className="card space-y-3 p-5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
          <div className="flex items-center gap-2 font-black text-brand text-sm">
            <Calendar className="h-4 w-4 text-accent" /> Indian E-Commerce Mega Sale Readiness Calendar (2026–27)
          </div>
          <span className="text-[11px] font-bold text-amber-800">Stock &amp; FBA/FBF Inward 45–60 Days Before Live</span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { event: "Amazon Prime Day", window: "Mid July", prep: "May End (Rain/Monsoon & WFH)" },
            { event: "Great Indian Festival & Big Billion Days", window: "Late Sep – Oct", prep: "Aug Early (Festive Lights, Ethnic, Gifts)" },
            { event: "Meesho Mega Blockbuster Sale", window: "Oct – Nov (Diwali)", prep: "Aug Mid (Under ₹499 Kurtis & Home)" },
            { event: "Winter, Wedding & Republic Day", window: "Nov – Jan", prep: "Sep – Nov (Winterwear, Shawls, Blankets)" },
          ].map((s) => (
            <div key={s.event} className="rounded-xl border border-line bg-soft/60 p-3">
              <div className="font-extrabold text-brand">{s.event}</div>
              <div className="mt-0.5 font-mono text-[11px] font-bold text-accent-dark">{s.window}</div>
              <div className="mt-1 text-muted">Prep: {s.prep}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
