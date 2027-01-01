import React, { useMemo, useState } from "react";
import { Download, Copy, CheckCircle2, AlertTriangle } from "lucide-react";
import { barsToSvg, encodeCode128Bars, encodeEan13Bars, makeQrDataUrl, validateEan13 } from "../engines/barcodeQr";
import { downloadTextFile, exportSheetsToXlsx, toCsvString } from "../engines/csvXlsx";
import { downloadPdfBytes, drawSimpleStickerSheetPdf } from "../engines/pdfEngine";
import { loadSellerProfile } from "../engines/sellerProfile";
import { trackToolCount } from "../components/ToolShell";

/* =========================================================================
 * 18. MRP TAG GENERATOR (Legal Metrology Compliant)
 * ========================================================================= */
export const MrpTagGeneratorTool: React.FC = () => {
  const vault = useMemo(() => loadSellerProfile(), []);
  const [product, setProduct] = useState("Women Cotton Printed Kurti (Blue - M)");
  const [mrp, setMrp] = useState("999.00");
  const [unitSalePrice, setUnitSalePrice] = useState("Rs. 999 / N");
  const [netQty, setNetQty] = useState("1 N");
  const [mfgDate, setMfgDate] = useState("12/2026");
  const [origin, setOrigin] = useState("India");
  const [mfgBy, setMfgBy] = useState(() => `${vault.companyName}, ${vault.address}`);
  const [care, setCare] = useState(() => `Care: ${vault.email} | +91-${vault.phone}`);
  const [sku, setSku] = useState("SK-KURTI-BLU-M");
  const [layout, setLayout] = useState<"thermal_50x25" | "a4_24up" | "a4_40up">("a4_24up");
  const [qty, setQty] = useState(24);

  const exportPdf = async () => {
    const qrUrl = await makeQrDataUrl(sku, 140);
    const items = Array.from({ length: Math.max(1, Math.min(1000, qty)) }, () => ({
      lines: [
        product.slice(0, 42),
        `MRP: Rs. ${mrp} (Incl. of all taxes)${unitSalePrice ? ` | USP: ${unitSalePrice}` : ""}`,
        `Net Qty: ${netQty}  |  Mfg/Pkd: ${mfgDate}  |  Origin: ${origin}`,
        `Mfg/Pkd By: ${mfgBy.slice(0, 48)}`,
        care.slice(0, 50),
        `SKU: ${sku}`,
      ],
      qrOrBarcodeDataUrl: qrUrl,
    }));
    const bytes = await drawSimpleStickerSheetPdf(items, layout);
    downloadPdfBytes(bytes, "legal-metrology-mrp-tags.pdf");
    trackToolCount("mrp-tag-generator");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-6">
        <div><label className="label">Generic / Product Name</label><input className="input" value={product} onChange={(e) => setProduct(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div><label className="label">MRP (₹ incl taxes)</label><input className="input" value={mrp} onChange={(e) => setMrp(e.target.value)} /></div>
          <div><label className="label">Unit Sale Price</label><input className="input" placeholder="e.g. Rs. 4/g or Rs. 999/N" value={unitSalePrice} onChange={(e) => setUnitSalePrice(e.target.value)} /></div>
          <div><label className="label">Net Qty</label><input className="input" value={netQty} onChange={(e) => setNetQty(e.target.value)} /></div>
          <div><label className="label">Pkd Month/Yr</label><input className="input" value={mfgDate} onChange={(e) => setMfgDate(e.target.value)} /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Country of Origin</label><input className="input" value={origin} onChange={(e) => setOrigin(e.target.value)} /></div>
          <div><label className="label">SKU / Batch Code</label><input className="input font-mono" value={sku} onChange={(e) => setSku(e.target.value)} /></div>
        </div>
        <div><label className="label">Mfg / Importer / Packer Name &amp; Address</label><input className="input" value={mfgBy} onChange={(e) => setMfgBy(e.target.value)} /></div>
        <div><label className="label">Consumer Care Email &amp; Phone</label><input className="input" value={care} onChange={(e) => setCare(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Sticker Format</label>
            <select className="input" value={layout} onChange={(e) => setLayout(e.target.value as "thermal_50x25" | "a4_24up" | "a4_40up")}>
              <option value="a4_24up">A4 Sheet (24-up Stickers)</option>
              <option value="a4_40up">A4 Compact (40-up Stickers)</option>
              <option value="thermal_50x25">50×25 mm Thermal Roll</option>
            </select>
          </div>
          <div><label className="label">Sticker Copies</label><input type="number" min={1} max={1000} className="input" value={qty} onChange={(e) => setQty(Number(e.target.value))} /></div>
        </div>
        <button type="button" onClick={exportPdf} className="btn btn-accent w-full">
          <Download className="h-4 w-4" /> Download Legal Metrology MRP PDF
        </button>
      </div>

      <div className="card flex flex-col items-center justify-center p-6 lg:col-span-6">
        <div className="w-full max-w-md rounded-xl border-2 border-brand p-4 text-xs text-slate-900">
          <div className="text-sm font-black text-brand">{product}</div>
          <div className="mt-2 flex items-baseline justify-between border-y border-line py-1.5">
            <span className="text-lg font-black">MRP: ₹{mrp}</span>
            <span className="text-[11px] font-semibold text-muted">(Incl. of all taxes){unitSalePrice ? ` · USP: ${unitSalePrice}` : ""}</span>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-1 text-[11px]">
            <span><strong>Net Qty:</strong> {netQty}</span>
            <span><strong>Pkd:</strong> {mfgDate}</span>
            <span><strong>Origin:</strong> {origin}</span>
          </div>
          <div className="mt-1.5 text-[11px]"><strong>Mfg/Pkd By:</strong> {mfgBy}</div>
          <div className="mt-1 text-[11px]">{care}</div>
          <div className="mt-2 font-mono text-[11px] font-bold text-slate-600">SKU: {sku}</div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 19. SKU BARCODE & PRODUCT LABELS
 * ========================================================================= */
export const SkuBarcodeLabelsTool: React.FC = () => {
  const [sym, setSym] = useState<"code128" | "ean13" | "qr">("code128");
  const [batchText, setBatchText] = useState("SK-KURTI-BLU-M | Cotton Kurti Blue M | Rs. 599\nSK-SAREE-RED-01 | Silk Saree Red | Rs. 1299");
  const [layout, setLayout] = useState<"thermal_50x25" | "a4_24up" | "a4_40up">("a4_24up");
  const [pdfErr, setPdfErr] = useState("");

  const firstCode = useMemo(() => (batchText.split("\n")[0] || "SK-001").split("|")[0].trim(), [batchText]);
  const eanCheck = useMemo(() => (sym === "ean13" ? validateEan13(firstCode) : null), [sym, firstCode]);

  const previewSvg = useMemo(() => {
    if (sym === "code128") return barsToSvg(encodeCode128Bars(firstCode || "SK-001"), 44);
    if (sym === "ean13" && eanCheck?.ok) return barsToSvg(encodeEan13Bars(eanCheck.normalized), 44);
    return "";
  }, [sym, firstCode, eanCheck]);

  const generatePdf = async () => {
    setPdfErr("");
    const lines = batchText.split("\n").map((s) => s.trim()).filter(Boolean);
    if (!lines.length) {
      setPdfErr("Enter at least one barcode row.");
      return;
    }
    const items = [];
    for (let idx = 0; idx < lines.length; idx++) {
      const [code = "SK-001", title = "Product Item", price = ""] = lines[idx].split("|").map((x) => x.trim());
      let imgUrl = "";
      let displayCode = code;
      if (sym === "qr") {
        imgUrl = await makeQrDataUrl(code, 160);
      } else if (sym === "ean13") {
        const chk = validateEan13(code);
        if (!chk.ok) {
          setPdfErr(`Row #${idx + 1} (“${code}”): ${chk.error}`);
          return;
        }
        displayCode = chk.normalized;
        imgUrl = await svgToPngDataUrl(barsToSvg(encodeEan13Bars(chk.normalized), 48), 240, 56);
      } else {
        imgUrl = await svgToPngDataUrl(barsToSvg(encodeCode128Bars(code), 48), 240, 56);
      }
      items.push({
        lines: [title.slice(0, 32), price ? `${displayCode} · ${price}` : displayCode],
        qrOrBarcodeDataUrl: imgUrl,
      });
    }
    const bytes = await drawSimpleStickerSheetPdf(items, layout);
    downloadPdfBytes(bytes, `sku-${sym}-labels.pdf`);
    trackToolCount("sku-barcode-labels");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-4 p-5 lg:col-span-6">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Symbology</label>
            <select
              className="input"
              value={sym}
              onChange={(e) => {
                const next = e.target.value as "code128" | "ean13" | "qr";
                setSym(next);
                setPdfErr("");
                if (next === "ean13" && batchText.startsWith("SK-KURTI")) {
                  setBatchText("890123456789 | Cotton Kurti Blue M | Rs. 599\n890123456790 | Silk Saree Red | Rs. 1299");
                }
              }}
            >
              <option value="code128">Code 128 (SKU / FNSKU)</option>
              <option value="ean13">EAN-13 (12/13 Digits w/ Check Digit)</option>
              <option value="qr">QR Code Sticker</option>
            </select>
          </div>
          <div>
            <label className="label">Sheet Format</label>
            <select className="input" value={layout} onChange={(e) => setLayout(e.target.value as "thermal_50x25" | "a4_24up" | "a4_40up")}>
              <option value="a4_24up">A4 24-up</option>
              <option value="a4_40up">A4 40-up</option>
              <option value="thermal_50x25">50×25 mm Thermal</option>
            </select>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <label className="label mb-0">Batch Items (1 per line: Barcode/SKU | Title | Price or Condition)</label>
          <button
            type="button"
            onClick={() => {
              setSym("code128");
              setLayout("a4_40up");
              setBatchText("X003K9M8PQ | Cotton Kurti Blue M | New · Made in India\nX004L2P7RT | Silk Festive Saree Red | New · Made in India");
            }}
            className="btn btn-ghost py-1 text-[11px]"
          >
            Amazon FBA FNSKU Preset (40-up)
          </button>
        </div>
        <div>
          <textarea rows={6} className="input font-mono text-xs" value={batchText} onChange={(e) => { setBatchText(e.target.value); setPdfErr(""); }} />
        </div>
        {sym === "ean13" && eanCheck && !eanCheck.ok && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">{eanCheck.error} (Enter 12 digits like 890123456789 to auto-compute check digit.)</p>
        )}
        {pdfErr && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{pdfErr}</p>}
        <button type="button" onClick={generatePdf} className="btn btn-accent w-full">
          <Download className="h-4 w-4" /> Download Barcode Sticker PDF
        </button>
      </div>

      <div className="card flex flex-col items-center justify-center p-6 lg:col-span-6">
        <div className="w-72 rounded-xl border-2 border-brand bg-white p-4 text-center">
          <div className="truncate text-xs font-bold text-slate-700">{(batchText.split("\n")[0] || "").split("|")[1] || "Product Label"}</div>
          {previewSvg ? (
            <div className="my-2 flex justify-center" dangerouslySetInnerHTML={{ __html: previewSvg }} />
          ) : (
            <div className="my-3 rounded bg-soft py-4 text-xs font-bold text-muted">
              {sym === "qr" ? "QR graphic will embed on PDF" : "Enter valid 12 or 13 digit EAN"}
            </div>
          )}
          <div className="font-mono text-xs font-bold text-brand">{eanCheck?.ok ? eanCheck.normalized : firstCode}</div>
        </div>
      </div>
    </div>
  );
};

async function svgToPngDataUrl(svg: string, width: number, height: number): Promise<string> {
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = url;
  });
  URL.revokeObjectURL(url);
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return c.toDataURL("image/png");
}

/* =========================================================================
 * 20. SERIAL NUMBER & WARRANTY STICKER
 * ========================================================================= */
export const SerialNumberStickerTool: React.FC = () => {
  const [prefix, setPrefix] = useState("SK-2026-");
  const [startNum, setStartNum] = useState(1001);
  const [count, setCount] = useState(24);
  const [brand, setBrand] = useState("SELLERKING WARRANTY SEAL");
  const [warrantyNote, setWarrantyNote] = useState("12 Months Replacement · Void If Seal Broken");

  const list = useMemo(
    () => Array.from({ length: Math.max(1, Math.min(500, count)) }, (_, i) => `${prefix}${String(startNum + i).padStart(4, "0")}`),
    [prefix, startNum, count],
  );

  const exportPdf = async () => {
    const items = [];
    for (const s of list) {
      const qr = await makeQrDataUrl(s, 140);
      items.push({ lines: [brand, `S/N: ${s}`, warrantyNote], qrOrBarcodeDataUrl: qr });
    }
    const bytes = await drawSimpleStickerSheetPdf(items, "a4_40up");
    downloadPdfBytes(bytes, "warranty-serial-stickers.pdf");
    trackToolCount("serial-number-sticker-maker");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <div><label className="label">Seal Brand Heading</label><input className="input" value={brand} onChange={(e) => setBrand(e.target.value)} /></div>
        <div className="grid grid-cols-3 gap-2">
          <div><label className="label">Prefix</label><input className="input font-mono" value={prefix} onChange={(e) => setPrefix(e.target.value)} /></div>
          <div><label className="label">Start #</label><input type="number" className="input" value={startNum} onChange={(e) => setStartNum(Number(e.target.value))} /></div>
          <div><label className="label">Total Count</label><input type="number" min={1} max={500} className="input" value={count} onChange={(e) => setCount(Number(e.target.value))} /></div>
        </div>
        <div><label className="label">Warranty Disclaimer Line</label><input className="input" value={warrantyNote} onChange={(e) => setWarrantyNote(e.target.value)} /></div>
        <button type="button" onClick={exportPdf} className="btn btn-accent w-full">
          <Download className="h-4 w-4" /> Download {list.length} Serial Stickers (A4 40-up)
        </button>
      </div>
      <div className="card p-5 lg:col-span-7">
        <div className="grid gap-2 sm:grid-cols-3">
          {list.slice(0, 9).map((sn) => (
            <div key={sn} className="rounded-xl border border-brand p-2.5 text-center text-[11px]">
              <div className="font-black text-brand">{brand}</div>
              <div className="my-1 font-mono font-bold text-accent-dark">{sn}</div>
              <div className="text-[10px] text-muted">{warrantyNote}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 21. FOOD LABEL & INGREDIENTS MAKER (FSSAI 14-digit)
 * ========================================================================= */
export const FoodLabelMakerTool: React.FC = () => {
  const [name, setName] = useState("Pure Homemade Haldi / Turmeric Powder");
  const [fssai, setFssai] = useState("10021011000456");
  const [veg, setVeg] = useState<"veg" | "nonveg">("veg");
  const [ingredients, setIngredients] = useState("100% Salem Haldi Fingers (Single Origin), No Artificial Color");
  const [allergens, setAllergens] = useState("None (Packed in a facility that handles nuts & sesame)");
  const [shelfMonths, setShelfMonths] = useState(12);
  const [nutrition, setNutrition] = useState("Energy 312 kcal | Protein 9.7g | Carbs 67g | Fat 3.2g (per 100g)");
  const [batch, setBatch] = useState("Batch: SL-1226 · Best Before: 12 Months from Pkg · Net Wt: 250g · MRP: ₹199");

  const validFssai = /^\d{14}$/.test(fssai.trim());
  const bestBeforeStr = useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + Math.max(1, shelfMonths));
    return d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  }, [shelfMonths]);

  const exportPdf = async () => {
    const items = Array.from({ length: 8 }, () => ({
      lines: [
        `${veg === "veg" ? "[VEG]" : "[NON-VEG]"} ${name}`,
        `FSSAI Lic. No.: ${fssai}`,
        `Ingredients: ${ingredients.slice(0, 48)}`,
        `Allergens: ${allergens.slice(0, 45)}`,
        nutrition.slice(0, 52),
        `${batch} (Exp: ${bestBeforeStr})`,
      ],
    }));
    const bytes = await drawSimpleStickerSheetPdf(items, "a4_24up");
    downloadPdfBytes(bytes, "fssai-food-labels.pdf");
    trackToolCount("food-label-maker");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-6">
        <div><label className="label">Food Product Title</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="label">14-Digit FSSAI License No.</label>
            <input className="input font-mono" maxLength={14} value={fssai} onChange={(e) => setFssai(e.target.value.replace(/\D/g, ""))} />
            <div className="mt-1 flex items-center gap-1 text-xs">
              {validFssai ? (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> Valid 14-digit format</span>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold text-rose-600"><AlertTriangle className="h-3.5 w-3.5" /> Must be 14 digits</span>
              )}
            </div>
          </div>
          <div>
            <label className="label">Dietary Symbol</label>
            <select className="input" value={veg} onChange={(e) => setVeg(e.target.value as "veg" | "nonveg")}>
              <option value="veg">Vegetarian (Green Square Dot)</option>
              <option value="nonveg">Non-Vegetarian (Brown Triangle)</option>
            </select>
          </div>
          <div>
            <label className="label">Shelf Life (Months)</label>
            <input type="number" min={1} max={60} className="input" value={shelfMonths} onChange={(e) => setShelfMonths(Number(e.target.value))} />
            <div className="mt-1 text-[10px] font-bold text-emerald-700">Best Before: {bestBeforeStr}</div>
          </div>
        </div>
        <div><label className="label">Ingredients</label><textarea rows={2} className="input" value={ingredients} onChange={(e) => setIngredients(e.target.value)} /></div>
        <div><label className="label">Allergens Declaration</label><input className="input" value={allergens} onChange={(e) => setAllergens(e.target.value)} /></div>
        <div><label className="label">Nutritional Info (per 100g)</label><input className="input" value={nutrition} onChange={(e) => setNutrition(e.target.value)} /></div>
        <div><label className="label">Batch, Net Wt, MRP &amp; Best Before</label><input className="input" value={batch} onChange={(e) => setBatch(e.target.value)} /></div>
        <button type="button" onClick={exportPdf} className="btn btn-accent w-full">
          <Download className="h-4 w-4" /> Download FSSAI Label PDF
        </button>
      </div>

      <div className="card flex items-center justify-center p-6 lg:col-span-6">
        <div className="w-full max-w-md rounded-2xl border-2 border-brand bg-white p-5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-base font-black text-brand">{name}</span>
            <span className={`flex h-6 w-6 items-center justify-center border-2 ${veg === "veg" ? "border-emerald-600" : "border-amber-800"}`}>
              <span className={`h-3 w-3 rounded-full ${veg === "veg" ? "bg-emerald-600" : "bg-amber-800"}`} />
            </span>
          </div>
          <div className="mt-2 rounded bg-soft px-2.5 py-1 font-mono font-bold text-slate-800">FSSAI Lic. No.: {fssai}</div>
          <div className="mt-2"><strong>Ingredients:</strong> {ingredients}</div>
          <div className="mt-1 text-amber-900"><strong>Allergens:</strong> {allergens}</div>
          <div className="mt-2 rounded border border-line p-2"><strong>Nutrition:</strong> {nutrition}</div>
          <div className="mt-2 font-bold text-slate-700">{batch} · Best Before: {bestBeforeStr}</div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 22. SKU ID GENERATOR
 * ========================================================================= */
export const SkuIdGeneratorTool: React.FC = () => {
  const [brand, setBrand] = useState("SK");
  const [cat, setCat] = useState("KRT");
  const [colors, setColors] = useState("BLK, BLU, MAR");
  const [sizes, setSizes] = useState("S, M, L, XL");
  const [sep, setSep] = useState("-");
  const [copied, setCopied] = useState(false);

  const skus = useMemo(() => {
    const colList = colors.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
    const szList = sizes.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
    const rows: Array<{ sku: string; color: string; size: string }> = [];
    let seq = 1;
    for (const c of colList) {
      for (const s of szList) {
        rows.push({
          sku: [brand.toUpperCase(), cat.toUpperCase(), c, s, String(seq++).padStart(2, "0")].filter(Boolean).join(sep),
          color: c,
          size: s,
        });
      }
    }
    return rows;
  }, [brand, cat, colors, sizes, sep]);

  const copyAll = async () => {
    await navigator.clipboard.writeText(skus.map((x) => x.sku).join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    trackToolCount("sku-id-generator");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <div className="grid grid-cols-3 gap-2">
          <div><label className="label">Brand Code</label><input className="input uppercase" value={brand} onChange={(e) => setBrand(e.target.value)} /></div>
          <div><label className="label">Category</label><input className="input uppercase" value={cat} onChange={(e) => setCat(e.target.value)} /></div>
          <div>
            <label className="label">Separator</label>
            <select className="input" value={sep} onChange={(e) => setSep(e.target.value)}>
              <option value="-">Hyphen (-)</option>
              <option value="_">Underscore (_)</option>
            </select>
          </div>
        </div>
        <div><label className="label">Colors / Variants (comma separated)</label><input className="input" value={colors} onChange={(e) => setColors(e.target.value)} /></div>
        <div><label className="label">Sizes (comma separated)</label><input className="input" value={sizes} onChange={(e) => setSizes(e.target.value)} /></div>
        <div className="flex gap-2">
          <button type="button" onClick={copyAll} className="btn btn-primary flex-1 text-xs">
            <Copy className="h-4 w-4" /> {copied ? "Copied All SKUs!" : "Copy All SKUs"}
          </button>
          <button
            type="button"
            onClick={() =>
              exportSheetsToXlsx(
                { SKUs: [["SKU ID", "Color", "Size"], ...skus.map((s) => [s.sku, s.color, s.size])] },
                "generated-skus.xlsx",
              )
            }
            className="btn btn-accent flex-1 text-xs"
          >
            <Download className="h-4 w-4" /> Excel (.xlsx)
          </button>
        </div>
        <button
          type="button"
          onClick={() => downloadTextFile(toCsvString([["SKU", "Color", "Size"], ...skus.map((s) => [s.sku, s.color, s.size])]), "skus.csv")}
          className="btn btn-ghost w-full text-xs"
        >
          Download CSV
        </button>
      </div>

      <div className="card p-5 lg:col-span-7">
        <div className="text-sm font-extrabold text-brand">Generated Matrix ({skus.length} SKUs)</div>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {skus.map((s) => (
            <div key={s.sku} className="rounded-xl border border-line bg-soft px-3 py-2 font-mono text-xs font-bold text-brand">
              {s.sku}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 23. WASH CARE LABEL MAKER
 * ========================================================================= */
export const WashCareLabelMakerTool: React.FC = () => {
  const [brand, setBrand] = useState("SELLERKING APPARELS");
  const [fabric, setFabric] = useState("100% Pure Combed Cotton");
  const [origin, setOrigin] = useState("Made in India");
  const [rules, setRules] = useState<string[]>([
    "Machine Wash Cold 30°C",
    "Do Not Bleach",
    "Line Dry in Shade",
    "Warm Iron (Reverse)",
  ]);

  const allCareOptions = [
    "Machine Wash Cold 30°C",
    "Gentle Hand Wash Only",
    "Do Not Bleach",
    "Do Not Tumble Dry",
    "Line Dry in Shade",
    "Warm Iron (Reverse)",
    "Do Not Iron Print",
    "Dry Clean Recommended",
  ];

  const toggleRule = (r: string) => {
    setRules((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));
  };

  const downloadPdf = async () => {
    const items = Array.from({ length: 8 }, () => ({
      lines: [brand, fabric, origin, ...rules.slice(0, 4)],
    }));
    const bytes = await drawSimpleStickerSheetPdf(items, "a4_24up");
    downloadPdfBytes(bytes, "wash-care-labels.pdf");
    trackToolCount("wash-care-label-maker");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-4 p-5 lg:col-span-6">
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Brand Name</label><input className="input" value={brand} onChange={(e) => setBrand(e.target.value)} /></div>
          <div><label className="label">Origin Text</label><input className="input" value={origin} onChange={(e) => setOrigin(e.target.value)} /></div>
        </div>
        <div><label className="label">Fabric Composition</label><input className="input" value={fabric} onChange={(e) => setFabric(e.target.value)} /></div>
        <div>
          <label className="label">ISO Care Instructions</label>
          <div className="flex flex-wrap gap-2">
            {allCareOptions.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => toggleRule(opt)}
                className={`btn py-1.5 text-xs ${rules.includes(opt) ? "btn-primary" : "btn-ghost"}`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
        <button type="button" onClick={downloadPdf} className="btn btn-accent w-full">
          <Download className="h-4 w-4" /> Download Wash Care Tag Sheet PDF
        </button>
      </div>

      <div className="card flex items-center justify-center p-6 lg:col-span-6">
        <div className="w-64 rounded-xl border-2 border-dashed border-brand bg-white p-5 text-center text-xs">
          <div className="font-black tracking-widest text-brand">{brand}</div>
          <div className="mt-1.5 font-bold text-slate-700">{fabric}</div>
          <div className="my-3 flex justify-center gap-3 text-lg text-brand" aria-hidden="true">
            <span title="Wash">⏢</span>
            <span title="Bleach">△</span>
            <span title="Dry">☐</span>
            <span title="Iron">⎚</span>
          </div>
          <ul className="space-y-1 text-left text-[11px] font-medium text-slate-700">
            {rules.map((r) => (
              <li key={r}>• {r}</li>
            ))}
          </ul>
          <div className="mt-3 border-t border-line pt-2 text-[10px] font-bold uppercase text-muted">{origin}</div>
        </div>
      </div>
    </div>
  );
};
