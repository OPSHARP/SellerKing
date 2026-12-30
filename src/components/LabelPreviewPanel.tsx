import React, { useEffect, useState } from "react";
import { Printer, Download, X, ChevronLeft, ChevronRight, ZoomIn, RotateCw, PauseCircle } from "lucide-react";
import {
  downloadPdfBytes,
  renderPdfPagesPreview,
  type LabelCaptionFields,
  type LabelCropOptions,
  type LabelPageDetail,
  type SupportedLabelMarket,
} from "../engines/pdfEngine";

interface BlueprintProps {
  market: "auto" | SupportedLabelMarket;
  printSize: LabelCropOptions["printSize"];
  skuOverlay: boolean;
  captionInside: boolean;
  captionFields: LabelCaptionFields;
  pageNumbering: boolean;
  pageNumberStart: number;
  topMessage: string;
  topMessageBold: boolean;
  invoiceMode: LabelCropOptions["invoiceMode"];
  reviewRequest: boolean;
  storeQrUrl: string;
}

const SAMPLE_MARKET_META: Record<
  SupportedLabelMarket,
  { name: string; sku: string; size: string; courier: string; awb: string }
> = {
  meesho: { name: "Meesho", sku: "KURTI-BLK", size: "XL", courier: "Valmo", awb: "VL88492011" },
  flipkart: { name: "Flipkart", sku: "SAREE-RED", size: "Free", courier: "E-Kart", awb: "FMPP773129" },
  amazon: { name: "Amazon", sku: "MUG-SET-2", size: "M", courier: "ATS EasyShip", awb: "AMZ992104" },
  snapdeal: { name: "Snapdeal", sku: "TEE-NVY", size: "L", courier: "Blue Dart", awb: "BD4401928" },
  ajio: { name: "AJIO", sku: "JNS-IND-32", size: "32", courier: "Delhivery", awb: "DLV661029" },
};

/**
 * Live interactive paper & label blueprint preview shown BEFORE any PDF is uploaded,
 * mirroring LabelCropPro's right-hand live "Sample label" paper mockup.
 */
