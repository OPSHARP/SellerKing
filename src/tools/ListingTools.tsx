import React, { useEffect, useMemo, useState } from "react";
import JSZip from "jszip";
import { Download, Sparkles, Plus, Chrome, CheckCircle2, Trash2 } from "lucide-react";
import { calcMeeshoQuality, round2 } from "../engines/calculators";
import {
  processProductImage,
  renderInfographicJpg,
  renderShippingPhotoVariants,
  renderSizeChartJpg,
} from "../engines/canvasGraphics";
import { downloadBlob, exportSheetsToXlsx, readSpreadsheetFile } from "../engines/csvXlsx";
import { downloadPdfBytes, toWinAnsiSafe } from "../engines/pdfEngine";
import { trackToolCount } from "../components/ToolShell";
import { isStaticOnlyHost } from "../services/runtime";
import { PDFDocument, StandardFonts } from "pdf-lib";

function askExtension(payload: Record<string, unknown>, timeoutMs = 1500): Promise<Record<string, unknown> | null> {
  return new Promise((resolve) => {
    const id = `sk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const timer = setTimeout(() => {
      window.removeEventListener("message", onMsg);
      resolve(null);
    }, timeoutMs);

    function onMsg(ev: MessageEvent) {
      if (ev.source !== window || ev.origin !== location.origin) return;
      if (ev.data?.sellerking === "answer" && ev.data?.id === id) {
        clearTimeout(timer);
        window.removeEventListener("message", onMsg);
        resolve(ev.data.data || null);
      }
    }
    window.addEventListener("message", onMsg);
    window.postMessage({ sellerking: "ask", id, ...payload }, location.origin);
  });
}

/* =========================================================================
 * 69. AUTO LISTING EXTENSION & STUDIO
 * ========================================================================= */
export const AutoListingExtensionTool: React.FC = () => {
  const [extConnected, setExtConnected] = useState(false);
  const [syncNote, setSyncNote] = useState("");
  const [title, setTitle] = useState("Women Pure Cotton Straight Printed Kurti (Blue)");
  const [brand, setBrand] = useState("SellerKing Ethnic");
  const [mrp, setMrp] = useState("1299");
  const [price, setPrice] = useState("599");
  const [hsn, setHsn] = useState("6204");
  const [gst, setGst] = useState("5");
  const [weight, setWeight] = useState("350");
  const [origin, setOrigin] = useState("India");
  const [keywords, setKeywords] = useState("cotton kurti, daily wear kurta, women ethnic kurti, office wear kurti");
  const [description, setDescription] = useState(
    "Breathable 100% combed cotton straight-cut kurti with pocket & fast-color ethnic block print. Ideal for office and festive wear.",
  );

  const [templates, setTemplates] = useState<Array<{ id: string; title: string; brand: string; mrp: string; price: string; hsn: string; gst: string; weight: string; origin: string; keywords: string; description: string }>>(() => {
    try {
      return JSON.parse(localStorage.getItem("sellerking_templates") || "[]");
    } catch {
      return [];
    }
  });

  useEffect(() => {
    askExtension({ type: "ping" }, 800).then((res) => {
      if (res?.ok) setExtConnected(true);
    });
  }, []);

  const saveAndSync = async () => {
    const item = { id: `tpl-${Date.now()}`, title, brand, mrp, price, hsn, gst, weight, origin, keywords, description };
    const next = [item, ...templates].slice(0, 20);
    setTemplates(next);
    localStorage.setItem("sellerking_templates", JSON.stringify(next));
    const res = await askExtension({ type: "saveTemplate", template: item }, 1200);
    if (res?.ok) {
      setSyncNote("Synced to Chrome Extension storage! Open Amazon/Flipkart/Meesho/Shopify & click SellerKing icon.");
    } else {
      setSyncNote("Saved locally in browser! Install SellerKing Chrome Extension via 'Add to Chrome' to autofill live seller portals.");
    }
    trackToolCount("amazon-meesho-flipkart-listing-ai-autofill");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-soft p-3 text-xs">
          <span className="flex items-center gap-1.5 font-bold">
            <Chrome className="h-4 w-4 text-accent" />
            Chrome Extension Bridge:
          </span>
          <span className={`chip ${extConnected ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
            {extConnected ? "Connected & Ready" : "Not detected on page (local save enabled)"}
          </span>
        </div>

        <div><label className="label">Product Listing Title</label><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
        <div className="grid grid-cols-3 gap-2">
          <div><label className="label">Brand</label><input className="input" value={brand} onChange={(e) => setBrand(e.target.value)} /></div>
          <div><label className="label">MRP ₹</label><input className="input" value={mrp} onChange={(e) => setMrp(e.target.value)} /></div>
          <div><label className="label">Selling Price ₹</label><input className="input" value={price} onChange={(e) => setPrice(e.target.value)} /></div>
          <div><label className="label">HSN Code</label><input className="input font-mono" value={hsn} onChange={(e) => setHsn(e.target.value)} /></div>
          <div><label className="label">GST %</label><input className="input" value={gst} onChange={(e) => setGst(e.target.value)} /></div>
          <div><label className="label">Packed Wt (g)</label><input className="input" value={weight} onChange={(e) => setWeight(e.target.value)} /></div>
        </div>
        <div><label className="label">Search Keywords</label><input className="input text-xs" value={keywords} onChange={(e) => setKeywords(e.target.value)} /></div>
        <div><label className="label">Product Description &amp; Highlights</label><textarea rows={3} className="input text-xs" value={description} onChange={(e) => setDescription(e.target.value)} /></div>

        <button type="button" onClick={saveAndSync} className="btn btn-accent w-full">
          <CheckCircle2 className="h-4 w-4" /> Save Template &amp; Sync to Chrome Extension
        </button>
        {syncNote && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">{syncNote}</p>}
      </div>

      <div className="card space-y-3 p-5 lg:col-span-5">
        <h3 className="text-sm font-extrabold text-brand">Saved Listing Templates ({templates.length})</h3>
        {templates.length === 0 ? (
          <p className="text-xs text-muted">Save a product template on the left to sync with any marketplace listing page (Amazon, Flipkart, Meesho, Shopify, WooCommerce).</p>
        ) : (
          <div className="space-y-2">
            {templates.map((t) => (
              <div key={t.id} className="rounded-xl border border-line p-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-brand">{t.title}</div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = templates.filter((x) => x.id !== t.id);
                      setTemplates(next);
                      localStorage.setItem("sellerking_templates", JSON.stringify(next));
                    }}
                    className="text-rose-500 hover:text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-1 text-muted">{t.brand} · MRP ₹{t.mrp} · Sell ₹{t.price} · HSN {t.hsn}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
 * 70. BULK LISTING FILE MAKER (Supports BOTH Meesho & Flipkart!)
 * ========================================================================= */
const BLANK_BULK_SHEETS = {
  meesho: [
    ["Product Name", "Category", "MRP (Rs)", "Meesho Price (Rs)", "GST %", "HSN Code", "Weight (g)", "Color", "Size", "Fabric", "Origin", "Main Image URL", "Description"],
    ["", "", "", "", "", "", "", "", "", "", "", "", ""],
  ],
  flipkart: [
    ["Seller SKU ID", "Product Title", "Brand", "MRP", "Your Selling Price", "HSN", "Tax Code", "Package Weight (kg)", "Color", "Size", "Ideal For", "Main Image URL", "Search Keywords"],
    ["", "", "", "", "", "", "", "", "", "", "", "", ""],
  ],
  amazon: [
    ["seller-sku", "item_name", "brand_name", "standard_price", "mrp", "hsn_code", "weight_grams", "quantity", "main_image_url", "bullet_point1", "country_of_origin"],
    ["", "", "", "", "", "", "", "", "", "", ""],
  ],
};

export const BulkListingMakerTool: React.FC<{ defaultMarket?: "meesho" | "flipkart" | "amazon" }> = ({ defaultMarket = "meesho" }) => {
  const [market, setMarket] = useState<"meesho" | "flipkart" | "amazon">(defaultMarket);
  const [rows, setRows] = useState<string[][]>(BLANK_BULK_SHEETS[defaultMarket]);
  const [fillCol, setFillCol] = useState(5);
  const [fillVal, setFillVal] = useState("INR / 5%");

  useEffect(() => {
    setMarket(defaultMarket);
    setRows(BLANK_BULK_SHEETS[defaultMarket]);
  }, [defaultMarket]);

  const applyBatchFill = () => {
    setRows((prev) => prev.map((r, i) => (i === 0 ? r : r.map((v, c) => (c === fillCol ? fillVal : v)))));
  };

  const urlWarnings = useMemo(() => {
    const warns: string[] = [];
    const imgCols = (rows[0] || [])
      .map((h, i) => (/image|url|photo|img/i.test(h) ? i : -1))
      .filter((i) => i >= 0);
    rows.slice(1).forEach((r, rIdx) => {
      r.forEach((cell, cIdx) => {
        const val = (cell || "").trim();
        if (!val) return;
        const isUrlCell = imgCols.includes(cIdx) || /^https?:\/\//i.test(val);
        if (!isUrlCell) return;
        if (/^http:\/\//i.test(val)) {
          warns.push(`Row #${rIdx + 1}: Non-HTTPS image URL (${val.slice(0, 36)}...) rejected by Amazon/Flipkart — use https://`);
        } else if (/drive\.google\.com\/file\/d\/|\/view\b/i.test(val)) {
          warns.push(`Row #${rIdx + 1}: Google Drive /view link fails marketplace flat-file upload — use direct image CDN URL (.jpg/.png).`);
        }
      });
    });
    return warns;
  }, [rows]);

  return (
    <div className="space-y-4">
      <div className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(["meesho", "flipkart", "amazon"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMarket(m);
                  setRows(BLANK_BULK_SHEETS[m]);
                }}
                className={`btn text-xs capitalize ${market === m ? "btn-primary" : "btn-ghost"}`}
              >
                {m} Bulk Sheet
              </button>
            ))}
          </div>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            className="input max-w-xs text-xs"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const s = await readSpreadsheetFile(f);
              setRows(s.sheets[s.sheetNames[0]] || []);
              trackToolCount("meesho-bulk-listing-file-maker");
            }}
          />
        </div>

        <div className="flex flex-wrap items-end gap-2 rounded-xl bg-soft p-3 text-xs">
          <div>
            <label className="label">Batch Fill Column</label>
            <select className="input py-1.5 text-xs" value={fillCol} onChange={(e) => setFillCol(Number(e.target.value))}>
              {(rows[0] || []).map((h, i) => <option key={i} value={i}>{h}</option>)}
            </select>
          </div>
          <div className="flex-1 min-w-[140px]">
            <label className="label">Value for All Rows</label>
            <input className="input py-1.5 text-xs" value={fillVal} onChange={(e) => setFillVal(e.target.value)} />
          </div>
          <button type="button" onClick={applyBatchFill} className="btn btn-primary py-2 text-xs">Apply to All SKUs</button>
          <button type="button" onClick={() => setRows((r) => [...r, [...(r[r.length - 1] || r[0])]])} className="btn btn-ghost py-2 text-xs"><Plus className="h-3.5 w-3.5" /> Clone Last Row</button>
          <button
            type="button"
            onClick={() => {
              exportSheetsToXlsx({ Catalog: rows }, `${market}-bulk-listing-ready.xlsx`);
              trackToolCount("meesho-bulk-listing-file-maker");
            }}
            className="btn btn-accent py-2 text-xs"
          >
            <Download className="h-4 w-4" /> Export {market.toUpperCase()} .xlsx
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-xs">
            <thead className="bg-soft font-bold">
              <tr>{(rows[0] || []).map((h, i) => <th key={i} className="p-2 whitespace-nowrap">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.slice(1).map((r, rIdx) => (
                <tr key={rIdx}>
                  {r.map((val, cIdx) => (
                    <td key={cIdx} className="border-r border-line p-1">
                      <input
                        className="w-28 bg-transparent px-1 py-0.5 focus:bg-white focus:outline-none"
                        value={val}
                        onChange={(e) =>
                          setRows((prev) => prev.map((row, j) => (j === rIdx + 1 ? row.map((v, k) => (k === cIdx ? e.target.value : v)) : row)))
                        }
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {urlWarnings.length > 0 && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 space-y-1">
            <div className="font-extrabold">Image URL Validator Alerts ({urlWarnings.length}):</div>
            {urlWarnings.slice(0, 5).map((w, i) => <div key={i}>{w}</div>)}
          </div>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
 * 71. LISTING ANALYZER & KEYWORDS
 * ========================================================================= */
export const ListingAnalyzerTool: React.FC = () => {
  const qs = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const [marketplace, setMarketplace] = useState<"Amazon" | "Flipkart" | "Meesho">("Amazon");
  const [productUrl, setProductUrl] = useState(qs?.get("url") || "");
  const [title, setTitle] = useState(qs?.get("title") || "Cotton Printed Straight Kurti for Women Daily Office Wear Blue");
  const [bullets, setBullets] = useState(
    "100% Pure breathable combed cotton fabric\nSide pocket & fast indigo ethnic print\nRegular straight calf-length fit for office & college",
  );
  const [description, setDescription] = useState(
    "Upgrade your daily wardrobe with this soft cotton straight kurti tailored for Indian weather. Machine wash friendly.",
  );
  const [imagesCount, setImagesCount] = useState(6);
  const [busy, setBusy] = useState(false);
  const [extMsg, setExtMsg] = useState("");
  const [aiResult, setAiResult] = useState<{
    verdict?: string;
    summary?: string;
    suggested_title?: string;
    suggested_bullets?: string[];
    keywords?: Array<{ keyword: string; why?: string }>;
    tips?: string[];
  } | null>(null);

  const ruleScore = useMemo(() => {
    let score = 0;
    const len = title.trim().length;
    score += len >= 60 && len <= 160 ? 25 : len >= 30 ? 15 : 5;
    const bLines = bullets.split("\n").filter((x) => x.trim().length > 8).length;
    score += Math.min(25, bLines * 5);
    score += description.trim().length >= 120 ? 20 : description.trim().length >= 50 ? 12 : 5;
    score += imagesCount >= 5 ? 20 : imagesCount >= 3 ? 12 : 5;
    score += /\b(cotton|women|men|pack|size|care|gift|india)\b/i.test(title + " " + bullets) ? 10 : 4;
    return Math.min(100, score);
  }, [title, bullets, description, imagesCount]);

  const scrapeFromExt = async () => {
    if (!productUrl.trim()) return;
    setBusy(true);
    const res = await askExtension({ type: "readListing", url: productUrl.trim() }, 22000);
    setBusy(false);
    if (res?.ok && res.data) {
      const d = res.data as { title?: string; bullets?: string[]; description?: string; images?: number };
      if (d.title) setTitle(d.title);
      if (d.bullets?.length) setBullets(d.bullets.join("\n"));
      if (d.description) setDescription(d.description);
      if (typeof d.images === "number") setImagesCount(d.images);
      setExtMsg("Live listing scraped via Chrome Extension!");
    } else {
      setExtMsg("Install & enable SellerKing Chrome Extension to auto-scrape live URLs — or paste title/bullets directly below.");
    }
  };

  const runAiRewrite = async () => {
    setBusy(true);
    try {
      let parsed: typeof aiResult = null;
      if (!isStaticOnlyHost()) {
        const res = await fetch("/api/ai/listing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            market: marketplace.toLowerCase(),
            title,
            bullets: bullets.split("\n").filter(Boolean),
            description,
          }),
        });
        const text = await res.text();
        parsed = (() => { try { return res.ok ? JSON.parse(text) : null; } catch { return null; } })();
      }
      if (parsed) {
        setAiResult(parsed);
      } else {
        setAiResult({
          verdict: title.length >= 60 ? "strong" : "okay",
          summary: `Analyzed ${marketplace} listing locally (${title.length} char title).`,
          suggested_title: title.length < 80 ? `${title} — Breathable Daily Wear · Fast Dispatch` : title,
          suggested_bullets: bullets.split("\n").filter(Boolean),
          keywords: [{ keyword: "daily wear", why: "High-intent search term" }],
        });
      }
      trackToolCount("listing-analyzer");
    } finally {
      setBusy(false);
    }
  };

  const downloadAuditPdf = async () => {
    const doc = await PDFDocument.create();
    const p = doc.addPage([595, 842]);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const reg = await doc.embedFont(StandardFonts.Helvetica);
    p.drawText(toWinAnsiSafe(`${marketplace.toUpperCase()} LISTING SEO AUDIT`), { x: 40, y: 790, size: 16, font: bold });
    p.drawText(`Rule Score: ${ruleScore} / 100 | Images: ${imagesCount}`, { x: 40, y: 765, size: 12, font: bold });
    p.drawText(toWinAnsiSafe(`Current Title: ${title}`).slice(0, 85), { x: 40, y: 735, size: 10, font: reg });
    if (aiResult?.suggested_title) {
      p.drawText(toWinAnsiSafe(`AI Optimized Title: ${aiResult.suggested_title}`).slice(0, 85), { x: 40, y: 710, size: 10, font: bold });
    }
    downloadPdfBytes(await doc.save(), "listing-seo-audit.pdf");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-6">
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="label">Marketplace</label>
            <select className="input" value={marketplace} onChange={(e) => setMarketplace(e.target.value as typeof marketplace)}>
              <option>Amazon</option><option>Flipkart</option><option>Meesho</option>
            </select>
          </div>
          <div className="col-span-2">
            <label className="label">Optional Product URL (via Extension)</label>
            <div className="flex gap-1.5">
              <input className="input text-xs" placeholder="https://www.amazon.in/dp/..." value={productUrl} onChange={(e) => setProductUrl(e.target.value)} />
              <button type="button" onClick={scrapeFromExt} disabled={busy} className="btn btn-ghost shrink-0 text-xs">Fetch</button>
            </div>
          </div>
        </div>
        {extMsg && <p className="text-xs font-semibold text-amber-800">{extMsg}</p>}
        <div><label className="label">Listing Title ({title.length} chars)</label><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
        <div><label className="label">Bullet Points (1 per line)</label><textarea rows={4} className="input text-xs" value={bullets} onChange={(e) => setBullets(e.target.value)} /></div>
        <div><label className="label">Product Description</label><textarea rows={3} className="input text-xs" value={description} onChange={(e) => setDescription(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Catalog Images Uploaded</label><input type="number" min={1} max={9} className="input" value={imagesCount} onChange={(e) => setImagesCount(Number(e.target.value))} /></div>
          <div className="flex items-end"><button type="button" onClick={runAiRewrite} disabled={busy} className="btn btn-accent w-full"><Sparkles className="h-4 w-4" /> AI Rewrite &amp; Keywords</button></div>
        </div>
      </div>

      <div className="card space-y-4 p-5 lg:col-span-6">
        <div className="flex items-center justify-between rounded-2xl bg-brand p-5 text-white">
          <div>
            <div className="text-xs font-bold uppercase text-slate-300">Marketplace SEO Readiness Score</div>
            <div className="mt-1 text-4xl font-black text-accent">{ruleScore} / 100</div>
          </div>
          <button type="button" onClick={downloadAuditPdf} className="btn btn-ghost bg-white/10 text-white border-white/20 hover:bg-white/20 text-xs">
            <Download className="h-4 w-4" /> Audit PDF
          </button>
        </div>

        {aiResult ? (
          <div className="space-y-3 text-xs">
            {aiResult.summary && <div className="font-semibold text-slate-700">{aiResult.summary}</div>}
            <div className="rounded-xl bg-soft p-3"><div className="font-extrabold text-brand">Suggested SEO Title</div><div className="mt-1 font-medium text-slate-800">{aiResult.suggested_title}</div></div>
            <div className="rounded-xl border border-line p-3">
              <div className="font-extrabold text-brand">Optimized Bullets</div>
              <ul className="mt-1 list-disc pl-4 space-y-1 text-slate-700">{(aiResult.suggested_bullets || []).map((b, i) => <li key={i}>{b}</li>)}</ul>
            </div>
            {(aiResult.keywords || []).length > 0 && (
              <div className="rounded-xl bg-cream p-3">
                <div className="font-extrabold text-accent-dark">High-Intent Keyword Suggestions</div>
                <div className="mt-1 flex flex-wrap gap-1.5">{(aiResult.keywords || []).map((k) => <span key={k.keyword} className="chip bg-white text-slate-800">{k.keyword}</span>)}</div>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-muted">Click <strong>AI Rewrite &amp; Keywords</strong> to get an optimized {marketplace} title, conversion bullet points &amp; keyword gaps.</p>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
 * 72. MEESHO SHIPPING CHARGE REDUCER
 * ========================================================================= */
export const MeeshoShippingReducerTool: React.FC = () => {
  const [badgeText, setBadgeText] = useState("FREE DELIVERY");
  const [accentColor, setAccentColor] = useState("#4f46e5");
  const [cleanBg, setCleanBg] = useState(true);
  const [variants, setVariants] = useState<Array<{ name: string; label: string; dataUrl: string; blob: Blob }>>([]);
  const [busy, setBusy] = useState(false);

  const runFile = async (f: File) => {
    setBusy(true);
    try {
      setVariants(await renderShippingPhotoVariants(f, badgeText, accentColor, cleanBg));
      trackToolCount("meesho-shipping-charge-reducer");
    } finally {
      setBusy(false);
    }
  };

  const downloadZip = async () => {
    const zip = new JSZip();
    for (const v of variants) zip.file(v.name, v.blob);
    downloadBlob(await zip.generateAsync({ type: "blob" }), "meesho-shipping-photo-variants.zip");
  };

  return (
    <div className="space-y-4">
      <div className="card space-y-4 p-5">
        <div className="grid gap-3 md:grid-cols-4">
          <div><label className="label">Upload Front Product Photo</label><input type="file" accept="image/*" className="input text-xs" onChange={(e) => e.target.files?.[0] && runFile(e.target.files[0])} /></div>
          <div><label className="label">Promo Pill Text</label><input className="input" value={badgeText} onChange={(e) => setBadgeText(e.target.value)} /></div>
          <div><label className="label">Border Accent</label><input type="color" className="h-10 w-full cursor-pointer rounded-xl border border-line" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} /></div>
          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
              <input type="checkbox" checked={cleanBg} onChange={(e) => setCleanBg(e.target.checked)} /> Auto Studio BG Remove (85% Fill)
            </label>
          </div>
        </div>
        {busy && <p className="text-xs font-bold text-accent-dark">Rendering framing variants...</p>}
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-950">
          <strong>Marketplace Main-Image Guard:</strong> Use <strong>Pure White Backdrop (90% fill)</strong> as your primary image on Amazon/Flipkart/Meesho. Borders &amp; promo pills are for Meesho slab variants only — never upload promo badges as an Amazon Main Image!
        </div>
        {variants.length > 0 && (
          <>
            <div className="flex justify-end">
              <button type="button" onClick={downloadZip} className="btn btn-accent text-xs"><Download className="h-4 w-4" /> Download All 4 Variants (.zip)</button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {variants.map((v) => (
                <div key={v.name} className="rounded-2xl border border-line p-3 text-center text-xs">
                  <img src={v.dataUrl} alt={v.label} className="mx-auto aspect-square w-full rounded-xl object-cover" />
                  <div className="mt-2 font-bold text-brand">{v.label}</div>
                  <button type="button" onClick={() => downloadBlob(v.blob, v.name)} className="btn btn-ghost mt-2 w-full py-1.5 text-xs">Download JPG</button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
 * 73. MEESHO QUALITY SCORE CALCULATOR
 * ========================================================================= */
export const MeeshoQualityScoreTool: React.FC = () => {
  const [total, setTotal] = useState(366);
  const [bad, setBad] = useState(60);
  const [targetPct, setTargetPct] = useState(15);

  const res = useMemo(() => calcMeeshoQuality(total, bad, targetPct), [total, bad, targetPct]);

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <div><label className="label">Total Product Ratings</label><input type="number" className="input" value={total} onChange={(e) => setTotal(Number(e.target.value))} /></div>
        <div><label className="label">Total 1★ + 2★ Bad Ratings</label><input type="number" className="input" value={bad} onChange={(e) => setBad(Number(e.target.value))} /></div>
        <div><label className="label">Target Green Zone Cutoff (Meesho = 15%)</label><input type="number" className="input" value={targetPct} onChange={(e) => setTargetPct(Number(e.target.value))} /></div>
        <div className="rounded-xl bg-soft p-3 text-[11px] text-muted">
          <strong>Meesho Bands:</strong> Green ≤15% (1.6× views) · Yellow 15–22% (1×) · Red 22–25% (0.6×) · Blocked &gt;25% (no views)
        </div>
      </div>

      <div className="card flex flex-col justify-center p-6 lg:col-span-7">
        {!res.ok ? (
          <div className="rounded-xl bg-rose-50 p-4 text-sm font-bold text-rose-700">{res.error}</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            <div className={`rounded-2xl p-5 text-white ${res.zone === "Green" ? "bg-emerald-700" : res.zone === "Yellow" ? "bg-amber-600" : "bg-rose-700"}`}>
              <div className="text-xs font-bold uppercase opacity-85">Quality Health Zone</div>
              <div className="mt-1 text-3xl font-black">{res.zone} ({res.badPct}%)</div>
            </div>
            <div className="rounded-2xl bg-soft p-5">
              <div className="text-xs font-bold uppercase text-muted">Good Ratings Needed</div>
              <div className="mt-1 text-4xl font-black text-brand">{res.neededForGreen}</div>
              <div className="mt-1 text-xs text-muted">{res.neededForGreen === 0 ? "Already in Green zone!" : `Get ${res.neededForGreen} new 3★–5★ ratings to reach ≤${targetPct}%.`}</div>
            </div>
            <div className="rounded-2xl bg-rose-50 p-5 text-rose-900">
              <div className="text-xs font-bold uppercase">Safe Margin Before Blocked</div>
              <div className="mt-1 text-3xl font-black">{res.badBufferBeforeBlocked}</div>
              <div className="mt-1 text-xs">{res.badBufferBeforeBlocked > 0 ? `Crosses 25% Blocked after ${res.badBufferBeforeBlocked} bad ratings` : "Already above 25% Blocked threshold!"}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
 * 74. SIZE CHART MAKER
 * ========================================================================= */
export const SizeChartMakerTool: React.FC = () => {
  const [title, setTitle] = useState("WOMEN STRAIGHT KURTI SIZE CHART");
  const [unit, setUnit] = useState<"Inches" | "CM">("Inches");
  const [accentColor, setAccentColor] = useState("#0f172a");
  const [tableText, setTableText] = useState("Size, Bust, Waist, Hip, Length\nS, 36, 32, 38, 44\nM, 38, 34, 40, 44\nL, 40, 36, 42, 45\nXL, 42, 38, 44, 45\nXXL, 44, 40, 46, 46");
  const [note, setNote] = useState("Garment measurements in inches. If between sizes, choose 1 size up for relaxed fit.");
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);

  const renderChart = async () => {
    const parsed = tableText.split("\n").filter(Boolean).map((line) => line.split(",").map((c) => c.trim()));
    const headers = parsed[0] || ["Size", "Chest"];
    const rows = parsed.slice(1);
    const out = await renderSizeChartJpg({ title, unit, note, headers, rows, accentColor });
    setPreview(out);
    trackToolCount("size-chart-maker");
  };

  useEffect(() => {
    renderChart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {[
            { label: "Kurti / Top", head: "WOMEN STRAIGHT KURTI SIZE CHART", unit: "Inches" as const, txt: "Size, Bust, Waist, Hip, Length\nS, 36, 32, 38, 44\nM, 38, 34, 40, 44\nL, 40, 36, 42, 45\nXL, 42, 38, 44, 45\nXXL, 44, 40, 46, 46" },
            { label: "Men's T-Shirt", head: "MEN'S ROUND NECK T-SHIRT CHART", unit: "Inches" as const, txt: "Size, Chest, Shoulder, Length\nS, 38, 16.5, 26\nM, 40, 17.5, 27\nL, 42, 18.5, 28\nXL, 44, 19.5, 29" },
            { label: "Footwear (UK/IN)", head: "UNISEX FOOTWEAR SIZE GUIDE", unit: "CM" as const, txt: "UK / IND, EU, Foot Length (CM)\n6, 40, 24.5\n7, 41, 25.4\n8, 42, 26.2\n9, 43, 27.1\n10, 44, 27.9" },
          ].map((p) => (
            <button key={p.label} type="button" onClick={() => { setTitle(p.head); setUnit(p.unit); setTableText(p.txt); }} className="btn btn-ghost py-1 text-[11px]">
              {p.label}
            </button>
          ))}
        </div>
        <div><label className="label">Chart Heading</label><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Unit</label><select className="input" value={unit} onChange={(e) => setUnit(e.target.value as "Inches" | "CM")}><option value="Inches">Inches</option><option value="CM">CM</option></select></div>
          <div><label className="label">Header Color</label><input type="color" className="h-10 w-full cursor-pointer rounded-xl border border-line" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} /></div>
        </div>
        <div><label className="label">Measurements Table (comma-separated)</label><textarea rows={6} className="input font-mono text-xs" value={tableText} onChange={(e) => setTableText(e.target.value)} /></div>
        <div><label className="label">Fit Note</label><input className="input text-xs" value={note} onChange={(e) => setNote(e.target.value)} /></div>
        <div className="flex gap-2">
          <button type="button" onClick={renderChart} className="btn btn-primary flex-1 text-xs">Refresh 1500px Preview</button>
          {preview && <button type="button" onClick={() => downloadBlob(preview.blob, "size-chart-1500x1500.jpg")} className="btn btn-accent flex-1 text-xs"><Download className="h-4 w-4" /> Download JPG</button>}
        </div>
      </div>
      <div className="card flex items-center justify-center bg-soft p-5 lg:col-span-7">
        {preview && <img src={preview.dataUrl} alt="Size chart 1500px preview" className="max-h-[460px] rounded-xl shadow" />}
      </div>
    </div>
  );
};

/* =========================================================================
 * 75. PRODUCT INFOGRAPHIC MAKER
 * ========================================================================= */
export const ProductInfographicMakerTool: React.FC = () => {
  const [title, setTitle] = useState("Pure Cotton Summer Kurti");
  const [badge, setBadge] = useState("WHY BUYERS LOVE IT");
  const [layout, setLayout] = useState<"features_right" | "top_banner" | "dark_luxe">("features_right");
  const [accentColor, setAccentColor] = useState("#f0663b");
  const [productImage, setProductImage] = useState<File | null>(null);
  const [bulletsText, setBulletsText] = useState(
    "Breathable Pure Cotton | 60×60 cambric weave keeps you cool\nColorfast Block Print | Zero fading even after 30 washes\nDeep Utility Pocket | Fits phone & essentials cleanly\nReinforced Stitching | Overlocked inside seams for durability",
  );
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);

  const renderGraphic = async (fileOverride?: File | null) => {
    const imgFile = fileOverride !== undefined ? fileOverride : productImage;
    const bullets = bulletsText.split("\n").filter(Boolean).map((ln) => {
      const [heading = "Feature", sub = "High build quality"] = ln.split("|").map((s) => s.trim());
      return { heading, sub };
    });
    const out = await renderInfographicJpg({ productTitle: title, badgeText: badge, bullets, layout, productImage: imgFile, accentColor });
    setPreview(out);
    trackToolCount("product-infographic-maker");
  };

  useEffect(() => {
    renderGraphic(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-4">
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="card space-y-3 p-5 lg:col-span-5">
          <div><label className="label">Product Photo</label><input type="file" accept="image/*" className="input text-xs" onChange={(e) => setProductImage(e.target.files?.[0] || null)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Top Badge</label><input className="input" value={badge} onChange={(e) => setBadge(e.target.value)} /></div>
            <div>
              <label className="label">Layout Style</label>
              <select className="input" value={layout} onChange={(e) => setLayout(e.target.value as typeof layout)}>
                <option value="features_right">Side Feature Cards</option>
                <option value="top_banner">Top Banner + 4 Grid</option>
                <option value="dark_luxe">Dark Luxe Theme</option>
              </select>
            </div>
          </div>
          <div><label className="label">Headline</label><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div><label className="label">Feature Callouts (Title | Description)</label><textarea rows={5} className="input font-mono text-xs" value={bulletsText} onChange={(e) => setBulletsText(e.target.value)} /></div>
          <div><label className="label">Accent Color</label><input type="color" className="h-10 w-full cursor-pointer rounded-xl border border-line" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} /></div>
          <div className="flex gap-2">
            <button type="button" onClick={() => renderGraphic()} className="btn btn-primary flex-1 text-xs">Render 1500px Graphic</button>
            {preview && <button type="button" onClick={() => downloadBlob(preview.blob, "product-infographic.jpg")} className="btn btn-accent flex-1 text-xs"><Download className="h-4 w-4" /> Download JPG</button>}
          </div>
        </div>
        <div className="card flex items-center justify-center bg-soft p-5 lg:col-span-7">
          {preview && <img src={preview.dataUrl} alt="Product infographic preview" className="max-h-[460px] rounded-xl shadow" />}
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 76. PRODUCT PHOTO RESIZER & BACKGROUND WHITENER
 * ========================================================================= */
export const ProductPhotoResizerTool: React.FC = () => {
  const [files, setFiles] = useState<File[]>([]);
  const [preset, setPreset] = useState<"amazon" | "flipkart" | "meesho" | "myntra">("amazon");
  const [whitenBg, setWhitenBg] = useState(true);
  const [removeAnyBg, setRemoveAnyBg] = useState(true);
  const [bgTolerance, setBgTolerance] = useState(42);
  const [softShadow, setSoftShadow] = useState(true);
  const [trimWhitespace, setTrimWhitespace] = useState(true);
  const [targetKb, setTargetKb] = useState(250);
  const [busy, setBusy] = useState(false);
  const [outputs, setOutputs] = useState<Array<{ name: string; dataUrl: string; sizeKb: number; origKb: number; width: number; height: number; subjectFillPct?: number; blob: Blob }>>([]);

  const dims =
    preset === "amazon"
      ? { w: 2000, h: 2000 }
      : preset === "flipkart"
        ? { w: 1500, h: 1500 }
        : preset === "myntra"
          ? { w: 1080, h: 1440 }
          : { w: 1000, h: 1000 };

  const processBatch = async (inputFiles?: File[]) => {
    const list = inputFiles || files;
    if (!list.length) return;
    setBusy(true);
    const out = [];
    for (const f of list.slice(0, 50)) {
      const res = await processProductImage(f, {
        width: dims.w,
        height: dims.h,
        format: "image/jpeg",
        targetKb,
        whitenBg,
        removeAnyBg,
        bgTolerance,
        softShadow,
        trimWhitespace,
        paddingPct: 7,
      });
      out.push({ name: f.name.replace(/\.[^.]+$/, "") + `-${preset}.jpg`, origKb: round2(f.size / 1024), ...res });
    }
    setOutputs(out);
    setBusy(false);
    trackToolCount("ecommerce-product-photo-resizer");
  };

  return (
    <div className="space-y-4">
      <div className="card space-y-4 p-5">
        <div className="grid gap-3 md:grid-cols-4">
          <div><label className="label">Upload Photos (up to 50)</label><input type="file" multiple accept="image/*" className="input text-xs" onChange={(e) => setFiles(Array.from(e.target.files || []))} /></div>
          <div>
            <label className="label">Marketplace Standard</label>
            <select className="input" value={preset} onChange={(e) => setPreset(e.target.value as typeof preset)}>
              <option value="amazon">Amazon (2000×2000 1:1)</option>
              <option value="flipkart">Flipkart (1500×1500 1:1)</option>
              <option value="meesho">Meesho (1000×1000 1:1)</option>
              <option value="myntra">Myntra Fashion (1080×1440 3:4)</option>
            </select>
          </div>
          <div><label className="label">Target Max File Size (KB)</label><input type="number" className="input" value={targetKb} onChange={(e) => setTargetKb(Number(e.target.value))} /></div>
          <div className="flex flex-col justify-center gap-1.5 text-xs font-bold">
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={removeAnyBg} onChange={(e) => setRemoveAnyBg(e.target.checked)} /> Smart Studio BG Remover (Edge Floodfill)</label>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={whitenBg} onChange={(e) => setWhitenBg(e.target.checked)} /> Pure White Cleanup</label>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={softShadow} onChange={(e) => setSoftShadow(e.target.checked)} /> Subtle Ground Shadow</label>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={trimWhitespace} onChange={(e) => setTrimWhitespace(e.target.checked)} /> Auto Trim &amp; 85% Center</label>
          </div>
        </div>
        {removeAnyBg && (
          <div className="flex items-center gap-3 rounded-xl bg-soft px-3 py-2 text-xs">
            <label className="font-bold text-slate-700">BG Color Tolerance ({bgTolerance}):</label>
            <input type="range" min={15} max={85} value={bgTolerance} onChange={(e) => setBgTolerance(Number(e.target.value))} className="w-48" />
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => processBatch()} disabled={!files.length || busy} className="btn btn-accent">
            {busy ? "Processing Photos..." : `Resize & Clean ${files.length} Photo(s)`}
          </button>
          {outputs.length > 0 && (
            <button
              type="button"
              onClick={async () => {
                const z = new JSZip();
                outputs.forEach((o) => z.file(o.name, o.blob));
                downloadBlob(await z.generateAsync({ type: "blob" }), `resized-${preset}-photos.zip`);
              }}
              className="btn btn-primary"
            >
              <Download className="h-4 w-4" /> Download Batch ZIP
            </button>
          )}
        </div>

        {outputs.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {outputs.map((o) => (
              <div key={o.name} className="rounded-xl border border-line p-3 text-xs">
                <img src={o.dataUrl} alt={o.name} className="mx-auto aspect-square w-full rounded-lg border border-line object-contain bg-white" />
                <div className="mt-2 truncate font-bold text-brand">{o.name}</div>
                <div className="text-muted">{o.width}×{o.height} · {o.sizeKb} KB {o.origKb > o.sizeKb ? `(saved ${round2(o.origKb - o.sizeKb)} KB)` : ""}</div>
                {o.subjectFillPct !== undefined && (
                  <div className={`mt-0.5 text-[11px] font-bold ${preset === "amazon" && o.subjectFillPct < 85 ? "text-amber-700" : "text-emerald-700"}`}>
                    Frame Fill: {o.subjectFillPct}% {preset === "amazon" ? (o.subjectFillPct >= 85 ? "(Amazon ≥85% OK)" : "(Trim tighter for Amazon 85%)") : ""}
                  </div>
                )}
                <button type="button" onClick={() => downloadBlob(o.blob, o.name)} className="btn btn-ghost mt-2 w-full py-1 text-xs">Download</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
 * 77. PRODUCT WEIGHT & SIZE RECORDER (Fixes pasted-SKU auto-commit!)
 * ========================================================================= */
export const ProductWeightSizeRecorderTool: React.FC = () => {
  const [pasteInput, setPasteInput] = useState("KURTI-BLU-M, 340, 28, 22, 4\nSAREE-RED-01, 480, 32, 26, 5\nTEE-BLK-L, 260, 25, 20, 3");
  const [copiedMsg, setCopiedMsg] = useState("");

  // Auto-parse pasted rows immediately on input change (no stale Enter-key loss!)
  const items = useMemo(() => {
    return pasteInput
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [sku = "SKU", wt = "400", l = "25", b = "20", h = "5"] = line.split(/[,\t|]+/).map((s) => s.trim());
        const lNum = Number(l) || 25;
        const bNum = Number(b) || 20;
        const hNum = Number(h) || 5;
        const deadG = Number(wt) || 400;
        const volG = Math.round(((lNum * bNum * hNum) / 5000) * 1000);
        return { sku, deadG, lNum, bNum, hNum, volG, billedG: Math.max(deadG, volG) };
      });
  }, [pasteInput]);

  const copyPortalSpecs = async (portal: "amazon" | "flipkart" | "meesho") => {
    const lines = items.map((it) => {
      if (portal === "amazon") return `${it.sku}\t${it.lNum} cm\t${it.bNum} cm\t${it.hNum} cm\t${it.billedG} g`;
      if (portal === "flipkart") return `${it.sku}\t${round2(it.billedG / 1000)} kg\t${it.lNum}x${it.bNum}x${it.hNum} cm`;
      return `${it.sku}\t${it.billedG} g`;
    });
    await navigator.clipboard.writeText(lines.join("\n")).catch(() => {});
    setCopiedMsg(`Copied ${portal.toUpperCase()} units!`);
    setTimeout(() => setCopiedMsg(""), 1800);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <label className="label">Paste SKUs &amp; Packed Dims (Auto-commits live: SKU, Weight g, L cm, B cm, H cm)</label>
        <textarea rows={7} className="input font-mono text-xs" value={pasteInput} onChange={(e) => setPasteInput(e.target.value)} />
        <div className="grid grid-cols-3 gap-1.5">
          <button type="button" onClick={() => void copyPortalSpecs("amazon")} className="btn btn-ghost py-1.5 text-[11px]">Copy Amazon (cm/g)</button>
          <button type="button" onClick={() => void copyPortalSpecs("flipkart")} className="btn btn-ghost py-1.5 text-[11px]">Copy Flipkart (kg/cm)</button>
          <button type="button" onClick={() => void copyPortalSpecs("meesho")} className="btn btn-ghost py-1.5 text-[11px]">Copy Meesho (g)</button>
        </div>
        {copiedMsg && <div className="text-xs font-bold text-emerald-700">{copiedMsg}</div>}
        <button
          type="button"
          onClick={() => {
            exportSheetsToXlsx(
              {
                WeightSpecs: [
                  ["SKU", "Dead Weight (g)", "Length (cm)", "Breadth (cm)", "Height (cm)", "Volumetric Weight (g)", "Billable Weight (kg)", "Amazon L×B×H"],
                  ...items.map((x) => [x.sku, x.deadG, x.lNum, x.bNum, x.hNum, x.volG, round2(x.billedG / 1000), `${x.lNum}x${x.bNum}x${x.hNum} cm`]),
                ],
              },
              "packed-weight-size-master.xlsx",
            );
            trackToolCount("ecommerce-product-weight-size-recorder");
          }}
          className="btn btn-accent w-full text-xs"
        >
          <Download className="h-4 w-4" /> Export Multi-Marketplace Specs (.xlsx)
        </button>
      </div>

      <div className="card p-5 lg:col-span-7">
        <h3 className="mb-3 text-sm font-extrabold text-brand">Auto-Parsed Packed Weight &amp; Vol Check ({items.length} SKUs)</h3>
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-xs">
            <thead className="bg-soft font-bold">
              <tr><th className="p-2.5">SKU</th><th className="p-2.5">Scale Wt</th><th className="p-2.5">Box Dims</th><th className="p-2.5">Vol Wt</th><th className="p-2.5">Billable Slab</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((it, i) => (
                <tr key={i}>
                  <td className="p-2.5 font-mono font-bold text-brand">{it.sku}</td>
                  <td className="p-2.5">{it.deadG} g</td>
                  <td className="p-2.5">{it.lNum}×{it.bNum}×{it.hNum} cm</td>
                  <td className="p-2.5">{it.volG} g</td>
                  <td className="p-2.5 font-black text-accent-dark">{Math.ceil(it.billedG / 500) * 500} g</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
