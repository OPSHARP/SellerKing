import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
import * as pdfjsLib from "pdfjs-dist";
import { downloadBlob } from "./csvXlsx";
import { makeQrDataUrl } from "./barcodeQr";

if (typeof window !== "undefined") {
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";
}

export interface ExtractedPdfPage {
  pageNumber: number;
  text: string;
  lines: Array<{ y: number; text: string; items: Array<{ x: number; text: string }> }>;
  width: number;
  height: number;
  detectedMarket: "meesho" | "flipkart" | "amazon" | "unknown";
  courier: string;
  awb: string;
  orderId: string;
  sku: string;
  qty: number;
  buyerName: string;
  hasInvoice: boolean;
}

function parseMetaFromText(text: string): Omit<ExtractedPdfPage, "pageNumber" | "text" | "lines" | "width" | "height"> {
  const lower = text.toLowerCase();
  const detectedMarket = lower.includes("meesho")
    ? "meesho"
    : lower.includes("flipkart") || lower.includes("ekart")
      ? "flipkart"
      : lower.includes("amazon") || lower.includes("easy ship")
        ? "amazon"
        : "unknown";

  const courierMatch = text.match(/\b(Valmo|Delhivery|Xpressbees|Shadowfax|Ekart|Blue Dart|Ecom Express|DTDC|ATS|Amazon)\b/i);
  const awbMatch = text.match(/(?:AWB|Tracking|Waybill)[:\s#-]*([A-Z0-9]{8,20})/i) || text.match(/\b([A-Z]{2,4}\d{8,14}|\d{11,16})\b/);
  const orderMatch = text.match(/(?:Order\s*(?:ID|No|#)?|Sub\s*Order)[:\s#-]*([A-Z0-9_-]{6,24})/i);
  const skuMatch = text.match(/(?:SKU|Style|Item)[:\s#-]*([A-Z0-9_-]{3,28})/i);
  const qtyMatch = text.match(/(?:Qty|Quantity)[:\s]*(\d{1,3})/i);
  const buyerMatch = text.match(/(?:Customer|Deliver\s*To|Ship\s*To|Buyer)[:\s\n]+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2})/);

  return {
    detectedMarket,
    courier: courierMatch ? courierMatch[1] : "Standard Courier",
    awb: awbMatch ? awbMatch[1] : "",
    orderId: orderMatch ? orderMatch[1] : "",
    sku: skuMatch ? skuMatch[1] : "GEN-SKU",
    qty: qtyMatch ? Number(qtyMatch[1]) : 1,
    buyerName: buyerMatch ? buyerMatch[1].trim() : "",
    hasInvoice: /tax\s*invoice|gstin|invoice\s*no/i.test(text),
  };
}

export async function extractPdfPages(fileBytes: Uint8Array, password?: string): Promise<ExtractedPdfPage[]> {
  const loadingTask = pdfjsLib.getDocument({ data: fileBytes.slice(), password: password || undefined });
  const doc = await loadingTask.promise;
  const pages: ExtractedPdfPage[] = [];

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const vp = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const rawItems = content.items as Array<{ str?: string; transform?: number[] }>;
    const rowMap = new Map<number, Array<{ x: number; text: string }>>();

    for (const item of rawItems) {
      const str = (item.str || "").trim();
      if (!str) continue;
      const x = Math.round(item.transform?.[4] ?? 0);
      const y = Math.round((item.transform?.[5] ?? 0) / 4) * 4;
      const arr = rowMap.get(y) || [];
      arr.push({ x, text: str });
      rowMap.set(y, arr);
    }

    const lines = [...rowMap.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([y, items]) => {
        const sorted = items.sort((a, b) => a.x - b.x);
        return { y, items: sorted, text: sorted.map((i) => i.text).join(" ") };
      });

    const fullText = lines.map((l) => l.text).join("\n");
    pages.push({
      pageNumber: p,
      text: fullText,
      lines,
      width: vp.width,
      height: vp.height,
      ...parseMetaFromText(fullText),
    });
  }

  return pages;
}

export async function renderPdfPageToDataUrl(fileBytes: Uint8Array, pageNum = 1, scale = 1.4): Promise<string> {
  const doc = await pdfjsLib.getDocument({ data: fileBytes.slice() }).promise;
  const page = await doc.getPage(Math.min(Math.max(1, pageNum), doc.numPages));
  const vp = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = vp.width;
  canvas.height = vp.height;
  const ctx = canvas.getContext("2d")!;
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  return canvas.toDataURL("image/png");
}

export interface LabelCropOptions {
  market: "meesho" | "flipkart" | "amazon";
  printSize: "thermal_4x6" | "thermal_3x5" | "a4_4up";
  sortBy: "original" | "courier" | "sku" | "courier_sku";
  skuOverlay: boolean;
  storeQrUrl: string;
  reviewRequest: boolean;
  invoiceMode: "none" | "separate_a4" | "separate_thermal" | "after_label" | "below_label";
  cropMode: "auto" | "custom";
  customBox: { topPct: number; bottomPct: number; leftPct: number; rightPct: number };
}

export async function cropShippingLabelsPdf(files: File[], opts: LabelCropOptions): Promise<{
  labelPdf: Uint8Array;
  invoicePdf: Uint8Array | null;
  summary: { totalLabels: number; couriers: Record<string, number>; skus: Record<string, number> };
}> {
  interface PageRef {
    srcDoc: PDFDocument;
    pageIndex: number;
    meta: ExtractedPdfPage;
  }

  const loaded: PageRef[] = [];
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const metas = await extractPdfPages(bytes);
    for (let i = 0; i < srcDoc.getPageCount(); i++) {
      loaded.push({
        srcDoc,
        pageIndex: i,
        meta: metas[i] || {
          pageNumber: i + 1,
          text: "",
          lines: [],
          width: 595,
          height: 842,
          detectedMarket: opts.market,
          courier: "Standard",
          awb: "",
          orderId: "",
          sku: "SKU",
          qty: 1,
          buyerName: "",
          hasInvoice: false,
        },
      });
    }
  }

  const sorted = [...loaded].sort((a, b) => {
    if (opts.sortBy === "courier") return a.meta.courier.localeCompare(b.meta.courier);
    if (opts.sortBy === "sku") return a.meta.sku.localeCompare(b.meta.sku);
    if (opts.sortBy === "courier_sku") {
      return a.meta.courier.localeCompare(b.meta.courier) || a.meta.sku.localeCompare(b.meta.sku);
    }
    return 0;
  });

  const outPdf = await PDFDocument.create();
  const invPdf = opts.invoiceMode === "separate_a4" || opts.invoiceMode === "separate_thermal" ? await PDFDocument.create() : null;
  const fontBold = await outPdf.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await outPdf.embedFont(StandardFonts.Helvetica);

  let qrImg: Awaited<ReturnType<PDFDocument["embedPng"]>> | null = null;
  if (opts.storeQrUrl.trim()) {
    const dataUrl = await makeQrDataUrl(opts.storeQrUrl.trim(), 160);
    const pngBytes = Uint8Array.from(atob(dataUrl.split(",")[1]), (c) => c.charCodeAt(0));
    qrImg = await outPdf.embedPng(pngBytes);
  }

  const targetDims =
    opts.printSize === "thermal_3x5"
      ? { w: 216, h: 360 }
      : opts.printSize === "thermal_4x6"
        ? { w: 288, h: 432 }
        : { w: 595, h: 842 };

  const couriers: Record<string, number> = {};
  const skus: Record<string, number> = {};

  // Determine crop fractions
  const cropBox =
    opts.cropMode === "custom"
      ? opts.customBox
      : opts.market === "meesho"
        ? { topPct: 4, bottomPct: 50, leftPct: 4, rightPct: 4 }
        : opts.market === "flipkart"
          ? { topPct: 4, bottomPct: 52, leftPct: 26, rightPct: 26 }
          : { topPct: 4, bottomPct: 50, leftPct: 4, rightPct: 4 };

  if (opts.printSize === "a4_4up") {
    let quadIdx = 0;
    let currentPage = outPdf.addPage([595, 842]);
    for (const ref of sorted) {
      if (quadIdx > 0 && quadIdx % 4 === 0) currentPage = outPdf.addPage([595, 842]);
      const srcPage = ref.srcDoc.getPage(ref.pageIndex);
      const { width, height } = srcPage.getSize();
      const left = (cropBox.leftPct / 100) * width;
      const right = width - (cropBox.rightPct / 100) * width;
      const bottom = (cropBox.bottomPct / 100) * height;
      const top = height - (cropBox.topPct / 100) * height;
      const embedded = await outPdf.embedPage(srcPage, {
        left,
        bottom,
        right: Math.max(left + 50, right),
        top: Math.max(bottom + 50, top),
      });
      const col = quadIdx % 2;
      const row = Math.floor((quadIdx % 4) / 2);
      const cellW = 280;
      const cellH = 395;
      const x = 14 + col * 290;
      const y = row === 0 ? 430 : 20;
      const scale = Math.min(cellW / embedded.width, cellH / embedded.height);
      currentPage.drawPage(embedded, {
        x,
        y,
        width: embedded.width * scale,
        height: embedded.height * scale,
      });
      if (opts.skuOverlay) {
        currentPage.drawText(toWinAnsiSafe(`${ref.meta.sku} x ${ref.meta.qty}`), {
          x: x + 6,
          y: y + 6,
          size: 8.5,
          font: fontBold,
          color: rgb(0.06, 0.09, 0.16),
        });
      }
      couriers[ref.meta.courier] = (couriers[ref.meta.courier] || 0) + 1;
      skus[ref.meta.sku] = (skus[ref.meta.sku] || 0) + ref.meta.qty;
      quadIdx++;
    }
  } else {
    for (const ref of sorted) {
      const srcPage = ref.srcDoc.getPage(ref.pageIndex);
      const { width, height } = srcPage.getSize();
      const left = (cropBox.leftPct / 100) * width;
      const right = width - (cropBox.rightPct / 100) * width;
      const bottom = (cropBox.bottomPct / 100) * height;
      const top = height - (cropBox.topPct / 100) * height;

      const embedded = await outPdf.embedPage(srcPage, {
        left,
        bottom,
        right: Math.max(left + 50, right),
        top: Math.max(bottom + 50, top),
      });

      const page = outPdf.addPage([targetDims.w, targetDims.h]);
      const reserveBottom = opts.invoiceMode === "below_label" ? 130 : opts.reviewRequest || opts.skuOverlay ? 30 : 8;
      const availH = targetDims.h - reserveBottom - 8;
      const availW = targetDims.w - 16;
      const scale = Math.min(availW / embedded.width, availH / embedded.height);

      page.drawPage(embedded, {
        x: (targetDims.w - embedded.width * scale) / 2,
        y: targetDims.h - embedded.height * scale - 8,
        width: embedded.width * scale,
        height: embedded.height * scale,
      });

      if (opts.invoiceMode === "below_label") {
        const invSlice = await outPdf.embedPage(srcPage, {
          left: 10,
          bottom: 10,
          right: width - 10,
          top: Math.max(40, bottom),
        });
        const invScale = Math.min(availW / invSlice.width, 118 / invSlice.height);
        page.drawPage(invSlice, {
          x: (targetDims.w - invSlice.width * invScale) / 2,
          y: 26,
          width: invSlice.width * invScale,
          height: invSlice.height * invScale,
        });
      }

      if (opts.skuOverlay) {
        page.drawRectangle({ x: 8, y: 6, width: targetDims.w - 16, height: 18, color: rgb(0.95, 0.96, 0.98) });
        page.drawText(toWinAnsiSafe(`${ref.meta.courier} | SKU: ${ref.meta.sku} x ${ref.meta.qty}`), {
          x: 14,
          y: 11,
          size: 8,
          font: fontBold,
          color: rgb(0.06, 0.09, 0.16),
        });
      }

      if (opts.reviewRequest) {
        page.drawText("Loved your order? Leave a 5-star review!", {
          x: 14,
          y: opts.skuOverlay ? 26 : 10,
          size: 7,
          font: fontReg,
          color: rgb(0.2, 0.25, 0.35),
        });
      }

      if (qrImg) {
        page.drawImage(qrImg, { x: targetDims.w - 46, y: 6, width: 38, height: 38 });
      }

      if (opts.invoiceMode === "after_label") {
        const invPage = outPdf.addPage([targetDims.w, targetDims.h]);
        const invSlice = await outPdf.embedPage(srcPage, { left: 10, bottom: 10, right: width - 10, top: Math.max(40, bottom) });
        const s2 = Math.min((targetDims.w - 20) / invSlice.width, (targetDims.h - 20) / invSlice.height);
        invPage.drawPage(invSlice, {
          x: (targetDims.w - invSlice.width * s2) / 2,
          y: targetDims.h - invSlice.height * s2 - 10,
          width: invSlice.width * s2,
          height: invSlice.height * s2,
        });
      }

      if (invPdf) {
        const invDims = opts.invoiceMode === "separate_thermal" ? [288, 432] : [595, 842];
        const ip = invPdf.addPage([invDims[0], invDims[1]]);
        const embInv = await invPdf.embedPage(srcPage, { left: 10, bottom: 10, right: width - 10, top: Math.max(40, bottom) });
        const sInv = Math.min((invDims[0] - 24) / embInv.width, (invDims[1] - 24) / embInv.height);
        ip.drawPage(embInv, {
          x: (invDims[0] - embInv.width * sInv) / 2,
          y: invDims[1] - embInv.height * sInv - 12,
          width: embInv.width * sInv,
          height: embInv.height * sInv,
        });
      }

      couriers[ref.meta.courier] = (couriers[ref.meta.courier] || 0) + 1;
      skus[ref.meta.sku] = (skus[ref.meta.sku] || 0) + ref.meta.qty;
    }
  }

  return {
    labelPdf: await outPdf.save(),
    invoicePdf: invPdf ? await invPdf.save() : null,
    summary: { totalLabels: sorted.length, couriers, skus },
  };
}

export async function imagesToPdfBytes(
  files: File[],
  options: { pageSize: "a4" | "letter" | "fit"; marginPt: number; grayscale?: boolean },
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  for (const f of files) {
    const imgUrl = URL.createObjectURL(f);
    const imgEl = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = imgUrl;
    });
    URL.revokeObjectURL(imgUrl);

    const canvas = document.createElement("canvas");
    canvas.width = imgEl.naturalWidth;
    canvas.height = imgEl.naturalHeight;
    const ctx = canvas.getContext("2d")!;
    if (options.grayscale) {
      ctx.filter = "grayscale(100%) contrast(135%) brightness(105%)";
    }
    ctx.drawImage(imgEl, 0, 0);
    const jpgData = canvas.toDataURL("image/jpeg", 0.9);
    const jpgBytes = Uint8Array.from(atob(jpgData.split(",")[1]), (c) => c.charCodeAt(0));
    const embedded = await pdf.embedJpg(jpgBytes);

    const pageDims: [number, number] =
      options.pageSize === "fit"
        ? [embedded.width + options.marginPt * 2, embedded.height + options.marginPt * 2]
        : options.pageSize === "letter"
          ? [612, 792]
          : [595, 842];

    const page = pdf.addPage(pageDims);
    const availW = pageDims[0] - options.marginPt * 2;
    const availH = pageDims[1] - options.marginPt * 2;
    const scale = Math.min(availW / embedded.width, availH / embedded.height);
    const w = embedded.width * scale;
    const h = embedded.height * scale;
    page.drawImage(embedded, {
      x: (pageDims[0] - w) / 2,
      y: (pageDims[1] - h) / 2,
      width: w,
      height: h,
    });
  }
  return pdf.save();
}

export async function drawSimpleStickerSheetPdf(
  items: Array<{ lines: string[]; qrOrBarcodeDataUrl?: string }>,
  layout: "a4_24up" | "a4_40up" | "thermal_50x25" | "thermal_100x50" | "a4_4up",
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const reg = await pdf.embedFont(StandardFonts.Helvetica);

  const dims =
    layout === "thermal_50x25"
      ? { w: 142, h: 71, cols: 1, rows: 1 }
      : layout === "thermal_100x50"
        ? { w: 283, h: 142, cols: 1, rows: 1 }
        : layout === "a4_40up"
          ? { w: 595, h: 842, cols: 4, rows: 10 }
          : layout === "a4_24up"
            ? { w: 595, h: 842, cols: 3, rows: 8 }
            : { w: 595, h: 842, cols: 2, rows: 2 };

  const perPage = dims.cols * dims.rows;
  const pad = perPage === 1 ? 4 : 18;
  const cellW = (dims.w - pad * 2) / dims.cols;
  const cellH = (dims.h - pad * 2) / dims.rows;

  let page = pdf.addPage([dims.w, dims.h]);
  for (let i = 0; i < items.length; i++) {
    if (i > 0 && i % perPage === 0) page = pdf.addPage([dims.w, dims.h]);
    const slot = i % perPage;
    const col = slot % dims.cols;
    const row = Math.floor(slot / dims.cols);
    const x = pad + col * cellW;
    const y = dims.h - pad - (row + 1) * cellH;

    page.drawRectangle({
      x: x + 2,
      y: y + 2,
      width: cellW - 4,
      height: cellH - 4,
      borderColor: rgb(0.82, 0.85, 0.9),
      borderWidth: 0.7,
    });

    const item = items[i];
    let textTop = y + cellH - 12;
    const fontSize = perPage >= 24 ? 7 : perPage === 4 ? 10 : 8;

    if (item.qrOrBarcodeDataUrl) {
      const bytes = Uint8Array.from(atob(item.qrOrBarcodeDataUrl.split(",")[1]), (c) => c.charCodeAt(0));
      const img = await pdf.embedPng(bytes);
      const imgH = Math.min(28, cellH * 0.42);
      const imgW = Math.min(cellW - 14, (img.width / img.height) * imgH);
      page.drawImage(img, { x: x + 7, y: y + 6, width: imgW, height: imgH });
    }

    item.lines.forEach((ln, idx) => {
      if (textTop < y + 8) return;
      page.drawText(ln.slice(0, 56), {
        x: x + 7,
        y: textTop,
        size: idx === 0 ? fontSize + 1 : fontSize,
        font: idx === 0 ? bold : reg,
        color: rgb(0.06, 0.09, 0.16),
      });
      textTop -= fontSize + 3;
    });
  }
  return pdf.save();
}

export async function createAnnotatedPdf(
  baseBytes: Uint8Array,
  annotations: Array<{
    page: number;
    kind: "text" | "highlight" | "redact" | "image";
    xPct: number;
    yPct: number;
    wPct?: number;
    hPct?: number;
    text?: string;
    imageDataUrl?: string;
  }>,
  rotations: Record<number, number> = {},
  deletedPages: Set<number> = new Set(),
  extraPdfBytesList: Uint8Array[] = [],
): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(baseBytes, { ignoreEncryption: true });
  const outDoc = await PDFDocument.create();
  const bold = await outDoc.embedFont(StandardFonts.HelveticaBold);

  for (let i = 0; i < srcDoc.getPageCount(); i++) {
    if (deletedPages.has(i + 1)) continue;
    const [copied] = await outDoc.copyPages(srcDoc, [i]);
    if (rotations[i + 1]) copied.setRotation(degrees(rotations[i + 1]));
    const { width, height } = copied.getSize();

    for (const ann of annotations.filter((a) => a.page === i + 1)) {
      const x = (ann.xPct / 100) * width;
      const y = height - (ann.yPct / 100) * height;
      if (ann.kind === "text" && ann.text) {
        copied.drawText(toWinAnsiSafe(ann.text), { x, y, size: 12, font: bold, color: rgb(0.06, 0.09, 0.16) });
      } else if (ann.kind === "highlight") {
        copied.drawRectangle({
          x,
          y: y - 16,
          width: ((ann.wPct || 25) / 100) * width,
          height: ((ann.hPct || 4) / 100) * height,
          color: rgb(1, 0.92, 0.2),
          opacity: 0.4,
        });
      } else if (ann.kind === "redact") {
        copied.drawRectangle({
          x,
          y: y - 18,
          width: ((ann.wPct || 25) / 100) * width,
          height: ((ann.hPct || 4) / 100) * height,
          color: rgb(0, 0, 0),
        });
      } else if (ann.kind === "image" && ann.imageDataUrl) {
        const bytes = Uint8Array.from(atob(ann.imageDataUrl.split(",")[1]), (c) => c.charCodeAt(0));
        const img = await outDoc.embedPng(bytes);
        copied.drawImage(img, { x, y: y - 45, width: 120, height: 45 });
      }
    }
    outDoc.addPage(copied);
  }

  for (const extra of extraPdfBytesList) {
    const extDoc = await PDFDocument.load(extra, { ignoreEncryption: true });
    const indices = extDoc.getPageIndices();
    const pages = await outDoc.copyPages(extDoc, indices);
    pages.forEach((p) => outDoc.addPage(p));
  }

  return outDoc.save();
}

/** Sanitizes Unicode strings (such as ₹, ≤, ≥, ★, →) for pdf-lib StandardFonts WinAnsi encoding. */
export function toWinAnsiSafe(text: string): string {
  return String(text || "")
    .replace(/₹/g, "Rs.")
    .replace(/≤/g, "<=")
    .replace(/≥/g, ">=")
    .replace(/→/g, "->")
    .replace(/[★☆]/g, "*")
    .replace(/[✓✔]/g, "OK")
    .replace(/[—–]/g, "-")
    .replace(/•/g, "-")
    .replace(/[^\x20-\xFF]/g, " ");
}

export function downloadPdfBytes(bytes: Uint8Array, filename: string) {
  downloadBlob(new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" }), filename);
}