export const LabelSampleBlueprintSvg: React.FC<BlueprintProps> = ({
  market,
  printSize,
  skuOverlay,
  captionInside,
  captionFields,
  pageNumbering,
  pageNumberStart,
  topMessage,
  topMessageBold,
  invoiceMode,
  reviewRequest,
  storeQrUrl,
}) => {
  const effectiveMarket: SupportedLabelMarket = market === "auto" ? "meesho" : market;
  const sample = SAMPLE_MARKET_META[effectiveMarket];

  const isGrid = printSize.startsWith("a4_");
  const cols = printSize === "a4_6up_land" ? 3 : 2;
  const rows =
    printSize === "a4_4up" ? 2 : printSize === "a4_8up" ? 4 : printSize === "a4_6up" ? 3 : 2;
  const is4x4 = printSize === "thermal_4x4";
  const is3x5 = printSize === "thermal_3x5";

  const sheetW = isGrid ? 210 : is4x4 ? 170 : is3x5 ? 145 : 170;
  const sheetH = isGrid ? 297 : is4x4 ? 170 : is3x5 ? 242 : 255;

  const captionParts: string[] = [];
  if (captionFields.sku) captionParts.push(`SKU: ${sample.sku}`);
  if (captionFields.size) captionParts.push(sample.size);
  if (captionFields.qty) captionParts.push("QT:1");
  if (captionFields.colour) captionParts.push("Black");
  if (captionFields.time) captionParts.push("10:30 AM");
  const captionStr = captionParts.join(" | ") || `SKU: ${sample.sku}`;

  const renderSingleLabelContent = (x: number, y: number, w: number, h: number, pgNum: number, compact = false) => {
    const pad = compact ? 3 : 6;
    const msgH = topMessage.trim() ? (compact ? 9 : 13) : 0;
    const invH = invoiceMode === "below_label" ? Math.round(h * 0.24) : 0;
    const footerH = !compact && (reviewRequest || storeQrUrl.trim()) ? 24 : 0;
    const capH = skuOverlay && !(captionInside && effectiveMarket === "amazon") ? (compact ? 11 : 17) : 0;
    const boxY = y + pad + msgH;
    const boxH = Math.max(24, h - pad * 2 - msgH - invH - capH - footerH - 2);
    const boxW = w - pad * 2;

    return (
      <g key={`lbl-${pgNum}`}>
        {topMessage.trim() && (
          <text
            x={x + w / 2}
            y={y + pad + (compact ? 6 : 9)}
            textAnchor="middle"
            fontSize={compact ? 5.2 : 7.5}
            fontWeight={topMessageBold ? "700" : "500"}
            fill="#0f172a"
          >
            {topMessage.trim().slice(0, compact ? 22 : 34)}
          </text>
        )}

        {/* Main Label Body */}
        <rect
          x={x + pad}
          y={boxY}
          width={boxW}
          height={boxH}
          rx={compact ? 2 : 3}
          fill="#ffffff"
          stroke="#0f172a"
          strokeWidth={compact ? 0.7 : 1.1}
        />

        {/* Market header strip & Address block */}
        <rect x={x + pad + 4} y={boxY + 4} width={boxW * 0.42} height={compact ? 5 : 8} fill="#0f172a" rx={1} />
        <text x={x + pad + 6} y={boxY + (compact ? 8 : 10)} fontSize={compact ? 4 : 5.8} fontWeight="700" fill="#ffffff">
          {sample.name.toUpperCase()}
        </text>
        <text x={x + pad + boxW - 4} y={boxY + (compact ? 8 : 10)} textAnchor="end" fontSize={compact ? 4 : 5.8} fontWeight="700" fill="#334155">
          {sample.courier}
        </text>

        {/* Simulated Buyer Lines */}
        <rect x={x + pad + 4} y={boxY + (compact ? 12 : 17)} width={boxW * 0.56} height={compact ? 2.5 : 3.5} fill="#cbd5e1" rx={1} />
        <rect x={x + pad + 4} y={boxY + (compact ? 16 : 23)} width={boxW * 0.42} height={compact ? 2.5 : 3.5} fill="#cbd5e1" rx={1} />

        {/* Simulated AWB Barcode Bars */}
        {Array.from({ length: compact ? 14 : 22 }).map((_, bi) => {
          const bx = x + pad + 8 + bi * ((boxW - 16) / (compact ? 14 : 22));
          const bw = bi % 3 === 0 ? (compact ? 1.5 : 2.3) : compact ? 0.8 : 1.2;
          return (
            <rect
              key={bi}
              x={bx}
              y={boxY + boxH * 0.44}
              width={bw}
              height={Math.max(8, boxH * 0.24)}
              fill="#0f172a"
            />
          );
        })}

        {/* Amazon inside blank band caption */}
        {skuOverlay && captionInside && effectiveMarket === "amazon" && (
          <g>
            <rect
              x={x + pad + 4}
              y={boxY + boxH - (compact ? 11 : 17)}
              width={boxW - 8}
              height={compact ? 9 : 13}
              fill="#fff5f0"
              stroke="#0f172a"
              strokeWidth={0.6}
            />
            <text
              x={x + pad + 7}
              y={boxY + boxH - (compact ? 5 : 8.5)}
              fontSize={compact ? 4 : 5.6}
              fontWeight="700"
              fill="#0f172a"
            >
              {captionStr.slice(0, compact ? 20 : 32)}
            </text>
          </g>
        )}

        {/* Kept invoice under label */}
        {invH > 0 && (
          <g>
            <rect
              x={x + pad}
              y={boxY + boxH + 2}
              width={boxW}
              height={invH - 2}
              fill="#f8fafc"
              stroke="#94a3b8"
              strokeDasharray="2 1.5"
              strokeWidth={0.6}
            />
            <text x={x + pad + boxW / 2} y={boxY + boxH + invH * 0.62} textAnchor="middle" fontSize={compact ? 4 : 5.5} fontWeight="700" fill="#475569">
              TAX INVOICE / TOTAL
            </text>
          </g>
        )}

        {/* Under-label bold SKU caption box */}
        {capH > 0 && (
          <g>
            <rect
              x={x + pad}
              y={boxY + boxH + invH + 2}
              width={boxW}
              height={capH - 2}
              fill="#fff5f0"
              stroke="#0f172a"
              strokeWidth={0.7}
            />
            <text
              x={x + pad + 3}
              y={boxY + boxH + invH + capH * 0.68}
              fontSize={compact ? 4 : 5.8}
              fontWeight="800"
              fill="#0f172a"
            >
              {captionStr.slice(0, compact ? 22 : 34)}
            </text>
          </g>
        )}

        {/* Optional footer & QR */}
        {footerH > 0 && (
          <g>
            {reviewRequest && (
              <text x={x + pad + 2} y={y + h - pad - 4} fontSize={5.4} fill="#334155">
                Loved your order? Leave a 5* review!
              </text>
            )}
            {storeQrUrl.trim() && (
              <g>
                <rect x={x + w - pad - 19} y={y + h - pad - 19} width={18} height={18} fill="#ffffff" stroke="#0f172a" strokeWidth={0.8} />
                <rect x={x + w - pad - 16} y={y + h - pad - 16} width={5} height={5} fill="#0f172a" />
                <rect x={x + w - pad - 9} y={y + h - pad - 16} width={5} height={5} fill="#0f172a" />
                <rect x={x + w - pad - 16} y={y + h - pad - 9} width={5} height={5} fill="#0f172a" />
                <rect x={x + w - pad - 9} y={y + h - pad - 9} width={3} height={3} fill="#0f172a" />
              </g>
            )}
          </g>
        )}

        {/* Page Number Pill */}
        {pageNumbering && (
          <g>
            <circle cx={x + w - pad - 7} cy={y + pad + 7} r={compact ? 5.5 : 8} fill="#0f172a" />
            <text
              x={x + w - pad - 7}
              y={y + pad + (compact ? 8.8 : 9.8)}
              textAnchor="middle"
              fontSize={compact ? 5 : 7}
              fontWeight="800"
              fill="#ffffff"
            >
              {pgNum}
            </text>
          </g>
        )}
      </g>
    );
  };

  const sizeBadge =
    printSize === "thermal_4x6"
      ? "4×6 in Thermal Roll"
      : printSize === "thermal_4x4"
        ? "4×4 in Square Thermal"
        : printSize === "thermal_3x5"
          ? "3×5 in Compact Roll"
          : printSize === "exact_crop"
            ? "1:1 Exact Crop Size"
            : `A4 Sheet (${cols * rows} per page)`;

  return (
    <div data-testid="label-blueprint-preview" className="mt-4 rounded-2xl border border-line bg-soft/60 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div>
          <span className="font-extrabold uppercase tracking-wide text-brand">
            Live Pre-Print Paper Preview
          </span>
          <span className="ml-2 rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700 ring-1 ring-line">
            {market === "auto" ? "Auto Detect (Sample: Meesho)" : `${sample.name} Mode`} · {sizeBadge}
          </span>
        </div>
        <span className="text-[11px] font-semibold text-muted">
          Drop PDF(s) to replace with real labels
        </span>
      </div>

      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <div className="flex justify-center rounded-xl border border-line bg-white p-3 shadow-xs">
          <svg
            viewBox={`0 0 ${sheetW} ${sheetH}`}
            className="max-h-64 w-auto"
            role="img"
            aria-label={`Before-print sample preview on ${sizeBadge}`}
          >
            <rect x={0} y={0} width={sheetW} height={sheetH} rx={4} fill="#ffffff" stroke="#cbd5e1" strokeWidth={1.5} />
            {isGrid ? (
              <>
                {Array.from({ length: cols * rows }).map((_, idx) => {
                  const cw = (sheetW - 16) / cols;
                  const ch = (sheetH - 16) / rows;
                  const cx = 8 + (idx % cols) * cw;
                  const cy = 8 + Math.floor(idx / cols) * ch;
                  return renderSingleLabelContent(cx, cy, cw, ch, pageNumberStart + idx, true);
                })}
                {Array.from({ length: cols - 1 }).map((_, c) => {
                  const gx = 8 + ((c + 1) * (sheetW - 16)) / cols;
                  return <line key={`vg-${c}`} x1={gx} y1={6} x2={gx} y2={sheetH - 6} stroke="#94a3b8" strokeDasharray="3 2" strokeWidth={0.8} />;
                })}
                {Array.from({ length: rows - 1 }).map((_, r) => {
                  const gy = 8 + ((r + 1) * (sheetH - 16)) / rows;
                  return <line key={`hg-${r}`} x1={6} y1={gy} x2={sheetW - 6} y2={gy} stroke="#94a3b8" strokeDasharray="3 2" strokeWidth={0.8} />;
                })}
              </>
            ) : (
              renderSingleLabelContent(0, 0, sheetW, sheetH, pageNumberStart, false)
            )}
          </svg>
        </div>

        <div className="flex-1 space-y-2 text-xs text-slate-700">
          <div className="font-bold text-brand">Active Settings Previewed Here:</div>
          <ul className="space-y-1 text-[11px] text-muted">
            <li>• Paper Layout: <strong className="text-slate-800">{sizeBadge}</strong></li>
            <li>• SKU Table: <strong className="text-slate-800">{skuOverlay ? (captionInside && effectiveMarket === "amazon" ? "Inside Label Blank Band" : "Under Label") : "Hidden"}</strong></li>
            <li>• Tax Invoice: <strong className="text-slate-800">{invoiceMode === "none" ? "Trimmed Out" : invoiceMode.replace(/_/g, " ")}</strong></li>
            <li>• Page Numbers: <strong className="text-slate-800">{pageNumbering ? `On (#${pageNumberStart}+)` : "Off"}</strong></li>
          </ul>
          <p className="rounded-xl border border-dashed border-line bg-white p-3 text-[11px] text-slate-600">
            Jaise <strong>labelcroppro.in</strong> mein hota hai — PDF upload karte hi yahi layout asli labels ke saath <strong>Preview &amp; Print</strong> ke liye ready ho jayega.
          </p>
        </div>
      </div>
    </div>
  );
};

