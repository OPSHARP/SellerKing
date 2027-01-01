import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import JSZip from "jszip";
import { Download, Printer, Video, Square, Camera, Search, CheckCircle2, AlertTriangle, ExternalLink, Save, RefreshCw, Eye, ZoomIn, ChevronLeft, ChevronRight, RotateCw, PauseCircle, RotateCcw, Upload, SlidersHorizontal, FileSpreadsheet } from "lucide-react";
import { LabelSampleBlueprintSvg, PrintPreviewModal } from "../components/LabelPreviewPanel";
import { COURIER_PARTNERS, EXPORT_COUNTRY_TARIFFS } from "../data/shippingData";
import { calcTransportVolumetric, calcVolumetric, resolveShippingZone, round2 } from "../engines/calculators";
import { listConnectedCameras, openBestCameraStream, pickSupportedVideoMime, type CameraDeviceInfo } from "../engines/camera";
import { parseCodOrders } from "../engines/compliance";
import {
  downloadBlob,
  downloadTextFile,
  downloadWordHtml,
  escapeHtml,
  exportSheetsToXlsx,
  parseCsvText,
  readSpreadsheetFile,
  toCsvString,
} from "../engines/csvXlsx";
import {
  cropShippingLabelsPdf,
  downloadPdfBytes,
  drawSimpleStickerSheetPdf,
  extractPdfPages,
  renderPdfPagesPreview,
  toWinAnsiSafe,
  type ExtractedPdfPage,
  type LabelCaptionFields,
  type LabelCropOptions,
  type LabelPageDetail,
  type SupportedLabelMarket,
} from "../engines/pdfEngine";
import { optimizeWarehouseLocations } from "../engines/reconcile";
import { trackToolCount } from "../components/ToolShell";
import { loadDispatchHistory, loadSellerProfile, saveDispatchHistory, type DispatchHistoryRecord } from "../engines/sellerProfile";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

function playScanBeep(kind: "ok" | "warn") {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === "ok" ? "sine" : "sawtooth";
    osc.frequency.value = kind === "ok" ? 880 : 240;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (kind === "ok" ? 0.11 : 0.28));
  } catch {}
}

/* =========================================================================
 * 1. SHIPPING LABEL CROPPER (Matched to LabelCropPro UX & Feature Set — 100% Free)
 * ========================================================================= */
const MESSAGE_PRESETS = [
  "",
  "Thank you for shopping with us!",
  "Handle with care - fragile contents",
  "Loved your order? Please leave a 5-star review!",
  "Packed & quality checked with care",
];

