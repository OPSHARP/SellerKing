import React, { useMemo, useRef, useState } from "react";
import { Download, RotateCw, Trash2, Sparkles, Undo2, Plus, Stamp } from "lucide-react";
import { renderRubberStampPng } from "../engines/canvasGraphics";
import { downloadBlob, downloadTextFile, downloadWordHtml, escapeHtml, exportSheetsToXlsx, readSpreadsheetFile, toCsvString } from "../engines/csvXlsx";
import {
  createAnnotatedPdf,
  downloadPdfBytes,
  extractPdfPages,
  imagesToPdfBytes,
  renderPdfPageToDataUrl,
  toWinAnsiSafe,
} from "../engines/pdfEngine";
import { loadSellerProfile, saveSellerProfile } from "../engines/sellerProfile";
import { SAMPLE_RECON_ROWS, generateSampleLabelPdfFile, generateSampleProductImageFile } from "../engines/samples";
import { SampleDataBanner, trackToolCount } from "../components/ToolShell";
import { isStaticOnlyHost, safeJsonResponse } from "../services/runtime";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

/* =========================================================================
 * 47. PDF EDITOR & SIGNER
 * ========================================================================= */
export const PdfEditorTool: React.FC = () => {
  const vault = useMemo(() => loadSellerProfile(), []);
  const [baseBytes, setBaseBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [activePage, setActivePage] = useState(1);
  const [previewUrl, setPreviewUrl] = useState("");
  const [annText, setAnnText] = useState("VERIFIED BY SELLERKING");
  const [xPct, setXPct] = useState(12);
  const [yPct, setYPct] = useState(15);
  const [annotations, setAnnotations] = useState<Parameters<typeof createAnnotatedPdf>[1]>([]);
  const [rotations, setRotations] = useState<Record<number, number>>({});
  const [deletedPages, setDeletedPages] = useState<Set<number>>(new Set());
  const [extraPdfs, setExtraPdfs] = useState<Uint8Array[]>([]);
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const loadBytes = async (bytes: Uint8Array) => {
    setBaseBytes(bytes);
    const pages = await extractPdfPages(bytes);
    setPageCount(pages.length);
    setActivePage(1);
    setAnnotations([]);
    setRotations({});
    setDeletedPages(new Set());
    setPreviewUrl(await renderPdfPageToDataUrl(bytes, 1));
  };

  const selectPage = async (p: number) => {
    if (!baseBytes) return;
    setActivePage(p);
    setPreviewUrl(await renderPdfPageToDataUrl(baseBytes, p));
  };

  const addSignature = () => {
    const c = sigCanvasRef.current;
    if (!c) return;
    setAnnotations((a) => [...a, { page: activePage, kind: "image", xPct, yPct, imageDataUrl: c.toDataURL("image/png") }]);
  };

  const saveEditedPdf = async () => {
    if (!baseBytes) return;
    const out = await createAnnotatedPdf(baseBytes, annotations, rotations, deletedPages, extraPdfs);
    downloadPdfBytes(out, "edited-signed-document.pdf");
    trackToolCount("pdf-editor");
  };

  return (
    <div className="space-y-4">
      <SampleDataBanner
        label="Load a 3-page sample marketplace PDF to test signing, text, redaction & page deletion."
        onLoadSample={async () => {
          const f = await generateSampleLabelPdfFile();
          await loadBytes(new Uint8Array(await f.arrayBuffer()));
        }}
      />
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="card space-y-4 p-5 lg:col-span-5">
          <div>
            <label className="label">1. Open Main PDF (100% Browser-Local)</label>
            <input
              type="file"
              accept="application/pdf"
              className="input text-xs"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) await loadBytes(new Uint8Array(await f.arrayBuffer()));
              }}
            />
          </div>

          {baseBytes && (
            <>
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold">Page:</span>
                  {Array.from({ length: pageCount }, (_, i) => i + 1).map((p) => (
                    <button key={p} type="button" onClick={() => selectPage(p)} className={`btn px-2.5 py-1 text-xs ${activePage === p ? "btn-primary" : "btn-ghost"}`}>
                      {p}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1">
                  <button type="button" onClick={() => setRotations((r) => ({ ...r, [activePage]: ((r[activePage] || 0) + 90) % 360 }))} className="btn btn-ghost px-2 py-1 text-xs" title="Rotate 90°">
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => setDeletedPages((s) => new Set(s).add(activePage))} className="btn btn-ghost px-2 py-1 text-xs text-rose-600" title="Delete page">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div><label className="label">X Position (%)</label><input type="number" className="input" value={xPct} onChange={(e) => setXPct(Number(e.target.value))} /></div>
                <div><label className="label">Y Position (%)</label><input type="number" className="input" value={yPct} onChange={(e) => setYPct(Number(e.target.value))} /></div>
              </div>

              <div>
                <label className="label">Annotation Text</label>
                <div className="flex gap-2">
                  <input className="input text-xs" value={annText} onChange={(e) => setAnnText(e.target.value)} />
                  <button type="button" onClick={() => setAnnotations((a) => [...a, { page: activePage, kind: "text", xPct, yPct, text: annText }])} className="btn btn-primary text-xs">
                    +Text
                  </button>
                </div>
              </div>

              <div className="flex gap-2">
                <button type="button" onClick={() => setAnnotations((a) => [...a, { page: activePage, kind: "highlight", xPct, yPct, wPct: 35, hPct: 4 }])} className="btn btn-ghost flex-1 text-xs">
                  +Highlight Box
                </button>
                <button type="button" onClick={() => setAnnotations((a) => [...a, { page: activePage, kind: "redact", xPct, yPct, wPct: 35, hPct: 4 }])} className="btn btn-ghost flex-1 text-xs">
                  +Black Redact
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!annotations.length}
                  onClick={() => setAnnotations((a) => a.slice(0, -1))}
                  className="btn btn-ghost flex-1 text-xs"
                >
                  <Undo2 className="h-3.5 w-3.5" /> Undo Edit
                </button>
                {vault.stampDataUrl && (
                  <button
                    type="button"
                    onClick={() => setAnnotations((a) => [...a, { page: activePage, kind: "image", xPct, yPct, imageDataUrl: vault.stampDataUrl }])}
                    className="btn btn-ghost flex-1 text-xs"
                  >
                    <Stamp className="h-3.5 w-3.5" /> Place Vault Stamp
                  </button>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between"><label className="label mb-0">Draw Signature</label><button type="button" onClick={() => sigCanvasRef.current?.getContext("2d")?.clearRect(0, 0, 300, 90)} className="text-[11px] font-bold text-rose-600">Clear</button></div>
                <canvas
                  ref={sigCanvasRef}
                  width={300}
                  height={90}
                  className="mt-1 w-full cursor-crosshair rounded-xl border border-line bg-white"
                  onMouseDown={(e) => {
                    drawingRef.current = true;
                    const ctx = sigCanvasRef.current?.getContext("2d");
                    const rect = e.currentTarget.getBoundingClientRect();
                    ctx?.beginPath();
                    ctx?.moveTo(((e.clientX - rect.left) / rect.width) * 300, ((e.clientY - rect.top) / rect.height) * 90);
                  }}
                  onMouseMove={(e) => {
                    if (!drawingRef.current) return;
                    const ctx = sigCanvasRef.current?.getContext("2d");
                    const rect = e.currentTarget.getBoundingClientRect();
                    if (ctx) {
                      ctx.lineWidth = 2.5;
                      ctx.strokeStyle = "#0f172a";
                      ctx.lineTo(((e.clientX - rect.left) / rect.width) * 300, ((e.clientY - rect.top) / rect.height) * 90);
                      ctx.stroke();
                    }
                  }}
                  onMouseUp={() => { drawingRef.current = false; }}
                />
                <button type="button" onClick={addSignature} className="btn btn-ghost mt-2 w-full text-xs">Place Signature on Page {activePage}</button>
              </div>

              <div>
                <label className="label">Merge Additional PDF(s) at End</label>
                <input
                  type="file"
                  accept="application/pdf"
                  multiple
                  className="input text-xs"
                  onChange={async (e) => {
                    const list = Array.from(e.target.files || []);
                    const arr = await Promise.all(list.map(async (f) => new Uint8Array(await f.arrayBuffer())));
                    setExtraPdfs(arr);
                  }}
                />
              </div>

              <button type="button" onClick={saveEditedPdf} className="btn btn-accent w-full">
                <Download className="h-4 w-4" /> Save &amp; Download Edited PDF ({annotations.length} edits)
              </button>
            </>
          )}
        </div>

        <div className="card flex flex-col items-center justify-center bg-soft p-5 lg:col-span-7">
          {previewUrl ? (
            <img src={previewUrl} alt={`PDF page ${activePage}`} className="max-h-[540px] rounded-xl border border-line bg-white shadow-sm" />
          ) : (
            <div className="text-sm text-muted">Upload a PDF or click Load Sample PDF above to inspect &amp; sign pages.</div>
          )}
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 48. IMAGE TO PDF & NOTES SCANNER
 * ========================================================================= */
export const ImageToPdfTool: React.FC = () => {
  const [files, setFiles] = useState<File[]>([]);
  const [pageSize, setPageSize] = useState<"a4" | "letter" | "fit">("a4");
  const [grayscale, setGrayscale] = useState(true);
  const [ocrText, setOcrText] = useState("");
  const [busy, setBusy] = useState(false);

  const exportPdf = async () => {
    if (!files.length) return;
    setBusy(true);
    try {
      const bytes = await imagesToPdfBytes(files, { pageSize, marginPt: 20, grayscale });
      downloadPdfBytes(bytes, "scanned-images.pdf");
      trackToolCount("image-to-pdf");
    } finally {
      setBusy(false);
    }
  };

  const runAiOcr = async () => {
    if (!files.length) return;
    if (isStaticOnlyHost()) {
      setOcrText("AI OCR requires a PHP/Node SellerKing server with GEMINI_API_KEY configured. High-contrast Image-to-PDF conversion works 100% locally above!");
      return;
    }
    setBusy(true);
    try {
      const reader = new FileReader();
      const base64 = await new Promise<string>((res) => {
        reader.onload = () => res(String(reader.result || ""));
        reader.readAsDataURL(files[0]);
      });
      const resp = await fetch("/api/ai/ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64, mimeType: files[0].type || "image/png", task: "notes" }),
      });
      const data = await safeJsonResponse<{ aiAvailable?: boolean; data?: unknown; message?: string }>(resp);
      setOcrText(data ? (data.aiAvailable ? JSON.stringify(data.data, null, 2) : data.message || "OCR completed.") : "OCR endpoint unavailable; use Image-to-PDF local conversion above.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <SampleDataBanner label="Load a sample photo to test high-contrast scan PDF conversion." onLoadSample={async () => setFiles([await generateSampleProductImageFile()])} />
      <div className="card space-y-4 p-5">
        <div className="grid gap-3 md:grid-cols-3">
          <div><label className="label">Upload Photos (up to 30 PNG/JPG)</label><input type="file" accept="image/*" multiple className="input text-xs" onChange={(e) => setFiles(Array.from(e.target.files || []))} /></div>
          <div>
            <label className="label">PDF Page Size</label>
            <select className="input" value={pageSize} onChange={(e) => setPageSize(e.target.value as typeof pageSize)}>
              <option value="a4">A4 Document</option>
              <option value="letter">US Letter</option>
              <option value="fit">Fit Image Bounds</option>
            </select>
          </div>
          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={grayscale} onChange={(e) => setGrayscale(e.target.checked)} /> CamScanner Grayscale Contrast</label>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={exportPdf} disabled={!files.length || busy} className="btn btn-accent">
            <Download className="h-4 w-4" /> Convert {files.length} Image(s) to PDF
          </button>
          <button type="button" onClick={runAiOcr} disabled={!files.length || busy} className="btn btn-ghost">
            <Sparkles className="h-4 w-4" /> Extract Notes Text (OCR)
          </button>
        </div>
        {ocrText && <textarea rows={4} readOnly className="input font-mono text-xs" value={ocrText} />}
      </div>
    </div>
  );
};

/* =========================================================================
 * 49. PDF TO EXCEL CONVERTER
 * ========================================================================= */
export const PdfToExcelConverterTool: React.FC = () => {
  const [table, setTable] = useState<string[][]>([]);

  const parsePdf = async (f: File) => {
    const pages = await extractPdfPages(new Uint8Array(await f.arrayBuffer()));
    const rows: string[][] = [["Page", "Market", "Courier", "AWB", "Order ID", "SKU", "Raw Line"]];
    pages.forEach((p) => {
      p.lines.forEach((ln) => {
        rows.push([String(p.pageNumber), p.detectedMarket, p.courier, p.awb, p.orderId, p.sku, ln.text]);
      });
    });
    setTable(rows);
    trackToolCount("pdf-to-excel-converter");
  };

  return (
    <div className="space-y-4">
      <SampleDataBanner label="Load sample marketplace label PDF to extract rows into Excel." onLoadSample={async () => parsePdf(await generateSampleLabelPdfFile())} />
      <div className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <input type="file" accept="application/pdf" className="input max-w-md text-xs" onChange={(e) => e.target.files?.[0] && parsePdf(e.target.files[0])} />
          {table.length > 1 && (
            <button type="button" onClick={() => exportSheetsToXlsx({ Extracted: table }, "pdf-extracted-table.xlsx")} className="btn btn-accent text-xs">
              <Download className="h-4 w-4" /> Download Extracted .xlsx ({table.length - 1} rows)
            </button>
          )}
        </div>
        {table.length > 1 && (
          <div className="max-h-96 overflow-auto rounded-xl border border-line">
            <table className="w-full text-left text-xs">
              <thead className="bg-soft font-bold">
                <tr>{table[0].map((h, i) => <th key={i} className="p-2">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {table.slice(1).map((r, rIdx) => (
                  <tr key={rIdx}>
                    {r.map((cell, cIdx) => (
                      <td key={cIdx} className="p-1.5">
                        <input
                          className="w-full rounded border border-transparent px-1 py-0.5 focus:border-accent focus:outline-none"
                          value={cell}
                          onChange={(e) =>
                            setTable((prev) => prev.map((row, j) => (j === rIdx + 1 ? row.map((v, k) => (k === cIdx ? e.target.value : v)) : row)))
                          }
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
 * 51. LETTERPAD MAKER
 * ========================================================================= */
export const LetterpadMakerTool: React.FC = () => {
  const vault = useMemo(() => loadSellerProfile(), []);
  const [company, setCompany] = useState(() => vault.companyName.toUpperCase());
  const [gstin, setGstin] = useState(() => `GSTIN: ${vault.gstin}`);
  const [contact, setContact] = useState(() => `${vault.address} | +91-${vault.phone} | ${vault.email}`);
  const [color, setColor] = useState("#0f172a");
  const [bodyText, setBodyText] = useState("Ref: SK/2026/01\nDate: Today\n\nTo Whom It May Concern,\n\nPlease find our official business correspondence below...");

  const exportPdf = async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595, 842]);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const reg = await doc.embedFont(StandardFonts.Helvetica);
    page.drawRectangle({ x: 0, y: 745, width: 595, height: 97, color: rgb(0.06, 0.09, 0.16) });
    if (vault.logoDataUrl && vault.logoDataUrl.startsWith("data:image/png")) {
      try {
        const b64 = Uint8Array.from(atob(vault.logoDataUrl.split(",")[1]), (c) => c.charCodeAt(0));
        const lImg = await doc.embedPng(b64);
        page.drawImage(lImg, { x: 500, y: 760, width: 58, height: 58 });
      } catch {}
    }
    page.drawText(toWinAnsiSafe(company), { x: 40, y: 795, size: 17, font: bold, color: rgb(1, 1, 1) });
    page.drawText(toWinAnsiSafe(`${gstin}  |  ${contact}`), { x: 40, y: 765, size: 9, font: reg, color: rgb(0.9, 0.9, 0.9) });
    let y = 700;
    bodyText.split("\n").forEach((ln) => {
      page.drawText(toWinAnsiSafe(ln).slice(0, 88), { x: 45, y, size: 11, font: reg });
      y -= 18;
    });
    if (vault.stampDataUrl && vault.stampDataUrl.startsWith("data:image/png")) {
      try {
        const sb = Uint8Array.from(atob(vault.stampDataUrl.split(",")[1]), (c) => c.charCodeAt(0));
        const sImg = await doc.embedPng(sb);
        page.drawImage(sImg, { x: 430, y: 85, width: 105, height: 105 });
      } catch {}
    }
    page.drawLine({ start: { x: 40, y: 60 }, end: { x: 555, y: 60 }, thickness: 1, color: rgb(0.8, 0.8, 0.8) });
    page.drawText(toWinAnsiSafe(contact), { x: 40, y: 40, size: 8, font: reg, color: rgb(0.4, 0.45, 0.5) });
    downloadPdfBytes(await doc.save(), "company-letterhead.pdf");
    trackToolCount("letterpad-maker");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <div><label className="label">Firm / Company Name</label><input className="input" value={company} onChange={(e) => setCompany(e.target.value)} /></div>
        <div><label className="label">GSTIN / Reg No.</label><input className="input" value={gstin} onChange={(e) => setGstin(e.target.value)} /></div>
        <div><label className="label">Address &amp; Contact Footer</label><input className="input" value={contact} onChange={(e) => setContact(e.target.value)} /></div>
        <div><label className="label">Accent Color</label><input type="color" className="h-10 w-full cursor-pointer rounded-xl border border-line" value={color} onChange={(e) => setColor(e.target.value)} /></div>
        <div><label className="label">Sample Letter Body</label><textarea rows={5} className="input text-xs" value={bodyText} onChange={(e) => setBodyText(e.target.value)} /></div>
        <div className="flex gap-2">
          <button type="button" onClick={exportPdf} className="btn btn-accent flex-1 text-xs"><Download className="h-4 w-4" /> A4 PDF</button>
          <button
            type="button"
            onClick={() => downloadWordHtml(`<h1>${escapeHtml(company)}</h1><p><em>${escapeHtml(gstin)} | ${escapeHtml(contact)}</em></p><hr/><pre style="font-family:sans-serif">${escapeHtml(bodyText)}</pre>`, "letterpad.doc", company)}
            className="btn btn-primary flex-1 text-xs"
          >
            <Download className="h-4 w-4" /> Word (.doc)
          </button>
        </div>
      </div>

      <div className="card p-5 lg:col-span-7">
        <div className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
          <div className="p-5 text-white" style={{ backgroundColor: color }}>
            <div className="text-lg font-black">{company}</div>
            <div className="mt-1 text-xs opacity-85">{gstin}</div>
          </div>
          <div className="min-h-[260px] whitespace-pre-wrap p-6 text-xs leading-relaxed text-slate-700">{bodyText}</div>
          <div className="border-t border-line bg-soft px-6 py-3 text-[11px] text-muted">{contact}</div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 52. BUSINESS RUBBER STAMP MAKER
 * ========================================================================= */
export const BusinessStampMakerTool: React.FC = () => {
  const vault = useMemo(() => loadSellerProfile(), []);
  const [orgName, setOrgName] = useState(() => vault.companyName.toUpperCase());
  const [subText, setSubText] = useState(() => `GSTIN: ${vault.gstin}`);
  const [centerText, setCenterText] = useState("AUTHORIZED SIGNATORY");
  const [shape, setShape] = useState<"round" | "rect">("round");
  const [inkColor, setInkColor] = useState("#1d4ed8");
  const [stamp, setStamp] = useState<{ svg: string; dataUrl: string; blob: Blob } | null>(null);
  const [savedVaultNote, setSavedVaultNote] = useState("");

  const generate = async () => {
    const res = await renderRubberStampPng({ orgName, subText, centerText, shape, inkColor });
    setStamp(res);
    trackToolCount("business-stamp-maker");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <div><label className="label">Organization Name</label><input className="input" value={orgName} onChange={(e) => setOrgName(e.target.value)} /></div>
        <div><label className="label">Center Designation / Word</label><input className="input" value={centerText} onChange={(e) => setCenterText(e.target.value)} /></div>
        <div><label className="label">Bottom City / Subtext</label><input className="input" value={subText} onChange={(e) => setSubText(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Stamp Shape</label>
            <select className="input" value={shape} onChange={(e) => setShape(e.target.value as "round" | "rect")}>
              <option value="round">Round Company Seal</option>
              <option value="rect">Rectangle Address/Sign</option>
            </select>
          </div>
          <div>
            <label className="label">Ink Color</label>
            <select className="input" value={inkColor} onChange={(e) => setInkColor(e.target.value)}>
              <option value="#1d4ed8">Classic Royal Blue</option>
              <option value="#0f172a">Jet Black</option>
              <option value="#b91c1c">Stamp Pad Red</option>
            </select>
          </div>
        </div>
        <button type="button" onClick={generate} className="btn btn-accent w-full">Render Digital Rubber Stamp</button>
      </div>

      <div className="card flex flex-col items-center justify-center space-y-4 p-6 lg:col-span-7">
        {stamp ? (
          <>
            <img src={stamp.dataUrl} alt="Rubber stamp preview" className="max-h-64 rounded-xl border border-dashed border-line p-4" />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => downloadBlob(stamp.blob, "business-stamp.png")} className="btn btn-primary text-xs"><Download className="h-4 w-4" /> Transparent PNG</button>
              <button
                type="button"
                onClick={() => {
                  saveSellerProfile({ stampDataUrl: stamp.dataUrl });
                  setSavedVaultNote("Saved to Business Vault! Auto-stamped on future Invoices, Letterpads & PDFs.");
                }}
                className="btn btn-accent text-xs"
              >
                <Stamp className="h-4 w-4" /> Save Stamp to Vault
              </button>
              <button
                type="button"
                onClick={async () => {
                  const pdf = await PDFDocument.create();
                  const p = pdf.addPage([140, 140]);
                  const img = await pdf.embedPng(new Uint8Array(await stamp.blob.arrayBuffer()));
                  p.drawImage(img, { x: 10, y: 10, width: 120, height: shape === "round" ? 120 : 50 });
                  downloadPdfBytes(await pdf.save(), "rubber-stamp-40mm.pdf");
                }}
                className="btn btn-ghost text-xs"
              >
                <Download className="h-4 w-4" /> 40×40mm PDF
              </button>
            </div>
            {savedVaultNote && <p className="text-xs font-bold text-emerald-700">{savedVaultNote}</p>}
          </>
        ) : (
          <div className="text-sm text-muted">Customize details on the left and click <strong>Render Digital Rubber Stamp</strong>.</div>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
 * 57. EXCEL VIEWER & EDITOR
 * ========================================================================= */
export const ExcelViewerEditorTool: React.FC = () => {
  const [grid, setGrid] = useState<string[][]>(SAMPLE_RECON_ROWS.map((r) => [...r]));
  const [history, setHistory] = useState<string[][][]>([]);

  const commit = (next: string[][]) => {
    setHistory((h) => [...h.slice(-15), grid]);
    setGrid(next);
  };

  const undo = () => {
    if (!history.length) return;
    setGrid(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
  };

  return (
    <div className="space-y-4">
      <SampleDataBanner label="Sample workbook loaded. Edit cells live, undo mistakes, or upload your own .xlsx/.csv file." onLoadSample={() => commit(SAMPLE_RECON_ROWS.map((r) => [...r]))} />
      <div className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            className="input max-w-sm text-xs"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const s = await readSpreadsheetFile(f);
              commit(s.sheets[s.sheetNames[0]] || [["Col 1"]]);
              trackToolCount("excel-viewer-editor");
            }}
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={undo} disabled={!history.length} className="btn btn-ghost text-xs"><Undo2 className="h-3.5 w-3.5" /> Undo</button>
            <button type="button" onClick={() => commit([...grid, Array(grid[0]?.length || 4).fill("")])} className="btn btn-ghost text-xs"><Plus className="h-3.5 w-3.5" /> Add Row</button>
            <button type="button" onClick={() => downloadTextFile(toCsvString(grid), "edited-sheet.csv")} className="btn btn-primary text-xs">CSV</button>
            <button type="button" onClick={() => exportSheetsToXlsx({ Sheet1: grid }, "edited-workbook.xlsx")} className="btn btn-accent text-xs"><Download className="h-4 w-4" /> Export .xlsx</button>
          </div>
        </div>

        <div className="max-h-96 overflow-auto rounded-xl border border-line">
          <table className="w-full text-left text-xs">
            <tbody className="divide-y divide-line">
              {grid.map((row, rIdx) => (
                <tr key={rIdx} className={rIdx === 0 ? "bg-soft font-bold" : ""}>
                  {row.map((val, cIdx) => (
                    <td key={cIdx} className="border-r border-line p-1">
                      <input
                        className="w-full bg-transparent px-1.5 py-1 focus:bg-white focus:outline-none"
                        value={val}
                        onChange={(e) => commit(grid.map((r, j) => (j === rIdx ? r.map((v, k) => (k === cIdx ? e.target.value : v)) : r)))}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