interface PrintPreviewModalProps {
  open: boolean;
  onClose: () => void;
  pdfBytes: Uint8Array;
  fileName: string;
  title: string;
  pageDetails?: LabelPageDetail[];
  onRotatePage?: (pageId: string) => void;
  onHoldPage?: (pageId: string) => void;
  initialFocusPage?: number;
}

/**
 * Full Before-Print Multi-Page Preview & Print Modal:
 * Displays crisp high-resolution rendered pages for visual inspection BEFORE printing or saving,
 * with keyboard navigation (Prev/Next/Esc) and direct Print / Download actions.
 */
export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({
  open,
  onClose,
  pdfBytes,
  fileName,
  title,
  pageDetails = [],
  onRotatePage,
  onHoldPage,
  initialFocusPage,
}) => {
  const [pages, setPages] = useState<Array<{ pageNumber: number; dataUrl: string }>>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<"all" | "single">(initialFocusPage ? "single" : "all");
  const [activePage, setActivePage] = useState(initialFocusPage || 1);
  const [printNotice, setPrintNotice] = useState("");

  useEffect(() => {
    if (!open) return;
    setViewMode(initialFocusPage ? "single" : "all");
    setActivePage(initialFocusPage || 1);
  }, [open, initialFocusPage]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setPrintNotice("");

    (async () => {
      try {
        const probe = await renderPdfPagesPreview(pdfBytes, [1], 1.5);
        if (cancelled) return;
        const count = probe.totalPages;
        setTotalPages(count);
        const batchNums = Array.from({ length: Math.min(count, 40) }, (_, i) => i + 1);
        const rendered = count <= 1 ? probe : await renderPdfPagesPreview(pdfBytes, batchNums, 1.55);
        if (!cancelled) setPages(rendered.pages);
      } catch {
        if (!cancelled) {
          setTotalPages(0);
          setPages([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, pdfBytes]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (viewMode === "single" && e.key === "ArrowLeft") setActivePage((p) => Math.max(1, p - 1));
      if (viewMode === "single" && e.key === "ArrowRight") setActivePage((p) => Math.min(totalPages || 1, p + 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, viewMode, totalPages, onClose]);

  if (!open) return null;

  const triggerSystemPrint = () => {
    const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, "_blank");
    if (win) {
      setPrintNotice("Opened print-ready PDF in a new tab — press Ctrl+P (or Share → Print) if dialog didn't auto-open.");
      setTimeout(() => {
        try {
          win.focus();
          win.print();
        } catch {}
      }, 650);
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      return;
    }

    URL.revokeObjectURL(url);
    if (!pages.length) {
      downloadPdfBytes(pdfBytes, fileName);
      setPrintNotice("Browser blocked popup tab — downloaded PDF so you can print directly.");
      return;
    }

    // In-page clean print container fallback when popups are blocked
    const existing = document.getElementById("sk-print-root");
    if (existing) existing.remove();
    const container = document.createElement("div");
    container.id = "sk-print-root";
    container.style.display = "none";
    for (const pg of pages) {
      const sheet = document.createElement("div");
      sheet.className = "sk-print-sheet";
      const img = document.createElement("img");
      img.src = pg.dataUrl;
      img.style.maxWidth = "100%";
      img.style.height = "auto";
      sheet.appendChild(img);
      container.appendChild(sheet);
    }
    document.body.appendChild(container);
    document.body.classList.add("sk-printing-labels");

    const cleanup = () => {
      document.body.classList.remove("sk-printing-labels");
      container.remove();
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
    setTimeout(cleanup, 2000);
  };

  const singlePg = pages.find((p) => p.pageNumber === activePage) || pages[0];
  const singleInfo = singlePg ? pageDetails[singlePg.pageNumber - 1] : undefined;

  return (
    <div
      data-testid="print-preview-modal"
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/80 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-soft/60 px-4 py-3">
          <div>
            <h3 className="text-sm font-black text-brand">{title} ({totalPages || pages.length} pages)</h3>
            <p className="text-[11px] text-muted">Inspect every cropped label below before sending to thermal or A4 printer.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-line bg-white p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setViewMode("all")}
                className={`rounded-lg px-2.5 py-1 ${viewMode === "all" ? "bg-brand text-white" : "text-slate-700"}`}
              >
                All Pages Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode("single")}
                className={`rounded-lg px-2.5 py-1 ${viewMode === "single" ? "bg-brand text-white" : "text-slate-700"}`}
              >
                Single Page Zoom
              </button>
            </div>
            <button type="button" onClick={triggerSystemPrint} className="btn btn-accent py-1.5 text-xs">
              <Printer className="h-3.5 w-3.5" /> Print Labels (Ctrl+P)
            </button>
            <button type="button" onClick={() => downloadPdfBytes(pdfBytes, fileName)} className="btn btn-primary py-1.5 text-xs">
              <Download className="h-3.5 w-3.5" /> Download PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close print preview"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-brand"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {printNotice && (
          <div className="border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-900">
            {printNotice}
          </div>
        )}

        <div className="flex-1 overflow-y-auto bg-slate-100 p-4">
          {loading ? (
            <div className="py-16 text-center text-sm font-bold text-muted">
              Rendering high-resolution print sheets...
            </div>
          ) : pages.length === 0 ? (
            <div className="py-16 text-center text-sm text-muted">
              Preview unavailable — click Download PDF to open in your device viewer.
            </div>
          ) : viewMode === "single" && singlePg ? (
            <div className="mx-auto flex max-w-2xl flex-col items-center space-y-3">
              <div className="flex w-full items-center justify-between gap-2 text-xs font-bold">
                <button
                  type="button"
                  disabled={activePage <= 1}
                  onClick={() => setActivePage((p) => Math.max(1, p - 1))}
                  className="btn btn-ghost py-1.5 text-xs disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" /> Prev Page
                </button>
                <span className="rounded-full bg-white px-3 py-1 text-brand shadow-2xs">
                  Page {singlePg.pageNumber} of {totalPages || pages.length}
                  {singleInfo ? ` · ${singleInfo.courier} · ${singleInfo.sku}` : ""}
                </span>
                <button
                  type="button"
                  disabled={activePage >= (totalPages || pages.length)}
                  onClick={() => setActivePage((p) => Math.min(totalPages || pages.length, p + 1))}
                  className="btn btn-ghost py-1.5 text-xs disabled:opacity-40"
                >
                  Next Page <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <img
                src={singlePg.dataUrl}
                alt={`Before-print preview page ${singlePg.pageNumber}`}
                className="max-h-[68vh] w-auto rounded-xl border border-slate-300 bg-white p-1.5 shadow-lg"
              />
              {singleInfo && (onRotatePage || onHoldPage) && (
                <div className="flex gap-2">
                  {onRotatePage && (
                    <button type="button" onClick={() => onRotatePage(singleInfo.pageId)} className="btn btn-ghost py-1.5 text-xs">
                      <RotateCw className="h-3.5 w-3.5" /> Rotate 90°
                    </button>
                  )}
                  {onHoldPage && (
                    <button type="button" onClick={() => onHoldPage(singleInfo.pageId)} className="btn btn-ghost py-1.5 text-xs text-rose-700">
                      <PauseCircle className="h-3.5 w-3.5" /> Hold / Exclude Page
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pages.map((pg) => {
                const info = pageDetails[pg.pageNumber - 1];
                return (
                  <div
                    key={pg.pageNumber}
                    className="flex flex-col rounded-2xl border border-slate-300 bg-white p-2.5 shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActivePage(pg.pageNumber);
                        setViewMode("single");
                      }}
                      className="group relative flex justify-center overflow-hidden rounded-xl bg-slate-50 p-1"
                    >
                      <img
                        src={pg.dataUrl}
                        alt={`Print sheet preview ${pg.pageNumber}`}
                        className="max-h-72 w-auto object-contain"
                      />
                      <span className="absolute right-2 top-2 rounded-full bg-brand/80 p-1.5 text-white opacity-0 transition group-hover:opacity-100">
                        <ZoomIn className="h-3.5 w-3.5" />
                      </span>
                    </button>
                    <div className="mt-2 flex items-center justify-between text-[11px] font-bold">
                      <span className="text-brand">Sheet {pg.pageNumber}</span>
                      {info && <span className="truncate text-muted">{info.courier} · {info.sku}</span>}
                    </div>
                  </div>
                );
              })}
              {totalPages > 40 && (
                <div className="col-span-full rounded-xl bg-white p-3 text-center text-xs font-semibold text-muted">
                  Showing first 40 pages in modal grid; all {totalPages} pages print and download cleanly.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