export const LabelCropperTool: React.FC<{ defaultMarket?: "auto" | SupportedLabelMarket }> = ({
  defaultMarket = "auto",
}) => {
  const vault = useMemo(() => loadSellerProfile(), []);
  const [files, setFiles] = useState<File[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [market, setMarket] = useState<"auto" | SupportedLabelMarket>(defaultMarket);
  const [printSize, setPrintSize] = useState<LabelCropOptions["printSize"]>("thermal_4x6");
  const [sortBy, setSortBy] = useState<LabelCropOptions["sortBy"]>("courier_sku");
  const [multiLast, setMultiLast] = useState(true);
  const [multiQtyBadge, setMultiQtyBadge] = useState(true);
  const [invoiceMode, setInvoiceMode] = useState<LabelCropOptions["invoiceMode"]>("none");
  const [invoiceScale, setInvoiceScale] = useState(1);
  const [skuOverlay, setSkuOverlay] = useState(true);
  const [captionInside, setCaptionInside] = useState(true);
  const [captionScale, setCaptionScale] = useState(1.2);
  const [captionFields, setCaptionFields] = useState<LabelCaptionFields>({
    sku: true,
    size: true,
    colour: true,
    qty: true,
    time: true,
    shipDate: true,
  });
  const [pageNumbering, setPageNumbering] = useState(false);
  const [pageNumberStart, setPageNumberStart] = useState(1);
  const [topMessage, setTopMessage] = useState("");
  const [topMessageBold, setTopMessageBold] = useState(false);
  const [summaryPage, setSummaryPage] = useState<"none" | "included" | "separate">("included");
  const [reviewRequest, setReviewRequest] = useState(false);
  const [storeQrUrl, setStoreQrUrl] = useState(() => (vault.phone ? `https://wa.me/91${vault.phone}` : ""));
  const [autoDownload, setAutoDownload] = useState(false);
  const [cropMode, setCropMode] = useState<"auto" | "custom">("auto");
  const [customBox, setCustomBox] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(`sk_crop_${defaultMarket}`) || "null");
      if (saved) return saved;
    } catch {}
    return { topPct: 4, bottomPct: 50, leftPct: 4, rightPct: 4 };
  });
  const [excludedPageIds, setExcludedPageIds] = useState<string[]>([]);
  const [pageRotations, setPageRotations] = useState<Record<string, number>>({});
  const [pageRanges, setPageRanges] = useState<Record<string, string>>({});
  const [pageOrderIds, setPageOrderIds] = useState<string[]>([]);
  const [skuSortMode, setSkuSortMode] = useState<"az" | "za" | "most_orders" | "fewest_orders">("az");
  const [skuGroupsText, setSkuGroupsText] = useState("");
  const [flaggedPlacement, setFlaggedPlacement] = useState<"usual" | "end">("end");
  const [saveAsName, setSaveAsName] = useState("SellerKing-Labels");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [presetSavedNote, setPresetSavedNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<{
    labelPdf: Uint8Array;
    invoicePdf: Uint8Array | null;
    summaryPdf: Uint8Array | null;
    summary: {
      totalLabels: number;
      unrecognizedCount: number;
      flaggedCount: number;
      couriers: Record<string, number>;
      accounts: Record<string, number>;
      skus: Record<string, number>;
      markets: Record<string, number>;
      pageDetails: LabelPageDetail[];
    };
  } | null>(null);
  const [previewTab, setPreviewTab] = useState<"labels" | "invoices" | "summary">("labels");
  const [previewOffset, setPreviewOffset] = useState(0);
  const [previewShowAll, setPreviewShowAll] = useState(false);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewTotalPages, setPreviewTotalPages] = useState(0);
  const [previewPages, setPreviewPages] = useState<Array<{ pageNumber: number; dataUrl: string }>>([]);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printFocusPage, setPrintFocusPage] = useState<number | undefined>(undefined);
  const didMountRef = useRef(false);

  const previewLimit = previewShowAll ? 48 : 12;

  useEffect(() => {
    setMarket(defaultMarket);
  }, [defaultMarket]);

  useEffect(() => {
    if (!result) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        setPrintFocusPage(undefined);
        setPrintModalOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [result]);

  const loadPreviewBatch = async (pdfBytes: Uint8Array, offset: number, limit: number) => {
    setPreviewBusy(true);
    try {
      const want = Array.from({ length: limit }, (_, i) => offset + i + 1);
      const rendered = await renderPdfPagesPreview(pdfBytes, want, 1.15);
      setPreviewTotalPages(rendered.totalPages);
      setPreviewPages(rendered.pages);
    } catch {
      setPreviewTotalPages(0);
      setPreviewPages([]);
    } finally {
      setPreviewBusy(false);
    }
  };

  useEffect(() => {
    if (!result) {
      setPreviewPages([]);
      setPreviewTotalPages(0);
      return;
    }
    const targetBytes =
      previewTab === "invoices" && result.invoicePdf
        ? result.invoicePdf
        : previewTab === "summary" && result.summaryPdf
          ? result.summaryPdf
          : result.labelPdf;
    void loadPreviewBatch(targetBytes, previewOffset, previewLimit);
  }, [result, previewTab, previewOffset, previewLimit]);

  const parsedSkuGroups = useMemo(() => {
    const map: Record<string, string> = {};
    skuGroupsText.split(/[\n,]+/).forEach((pair) => {
      const [alias, target] = pair.split("=").map((s) => s.trim());
      if (alias && target) map[alias] = target;
    });
    return map;
  }, [skuGroupsText]);

  const buildPdfFileName = (suffix = "") => {
    const clean = (saveAsName.trim() || `${market}-labels`).replace(/[\\/:*?"<>|]+/g, "-");
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
    return `${clean}${suffix ? `-${suffix}` : ""}_${stamp}.pdf`;
  };

  const runCrop = async (
    targetFiles = files,
    nextExcluded = excludedPageIds,
    nextRotations = pageRotations,
    triggerAutoDl = false,
    nextRanges = pageRanges,
    nextOrder = pageOrderIds,
  ) => {
    if (!targetFiles.length) {
      setErr("Upload at least one marketplace label PDF to crop.");
      return;
    }
    setBusy(true);
    setErr("");
    setPreviewTab("labels");
    setPreviewOffset(0);
    try {
      const out = await cropShippingLabelsPdf(targetFiles, {
        market,
        printSize,
        sortBy,
        skuSortMode,
        skuGroups: parsedSkuGroups,
        flaggedPlacement,
        multiLast,
        multiQtyBadge,
        skuOverlay,
        captionInside,
        captionScale,
        captionFields,
        pageNumbering,
        pageNumberStart,
        topMessage,
        topMessageBold,
        storeQrUrl,
        reviewRequest,
        invoiceMode,
        invoiceScale,
        summaryPage,
        cropMode,
        customBox,
        excludedPageIds: nextExcluded,
        pageRotations: nextRotations,
        pageRanges: nextRanges,
        pageOrderIds: nextOrder,
      });
      setResult(out);
      trackToolCount("label-cropper");
      if (triggerAutoDl && autoDownload && out.summary.flaggedCount === 0 && out.summary.unrecognizedCount === 0) {
        downloadPdfBytes(out.labelPdf, buildPdfFileName());
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to crop label PDF.");
    } finally {
      setBusy(false);
    }
  };

  const handleFiles = (list: FileList | File[] | null) => {
    if (!list) return;
    const arr = Array.from(list).filter((f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name));
    if (!arr.length) {
      setErr("Please upload valid PDF files.");
      return;
    }
    setFiles(arr);
    setExcludedPageIds([]);
    setPageRotations({});
    setPageRanges({});
    setPageOrderIds([]);
    setResult(null);
    setPreviewPages([]);
    setPreviewOffset(0);
    setErr("");
    // Instant auto-crop on file drop/select (LabelCropPro behavior)
    void runCrop(arr, [], {}, true, {}, []);
  };

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    if (!files.length) return;
    const t = setTimeout(() => {
      void runCrop(files, excludedPageIds, pageRotations, false);
    }, 140);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [market, printSize, sortBy, skuSortMode, parsedSkuGroups, flaggedPlacement, multiLast, multiQtyBadge, invoiceMode, invoiceScale, skuOverlay, captionInside, captionScale, captionFields, pageNumbering, pageNumberStart, topMessage, topMessageBold, summaryPage, reviewRequest, cropMode]);

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="card space-y-4 p-5 lg:col-span-5">
          <div>
            <label className="label">1. Marketplace Mode (Auto Detects 5 Portals)</label>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {(["auto", "meesho", "flipkart", "amazon", "snapdeal", "ajio"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  data-testid={`label-market-${m}`}
                  onClick={() => setMarket(m)}
                  className={`btn px-2 py-1.5 text-[11px] uppercase ${market === m ? "btn-primary" : "btn-ghost"}`}
                >
                  {m === "auto" ? "Auto" : m}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-muted">
              {market === "auto"
                ? "Auto reads every page geometry (Meesho, Flipkart, Amazon, Snapdeal, AJIO) and keeps unrecognized sheets uncropped for safety."
                : `Applies ${market.toUpperCase()} crop rules (AJIO auto-pairs 4x6 labels with A4 invoices; Snapdeal splits vertically).`}
            </p>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={`rounded-2xl border-2 border-dashed p-3.5 transition ${
              dragOver ? "border-accent bg-cream/60" : "border-line bg-soft/40"
            }`}
          >
            <label className="label flex items-center gap-1.5">
              <Upload className="h-3.5 w-3.5 text-accent-dark" />
              2. Drop or Select Label PDFs (Instant Auto-Crop)
            </label>
            <input
              type="file"
              accept="application/pdf"
              multiple
              onChange={(e) => handleFiles(e.target.files)}
              className="input bg-white text-xs"
            />
            {files.length > 0 && (
              <div className="mt-2 space-y-1.5 text-xs">
                {files.map((f) => (
                  <div key={f.name} className="flex items-center justify-between gap-2 rounded-xl bg-white px-2.5 py-1.5 ring-1 ring-line">
                    <span className="truncate font-semibold text-emerald-800">{f.name}</span>
                    <input
                      type="text"
                      placeholder="Pages (e.g. 1-4, 6)"
                      className="w-32 rounded-lg border border-line px-2 py-0.5 text-[11px]"
                      value={pageRanges[f.name] || ""}
                      onChange={(e) => setPageRanges((prev) => ({ ...prev, [f.name]: e.target.value }))}
                      onBlur={() => void runCrop(files, excludedPageIds, pageRotations, false, pageRanges, [])}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Output Paper / Roll</label>
              <select className="input text-xs" value={printSize} onChange={(e) => setPrintSize(e.target.value as LabelCropOptions["printSize"])}>
                <option value="thermal_4x6">4×6 Thermal Roll</option>
                <option value="thermal_4x4">4×4 Thermal Roll</option>
                <option value="thermal_3x5">3×5 Compact Thermal</option>
                <option value="exact_crop">Exact Crop Size (1:1)</option>
                <option value="a4_4up">A4 Sheet (4 per page)</option>
                <option value="a4_6up">A4 Sheet (6 per page)</option>
                <option value="a4_6up_land">A4 Landscape (6 per page)</option>
                <option value="a4_8up">A4 Sheet (8 per page)</option>
              </select>
            </div>
            <div>
              <label className="label">Sort Stack By</label>
              <select className="input text-xs" value={sortBy} onChange={(e) => setSortBy(e.target.value as LabelCropOptions["sortBy"])}>
                <option value="courier_sku">Courier → SKU &amp; Size</option>
                <option value="courier">Courier Only</option>
                <option value="sku">SKU → Colour → Size</option>
                <option value="size">Size (S → M → L → XL)</option>
                <option value="colour">Colour Family</option>
                <option value="account">Seller Account</option>
                <option value="ship_date">Ship Date (Amazon)</option>
                <option value="original">Upload Order (Off)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Invoice Handling</label>
              <select className="input text-xs" value={invoiceMode} onChange={(e) => setInvoiceMode(e.target.value as LabelCropOptions["invoiceMode"])}>
                <option value="none">Labels Only</option>
                <option value="below_label">Below Label (Keep Total)</option>
                <option value="after_label">After Each Label</option>
                <option value="separate_a4">Separate Invoice A4</option>
                <option value="separate_thermal">Separate Invoice 4×6</option>
              </select>
            </div>
            <div>
              <label className="label">Dispatch Summary Page</label>
              <select className="input text-xs" value={summaryPage} onChange={(e) => setSummaryPage(e.target.value as "none" | "included" | "separate")}>
                <option value="included">Include Picklist at End</option>
                <option value="separate">Separate Picklist PDF</option>
                <option value="none">No Summary Sheet</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Crop Coordinates</label>
              <select className="input text-xs" value={cropMode} onChange={(e) => setCropMode(e.target.value as "auto" | "custom")}>
                <option value="auto">Smart Geometry Auto</option>
                <option value="custom">Custom % Margins</option>
              </select>
            </div>
            <div>
              <label className="label">Caption Font Size</label>
              <select className="input text-xs" value={captionScale} onChange={(e) => setCaptionScale(Number(e.target.value))}>
                <option value={1}>Standard (100%)</option>
                <option value={1.2}>Large (120%)</option>
                <option value={1.5}>Extra Bold (150%)</option>
                <option value={2}>High Contrast (200%)</option>
                <option value={2.5}>Warehouse XL (250%)</option>
                <option value={3}>Max Thermal (300%)</option>
              </select>
            </div>
          </div>

          {cropMode === "custom" && (
            <div className="space-y-2 rounded-xl bg-soft p-3 text-xs">
              <div className="grid grid-cols-4 gap-2">
                {(["topPct", "bottomPct", "leftPct", "rightPct"] as const).map((k) => (
                  <div key={k}>
                    <label className="block font-bold text-slate-600">{k.replace("Pct", " %")}</label>
                    <input
                      type="number"
                      min={0}
                      max={80}
                      className="input mt-1 py-1.5 text-xs"
                      value={customBox[k]}
                      onChange={(e) => setCustomBox((b: typeof customBox) => ({ ...b, [k]: Number(e.target.value) }))}
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    localStorage.setItem(`sk_crop_${market}`, JSON.stringify(customBox));
                    setPresetSavedNote(`Saved ${market} margin preset!`);
                    setTimeout(() => setPresetSavedNote(""), 2000);
                  }}
                  className="btn btn-ghost py-1 text-[11px]"
                >
                  <Save className="h-3 w-3" /> Save {market} Crop Preset
                </button>
                {presetSavedNote && <span className="font-bold text-emerald-700">{presetSavedNote}</span>}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3 text-xs font-semibold text-slate-700">
            <label className="inline-flex items-center gap-1.5">
              <input type="checkbox" checked={skuOverlay} onChange={(e) => setSkuOverlay(e.target.checked)} />
              SKU Caption Bar
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input type="checkbox" checked={multiLast} onChange={(e) => setMultiLast(e.target.checked)} />
              Multi-QT Orders Last
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input type="checkbox" checked={multiQtyBadge} onChange={(e) => setMultiQtyBadge(e.target.checked)} />
              Stamp [QT: N CHECK!] Badge
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input type="checkbox" checked={pageNumbering} onChange={(e) => setPageNumbering(e.target.checked)} />
              Page # Pill (1, 2, 3)
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input type="checkbox" checked={reviewRequest} onChange={(e) => setReviewRequest(e.target.checked)} />
              5★ Footer Note
            </label>
          </div>

          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-brand hover:text-accent-dark"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {showAdvanced ? "Hide LabelCropPro Caption, Message & Invoice Options" : "More Options: Top Message, Caption Fields, Amazon Inside & Auto-Download"}
          </button>

          {showAdvanced && (
            <div className="space-y-3 rounded-2xl border border-line bg-soft/60 p-3.5 text-xs">
              <div>
                <div className="mb-1 font-bold text-slate-700">Show inside SKU Caption Table:</div>
                <div className="flex flex-wrap gap-2.5">
                  {(
                    [
                      ["sku", "SKU"],
                      ["size", "Size"],
                      ["colour", "Colour"],
                      ["qty", "QT"],
                      ["time", "Crop Timestamp"],
                      ["shipDate", "Ship Date"],
                    ] as const
                  ).map(([k, lbl]) => (
                    <label key={k} className="inline-flex items-center gap-1 font-semibold">
                      <input
                        type="checkbox"
                        checked={captionFields[k]}
                        onChange={(e) => setCaptionFields((prev) => ({ ...prev, [k]: e.target.checked }))}
                      />
                      {lbl}
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <label className="inline-flex items-center gap-1.5 font-semibold">
                  <input type="checkbox" checked={captionInside} onChange={(e) => setCaptionInside(e.target.checked)} />
                  Amazon: Put Caption Inside Label Blank Band (Full 4×6)
                </label>
                {invoiceMode === "below_label" && (
                  <label className="inline-flex items-center gap-1.5 font-semibold">
                    Invoice Height:
                    <select className="input py-1 text-xs" value={invoiceScale} onChange={(e) => setInvoiceScale(Number(e.target.value))}>
                      <option value={1}>Full (100%)</option>
                      <option value={0.75}>Compact (75%)</option>
                      <option value={0.55}>Mini (55%)</option>
                    </select>
                  </label>
                )}
              </div>

              <div className="grid gap-2 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="label">Top Label Message (Printed Above Label)</label>
                  <select className="input mb-1 text-xs" value={topMessage} onChange={(e) => setTopMessage(e.target.value)}>
                    <option value="">No top message</option>
                    {MESSAGE_PRESETS.filter(Boolean).map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    className="input text-xs"
                    placeholder="Or type custom line above every label..."
                    value={topMessage}
                    onChange={(e) => setTopMessage(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="label">Start Page #</label>
                  <input type="number" min={1} className="input text-xs" value={pageNumberStart} onChange={(e) => setPageNumberStart(Math.max(1, Number(e.target.value)))} />
                  <label className="inline-flex items-center gap-1.5 font-semibold">
                    <input type="checkbox" checked={topMessageBold} onChange={(e) => setTopMessageBold(e.target.checked)} />
                    Bold message
                  </label>
                </div>
              </div>

              <div>
                <label className="label">Optional Store / WhatsApp QR URL</label>
                <input
                  type="text"
                  className="input text-xs"
                  placeholder="https://wa.me/919876543210 or store URL"
                  value={storeQrUrl}
                  onChange={(e) => setStoreQrUrl(e.target.value)}
                />
              </div>

              <div className="grid gap-2 sm:grid-cols-3">
                <div>
                  <label className="label">Save PDF As</label>
                  <input type="text" className="input text-xs" value={saveAsName} onChange={(e) => setSaveAsName(e.target.value)} placeholder="SellerKing-Labels" />
                </div>
                <div>
                  <label className="label">SKU Print Order</label>
                  <select className="input text-xs" value={skuSortMode} onChange={(e) => setSkuSortMode(e.target.value as typeof skuSortMode)}>
                    <option value="az">SKU A → Z</option>
                    <option value="za">SKU Z → A</option>
                    <option value="most_orders">Most Orders First</option>
                    <option value="fewest_orders">Fewest Orders First</option>
                  </select>
                </div>
                <div>
                  <label className="label">Flagged Orders Position</label>
                  <select className="input text-xs" value={flaggedPlacement} onChange={(e) => setFlaggedPlacement(e.target.value as typeof flaggedPlacement)}>
                    <option value="end">At the End (Recommended)</option>
                    <option value="usual">In Usual Sort Place</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="label">SKU Groups / Alias Merger (e.g. KURTI_BLK=Cotton Kurti, KURTI_BLACK=Cotton Kurti)</label>
                <input type="text" className="input text-xs" value={skuGroupsText} onChange={(e) => setSkuGroupsText(e.target.value)} placeholder="ALIAS_SKU=Grouped Product Name, ..." />
              </div>

              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <input type="checkbox" checked={autoDownload} onChange={(e) => setAutoDownload(e.target.checked)} />
                Download automatically when batch has 0 flagged/unrecognized pages
              </label>
            </div>
          )}

          {err && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{err}</p>}

          <button type="button" onClick={() => void runCrop()} disabled={busy} className="btn btn-accent w-full">
            {busy ? "Cropping & Sorting Labels..." : "Crop & Build Ready PDF"}
          </button>
        </div>

        <div className="card p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-extrabold text-brand">Cropped Output, Preview &amp; Dispatch Picklist</h3>
            {excludedPageIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setExcludedPageIds([]);
                  void runCrop(files, [], pageRotations, false);
                }}
                className="btn btn-ghost py-1 text-xs text-amber-800"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Restore {excludedPageIds.length} Held Label(s)
              </button>
            )}
          </div>

          {!result ? (
            <LabelSampleBlueprintSvg
              market={market}
              printSize={printSize}
              skuOverlay={skuOverlay}
              captionInside={captionInside}
              captionFields={captionFields}
              pageNumbering={pageNumbering}
              pageNumberStart={pageNumberStart}
              topMessage={topMessage}
              topMessageBold={topMessageBold}
              invoiceMode={invoiceMode}
              reviewRequest={reviewRequest}
              storeQrUrl={storeQrUrl}
            />
          ) : (
            <div className="mt-4 space-y-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl bg-soft p-3 text-center">
                  <div className="text-xs font-bold text-muted">Total Labels</div>
                  <div className="text-2xl font-black text-brand">{result.summary.totalLabels}</div>
                </div>
                <div className="rounded-2xl bg-soft p-3 text-center">
                  <div className="text-xs font-bold text-muted">Couriers Found</div>
                  <div className="text-2xl font-black text-brand">{Object.keys(result.summary.couriers).length}</div>
                </div>
                <div className="rounded-2xl bg-soft p-3 text-center">
                  <div className="text-xs font-bold text-muted">Distinct SKUs</div>
                  <div className="text-2xl font-black text-brand">{Object.keys(result.summary.skus).length}</div>
                </div>
                <div className="rounded-2xl bg-emerald-50 p-3 text-center">
                  <div className="text-xs font-bold text-emerald-700">Auto Detected</div>
                  <div className="mt-1 flex flex-wrap justify-center gap-1">
                    {Object.entries(result.summary.markets).map(([mk, cnt]) => (
                      <span key={mk} className="rounded bg-white px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-emerald-800 shadow-2xs">
                        {mk}: {cnt}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {(result.summary.flaggedCount > 0 || result.summary.unrecognizedCount > 0) && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-extrabold">
                    <AlertTriangle className="h-4 w-4 text-amber-700" />
                    Check Before Packing: {result.summary.flaggedCount} flagged order(s) · {result.summary.unrecognizedCount} kept-whole page(s)
                  </div>
                  <p className="text-[11px] text-amber-900">
                    Repeat buyer+PIN orders, multi-QT shipments, and unrecognized pages are highlighted below. Click <strong>Hold</strong> on any card to exclude it from the print PDF, or <strong>Rotate</strong> to turn 90°.
                  </p>
                </div>
              )}

              {/* Before-Download Visual Preview Grid */}
              <div data-testid="label-preview-panel" className="rounded-2xl border border-line bg-soft/50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Eye className="h-4 w-4 text-accent-dark" />
                    <span className="text-xs font-extrabold uppercase tracking-wide text-brand">
                      Live Cropped Preview ({previewTotalPages || result.summary.totalLabels} pages)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewTab("labels");
                        setPreviewOffset(0);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${previewTab === "labels" ? "bg-brand text-white" : "bg-white text-slate-700"}`}
                    >
                      Labels
                    </button>
                    {result.invoicePdf && (
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewTab("invoices");
                          setPreviewOffset(0);
                        }}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${previewTab === "invoices" ? "bg-brand text-white" : "bg-white text-slate-700"}`}
                      >
                        Invoices
                      </button>
                    )}
                    {result.summaryPdf && (
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewTab("summary");
                          setPreviewOffset(0);
                        }}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${previewTab === "summary" ? "bg-brand text-white" : "bg-white text-slate-700"}`}
                      >
                        Picklist Sheet
                      </button>
                    )}
                    {previewTotalPages > 12 && (
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewShowAll((s) => !s);
                          setPreviewOffset(0);
                        }}
                        className="rounded-lg border border-line bg-white px-2.5 py-1 text-[11px] font-bold text-brand hover:bg-soft"
                      >
                        {previewShowAll ? "Show 12" : `Show All (${previewTotalPages})`}
                      </button>
                    )}
                    {previewTotalPages > previewLimit && (
                      <div className="flex items-center gap-1 text-[11px] font-bold">
                        <button
                          type="button"
                          disabled={previewOffset === 0 || previewBusy}
                          onClick={() => setPreviewOffset((o) => Math.max(0, o - previewLimit))}
                          className="rounded-lg border border-line bg-white p-1 disabled:opacity-40"
                          aria-label="Previous preview pages"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-1 text-slate-600">
                          {previewOffset + 1}–{Math.min(previewTotalPages, previewOffset + previewLimit)} / {previewTotalPages}
                        </span>
                        <button
                          type="button"
                          disabled={previewOffset + previewLimit >= previewTotalPages || previewBusy}
                          onClick={() => setPreviewOffset((o) => o + previewLimit)}
                          className="rounded-lg border border-line bg-white p-1 disabled:opacity-40"
                          aria-label="Next preview pages"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {previewBusy ? (
                  <div className="py-8 text-center text-xs font-semibold text-muted">
                    Rendering cropped label preview before print / download...
                  </div>
                ) : previewPages.length === 0 ? (
                  <div className="py-4 text-center text-xs text-muted">
                    Summary ready below — click Preview &amp; Print or Download PDF.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {previewPages.map((pg) => {
                      const info = result.summary.pageDetails[pg.pageNumber - 1];
                      return (
                        <div
                          key={`${previewTab}-${pg.pageNumber}`}
                          className="group relative flex flex-col overflow-hidden rounded-xl border border-line bg-white p-1.5 text-left transition hover:border-accent hover:shadow-md"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setPrintFocusPage(pg.pageNumber);
                              setPrintModalOpen(true);
                            }}
                            className="relative w-full focus:outline-none"
                          >
                            <img
                              src={pg.dataUrl}
                              alt={`Cropped label preview page ${pg.pageNumber}`}
                              className="h-44 w-full rounded-lg border border-slate-100 bg-slate-50 object-contain"
                            />
                            <span className="absolute right-1.5 top-1.5 rounded-full bg-brand/80 p-1 text-white opacity-0 transition group-hover:opacity-100">
                              <ZoomIn className="h-3 w-3" />
                            </span>
                          </button>
                          <div className="mt-1.5 flex items-center justify-between gap-1 px-0.5 text-[10px]">
                            <span className="font-extrabold text-brand">Pg {pg.pageNumber}</span>
                            {info && previewTab === "labels" && (
                              <span className="rounded bg-cream px-1.5 py-0.5 font-extrabold uppercase text-accent-dark">
                                {info.appliedMarket}
                              </span>
                            )}
                          </div>
                          {info && previewTab === "labels" && (
                            <>
                              <div className="flex items-center justify-between gap-1 truncate px-0.5 text-[10px] font-semibold text-muted">
                                <span className="truncate">{info.courier} · {info.sku}{info.size ? ` (${info.size})` : ""}</span>
                                {info.paymentMode && (
                                  <span className={`shrink-0 rounded px-1 py-0.2 text-[9px] font-extrabold ${info.paymentMode === "COD" ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-900"}`}>
                                    {info.paymentMode}
                                  </span>
                                )}
                              </div>
                              {info.riskReasons.length > 0 && (
                                <div className="mt-0.5 truncate rounded bg-amber-50 px-1 py-0.5 text-[9px] font-bold text-amber-800">
                                  {info.riskReasons[0]}
                                </div>
                              )}
                              <div className="mt-1 flex gap-1">
                                <button
                                  type="button"
                                  title="Move earlier"
                                  onClick={() => {
                                    const base = pageOrderIds.length ? [...pageOrderIds] : result.summary.pageDetails.map((d) => d.pageId);
                                    const pos = base.indexOf(info.pageId);
                                    if (pos > 0) {
                                      [base[pos - 1], base[pos]] = [base[pos], base[pos - 1]];
                                      setPageOrderIds(base);
                                      void runCrop(files, excludedPageIds, pageRotations, false, pageRanges, base);
                                    }
                                  }}
                                  className="rounded bg-soft px-1.5 py-1 text-[9px] font-bold text-slate-700 hover:bg-slate-200"
                                >
                                  &lt;
                                </button>
                                <button
                                  type="button"
                                  title="Duplicate label"
                                  onClick={() => {
                                    const base = pageOrderIds.length ? [...pageOrderIds] : result.summary.pageDetails.map((d) => d.pageId);
                                    const pos = base.indexOf(info.pageId);
                                    if (pos >= 0) {
                                      base.splice(pos + 1, 0, `${info.pageId.split("::dup")[0]}::dup${Date.now()}`);
                                      setPageOrderIds(base);
                                      void runCrop(files, excludedPageIds, pageRotations, false, pageRanges, base);
                                    }
                                  }}
                                  className="rounded bg-soft px-1.5 py-1 text-[9px] font-bold text-slate-700 hover:bg-slate-200"
                                >
                                  +Copy
                                </button>
                                <button
                                  type="button"
                                  title="Rotate label 90°"
                                  onClick={() => {
                                    const nextRot = { ...pageRotations, [info.pageId]: ((pageRotations[info.pageId] || 0) + 90) % 360 };
                                    setPageRotations(nextRot);
                                    void runCrop(files, excludedPageIds, nextRot, false);
                                  }}
                                  className="inline-flex flex-1 items-center justify-center gap-0.5 rounded bg-soft py-1 text-[9px] font-bold text-slate-700 hover:bg-slate-200"
                                >
                                  <RotateCw className="h-2.5 w-2.5" /> 90°
                                </button>
                                <button
                                  type="button"
                                  title="Hold out of print PDF"
                                  onClick={() => {
                                    const nextExcl = [...excludedPageIds, info.pageId];
                                    setExcludedPageIds(nextExcl);
                                    void runCrop(files, nextExcl, pageRotations, false);
                                  }}
                                  className="inline-flex flex-1 items-center justify-center gap-0.5 rounded bg-rose-50 py-1 text-[9px] font-bold text-rose-700 hover:bg-rose-100"
                                >
                                  <PauseCircle className="h-2.5 w-2.5" /> Hold
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <PrintPreviewModal
                open={printModalOpen}
                onClose={() => setPrintModalOpen(false)}
                pdfBytes={
                  previewTab === "invoices" && result.invoicePdf
                    ? result.invoicePdf
                    : previewTab === "summary" && result.summaryPdf
                      ? result.summaryPdf
                      : result.labelPdf
                }
                fileName={
                  previewTab === "invoices" && result.invoicePdf
                    ? `${market}-tax-invoices.pdf`
                    : previewTab === "summary" && result.summaryPdf
                      ? `${market}-picklist-summary.pdf`
                      : `${market}-cropped-labels.pdf`
                }
                title={
                  previewTab === "invoices"
                    ? "Before-Print Invoice Preview"
                    : previewTab === "summary"
                      ? "Before-Print Picklist Summary Preview"
                      : "Before-Print Shipping Label Preview"
                }
                pageDetails={previewTab === "labels" ? result.summary.pageDetails : []}
                initialFocusPage={printFocusPage}
                onRotatePage={
                  previewTab === "labels"
                    ? (pageId) => {
                        const nextRot = { ...pageRotations, [pageId]: ((pageRotations[pageId] || 0) + 90) % 360 };
                        setPageRotations(nextRot);
                        void runCrop(files, excludedPageIds, nextRot, false);
                      }
                    : undefined
                }
                onHoldPage={
                  previewTab === "labels"
                    ? (pageId) => {
                        const nextExcl = [...excludedPageIds, pageId];
                        setExcludedPageIds(nextExcl);
                        setPrintModalOpen(false);
                        void runCrop(files, nextExcl, pageRotations, false);
                      }
                    : undefined
                }
              />

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  data-testid="open-print-preview"
                  onClick={() => {
                    setPrintFocusPage(undefined);
                    setPrintModalOpen(true);
                  }}
                  className="btn btn-accent"
                >
                  <Printer className="h-4 w-4" /> Preview &amp; Print Labels (Ctrl+P)
                </button>
                <button
                  type="button"
                  onClick={() => downloadPdfBytes(result.labelPdf, buildPdfFileName())}
                  className="btn btn-primary"
                >
                  <Download className="h-4 w-4" /> Download Cropped Labels PDF
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const zip = new JSZip();
                    zip.file(`${market}-cropped-labels.pdf`, result.labelPdf);
                    if (result.invoicePdf) zip.file(`${market}-tax-invoices.pdf`, result.invoicePdf);
                    if (result.summaryPdf) zip.file(`${market}-picklist-summary.pdf`, result.summaryPdf);
                    zip.file(
                      `${market}-picklist.csv`,
                      toCsvString([["SKU", "Qty"], ...Object.entries(result.summary.skus).map(([k, v]) => [k, v])]),
                    );
                    downloadBlob(await zip.generateAsync({ type: "blob" }), `${market}-dispatch-pack.zip`);
                  }}
                  className="btn btn-ghost text-xs"
                >
                  <Download className="h-4 w-4" /> Complete Dispatch Pack (.zip)
                </button>
                {result.summaryPdf && (
                  <button
                    type="button"
                    onClick={() => downloadPdfBytes(result.summaryPdf!, `${market}-picklist-summary.pdf`)}
                    className="btn btn-ghost text-xs"
                  >
                    <Download className="h-4 w-4" /> Download Separate Summary PDF
                  </button>
                )}
                {result.invoicePdf && (
                  <button
                    type="button"
                    onClick={() => downloadPdfBytes(result.invoicePdf!, `${market}-tax-invoices.pdf`)}
                    className="btn btn-ghost text-xs"
                  >
                    <Download className="h-4 w-4" /> Download Split Invoices PDF
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    exportSheetsToXlsx(
                      {
                        Couriers: [["Courier", "Parcels"], ...Object.entries(result.summary.couriers)],
                        SKU_Picklist: [["SKU", "Size", "Colour", "Qty", "Courier", "Order ID"], ...result.summary.pageDetails.map((d) => [d.sku, d.size || "-", d.colour || "-", d.qty, d.courier, d.orderId || d.awb])],
                      },
                      `${market}-dispatch-picklist.xlsx`,
                    )
                  }
                  className="btn btn-ghost text-xs"
                >
                  <FileSpreadsheet className="h-4 w-4" /> Picklist .xlsx
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-line p-3.5">
                  <div className="text-xs font-extrabold uppercase text-slate-500">Courier Breakdown</div>
                  <ul className="mt-2 space-y-1 text-sm">
                    {Object.entries(result.summary.couriers).map(([k, v]) => (
                      <li key={k} className="flex justify-between font-semibold">
                        <span>{k}</span>
                        <span className="text-accent-dark">{v}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-2xl border border-line p-3.5">
                  <div className="text-xs font-extrabold uppercase text-slate-500">SKU Picklist</div>
                  <ul className="mt-2 space-y-1 text-sm">
                    {Object.entries(result.summary.skus).map(([k, v]) => (
                      <li key={k} className="flex justify-between font-semibold">
                        <span className="truncate pr-2">{k}</span>
                        <span className="text-brand">{v} pcs</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 2. DAILY SHIPMENT REPORT
 * ========================================================================= */
export const ShipmentReportTool: React.FC = () => {
  const [rows, setRows] = useState<Array<{ orderId: string; awb: string; courier: string; sku: string; qty: number; buyer: string }>>([]);
  const [busy, setBusy] = useState(false);

  const handleFiles = async (list: FileList | null) => {
    if (!list) return;
    setBusy(true);
    const out: typeof rows = [];
    for (const file of Array.from(list)) {
      if (file.name.toLowerCase().endsWith(".pdf")) {
        const pages: ExtractedPdfPage[] = await extractPdfPages(new Uint8Array(await file.arrayBuffer()));
        pages.forEach((p) =>
          out.push({
            orderId: p.orderId || `PG-${p.pageNumber}`,
            awb: p.awb || "-",
            courier: p.courier,
            sku: p.sku,
            qty: p.qty,
            buyer: p.buyerName || "-",
          }),
        );
      } else {
        const parsed = await readSpreadsheetFile(file);
        const grid = parsed.sheets[parsed.sheetNames[0]] || [];
        const hdr = (grid[0] || []).map((c) => String(c || "").toLowerCase().trim());
        const findHdrCol = (cands: string[]) => hdr.findIndex((h) => cands.some((c) => h === c || h.includes(c)));
        const headerOrderCol = findHdrCol(["sub order", "order id", "order no", "order"]);
        const headerAwbCol = findHdrCol(["awb", "tracking", "waybill"]);
        const headerCourierCol = findHdrCol(["courier", "logistics", "partner", "carrier"]);
        const headerSkuCol = findHdrCol(["merchant sku", "seller sku", "sku", "fsn", "asin", "style", "product"]);
        const headerQtyCol = findHdrCol(["qty", "quantity", "units"]);
        const headerBuyerCol = findHdrCol(["buyer", "customer", "recipient", "name"]);
        const hasHeaders =
          [headerOrderCol, headerAwbCol, headerCourierCol, headerSkuCol, headerQtyCol, headerBuyerCol].some((i) => i >= 0);

        for (let i = 1; i < grid.length; i++) {
          const r = grid[i];
          if (!r.some(Boolean)) continue;
          if (hasHeaders) {
            out.push({
              orderId: headerOrderCol >= 0 ? r[headerOrderCol] || `ROW-${i}` : `ROW-${i}`,
              awb: headerAwbCol >= 0 ? r[headerAwbCol] || "-" : "-",
              courier: headerCourierCol >= 0 ? r[headerCourierCol] || "Standard Courier" : "Standard Courier",
              sku: headerSkuCol >= 0 ? r[headerSkuCol] || "SKU" : "SKU",
              qty: headerQtyCol >= 0 ? Number(r[headerQtyCol]) || 1 : 1,
              buyer: headerBuyerCol >= 0 ? r[headerBuyerCol] || "-" : "-",
            });
          } else {
            out.push({
              orderId: r[0] || `ROW-${i}`,
              awb: r[1] || "-",
              courier: r[2] || "Standard Courier",
              sku: r[3] || "SKU",
              qty: Number(r[4]) || 1,
              buyer: r[5] || "-",
            });
          }
        }
      }
    }
    setRows(out);
    setBusy(false);
    trackToolCount("shipment-report");
  };

  const courierSummary = useMemo(() => {
    const map: Record<string, number> = {};
    rows.forEach((r) => {
      map[r.courier] = (map[r.courier] || 0) + 1;
    });
    return Object.entries(map);
  }, [rows]);

  const downloadHandoverPdf = async () => {
    const doc = await PDFDocument.create();
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const reg = await doc.embedFont(StandardFonts.Helvetica);
    const perPage = 35;
    const totalPages = Math.max(1, Math.ceil(rows.length / perPage));
    for (let pIdx = 0; pIdx < totalPages; pIdx++) {
      const page = doc.addPage([595, 842]);
      page.drawText("DAILY PICKUP HANDOVER MANIFEST", { x: 40, y: 795, size: 16, font: bold });
      page.drawText(
        toWinAnsiSafe(`Generated: ${new Date().toLocaleString("en-IN")} | Packets: ${rows.length} | Page ${pIdx + 1}/${totalPages}`),
        { x: 40, y: 775, size: 10, font: reg },
      );
      let y = 740;
      rows.slice(pIdx * perPage, (pIdx + 1) * perPage).forEach((r, i) => {
        const lineNum = pIdx * perPage + i + 1;
        page.drawText(
          toWinAnsiSafe(`${lineNum}. ${r.courier} | AWB: ${r.awb} | Order: ${r.orderId} | SKU: ${r.sku} x${r.qty}`),
          { x: 40, y, size: 9, font: reg },
        );
        y -= 17;
      });
      page.drawText("Pickup Executive Signature: ___________________     Time: _________", { x: 40, y: 50, size: 10, font: bold });
    }
    downloadPdfBytes(await doc.save(), "daily-handover-manifest.pdf");
  };

  return (
    <div className="space-y-5">
      <div className="card space-y-4 p-5">
        <label className="label">Upload Shipping Label PDF(s) or Marketplace Order CSV/XLSX</label>
        <input type="file" multiple accept=".pdf,.csv,.xlsx,.xls" onChange={(e) => handleFiles(e.target.files)} className="input" />
        {busy && <p className="text-xs font-semibold text-accent-dark">Extracting manifests...</p>}

        {rows.length > 0 && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {courierSummary.map(([c, cnt]) => (
                  <span key={c} className="chip bg-sky-50 text-sky-900 ring-1 ring-sky-200">
                    {c}: {cnt} pkts
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportSheetsToXlsx(
                      {
                        Manifest: [
                          ["Order ID", "AWB", "Courier", "SKU", "Qty", "Customer"],
                          ...rows.map((r) => [r.orderId, r.awb, r.courier, r.sku, r.qty, r.buyer]),
                        ],
                      },
                      "daily-shipment-report.xlsx",
                    )
                  }
                  className="btn btn-primary text-xs"
                >
                  <Download className="h-4 w-4" /> Excel (.xlsx)
                </button>
                <button type="button" onClick={downloadHandoverPdf} className="btn btn-accent text-xs">
                  <Download className="h-4 w-4" /> Signed Handover PDF
                </button>
              </div>
            </div>
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-left text-xs">
                <thead className="bg-soft font-bold text-slate-700">
                  <tr>
                    <th className="p-2.5">Courier</th>
                    <th className="p-2.5">AWB / Tracking</th>
                    <th className="p-2.5">Order ID</th>
                    <th className="p-2.5">SKU</th>
                    <th className="p-2.5">Qty</th>
                    <th className="p-2.5">Buyer</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td className="p-2.5 font-bold">{r.courier}</td>
                      <td className="p-2.5 font-mono">{r.awb}</td>
                      <td className="p-2.5">{r.orderId}</td>
                      <td className="p-2.5">{r.sku}</td>
                      <td className="p-2.5">{r.qty}</td>
                      <td className="p-2.5">{r.buyer}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
 * 3. DISPATCH SCAN CHECKER
 * ========================================================================= */
export const DispatchScanCheckerTool: React.FC = () => {
  const [manifestAwbs, setManifestAwbs] = useState<string[]>(["VLM908172635", "DLV445566778", "EKT112233445", "XPB998877661"]);
  const [scanInput, setScanInput] = useState("");
  const [scanErr, setScanErr] = useState("");
  const [camActive, setCamActive] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [scans, setScans] = useState<Array<{ awb: string; status: "MATCHED" | "DUPLICATE" | "UNLISTED"; time: string }>>([]);
  const [history, setHistory] = useState<DispatchHistoryRecord[]>(() => loadDispatchHistory());
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleScan = (raw?: string) => {
    const code = (raw ?? scanInput).trim().toUpperCase();
    if (!code) {
      setScanErr("Type or scan an AWB barcode before submitting.");
      if (soundEnabled) playScanBeep("warn");
      return;
    }
    setScanErr("");
    setScans((prev) => {
      const already = prev.some((s) => s.awb === code);
      const inManifest = manifestAwbs.includes(code);
      const status: "MATCHED" | "DUPLICATE" | "UNLISTED" = already ? "DUPLICATE" : inManifest ? "MATCHED" : "UNLISTED";
      if (soundEnabled) playScanBeep(status === "MATCHED" ? "ok" : "warn");
      return [{ awb: code, status, time: new Date().toLocaleTimeString("en-IN") }, ...prev];
    });
    setScanInput("");
    trackToolCount("dispatch-scan-checker");
  };

  useEffect(() => {
    if (!camActive) return;
    const BD = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (v: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>> } }).BarcodeDetector;
    if (!BD) return;
    const detector = new BD({ formats: ["code_128", "qr_code", "ean_13"] });
    const timer = setInterval(async () => {
      if (!videoRef.current || videoRef.current.readyState < 2) return;
      try {
        const codes = await detector.detect(videoRef.current);
        if (codes[0]?.rawValue) {
          handleScan(codes[0].rawValue);
        }
      } catch {}
    }, 900);
    return () => clearInterval(timer);
  }, [camActive, manifestAwbs]);

  useEffect(() => {
    return () => {
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (!camActive || !camStreamRef.current || !videoRef.current) return;
    videoRef.current.srcObject = camStreamRef.current;
    videoRef.current.play().catch(() => {});
  }, [camActive]);

  const toggleCamera = async () => {
    if (camActive) {
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
      setCamActive(false);
      return;
    }
    const opened = await openBestCameraStream("", true);
    if (opened.ok && opened.stream) {
      camStreamRef.current = opened.stream;
      setCamActive(true);
      setScanErr("");
    } else {
      setScanErr(opened.error || "Camera unavailable or permission blocked — use USB scanner or Simulate Scan buttons.");
    }
  };

  const downloadSignedHandoverPdf = async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595, 842]);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const reg = await doc.embedFont(StandardFonts.Helvetica);
    page.drawText("DISPATCH SCAN CHECKER - SIGNED HANDOVER AUDIT", { x: 40, y: 795, size: 15, font: bold });
    page.drawText(toWinAnsiSafe(`Timestamp: ${new Date().toLocaleString("en-IN")} | Manifest Total: ${manifestAwbs.length} | Matched: ${matchedSet.size} | Missing: ${missing.length}`), { x: 40, y: 774, size: 9, font: reg });
    let y = 740;
    scans.slice(0, 28).forEach((s, i) => {
      page.drawText(toWinAnsiSafe(`${i + 1}. ${s.awb}  -  ${s.status}  (${s.time})`), { x: 40, y, size: 9.5, font: reg });
      y -= 16;
    });
    if (missing.length > 0) {
      y -= 12;
      page.drawText(toWinAnsiSafe(`MISSING / UNSCANNED AWBs: ${missing.join(", ")}`), { x: 40, y, size: 9.5, font: bold });
    }
    page.drawText("Warehouse Dispatcher Sign: _____________________    Courier Pickup Sign: _____________________", { x: 40, y: 55, size: 9.5, font: bold });
    downloadPdfBytes(await doc.save(), "dispatch-handover-signed.pdf");
  };

  const handleUpload = async (file: File | null) => {
    if (!file) return;
    if (file.name.toLowerCase().endsWith(".pdf")) {
      const pages = await extractPdfPages(new Uint8Array(await file.arrayBuffer()));
      const awbs = pages.map((p) => p.awb.toUpperCase()).filter(Boolean);
      if (awbs.length) setManifestAwbs(Array.from(new Set(awbs)));
    } else {
      const parsed = await readSpreadsheetFile(file);
      const grid = parsed.sheets[parsed.sheetNames[0]] || [];
      const hdr = (grid[0] || []).map((c) => c.toLowerCase());
      const col = Math.max(0, hdr.findIndex((h) => h.includes("awb") || h.includes("track") || h.includes("waybill")));
      const awbs = grid.slice(1).map((r) => String(r[col] || "").trim().toUpperCase()).filter(Boolean);
      if (awbs.length) setManifestAwbs(Array.from(new Set(awbs)));
    }
    setScans([]);
  };

  const matchedSet = new Set(scans.filter((s) => s.status === "MATCHED").map((s) => s.awb));
  const missing = manifestAwbs.filter((a) => !matchedSet.has(a));

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-4 p-5 lg:col-span-5">
        <div>
          <label className="label">Load Manifest (PDF Labels or CSV/XLSX)</label>
          <input type="file" accept=".pdf,.csv,.xlsx,.xls" onChange={(e) => handleUpload(e.target.files?.[0] || null)} className="input" />
          <p className="mt-1 text-xs text-muted">Loaded AWBs ({manifestAwbs.length}): {manifestAwbs.slice(0, 6).join(", ")}</p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleScan();
          }}
          className="space-y-2"
        >
          <label className="label">USB Barcode Scanner / Type AWB &amp; Press Enter</label>
          <div className="flex gap-2">
            <input
              type="text"
              className="input font-mono"
              placeholder="Scan AWB barcode..."
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
            />
            <button type="submit" className="btn btn-accent">Scan</button>
            <button type="button" onClick={toggleCamera} className="btn btn-ghost text-xs">
              <Camera className="h-3.5 w-3.5" /> {camActive ? "Stop Cam" : "Cam"}
            </button>
          </div>
          {scanErr && <p className="text-xs font-semibold text-rose-600">{scanErr}</p>}
          {camActive && <video ref={videoRef} muted playsInline className="mt-2 h-32 w-full rounded-xl bg-slate-900 object-cover" />}
        </form>

        <div className="flex flex-wrap gap-1.5">
          {manifestAwbs.slice(0, 4).map((a) => (
            <button key={a} type="button" onClick={() => handleScan(a)} className="btn btn-ghost py-1 text-xs font-mono">
              Simulate Scan: {a}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-800">
            <div className="font-bold">Matched</div>
            <div className="text-lg font-black">{matchedSet.size}</div>
          </div>
          <div className="rounded-xl bg-amber-50 p-2.5 text-amber-800">
            <div className="font-bold">Missing</div>
            <div className="text-lg font-black">{missing.length}</div>
          </div>
          <div className="rounded-xl bg-rose-50 p-2.5 text-rose-800">
            <div className="font-bold">Duplicate/Extra</div>
            <div className="text-lg font-black">{scans.filter((s) => s.status !== "MATCHED").length}</div>
          </div>
        </div>
      </div>

      <div className="card space-y-4 p-5 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-extrabold text-brand">Live Scan Log &amp; Missing Packets</h3>
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-line px-2.5 py-1.5 text-xs font-bold">
              <input type="checkbox" checked={soundEnabled} onChange={(e) => setSoundEnabled(e.target.checked)} /> Sound Beep
            </label>
            <button
              type="button"
              onClick={() =>
                setHistory(
                  saveDispatchHistory({
                    totalManifest: manifestAwbs.length,
                    matched: matchedSet.size,
                    missing: missing.length,
                    duplicateOrExtra: scans.filter((s) => s.status !== "MATCHED").length,
                  }),
                )
              }
              className="btn btn-ghost text-xs"
            >
              <Save className="h-3.5 w-3.5" /> Save Daily Log
            </button>
            <button type="button" onClick={downloadSignedHandoverPdf} className="btn btn-accent text-xs">
              <Download className="h-4 w-4" /> Signed PDF
            </button>
            <button
              type="button"
              onClick={() =>
                exportSheetsToXlsx(
                  {
                    Scanned: [["AWB", "Status", "Time"], ...scans.map((s) => [s.awb, s.status, s.time])],
                    Missing: [["Missing AWB"], ...missing.map((m) => [m])],
                  },
                  "dispatch-scan-audit.xlsx",
                )
              }
              className="btn btn-primary text-xs"
            >
              <Download className="h-4 w-4" /> Audit .xlsx
            </button>
          </div>
        </div>

        {missing.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <strong>Pending / Missing Pickup Scan ({missing.length}):</strong> {missing.join(", ")}
          </div>
        )}

        <div className="max-h-72 overflow-y-auto rounded-xl border border-line">
          <table className="w-full text-left text-xs">
            <thead className="bg-soft font-bold">
              <tr>
                <th className="p-2.5">Time</th>
                <th className="p-2.5">AWB</th>
                <th className="p-2.5">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {scans.map((s, i) => (
                <tr key={i}>
                  <td className="p-2.5 text-muted">{s.time}</td>
                  <td className="p-2.5 font-mono font-bold">{s.awb}</td>
                  <td className="p-2.5">
                    <span
                      className={`chip ${
                        s.status === "MATCHED"
                          ? "bg-emerald-50 text-emerald-700"
                          : s.status === "DUPLICATE"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {s.status}
                    </span>
                  </td>
                </tr>
              ))}
              {scans.length === 0 && (
                <tr>
                  <td colSpan={3} className="p-6 text-center text-muted">
                    Ready for scans. Click any &quot;Simulate Scan&quot; pill or use your USB/Camera scanner.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {history.length > 0 && (
          <div className="rounded-xl bg-soft p-3 text-xs">
            <div className="mb-1.5 font-extrabold text-brand">Saved Dispatch Handover Logs ({history.length})</div>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {history.slice(0, 4).map((h) => (
                <div key={h.id} className="rounded-lg bg-white px-2.5 py-1.5 border border-line">
                  <div className="font-bold text-slate-800">{h.createdAt}</div>
                  <div className="text-muted">Matched {h.matched}/{h.totalManifest} · Missing {h.missing}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
 * 4 & 5. PACKING VIDEO & RETURN UNPACKING VIDEO RECORDER
 * ========================================================================= */
const WatermarkVideoRecorder: React.FC<{
  mode: "packing" | "return";
}> = ({ mode }) => {
  const [awb, setAwb] = useState(mode === "packing" ? "ORD-88201 / VLM908172635" : "RET-AWB-774122");
  const [note, setNote] = useState(mode === "packing" ? "SKU: KURTI-BLU-M (Qty 1) Intact" : "Reason: Wrong / Damaged Item Received");
  const [bitrateKbps, setBitrateKbps] = useState(700);
  const [cameras, setCameras] = useState<CameraDeviceInfo[]>([]);
  const [selectedCamId, setSelectedCamId] = useState("");
  const [camLive, setCamLive] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recordedBytes, setRecordedBytes] = useState(0);
  const [snappedPhotos, setSnappedPhotos] = useState<Array<{ dataUrl: string; time: string; awb: string }>>([]);
  const [clips, setClips] = useState<Array<{ awb: string; url: string; blob: Blob; ext: string; note: string; time: string; sizeKb: number }>>([]);
  const [status, setStatus] = useState("Click Detect / Preview Camera below, or hit Start Record (auto-detects USB/laptop webcam).");
  const [camWarn, setCamWarn] = useState("");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const tickTimerRef = useRef<number>(0);
  const secTimerRef = useRef<number>(0);
  const pendingOpenRef = useRef<Promise<boolean> | null>(null);
  const clipsRef = useRef(clips);
  clipsRef.current = clips;

  const metaRef = useRef({ awb, note, mode });
  metaRef.current = { awb, note, mode };

  const stopPreviewLoop = () => {
    cancelAnimationFrame(rafRef.current);
    clearInterval(tickTimerRef.current);
    clearInterval(secTimerRef.current);
  };

  const renderHudFrame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const v = previewVideoRef.current;
    const cur = metaRef.current;

    if (v && v.srcObject && v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
      // Aspect-preserving cover draw so USB cameras of any ratio never stretch
      const vw = v.videoWidth;
      const vh = v.videoHeight;
      const scale = Math.max(canvas.width / vw, canvas.height / vh);
      const dw = vw * scale;
      const dh = vh * scale;
      ctx.drawImage(v, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 24px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(cur.mode === "packing" ? "PACKING STATION PROOF CAM" : "RETURN UNBOXING PROOF CAM", canvas.width / 2, canvas.height / 2 - 14);
      ctx.font = "15px monospace";
      ctx.fillStyle = "#94a3b8";
      ctx.fillText(cur.note, canvas.width / 2, canvas.height / 2 + 22);
    }

    // Burn-in forensic HUD strip (reads live metaRef so scanning mid-clip updates timestamped overlay)
    ctx.fillStyle = "rgba(15,23,42,0.84)";
    ctx.fillRect(0, canvas.height - 62, canvas.width, 62);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.font = "bold 17px monospace";
    ctx.fillText(`${cur.mode === "packing" ? "ORDER/AWB" : "RETURN AWB"}: ${cur.awb}`, 18, canvas.height - 34);
    ctx.font = "13px monospace";
    ctx.fillStyle = "#fbbf24";
    ctx.fillText(`IST: ${new Date().toLocaleString("en-IN")} | ${cur.note}`, 18, canvas.height - 12);
  };

  const refreshCameraList = async () => {
    const devs = await listConnectedCameras();
    setCameras(devs);
    if (!selectedCamId && devs[0]?.deviceId) setSelectedCamId(devs[0].deviceId);
    if (devs.length === 0) {
      setCamWarn("0 cameras visible yet — click Preview Camera to grant browser permission or check USB webcam cable.");
    } else {
      setCamWarn("");
    }
    return devs;
  };

  const attachCameraStream = async (preferredId = selectedCamId) => {
    if (pendingOpenRef.current) {
      return pendingOpenRef.current;
    }
    const run = async () => {
      stopPreviewLoop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;

      const opened = await openBestCameraStream(preferredId, mode === "return");
      if (opened.devices.length) setCameras(opened.devices);
      if (opened.activeDeviceId) setSelectedCamId(opened.activeDeviceId);

      if (opened.ok && opened.stream) {
        streamRef.current = opened.stream;
        setCamLive(true);
        setCamWarn("");
        const v = previewVideoRef.current;
        if (v) {
          v.srcObject = opened.stream;
          await new Promise<void>((res) => {
            if (v.readyState >= 1) return res();
            const onMeta = () => { v.removeEventListener("loadedmetadata", onMeta); res(); };
            v.addEventListener("loadedmetadata", onMeta);
            setTimeout(res, 400);
          });
          await v.play().catch(() => {});
        }
        const activeName = opened.devices.find((d) => d.deviceId === opened.activeDeviceId)?.label || "Connected Webcam";
        setStatus(`Camera ready: ${activeName}`);
      } else {
        setCamLive(false);
        setCamWarn(opened.error);
        setStatus("Camera blocked/not found — you can still record simulated timestamp proof or fix permission above.");
      }

      const pump = () => {
        renderHudFrame();
        rafRef.current = requestAnimationFrame(pump);
      };
      pump();
      // Heartbeat keeps timestamp overlay advancing even if tab loses focus momentarily
      tickTimerRef.current = window.setInterval(renderHudFrame, 250);
      return opened.ok;
    };
    const promise = run().finally(() => {
      pendingOpenRef.current = null;
    });
    pendingOpenRef.current = promise;
    return promise;
  };

  useEffect(() => {
    refreshCameraList();
    renderHudFrame();
    return () => {
      stopPreviewLoop();
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        try { recorderRef.current.stop(); } catch {}
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      clipsRef.current.forEach((c) => URL.revokeObjectURL(c.url));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startRecording = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (pendingOpenRef.current) {
      await pendingOpenRef.current;
    } else if (!streamRef.current || !streamRef.current.active) {
      await attachCameraStream(selectedCamId);
    }
    renderHudFrame();

    if (typeof MediaRecorder === "undefined" || typeof canvas.captureStream !== "function") {
      setCamWarn("MediaRecorder / canvas.captureStream is unsupported in this browser. Update Chrome/Edge.");
      return;
    }

    const chunks: Blob[] = [];
    const stream = canvas.captureStream(24);
    const format = pickSupportedVideoMime();
    const opts: MediaRecorderOptions = { videoBitsPerSecond: bitrateKbps * 1000 };
    if (format.mimeType) opts.mimeType = format.mimeType;

    let mr: MediaRecorder;
    try {
      mr = new MediaRecorder(stream, opts);
    } catch {
      mr = new MediaRecorder(stream);
    }
    const mimeUsed = mr.mimeType || format.mimeType || "video/webm";

    mr.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
        setRecordedBytes((b) => b + ev.data.size);
      }
    };
    mr.onstop = () => {
      stopPreviewLoop();
      clearInterval(secTimerRef.current);
      setRecording(false);
      setElapsedSec(0);
      stream.getTracks().forEach((t) => t.stop());
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setCamLive(false);

      if (!chunks.length) {
        setCamWarn("No video frames were captured. Click Preview Camera first and record for at least 1 second.");
        return;
      }
      const blob = new Blob(chunks, { type: mimeUsed });
      const url = URL.createObjectURL(blob);
      const snap = metaRef.current;
      setClips((c) => [
        {
          awb: snap.awb,
          note: snap.note,
          url,
          blob,
          ext: format.ext,
          time: new Date().toLocaleTimeString("en-IN"),
          sizeKb: Math.max(1, Math.round(blob.size / 1024)),
        },
        ...c,
      ]);
      setStatus("Evidence clip saved below with preview & download.");
      trackToolCount(snap.mode === "packing" ? "packing-video-recorder" : "return-unpacking-video-recorder");
    };

    recorderRef.current = mr;
    setRecordedBytes(0);
    mr.start(400);
    setElapsedSec(0);
    setRecording(true);
    setStatus(camLive ? "Recording live camera + IST timestamp watermark..." : "Recording timestamped canvas proof feed...");
    secTimerRef.current = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
  };

  const snapProofPhoto = () => {
    renderHudFrame();
    const c = canvasRef.current;
    if (!c) return;
    setSnappedPhotos((prev) => [{ dataUrl: c.toDataURL("image/png"), time: new Date().toLocaleTimeString("en-IN"), awb }, ...prev.slice(0, 5)]);
  };

  const downloadClaimEvidenceZip = async (clip: { awb: string; blob: Blob; ext: string; note: string; time: string }) => {
    const zip = new JSZip();
    const safeAwb = clip.awb.replace(/[^a-z0-9_-]/gi, "_");
    zip.file(`${mode}-${safeAwb}.${clip.ext}`, clip.blob);
    snappedPhotos.forEach((p, idx) => {
      const b64 = p.dataUrl.split(",")[1];
      if (b64) zip.file(`proof-photo-${idx + 1}-${safeAwb}.png`, b64, { base64: true });
    });
    zip.file(
      "claim-summary.txt",
      `Marketplace Claim Evidence Pack\nAWB/Order: ${clip.awb}\nFinding: ${clip.note}\nRecorded At: ${clip.time}\nSnapshots Included: ${snappedPhotos.length}\nPortal Rules: Amazon SAFE-T / Flipkart SPF / Meesho Claim <= 20 MB continuous clip.`,
    );
    const zipBlob = await zip.generateAsync({ type: "blob" });
    downloadBlob(zipBlob, `${mode}-evidence-${safeAwb}.zip`);
  };

  const liveMb = recordedBytes / (1024 * 1024);

  const stopRecording = () => {
    const mr = recorderRef.current;
    if (mr && mr.state !== "inactive") {
      try { mr.requestData(); } catch {}
      mr.stop();
    } else {
      setRecording(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3.5 p-5 lg:col-span-5">
        {/* Camera Detection & Device Switcher */}
        <div className="rounded-2xl border border-line bg-soft/60 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-extrabold text-brand">Camera Input ({cameras.length} detected)</span>
            <button type="button" onClick={refreshCameraList} disabled={recording} className="btn btn-ghost py-1 px-2 text-[11px]">
              <RefreshCw className="h-3 w-3" /> Detect Cameras
            </button>
          </div>
          {cameras.length > 0 && (
            <select
              className="input text-xs py-1.5"
              value={selectedCamId}
              disabled={recording}
              onChange={async (e) => {
                const nextId = e.target.value;
                setSelectedCamId(nextId);
                if (camLive) await attachCameraStream(nextId);
              }}
            >
              {cameras.map((cam) => (
                <option key={cam.deviceId} value={cam.deviceId}>
                  {cam.label}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            disabled={recording}
            onClick={() => attachCameraStream(selectedCamId)}
            className="btn btn-primary w-full py-1.5 text-xs"
          >
            <Camera className="h-3.5 w-3.5" /> {camLive ? "Restart Live Camera Preview" : "Enable & Preview Camera"}
          </button>
        </div>

        <div>
          <label className="label">{mode === "packing" ? "Order ID / AWB Barcode (Enter to Toggle Record)" : "Return AWB / Order ID (Enter to Toggle Record)"}</label>
          <input
            className="input font-mono"
            value={awb}
            onChange={(e) => setAwb(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (recording) stopRecording();
                else startRecording();
              }
            }}
          />
        </div>
        <div>
          <label className="label">{mode === "packing" ? "Packed SKU & Quantity Note" : "Return Claim Observation"}</label>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div>
          <label className="label">Video Quality / Claim Size Limit</label>
          <select className="input text-xs" value={bitrateKbps} onChange={(e) => setBitrateKbps(Number(e.target.value))}>
            <option value={700}>Claim-Safe Compressed (~5 MB/min · Easy Portal Upload)</option>
            <option value={1800}>High Clarity Evidence (~13 MB/min)</option>
          </select>
        </div>
        {camWarn && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">{camWarn}</p>}
        <p className="text-xs font-medium text-muted">{status}</p>
        {recording && (
          <div className={`rounded-xl px-3 py-2 text-xs font-bold ${liveMb >= 18 ? "bg-rose-50 text-rose-800" : liveMb >= 14 ? "bg-amber-50 text-amber-900" : "bg-soft text-slate-800"}`}>
            Live Clip Size: {liveMb.toFixed(2)} MB / 20 MB SAFE-T &amp; Meesho Limit {liveMb >= 18 ? "— Stop soon to stay portal-uploadable!" : ""}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {!recording ? (
            <button type="button" onClick={startRecording} className="btn btn-accent flex-1">
              <Camera className="h-4 w-4" /> Start {mode === "packing" ? "Packing" : "Unboxing"} Record
            </button>
          ) : (
            <button type="button" onClick={stopRecording} className="btn btn-primary flex-1 bg-rose-600 hover:bg-rose-700">
              <Square className="h-4 w-4" /> Stop &amp; Save Clip ({elapsedSec}s)
            </button>
          )}
          <button type="button" onClick={snapProofPhoto} className="btn btn-ghost text-xs">
            <Camera className="h-4 w-4" /> Snap Photo (.png)
          </button>
        </div>
        {snappedPhotos.length > 0 && (
          <div className="space-y-1.5 rounded-xl border border-line bg-soft/50 p-2.5">
            <div className="text-[11px] font-bold text-brand">Captured Stamped Proof Photos ({snappedPhotos.length})</div>
            <div className="flex flex-wrap gap-2">
              {snappedPhotos.map((p, idx) => (
                <a key={idx} href={p.dataUrl} download={`${mode}-photo-${idx + 1}.png`} title={`Download Proof Photo #${idx + 1}`}>
                  <img src={p.dataUrl} alt={`Proof ${idx + 1}`} className="h-12 w-20 rounded border border-line object-cover" />
                </a>
              ))}
            </div>
          </div>
        )}
        {mode === "return" && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() =>
                downloadWordHtml(
                  `<h2>SAFE-T / SPF Return Dispute Claim Summary</h2><p><strong>Return AWB:</strong> ${escapeHtml(awb)}</p><p><strong>Finding:</strong> ${escapeHtml(note)}</p><p><strong>Timestamp:</strong> ${new Date().toLocaleString("en-IN")}</p><p>Attached continuous 360-degree unpacking video showing intact courier seal prior to opening and defective/wrong item inside.</p>`,
                  `claim-${awb}.doc`,
                  "Return Claim Evidence Summary",
                )
              }
              className="btn btn-ghost w-full text-xs"
            >
              <Download className="h-4 w-4" /> Download SAFE-T / SPF Claim Doc
            </button>
            <Link
              to={`/tools/ticket-writer?orderId=${encodeURIComponent(awb)}&category=return&issue=${encodeURIComponent(note)}`}
              className="btn btn-primary w-full text-xs"
            >
              Draft Formal Claim Ticket Using This AWB
            </Link>
          </div>
        )}
      </div>

      <div className="card space-y-4 p-5 lg:col-span-7">
        <video ref={previewVideoRef} muted playsInline autoPlay className="pointer-events-none fixed -left-[9999px] h-px w-px opacity-0" />
        <canvas ref={canvasRef} width={720} height={405} className="w-full rounded-2xl border border-line bg-slate-900" />
        <div className="space-y-2">
          <h3 className="text-sm font-extrabold text-brand flex items-center gap-1.5">
            <Video className="h-4 w-4 text-accent" /> Recorded Evidence Clips ({clips.length})
          </h3>
          {clips.map((c, idx) => (
            <div key={idx} className="space-y-2 rounded-xl border border-line p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-brand">{c.awb}</div>
                  <div className="flex flex-wrap items-center gap-1.5 text-muted">
                    <span>{c.note} · {c.time} · {(c.sizeKb / 1024).toFixed(2)} MB ({c.sizeKb} KB)</span>
                    {c.sizeKb > 20 * 1024 && (
                      <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800">
                        &gt;20MB Limit
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void downloadClaimEvidenceZip(c)} className="btn btn-accent py-1.5 text-xs">
                    <Download className="h-3.5 w-3.5" /> Evidence .zip
                  </button>
                  <a href={c.url} download={`${mode}-${c.awb.replace(/[^a-z0-9]/gi, "_")}.${c.ext}`} className="btn btn-primary py-1.5 text-xs">
                    <Download className="h-3.5 w-3.5" /> Download .{c.ext}
                  </a>
                </div>
              </div>
              <video src={c.url} controls playsInline className="w-full max-h-48 rounded-lg bg-slate-950" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const PackingVideoRecorderTool: React.FC = () => <WatermarkVideoRecorder key="packing" mode="packing" />;
export const ReturnUnpackingVideoTool: React.FC = () => <WatermarkVideoRecorder key="return" mode="return" />;

/* =========================================================================
 * 6. WAREHOUSE LOCATION OPTIMISER
 * ========================================================================= */
export const WarehouseOptimiserTool: React.FC = () => {
  const [rows, setRows] = useState<string[][]>([]);
  const [hubCount, setHubCount] = useState(2);

  const analysis = useMemo(() => optimizeWarehouseLocations(rows, hubCount), [rows, hubCount]);

  const handleUpload = async (file: File | null) => {
    if (!file) return;
    const parsed = await readSpreadsheetFile(file);
    setRows(parsed.sheets[parsed.sheetNames[0]] || []);
    trackToolCount("ecommerce-warehouse-location-optimisation");
  };

  return (
    <div className="space-y-5">
      <div className="card space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Upload Order Export (CSV/XLSX with Pincode column)</label>
            <input type="file" accept=".csv,.xlsx,.xls" onChange={(e) => handleUpload(e.target.files?.[0] || null)} className="input" />
          </div>
          <div>
            <label className="label">Number of Fulfillment Warehouses</label>
            <select className="input" value={hubCount} onChange={(e) => setHubCount(Number(e.target.value))}>
              <option value={1}>1 Central Warehouse</option>
              <option value={2}>2 Regional Hubs</option>
              <option value={3}>3 Multi-Zone Hubs (FBA/FBF)</option>
            </select>
          </div>
        </div>

        {analysis && (
          <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-3">
              {analysis.recommendedHubs.map((h, i) => (
                <div key={h.city} className="rounded-2xl border border-accent/30 bg-cream/60 p-4">
                  <div className="text-xs font-extrabold uppercase text-accent-dark">Recommended Hub #{i + 1}</div>
                  <div className="mt-1 text-lg font-black text-brand">{h.city}</div>
                  <div className="mt-1 text-xs text-slate-700">
                    Local Zone Match: <strong>{h.localCount} orders ({h.sharePct}%)</strong>
                  </div>
                  <div className="text-xs font-bold text-emerald-700">Est. freight saving: ₹{h.estSavings.toLocaleString("en-IN")}</div>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-left text-xs">
                <thead className="bg-soft font-bold">
                  <tr>
                    <th className="p-2.5">City Hub</th>
                    <th className="p-2.5">Region</th>
                    <th className="p-2.5">In-Zone Orders</th>
                    <th className="p-2.5">Share %</th>
                    <th className="p-2.5">Est. Saving</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {analysis.allHubs.map((h) => (
                    <tr key={h.city}>
                      <td className="p-2.5 font-bold">{h.city}</td>
                      <td className="p-2.5">{h.region}</td>
                      <td className="p-2.5">{h.localCount}</td>
                      <td className="p-2.5">{h.sharePct}%</td>
                      <td className="p-2.5 font-semibold text-emerald-700">₹{h.estSavings.toLocaleString("en-IN")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
 * 7. COURIER SLIP & SPEED POST MAKER
 * ========================================================================= */
export const CourierSlipMakerTool: React.FC = () => {
  const [sender, setSender] = useState("SellerKing Brand Hub\nPlot 18 Okhla Phase II, New Delhi 110020\nPh: 9876543210");
  const [bulkAddresses, setBulkAddresses] = useState(
    "Asha Verma | Flat 4B MG Road, Near SBI, Pune 411001 | 9876543210 | COD Rs. 599 | 450g\nRahul Sharma | H.No 19 Sec 14, Gurugram 122001 | 9123456780 | PREPAID | 350g",
  );
  const [courierType, setCourierType] = useState("INDIA POST SPEED POST");
  const [layout, setLayout] = useState<"a4_4up" | "thermal_100x50">("a4_4up");

  const generatePdf = async () => {
    const senderLines = sender.split("\n").map((s) => s.trim()).filter(Boolean);
    const recipients = bulkAddresses.split("\n").map((s) => s.trim()).filter(Boolean);
    const items = recipients.map((line, i) => {
      const [name = "Receiver", addr = "", phone = "", mode = "PREPAID", wt = "500g"] = line.split("|").map((x) => x.trim());
      return {
        lines: [
          `${courierType}  [${mode}]  Wt: ${wt}`,
          `TO: ${name} (${phone})`,
          addr.slice(0, 52),
          addr.slice(52, 104),
          `FROM: ${senderLines[0] || "Seller"} | ${senderLines[2] || ""}`,
          `Slip #${i + 1}`,
        ].filter(Boolean),
      };
    });
    const bytes = await drawSimpleStickerSheetPdf(items, layout);
    downloadPdfBytes(bytes, "courier-address-slips.pdf");
    trackToolCount("courier-slip-maker");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-4 p-5 lg:col-span-6">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Service Header</label>
            <input className="input" value={courierType} onChange={(e) => setCourierType(e.target.value)} />
          </div>
          <div>
            <label className="label">Sheet Layout</label>
            <select className="input" value={layout} onChange={(e) => setLayout(e.target.value as "a4_4up" | "thermal_100x50")}>
              <option value="a4_4up">A4 4-up Parcel Slips</option>
              <option value="thermal_100x50">Thermal 100×50 mm</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label">From (Sender Address)</label>
          <textarea rows={3} className="input" value={sender} onChange={(e) => setSender(e.target.value)} />
        </div>
        <div>
          <label className="label">To Recipients (1 per line: Name | Address | Phone | Mode | Weight)</label>
          <textarea rows={6} className="input font-mono text-xs" value={bulkAddresses} onChange={(e) => setBulkAddresses(e.target.value)} />
        </div>
        <button type="button" onClick={generatePdf} className="btn btn-accent w-full">
          <Download className="h-4 w-4" /> Generate &amp; Download Parcel Slips PDF
        </button>
      </div>

      <div className="card p-5 lg:col-span-6">
        <h3 className="text-sm font-extrabold text-brand">Live Parcel Slip Preview</h3>
        <div className="mt-4 space-y-3">
          {bulkAddresses.split("\n").filter(Boolean).slice(0, 3).map((line, i) => {
            const [name = "", addr = "", phone = "", mode = "PREPAID", wt = "500g"] = line.split("|").map((x) => x.trim());
            return (
              <div key={i} className="rounded-2xl border-2 border-brand p-4 text-xs">
                <div className="flex items-center justify-between border-b border-line pb-2 font-black">
                  <span>{courierType}</span>
                  <span className="rounded bg-brand px-2 py-0.5 text-white">{mode} · {wt}</span>
                </div>
                <div className="mt-2 font-bold text-slate-900">TO: {name} {phone && `(${phone})`}</div>
                <div className="text-slate-600">{addr}</div>
                <div className="mt-2 border-t border-dashed border-line pt-1.5 text-[11px] text-muted">
                  FROM: {sender.replace(/\n/g, " · ")}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 8. SHIPPING RATE CALCULATOR
 * ========================================================================= */
export const ShippingRateCalculatorTool: React.FC = () => {
  const [originPin, setOriginPin] = useState("110020");
  const [destPin, setDestPin] = useState("400001");
  const [weightG, setWeightG] = useState(500);
  const [codOrder, setCodOrder] = useState(true);
  const [orderValue, setOrderValue] = useState(699);
  const [partnerFilter, setPartnerFilter] = useState<"all" | "aggregator" | "courier">("all");

  const zone = useMemo(() => resolveShippingZone(originPin.padEnd(6, "0"), destPin.padEnd(6, "0")), [originPin, destPin]);
  const slabs = Math.max(1, Math.ceil(Math.max(1, weightG) / 500));

  const quotes = useMemo(() => {
    return COURIER_PARTNERS.filter((c) => partnerFilter === "all" || c.kind === partnerFilter)
      .map((c) => {
        const fwd = round2((c.base500g + (slabs - 1) * c.add500g) * zone.multiplier);
        const codFee = codOrder ? Math.max(c.codFlat, round2((Math.max(0, orderValue) * c.codPct) / 100)) : 0;
        const gst = round2((fwd + codFee) * 0.18);
        return { name: c.name, kind: c.kind, fwd, codFee, gst, total: round2(fwd + codFee + gst) };
      })
      .sort((a, b) => a.total - b.total);
  }, [slabs, zone.multiplier, codOrder, orderValue, partnerFilter]);

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-4 p-5 lg:col-span-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Pickup Pincode</label>
            <input className="input font-mono" maxLength={6} value={originPin} onChange={(e) => setOriginPin(e.target.value.replace(/\D/g, ""))} />
          </div>
          <div>
            <label className="label">Delivery Pincode</label>
            <input className="input font-mono" maxLength={6} value={destPin} onChange={(e) => setDestPin(e.target.value.replace(/\D/g, ""))} />
          </div>
        </div>
        <div>
          <label className="label">Dead / Volumetric Weight (grams)</label>
          <input type="number" className="input" min={50} step={50} value={weightG} onChange={(e) => setWeightG(Number(e.target.value))} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Order Value (₹)</label>
            <input type="number" className="input" value={orderValue} onChange={(e) => setOrderValue(Number(e.target.value))} />
          </div>
          <div>
            <label className="label">Payment Mode</label>
            <select className="input" value={codOrder ? "cod" : "pre"} onChange={(e) => setCodOrder(e.target.value === "cod")}>
              <option value="cod">Cash on Delivery</option>
              <option value="pre">Prepaid</option>
            </select>
          </div>
        </div>
        <div className="rounded-2xl bg-cream p-3.5 text-xs">
          <div className="font-bold text-accent-dark">Resolved Shipping Zone</div>
          <div className="mt-1 text-base font-black text-brand">{zone.zone}</div>
          <div className="text-muted">Billing slab: {slabs * 500}g ({slabs}× 500g slab) · Zone ×{zone.multiplier}</div>
        </div>
      </div>

      <div className="card p-5 lg:col-span-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-extrabold text-brand">Estimated Partner Rates ({quotes.length} partners incl. 18% GST)</h3>
          <div className="flex gap-1.5">
            {(["all", "aggregator", "courier"] as const).map((k) => (
              <button key={k} type="button" onClick={() => setPartnerFilter(k)} className={`btn py-1 text-xs capitalize ${partnerFilter === k ? "btn-primary" : "btn-ghost"}`}>
                {k === "all" ? "All" : `${k}s`}
              </button>
            ))}
          </div>
        </div>
        <div className="max-h-96 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-soft font-bold">
              <tr>
                <th className="p-2.5">Partner</th>
                <th className="p-2.5">Type</th>
                <th className="p-2.5">Forward ₹</th>
                <th className="p-2.5">COD Fee ₹</th>
                <th className="p-2.5">GST 18%</th>
                <th className="p-2.5">Total ₹</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {quotes.map((q) => (
                <tr key={q.name}>
                  <td className="p-2.5 font-bold">{q.name}</td>
                  <td className="p-2.5 uppercase text-muted">{q.kind}</td>
                  <td className="p-2.5">₹{q.fwd}</td>
                  <td className="p-2.5">₹{q.codFee}</td>
                  <td className="p-2.5">₹{q.gst}</td>
                  <td className="p-2.5 font-black text-brand">₹{q.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 9. COURIER & AGGREGATOR COMPARISON (25 Aggregators + 18 Direct Couriers)
 * ========================================================================= */
export const CourierComparisonTool: React.FC = () => {
  const [kind, setKind] = useState<"all" | "aggregator" | "courier">("all");
  const [search, setSearch] = useState("");
  const [weightG, setWeightG] = useState(500);
  const slabs = Math.max(1, Math.ceil(weightG / 500));

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return COURIER_PARTNERS.filter((c) => {
      if (kind !== "all" && c.kind !== kind) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.bestFor.toLowerCase().includes(q);
    });
  }, [kind, search]);

  return (
    <div className="card space-y-4 p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex gap-2">
          {(["all", "aggregator", "courier"] as const).map((k) => (
            <button key={k} type="button" onClick={() => setKind(k)} className={`btn text-xs capitalize ${kind === k ? "btn-primary" : "btn-ghost"}`}>
              {k === "all" ? `All (${COURIER_PARTNERS.length})` : `${k}s (${COURIER_PARTNERS.filter((p) => p.kind === k).length})`}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input className="input pl-9 text-xs" placeholder="Filter courier or feature..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="input w-44 text-xs" value={weightG} onChange={(e) => setWeightG(Number(e.target.value))}>
            <option value={500}>Estimate for 500g</option>
            <option value={1000}>Estimate for 1 kg</option>
            <option value={2000}>Estimate for 2 kg</option>
            <option value={5000}>Estimate for 5 kg</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-left text-xs">
          <thead className="bg-soft font-bold text-slate-700">
            <tr>
              <th className="p-2.5">Partner</th>
              <th className="p-2.5">Category</th>
              <th className="p-2.5">500g Base</th>
              <th className="p-2.5">Est. {weightG >= 1000 ? `${weightG / 1000}kg` : `${weightG}g`}</th>
              <th className="p-2.5">COD Charge</th>
              <th className="p-2.5">COD Cycle</th>
              <th className="p-2.5">Min Recharge</th>
              <th className="p-2.5">Best For</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {list.map((c) => (
              <tr key={c.name} className="hover:bg-soft/40">
                <td className="p-2.5 font-extrabold text-brand">{c.name}</td>
                <td className="p-2.5 capitalize">{c.kind}</td>
                <td className="p-2.5">₹{c.base500g}</td>
                <td className="p-2.5 font-bold text-accent-dark">₹{c.base500g + (slabs - 1) * c.add500g}</td>
                <td className="p-2.5">₹{c.codFlat} / {c.codPct}%</td>
                <td className="p-2.5 font-semibold">{c.remittance}</td>
                <td className="p-2.5">{c.minRecharge}</td>
                <td className="p-2.5 text-muted">{c.bestFor}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* =========================================================================
 * 10. VOLUMETRIC WEIGHT CALCULATOR
 * ========================================================================= */
export const VolumetricWeightTool: React.FC = () => {
  const [calcMode, setCalcMode] = useState<"courier" | "transport">("courier");
  const [unit, setUnit] = useState<"cm" | "in">("cm");
  const [divisor, setDivisor] = useState(5000);
  const [kgPerCft, setKgPerCft] = useState(6);
  const [rows, setRows] = useState([{ l: 32, b: 24, h: 14, deadG: 750, boxes: 1 }]);

  const updateRow = (idx: number, key: "l" | "b" | "h" | "deadG" | "boxes", val: number) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [key]: val } : r)));
  };

  const totals = useMemo(() => {
    let volKg = 0;
    let deadKg = 0;
    let courierChargeable = 0;
    let cftTotal = 0;
    rows.forEach((r) => {
      if (calcMode === "courier") {
        const res = calcVolumetric(r.l, r.b, r.h, unit, r.deadG, divisor, r.boxes);
        volKg += res.volKg * r.boxes;
        deadKg += res.deadKg * r.boxes;
        courierChargeable += res.totalChargeableKg;
        cftTotal += res.cft * r.boxes;
      } else {
        const tr = calcTransportVolumetric(r.l, r.b, r.h, unit, r.deadG / 1000, kgPerCft, r.boxes);
        volKg += tr.totalVolKg;
        deadKg += tr.totalActualKg;
        cftTotal += tr.cftPerBox * r.boxes;
      }
    });
    const transportChargeable = Math.ceil(Math.max(volKg, deadKg));
    return {
      volKg: round2(volKg),
      deadKg: round2(deadKg),
      cftTotal: round2(cftTotal),
      chargeableKg: calcMode === "courier" ? round2(courierChargeable) : transportChargeable,
    };
  }, [rows, calcMode, unit, divisor, kgPerCft]);

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-4 p-5 lg:col-span-6">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setCalcMode("courier")} className={`btn py-1.5 text-xs ${calcMode === "courier" ? "btn-primary" : "btn-ghost"}`}>Courier Parcel (0.5 kg slab)</button>
          <button type="button" onClick={() => setCalcMode("transport")} className={`btn py-1.5 text-xs ${calcMode === "transport" ? "btn-primary" : "btn-ghost"}`}>Transport / PTL (CFT × kg)</button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Dimension Unit</label>
            <select className="input" value={unit} onChange={(e) => setUnit(e.target.value as "cm" | "in")}>
              <option value="cm">Centimeters (cm)</option>
              <option value="in">Inches (in)</option>
            </select>
          </div>
          {calcMode === "courier" ? (
            <div>
              <label className="label">Courier Divisor</label>
              <select className="input" value={divisor} onChange={(e) => setDivisor(Number(e.target.value))}>
                <option value={5000}>Standard E-Com (/5000)</option>
                <option value={4500}>Strict Air (/4500)</option>
                <option value={4000}>Express (/4000)</option>
                <option value={6000}>Bulky / Light (/6000)</option>
              </select>
            </div>
          ) : (
            <div>
              <label className="label">Kg per CFT (PTL Factor)</label>
              <select className="input" value={kgPerCft} onChange={(e) => setKgPerCft(Number(e.target.value))}>
                <option value={6}>6 kg / CFT (Standard PTL)</option>
                <option value={8}>8 kg / CFT (Standard Truck)</option>
                <option value={10}>10 kg / CFT (Heavy PTL)</option>
              </select>
            </div>
          )}
        </div>

        <div className="space-y-2">
          {rows.map((r, idx) => (
            <div key={idx} className="grid grid-cols-5 gap-2 rounded-xl bg-soft p-2.5 text-xs">
              <div><label className="text-[10px] font-bold">L ({unit})</label><input type="number" className="input py-1 text-xs" value={r.l} onChange={(e) => updateRow(idx, "l", Number(e.target.value))} /></div>
              <div><label className="text-[10px] font-bold">B ({unit})</label><input type="number" className="input py-1 text-xs" value={r.b} onChange={(e) => updateRow(idx, "b", Number(e.target.value))} /></div>
              <div><label className="text-[10px] font-bold">H ({unit})</label><input type="number" className="input py-1 text-xs" value={r.h} onChange={(e) => updateRow(idx, "h", Number(e.target.value))} /></div>
              <div><label className="text-[10px] font-bold">Wt (g)</label><input type="number" className="input py-1 text-xs" value={r.deadG} onChange={(e) => updateRow(idx, "deadG", Number(e.target.value))} /></div>
              <div><label className="text-[10px] font-bold">Boxes</label><input type="number" min={1} className="input py-1 text-xs" value={r.boxes} onChange={(e) => updateRow(idx, "boxes", Math.max(1, Number(e.target.value)))} /></div>
            </div>
          ))}
          <div className="flex gap-2">
            <button type="button" onClick={() => setRows((p) => [...p, { l: 25, b: 20, h: 10, deadG: 500, boxes: 1 }])} className="btn btn-ghost py-1 text-xs">
              + Add Another Box Size
            </button>
            {rows.length > 1 && (
              <button type="button" onClick={() => setRows((p) => p.slice(0, -1))} className="btn btn-ghost py-1 text-xs text-rose-700">
                Remove Last Box
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="card grid gap-4 p-5 sm:grid-cols-2 lg:col-span-6">
        <div className="rounded-2xl bg-soft p-4">
          <div className="text-xs font-bold text-muted">Total Volumetric Weight</div>
          <div className="mt-1 text-2xl font-black text-brand">{totals.volKg} kg</div>
        </div>
        <div className="rounded-2xl bg-soft p-4">
          <div className="text-xs font-bold text-muted">Total Actual Dead Weight</div>
          <div className="mt-1 text-2xl font-black text-brand">{totals.deadKg} kg</div>
        </div>
        <div className="rounded-2xl bg-cream p-4 ring-1 ring-accent/30">
          <div className="text-xs font-bold text-accent-dark">{calcMode === "courier" ? "Courier Billed Slab (500g steps)" : `Transport CFT (${kgPerCft} kg/CFT)`}</div>
          <div className="mt-1 text-3xl font-black text-brand">{totals.chargeableKg} kg</div>
          <div className="mt-1 text-xs text-slate-700">Volume: {totals.cftTotal} CFT</div>
        </div>
        <div className="rounded-2xl bg-brand p-4 text-white">
          <div className="text-xs font-bold text-slate-300">Chargeable Total ({rows.reduce((s, r) => s + r.boxes, 0)} boxes)</div>
          <div className="mt-1 text-3xl font-black text-accent">{totals.chargeableKg} kg</div>
          <div className="mt-1 text-xs text-slate-300">
            {totals.volKg > totals.deadKg ? "Warning: Volumetric weight exceeds actual scale weight — trim box void!" : "Good: Dead weight dominates (no dimensional penalty)."}
          </div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 11. ADDRESS & PINCODE CHECKER
 * ========================================================================= */
export const AddressPincodeCheckerTool: React.FC = () => {
  const [raw, setRaw] = useState("");

  const parsed = useMemo(() => parseCodOrders(raw), [raw]);

  return (
    <div className="space-y-4">
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="card space-y-3 p-5 lg:col-span-5">
          <label className="label">Paste Order CSV/TSV or Upload Spreadsheet</label>
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            className="input text-xs"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const s = await readSpreadsheetFile(f);
              setRaw(toCsvString(s.sheets[s.sheetNames[0]] || []));
            }}
          />
          <textarea
            rows={9}
            className="input font-mono text-xs"
            placeholder="Order,Name,Phone,Amount,Address,Product,Payment"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
          />
        </div>
        <div className="card space-y-4 p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-extrabold text-brand">Address &amp; RTO Risk Audit ({parsed.orders.length} rows)</h3>
            <button
              type="button"
              disabled={!parsed.orders.length}
              onClick={() =>
                exportSheetsToXlsx(
                  {
                    Audit: [
                      ["Order", "Name", "Phone", "Address", "Risk Flags"],
                      ...parsed.orders.map((o) => [o.order, o.name, o.phone, o.address, o.issues.join("; ") || "CLEAN"]),
                    ],
                  },
                  "address-rto-audit.xlsx",
                )
              }
              className="btn btn-primary text-xs disabled:opacity-50"
            >
              <Download className="h-4 w-4" /> Export Audit .xlsx
            </button>
          </div>
          {!raw.trim() ? (
            <p className="text-sm text-muted">Upload an order CSV/XLSX or paste rows on the left to audit buyer pincodes &amp; mobile numbers.</p>
          ) : parsed.error ? (
            <p className="text-sm text-rose-600">{parsed.error}</p>
          ) : (
            <div className="space-y-2">
              {parsed.orders.map((o) => (
                <div key={o.id} className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-line p-3 text-xs">
                  <div>
                    <div className="font-bold text-brand">{o.order} · {o.name} ({o.phone})</div>
                    <div className="text-muted">{o.address}</div>
                  </div>
                  {o.issues.length ? (
                    <span className="chip bg-rose-50 text-rose-700">
                      <AlertTriangle className="h-3 w-3" /> {o.issues.join(" · ")}
                    </span>
                  ) : (
                    <span className="chip bg-emerald-50 text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" /> Dispatch Safe
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 12. COD ORDER CONFIRMATION TOOL
 * ========================================================================= */
export const CodConfirmationTool: React.FC = () => {
  const vault = useMemo(() => loadSellerProfile(), []);
  const [raw, setRaw] = useState("");
  const [lang, setLang] = useState<"hinglish" | "hindi" | "english">("hinglish");
  const [storeName, setStoreName] = useState(() => vault.companyName);
  const [statuses, setStatuses] = useState<Record<string, "Pending" | "Confirmed" | "Cancelled">>({});
  const [filter, setFilter] = useState<"all" | "valid" | "issues">("all");

  const parsed = useMemo(() => parseCodOrders(raw), [raw]);

  const buildMsg = (o: ReturnType<typeof parseCodOrders>["orders"][0]) => {
    const amt = o.amount ? `₹${o.amount}` : "COD";
    if (lang === "hindi") {
      return `नमस्ते ${o.name || "जी"}, ${storeName} से आपका ${amt} का Cash on Delivery ऑर्डर ${o.order} (${o.item || "पार्सल"}) कन्फर्म करने के लिए कृपया YES लिखकर भेजें। पता: ${o.address}`;
    }
    if (lang === "english") {
      return `Hi ${o.name || "Customer"}, please reply YES to confirm your ${storeName} COD order ${o.order} (${o.item || "parcel"}) for ${amt} to: ${o.address}`;
    }
    return `Hi ${o.name || "ji"}, ${storeName} se aapka ${amt} ka COD order ${o.order} (${o.item || "parcel"}) confirm karne ke liye please YES reply karein. Delivery address: ${o.address}`;
  };

  const visibleOrders = parsed.orders.filter((o) => {
    if (filter === "valid") return o.issues.length === 0;
    if (filter === "issues") return o.issues.length > 0;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="card space-y-4 p-5">
        <div className="grid gap-3 md:grid-cols-4">
          <div>
            <label className="label">Store Name</label>
            <input className="input" value={storeName} onChange={(e) => setStoreName(e.target.value)} />
          </div>
          <div>
            <label className="label">Message Language</label>
            <select className="input" value={lang} onChange={(e) => setLang(e.target.value as "hinglish" | "hindi" | "english")}>
              <option value="hinglish">Hinglish</option>
              <option value="hindi">Hindi (हिंदी)</option>
              <option value="english">English</option>
            </select>
          </div>
          <div>
            <label className="label">Filter Queue</label>
            <select className="input" value={filter} onChange={(e) => setFilter(e.target.value as "all" | "valid" | "issues")}>
              <option value="all">All COD Orders ({parsed.orders.length})</option>
              <option value="valid">Valid Numbers Only</option>
              <option value="issues">Risky / Issues Only</option>
            </select>
          </div>
          <div>
            <label className="label">Upload CSV/XLSX</label>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              className="input text-xs"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const s = await readSpreadsheetFile(f);
                setRaw(toCsvString(s.sheets[s.sheetNames[0]] || []));
                trackToolCount("cod-confirmation-tool");
              }}
            />
          </div>
        </div>

        <textarea
          rows={4}
          className="input font-mono text-xs"
          placeholder="Order,Name,Phone,Amount,Address,Product,Payment"
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-muted">Prepaid rows skipped: {parsed.prepaidSkipped}</span>
          <button
            type="button"
            disabled={!parsed.orders.length}
            onClick={() =>
              downloadTextFile(
                toCsvString([
                  ["Order", "Name", "Phone", "Amount", "Address", "ReplyStatus", "Flags"],
                  ...parsed.orders.map((o) => [o.order, o.name, o.phone, o.amount, o.address, statuses[o.id] || "Pending", o.issues.join("; ")]),
                ]),
                "cod-confirmation-status.csv",
              )
            }
            className="btn btn-primary text-xs disabled:opacity-50"
          >
            <Download className="h-4 w-4" /> Export COD Status CSV
          </button>
        </div>

        <div className="space-y-2.5">
          {!raw.trim() && (
            <p className="rounded-xl bg-soft p-3 text-xs text-muted">
              Upload a COD order CSV/XLSX or paste rows above to generate WhatsApp confirmation prompts.
            </p>
          )}
          {visibleOrders.map((o) => {
            const st = statuses[o.id] || "Pending";
            const msg = buildMsg(o);
            const waUrl = `https://wa.me/91${o.phone}?text=${encodeURIComponent(msg)}`;
            return (
              <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line p-3.5 text-xs">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 font-extrabold text-brand">
                    <span>{o.order}</span>
                    <span>· {o.name}</span>
                    <span className="font-mono text-slate-600">+91 {o.phone}</span>
                    {o.amount && <span className="chip bg-amber-50 text-amber-800">₹{o.amount}</span>}
                    {o.issues.map((iss) => (
                      <span key={iss} className="chip bg-rose-50 text-rose-700">{iss}</span>
                    ))}
                  </div>
                  <div className="mt-1 truncate text-muted">{o.address}</div>
                  <div className="mt-1.5 rounded-lg bg-soft/75 px-2.5 py-1.5 text-[11px] text-slate-700">{msg}</div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => trackToolCount("cod-confirmation-tool")}
                    className="btn btn-accent py-1.5 text-xs"
                  >
                    WhatsApp Ask <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  {(["Confirmed", "Cancelled"] as const).map((nextSt) => (
                    <button
                      key={nextSt}
                      type="button"
                      onClick={() => setStatuses((s) => ({ ...s, [o.id]: nextSt }))}
                      className={`btn py-1.5 text-xs ${st === nextSt ? (nextSt === "Confirmed" ? "bg-emerald-600 text-white" : "bg-rose-600 text-white") : "btn-ghost"}`}
                    >
                      {nextSt}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 13. EXPORT COST & PRICE CALCULATOR
 * ========================================================================= */
export const ExportCostCalculatorTool: React.FC = () => {
  const [countryCode, setCountryCode] = useState("US");
  const [weightG, setWeightG] = useState(300);
  const [postService, setPostService] = useState<"itps" | "ems">("itps");
  const [costInr, setCostInr] = useState(400);
  const [pkgInr, setPkgInr] = useState(30);
  const [currency, setCurrency] = useState<"USD" | "GBP" | "EUR" | "AED">("USD");
  const rates = { USD: 92.5, GBP: 117.5, EUR: 99.5, AED: 25.2 };
  const [fx, setFx] = useState(92.5);
  const [intlCourierInr, setIntlCourierInr] = useState(679);
  const [dutyPct, setDutyPct] = useState(0);
  const [marketplaceFeePct, setMarketplaceFeePct] = useState(15);
  const [desiredProfitPct, setDesiredProfitPct] = useState(20);

  const computePostRate = (code: string, wt: number, svc: "itps" | "ems") => {
    const t = EXPORT_COUNTRY_TARIFFS.find((x) => x.code === code) || EXPORT_COUNTRY_TARIFFS[0];
    if (svc === "itps") {
      const steps50g = Math.max(0, Math.ceil((Math.max(50, wt) - 50) / 50));
      return Math.round((t.itpsBaseInr + steps50g * t.itpsAdd50gInr) * 1.0);
    }
    const steps500g = Math.max(0, Math.ceil((Math.max(250, wt) - 500) / 500));
    return Math.round((t.emsBaseInr + steps500g * t.emsAdd500gInr) * 1.18);
  };

  const applyTariff = (code: string, wt: number, svc: "itps" | "ems") => {
    const t = EXPORT_COUNTRY_TARIFFS.find((x) => x.code === code) || EXPORT_COUNTRY_TARIFFS[0];
    setCountryCode(t.code);
    setWeightG(wt);
    setPostService(svc);
    setCurrency(t.currency);
    setFx(t.fx);
    setIntlCourierInr(computePostRate(t.code, wt, svc));
  };

  const changeCurr = (c: typeof currency) => {
    setCurrency(c);
    setFx(rates[c]);
  };

  const safeFx = fx > 0 ? fx : 1;
  const baseCost = Math.max(0, costInr) + Math.max(0, pkgInr) + Math.max(0, intlCourierInr);
  const denom = Math.max(0.15, 1 - (Math.max(0, dutyPct) + Math.max(0, marketplaceFeePct) + Math.max(0, desiredProfitPct)) / 100);
  const sellInr = baseCost / denom;
  const sellFx = round2(sellInr / safeFx);
  const netProfitInr = round2((sellInr * Math.max(0, desiredProfitPct)) / 100);
  const roiPct = baseCost > 0 ? round2((netProfitInr / baseCost) * 100) : 0;

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="label">Destination</label>
            <select className="input text-xs" value={countryCode} onChange={(e) => applyTariff(e.target.value, weightG, postService)}>
              {EXPORT_COUNTRY_TARIFFS.map((t) => <option key={t.code} value={t.code}>{t.code} — {t.name.split(" ")[0]}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Weight (g)</label>
            <input type="number" min={50} step={50} className="input text-xs" value={weightG} onChange={(e) => applyTariff(countryCode, Number(e.target.value), postService)} />
          </div>
          <div>
            <label className="label">India Post Plan</label>
            <select className="input text-xs" value={postService} onChange={(e) => applyTariff(countryCode, weightG, e.target.value as "itps" | "ems")}>
              <option value="itps">ITPS Tracked Packet</option>
              <option value="ems">Speed Post EMS</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Target Currency</label>
            <select className="input" value={currency} onChange={(e) => changeCurr(e.target.value as typeof currency)}>
              <option value="USD">USD ($)</option>
              <option value="GBP">GBP (£)</option>
              <option value="EUR">EUR (€)</option>
              <option value="AED">AED</option>
            </select>
          </div>
          <div>
            <label className="label">FX Rate (₹ per 1 {currency})</label>
            <input type="number" step="0.1" className="input" value={fx} onChange={(e) => setFx(Number(e.target.value))} />
          </div>
          <div><label className="label">Product Cost (₹)</label><input type="number" className="input" value={costInr} onChange={(e) => setCostInr(Number(e.target.value))} /></div>
          <div><label className="label">Export Packaging (₹)</label><input type="number" className="input" value={pkgInr} onChange={(e) => setPkgInr(Number(e.target.value))} /></div>
          <div><label className="label">Intl Courier Freight (₹)</label><input type="number" className="input" value={intlCourierInr} onChange={(e) => setIntlCourierInr(Number(e.target.value))} /></div>
          <div><label className="label">Target Net Profit Margin (%)</label><input type="number" className="input" value={desiredProfitPct} onChange={(e) => setDesiredProfitPct(Number(e.target.value))} /></div>
          <div><label className="label">Import Duty / Tax (%)</label><input type="number" className="input" value={dutyPct} onChange={(e) => setDutyPct(Number(e.target.value))} /></div>
          <div><label className="label">Etsy / Amazon Global Fee (%)</label><input type="number" className="input" value={marketplaceFeePct} onChange={(e) => setMarketplaceFeePct(Number(e.target.value))} /></div>
        </div>
      </div>

      <div className="card grid gap-4 p-5 sm:grid-cols-2 lg:col-span-7">
        <div className="rounded-2xl bg-brand p-5 text-white">
          <div className="text-xs font-bold uppercase text-slate-300">Recommended Listing Price (Free Shipping)</div>
          <div className="mt-1 text-4xl font-black text-accent">{currency} {sellFx}</div>
          <div className="mt-1 text-xs text-slate-300">Equivalent INR: ₹{Math.round(sellInr).toLocaleString("en-IN")}</div>
        </div>
        <div className="rounded-2xl bg-soft p-5">
          <div className="text-xs font-bold uppercase text-muted">Break-Even Export Price</div>
          <div className="mt-1 text-3xl font-black text-brand">{currency} {round2(baseCost / Math.max(0.15, 1 - (dutyPct + marketplaceFeePct) / 100) / safeFx)}</div>
          <div className="mt-1 text-xs text-slate-600">Net Outlay per Unit: ₹{baseCost.toLocaleString("en-IN")} ({postService.toUpperCase()} ₹{intlCourierInr})</div>
        </div>
        <div className="rounded-2xl bg-emerald-50 p-5 sm:col-span-2">
          <div className="text-xs font-bold text-emerald-800">Estimated Profit per Export Parcel ({desiredProfitPct}% margin)</div>
          <div className="mt-1 text-2xl font-black text-emerald-900">₹{netProfitInr.toLocaleString("en-IN")} Net Profit ({roiPct}% ROI on spend)</div>
        </div>
      </div>
    </div>
  );
};

// Keep helper exported so Vite tree-shaking avoids unused warning if parseCsvText needed later
export { parseCsvText };
