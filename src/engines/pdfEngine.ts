import { PDFDocument, PDFName, StandardFonts, rgb, degrees, type PDFFont, type PDFPage } from "pdf-lib";
import * as pdfjsLib from "pdfjs-dist";
import { downloadBlob } from "./csvXlsx";
import { makeQrDataUrl } from "./barcodeQr";

if (typeof window !== "undefined") {
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";
}

export type SupportedLabelMarket = "meesho" | "flipkart" | "amazon" | "snapdeal" | "ajio";

export interface PageGeometryRule {
  y: number;
  x0: number;
  x1: number;
}

export interface PageGeometryInfo {
  contentBox: { left: number; bottom: number; right: number; top: number } | null;
  rules: PageGeometryRule[];
}

export interface ExtractedPdfPage {
  pageNumber: number;
  text: string;
  lines: Array<{ y: number; text: string; items: Array<{ x: number; text: string }> }>;
  width: number;
  height: number;
  detectedMarket: SupportedLabelMarket | "unknown";
  courier: string;
  awb: string;
  orderId: string;
  sku: string;
  skus: string[];
  size: string;
  colour: string;
  qty: number;
  soldBy: string;
  shipDate: string;
  buyerName: string;
  buyerPin: string;
  buyerPhone: string;
  paymentMode: "COD" | "PREPAID" | "";
  hasInvoice: boolean;
  isInvoiceOnly: boolean;
  multiQty: boolean;
  geometry?: PageGeometryInfo;
}

const COLOUR_SYNONYMS: Array<[string, RegExp]> = [
  ["Black", /\b(black|blk)\b/i],
  ["Navy", /\bnavy(\s*blue)?\b/i],
  ["Blue", /\b(blue|sky\s*blue|royal\s*blue)\b/i],
  ["Maroon", /\bmaroon\b/i],
  ["Red", /\bred\b/i],
  ["White", /\b(white|wht|off\s*white|ivory)\b/i],
  ["Green", /\b(green|geen|olive|pista|mehndi|mehendi)\b/i],
  ["Grey", /\b(gr[ae]y|charcoal)\b/i],
  ["Pink", /\b(pink|rani|peach|rose|magenta|coral)\b/i],
  ["Yellow", /\b(yellow|mustard|lemon)\b/i],
  ["Brown", /\b(brown|coffee|chocolate|chiku)\b/i],
  ["Orange", /\b(orange|rust|saffron)\b/i],
  ["Purple", /\b(purple|lavender|violet|lilac|mauve|wine)\b/i],
  ["Beige", /\b(beige|cream|skin|nude|biscuit)\b/i],
  ["Gold", /\b(gold|golden)\b/i],
  ["Silver", /\bsilver\b/i],
  ["Multicolor", /\bmulti[\s-]*(colou?r)?\b/i],
];

const APPAREL_SIZE_RANK: Record<string, number> = {
  XXS: 1,
  XS: 2,
  "26": 2,
  S: 3,
  SMALL: 3,
  "28": 3,
  M: 4,
  MED: 4,
  MEDIUM: 4,
  "30": 4,
  L: 5,
  LARGE: 5,
  "32": 5,
  XL: 6,
  "34": 6,
  XXL: 7,
  "2XL": 7,
  "36": 7,
  XXXL: 8,
  "3XL": 8,
  "38": 8,
  "4XL": 9,
  "40": 9,
  "5XL": 10,
  "42": 10,
  "6XL": 11,
  "44": 11,
  "FREE SIZE": 12,
  FREE: 12,
  ONESIZE: 12,
  FS: 12,
};

const COURIER_NORMALIZE: Array<[string, RegExp]> = [
  ["Valmo", /\bvalmo(\s*plus)?\b/i],
  ["Delhivery", /\bdelhivery\b/i],
  ["Xpress Bees", /\bxpress\s*bees\b/i],
  ["Shadowfax", /\bshadowfax\b/i],
  ["E-Kart", /\be[-\s]?kart|instakart\b/i],
  ["Blue Dart", /\bblue\s*dart\b/i],
  ["Ecom Express", /\becom\s*express\b/i],
  ["Amazon Shipping", /\b(amazon\s*shipping|ats|amzn)\b/i],
  ["DTDC", /\bdtdc\b/i],
  ["Shiprocket", /\bshiprocket\b/i],
  ["Load Share", /\bload\s*share\b/i],
  ["ElasticRun", /\belastic\s*run\b/i],
];

const COURIER_PRIORITY = [
  "Amazon Shipping",
  "Delhivery",
  "E-Kart",
  "Shadowfax",
  "Valmo",
  "Xpress Bees",
  "Blue Dart",
  "Ecom Express",
  "DTDC",
];

const naturalCollator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

export function compareSizeLabels(a: string, b: string): number {
  const normA = (a || "").trim().toUpperCase().replace(/[^A-Z0-9 ]+/g, "");
  const normB = (b || "").trim().toUpperCase().replace(/[^A-Z0-9 ]+/g, "");
  const rankA = APPAREL_SIZE_RANK[normA];
  const rankB = APPAREL_SIZE_RANK[normB];
  if (rankA !== undefined && rankB !== undefined) return rankA - rankB;
  if (rankA !== undefined) return -1;
  if (rankB !== undefined) return 1;
  return naturalCollator.compare(a || "~", b || "~");
}

function detectColourFromText(text: string): string {
  for (const [label, re] of COLOUR_SYNONYMS) {
    if (re.test(text)) return label;
  }
  return "";
}

function detectSizeFromSkuOrText(sku: string, explicitSize?: string): string {
  if (explicitSize && explicitSize.trim() && explicitSize.trim() !== "-") {
    return explicitSize.trim().toUpperCase();
  }
  const m = sku.match(/(?:^|[-_\s.])(XXS|XS|XXL|XXXL|[2-6]XL|FREE\s*SIZE|[SML]|\d{2})$/i);
  return m ? m[1].toUpperCase().replace(/\s+/g, " ") : "";
}

function parseMetaFromText(
  text: string,
  lines: Array<{ y: number; text: string; items: Array<{ x: number; text: string }> }> = [],
): Omit<ExtractedPdfPage, "pageNumber" | "text" | "lines" | "width" | "height" | "geometry"> {
  const lower = text.toLowerCase();
  const detectedMarket: SupportedLabelMarket | "unknown" =
    lower.includes("meesho") || lower.includes("valmo") || lower.includes("fashnear") || lower.includes("sub order")
      ? "meesho"
      : lower.includes("flipkart") || lower.includes("ekart") || lower.includes("instakart") || lower.includes("e-kart")
        ? "flipkart"
        : lower.includes("amazon") || lower.includes("easy ship") || lower.includes("amzn") || lower.includes("asspl") || lower.includes("ats")
          ? "amazon"
          : lower.includes("snapdeal") || lower.includes("jasper infotech")
            ? "snapdeal"
            : lower.includes("ajio") || lower.includes("reliance retail")
              ? "ajio"
              : "unknown";

  let courier = "Standard Courier";
  for (const [label, re] of COURIER_NORMALIZE) {
    if (re.test(text)) {
      courier = label;
      break;
    }
  }

  const awbMatch =
    text.match(/(?:AWB|Tracking\s*(?:ID|No)?|Waybill)[:\s#-]*([A-Z0-9]{8,22})/i) ||
    text.match(/\b(FMPP\d{8,14}|[A-Z]{2,4}\d{8,14}|\d{11,16})\b/);
  const orderMatch = text.match(/(?:Order\s*(?:ID|No|#)?|Sub\s*Order)[:\s#-]*([A-Z0-9_-]{6,26})/i);
  const skuMatch = text.match(/(?:SKU|Style|Item\s*Code)[:\s#-]*([A-Z0-9_./-]{2,36})/i);
  const sizeMatch = text.match(/\bSize[:\s|#-]*([A-Z0-9-]{1,12}|Free\s*Size)\b/i);
  const colorMatch = text.match(/\bColou?r[:\s|#-]*([A-Za-z]{3,16})\b/i);
  const qtyMatch = text.match(/(?:Qty|Quantity)[:\s|]*(\d{1,3})/i);
  const shipDateMatch = text.match(/(?:Ship\s*(?:By|Date)|Dispatch\s*Date)[:\s-]*(\d{1,2}[/-][A-Za-z0-9]{2,3}[/-]\d{2,4})/i);
  const soldByMatch = text.match(/(?:Sold\s*By|Seller|If\s*undelivered,\s*return\s*to)[:\s\n]+([A-Za-z0-9 &.,_-]{3,36})/i);
  const buyerMatch = text.match(/(?:Customer\s*Address|Deliver\s*To|Ship\s*To|Buyer)[:\s\n]+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2})/);
  const pinMatch = text.match(/\b([1-8]\d{5})\b/);
  const phoneMatch = text.match(/(?:\+?91[-\s]?)?\b([6-9]\d{9})\b/);

  // Extract tabular Meesho/Flipkart product lines when headers SKU / Size / Color / Qty exist
  const rawSkus: string[] = [];
  let rowSize = "";
  let rowColour = "";
  let totalQty = 0;

  const hdrLineIdx = lines.findIndex((l) => /\bSKU\b/i.test(l.text) && (/\bQty\b/i.test(l.text) || /\bSize\b/i.test(l.text)));
  if (hdrLineIdx >= 0) {
    const hdr = lines[hdrLineIdx].items;
    const skuX = hdr.find((it) => /^sku/i.test(it.text))?.x ?? 0;
    const sizeX = hdr.find((it) => /^size/i.test(it.text))?.x ?? -1;
    const colX = hdr.find((it) => /^colou?r/i.test(it.text))?.x ?? -1;
    const qtyX = hdr.find((it) => /^qty/i.test(it.text))?.x ?? -1;

    for (let j = hdrLineIdx + 1; j < Math.min(lines.length, hdrLineIdx + 8); j++) {
      const l = lines[j];
      if (/tax\s*invoice|sold\s*by|total/i.test(l.text)) break;
      const near = (xTarget: number) =>
        xTarget < 0 ? "" : l.items.find((it) => Math.abs(it.x - xTarget) < 28)?.text || "";
      const rowSku = near(skuX) || l.items[0]?.text || "";
      if (!rowSku || /^description$/i.test(rowSku)) continue;
      if (/^[A-Za-z0-9_./-]{2,36}$/.test(rowSku)) rawSkus.push(rowSku);
      if (!rowSize) rowSize = near(sizeX);
      if (!rowColour) rowColour = near(colX);
      const qn = Number(near(qtyX));
      if (Number.isInteger(qn) && qn > 0 && qn < 500) totalQty += qn;
    }
  }

  const primarySku = rawSkus[0] || (skuMatch ? skuMatch[1] : "GEN-SKU");
  const skus = rawSkus.length ? rawSkus : [primarySku];
  const qty = totalQty || (qtyMatch ? Number(qtyMatch[1]) : 1);
  const size = detectSizeFromSkuOrText(primarySku, rowSize || sizeMatch?.[1]);
  const colour = detectColourFromText(rowColour || (colorMatch?.[1] || "") + " " + primarySku);
  const paymentMode: "COD" | "PREPAID" | "" = /cash\s*on\s*delivery|\bcod\b/i.test(text)
    ? "COD"
    : /\bprepaid\b/i.test(text)
      ? "PREPAID"
      : "";

  const hasInvoice = /tax\s*invoice|gstin|invoice\s*no/i.test(text);
  const hasLabelCues = /\b(awb|tracking|ekart|valmo|delhivery|xpressbees|shadowfax|deliver\s*to|customer\s*address|fold\s*here|if\s*undelivered)\b/i.test(
    text,
  );
  const isInvoiceOnly = hasInvoice && !hasLabelCues && (detectedMarket === "amazon" || detectedMarket === "ajio");

  return {
    detectedMarket,
    courier,
    awb: awbMatch ? awbMatch[1] : "",
    orderId: orderMatch ? orderMatch[1] : "",
    sku: primarySku,
    skus,
    size,
    colour,
    qty,
    soldBy: soldByMatch ? soldByMatch[1].split(",")[0].trim() : "",
    shipDate: shipDateMatch ? shipDateMatch[1] : "",
    buyerName: buyerMatch ? buyerMatch[1].trim() : "",
    buyerPin: pinMatch ? pinMatch[1] : "",
    buyerPhone: phoneMatch ? phoneMatch[1] : "",
    paymentMode,
    hasInvoice,
    isInvoiceOnly,
    multiQty: qty > 1 || skus.length > 1,
  };
}

/**
 * Inspects PDF vector drawing operators (`constructPath` + transforms) to find exact
 * border bounding boxes and horizontal table rules (e.g. Meesho "Total" cut rule).
 */
async function scanPageGeometry(page: pdfjsLib.PDFPageProxy): Promise<PageGeometryInfo> {
  try {
    const opList = await page.getOperatorList();
    const OPS = pdfjsLib.OPS;
    const [vx0, vy0, vx1, vy1] = page.view;
    const pageLeft = Math.min(vx0, vx1);
    const pageRight = Math.max(vx0, vx1);
    const pageBottom = Math.min(vy0, vy1);
    const pageTop = Math.max(vy0, vy1);

    let ctm = [1, 0, 0, 1, 0, 0];
    const stack: number[][] = [];
    const mul = (a: number[], b: number[]) => [
      a[0] * b[0] + a[2] * b[1],
      a[1] * b[0] + a[3] * b[1],
      a[0] * b[2] + a[2] * b[3],
      a[1] * b[2] + a[3] * b[3],
      a[0] * b[4] + a[2] * b[5] + a[4],
      a[1] * b[4] + a[3] * b[5] + a[5],
    ];
    const txX = (m: number[], x: number, y: number) => m[0] * x + m[2] * y + m[4];
    const txY = (m: number[], x: number, y: number) => m[1] * x + m[3] * y + m[5];

    let minL = Infinity;
    let minB = Infinity;
    let maxR = -Infinity;
    let maxT = -Infinity;
    const rulesMap = new Map<number, PageGeometryRule>();

    for (let i = 0; i < opList.fnArray.length; i++) {
      const fn = opList.fnArray[i];
      const args = opList.argsArray[i];
      if (fn === OPS.save) {
        stack.push([...ctm]);
      } else if (fn === OPS.restore) {
        const prev = stack.pop();
        if (prev) ctm = prev;
      } else if (fn === OPS.transform && Array.isArray(args) && args.length >= 6) {
        ctm = mul(ctm, args.slice(0, 6));
      } else if (fn === OPS.constructPath && Array.isArray(args) && Array.isArray(args[2]) && args[2].length >= 4) {
        const coords = args[2] as number[];
        const x1 = txX(ctm, coords[0], coords[1]);
        const y1 = txY(ctm, coords[0], coords[1]);
        const x2 = txX(ctm, coords[2], coords[3]);
        const y2 = txY(ctm, coords[2], coords[3]);
        if (![x1, y1, x2, y2].every(Number.isFinite)) continue;
        const l = Math.max(pageLeft, Math.min(x1, x2));
        const r = Math.min(pageRight, Math.max(x1, x2));
        const b = Math.max(pageBottom, Math.min(y1, y2));
        const t = Math.min(pageTop, Math.max(y1, y2));
        if (r <= l && t <= b) continue;
        minL = Math.min(minL, l);
        maxR = Math.max(maxR, r);
        minB = Math.min(minB, b);
        maxT = Math.max(maxT, t);

        if (Math.abs(y2 - y1) < 1.5 && r - l > 40) {
          const yKey = Number(((y1 + y2) / 2).toFixed(1));
          const cur = rulesMap.get(yKey);
          rulesMap.set(yKey, {
            y: yKey,
            x0: cur ? Math.min(cur.x0, l) : l,
            x1: cur ? Math.max(cur.x1, r) : r,
          });
        }
      }
    }

    return {
      contentBox: Number.isFinite(minL) ? { left: minL, bottom: minB, right: maxR, top: maxT } : null,
      rules: [...rulesMap.values()].sort((a, b) => a.y - b.y),
    };
  } catch {
    return { contentBox: null, rules: [] };
  }
}

export async function extractPdfPages(fileBytes: Uint8Array, password?: string): Promise<ExtractedPdfPage[]> {
  const loadingTask = pdfjsLib.getDocument({ data: fileBytes.slice(), password: password || undefined });
  const doc = await loadingTask.promise;
  const pages: ExtractedPdfPage[] = [];

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const vp = page.getViewport({ scale: 1 });
    const [content, geometry] = await Promise.all([page.getTextContent(), scanPageGeometry(page)]);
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
      geometry,
      ...parseMetaFromText(fullText, lines),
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

export async function renderPdfPagesPreview(
  fileBytes: Uint8Array,
  pageNumbers: number[],
  scale = 1.15,
): Promise<{ totalPages: number; pages: Array<{ pageNumber: number; dataUrl: string }> }> {
  const doc = await pdfjsLib.getDocument({ data: fileBytes.slice() }).promise;
  const totalPages = doc.numPages;
  const uniqueNums = [...new Set(pageNumbers.filter((n) => n >= 1 && n <= totalPages))];
  const pages: Array<{ pageNumber: number; dataUrl: string }> = [];
  for (const num of uniqueNums) {
    const page = await doc.getPage(num);
    const vp = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = vp.width;
    canvas.height = vp.height;
    const ctx = canvas.getContext("2d")!;
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    pages.push({ pageNumber: num, dataUrl: canvas.toDataURL("image/png") });
  }
  return { totalPages, pages };
}

export interface LabelCropBox {
  topPct: number;
  bottomPct: number;
  leftPct: number;
  rightPct: number;
}

export interface LabelCaptionFields {
  sku: boolean;
  size: boolean;
  colour: boolean;
  qty: boolean;
  time: boolean;
  shipDate: boolean;
}

export interface LabelCropOptions {
  market: "auto" | SupportedLabelMarket;
  printSize:
    | "exact_crop"
    | "thermal_4x6"
    | "thermal_4x4"
    | "thermal_3x5"
    | "a4_4up"
    | "a4_6up"
    | "a4_6up_land"
    | "a4_8up";
  sortBy: "original" | "courier" | "sku" | "courier_sku" | "size" | "colour" | "account" | "ship_date";
  multiLast?: boolean;
  multiQtyBadge?: boolean;
  skuOverlay: boolean;
  captionInside?: boolean;
  captionScale?: number;
  captionFields?: Partial<LabelCaptionFields>;
  pageNumbering?: boolean;
  pageNumberStart?: number;
  topMessage?: string;
  topMessageBold?: boolean;
  storeQrUrl: string;
  reviewRequest: boolean;
  invoiceMode: "none" | "separate_a4" | "separate_thermal" | "after_label" | "below_label";
  invoiceScale?: number;
  summaryPage?: "none" | "included" | "separate";
  cropMode: "auto" | "custom";
  customBox: LabelCropBox;
  excludedPageIds?: string[];
  pageRotations?: Record<string, number>;
  pageRanges?: Record<string, string>;
  pageOrderIds?: string[];
  skuGroups?: Record<string, string>;
  skuSortMode?: "az" | "za" | "most_orders" | "fewest_orders";
  flaggedPlacement?: "usual" | "end";
}

export function parsePageRangeSpec(spec: string | undefined, maxPage: number): Set<number> | null {
  const clean = (spec || "").trim();
  if (!clean) return null;
  const set = new Set<number>();
  for (const part of clean.split(",")) {
    const seg = part.trim();
    const mRange = seg.match(/^(\d+)\s*-\s*(\d+)$/);
    if (mRange) {
      const a = Math.max(1, Number(mRange[1]));
      const b = Math.min(maxPage, Number(mRange[2]));
      for (let p = Math.min(a, b); p <= Math.max(a, b); p++) set.add(p);
    } else if (/^\d+$/.test(seg)) {
      const p = Number(seg);
      if (p >= 1 && p <= maxPage) set.add(p);
    }
  }
  return set.size ? set : null;
}

export interface LabelPageDetail {
  pageId: string;
  outputPage: number;
  detectedMarket: SupportedLabelMarket | "unknown";
  appliedMarket: SupportedLabelMarket;
  courier: string;
  sku: string;
  skus: string[];
  size: string;
  colour: string;
  soldBy: string;
  shipDate: string;
  qty: number;
  awb: string;
  orderId: string;
  buyerName: string;
  buyerPin: string;
  paymentMode: "COD" | "PREPAID" | "";
  multiQty: boolean;
  unrecognized: boolean;
  riskReasons: string[];
  fileName: string;
}

/**
 * Resolves exact crop margins per PDF page so mixed uploads (Meesho + Flipkart + Amazon + Snapdeal + AJIO)
 * and already-thermal 4x6 pages each receive tailored crop coordinates without slicing active content.
 */
export function resolveLabelCropBox(
  meta: Pick<ExtractedPdfPage, "detectedMarket" | "lines" | "width" | "height" | "geometry">,
  pageWidth: number,
  pageHeight: number,
  opts: Pick<LabelCropOptions, "market" | "cropMode" | "customBox"> & { invoiceMode?: LabelCropOptions["invoiceMode"] },
): { box: LabelCropBox; appliedMarket: SupportedLabelMarket; unrecognized: boolean } {
  const isForced = opts.market !== "auto";
  const detected: SupportedLabelMarket = meta.detectedMarket !== "unknown" ? meta.detectedMarket : "meesho";
  const appliedMarket: SupportedLabelMarket = isForced ? (opts.market as SupportedLabelMarket) : detected;

  if (opts.cropMode === "custom") {
    return { box: opts.customBox, appliedMarket, unrecognized: false };
  }

  // Already a single thermal label (e.g. 4x6 Amazon / AJIO label) -> preserve full label
  if (pageWidth <= 430 && pageHeight <= 540) {
    return { box: { topPct: 2, bottomPct: 2, leftPct: 2, rightPct: 2 }, appliedMarket, unrecognized: false };
  }

  // Safe guard: unrecognized full pages in Auto mode stay whole instead of blind 50% slicing
  if (!isForced && meta.detectedMarket === "unknown") {
    const cb = meta.geometry?.contentBox;
    if (cb && cb.top - cb.bottom > 80 && cb.right - cb.left > 80) {
      return {
        box: {
          topPct: Math.max(1, Math.floor(((pageHeight - cb.top - 4) / pageHeight) * 100)),
          bottomPct: Math.max(1, Math.floor(((cb.bottom - 4) / pageHeight) * 100)),
          leftPct: Math.max(1, Math.floor(((cb.left - 4) / pageWidth) * 100)),
          rightPct: Math.max(1, Math.floor(((pageWidth - cb.right - 4) / pageWidth) * 100)),
        },
        appliedMarket: "meesho",
        unrecognized: true,
      };
    }
    return { box: { topPct: 2, bottomPct: 2, leftPct: 2, rightPct: 2 }, appliedMarket: "meesho", unrecognized: true };
  }

  // Snapdeal: landscape sheet split vertically (label left half, invoice right half)
  if (appliedMarket === "snapdeal" || (pageWidth > pageHeight && appliedMarket !== "meesho")) {
    return { box: { topPct: 3, bottomPct: 4, leftPct: 2, rightPct: 50 }, appliedMarket, unrecognized: false };
  }

  // Locate optional horizontal Tax Invoice / Fold Here divider line Y from PDF text
  let splitBottomPct: number | null = null;
  for (const line of meta.lines || []) {
    if (
      line.y >= pageHeight * 0.25 &&
      line.y <= pageHeight * 0.65 &&
      /\b(tax\s*invoice|fold\s*here|cut\s*here|bill\s*of\s*supply|retail\s*invoice)\b/i.test(line.text)
    ) {
      const candidate = Math.round(((line.y + 12) / pageHeight) * 100);
      if (candidate >= 32 && candidate <= 64) {
        splitBottomPct = candidate;
        break;
      }
    }
  }

  // Meesho with keep-total summary (`below_label` / `separate_*`): cut right under the "Total" border rule via PDF geometry
  if (appliedMarket === "meesho" && opts.invoiceMode && opts.invoiceMode !== "none" && meta.geometry?.rules?.length) {
    const totalLine = (meta.lines || []).find((l) => /\btotal\b/i.test(l.text) && l.items.some((it) => it.x < 180));
    if (totalLine) {
      const belowRules = meta.geometry.rules.filter((r) => r.y < totalLine.y - 2).sort((a, b) => b.y - a.y);
      const cutRule = belowRules[1] || belowRules[0];
      if (cutRule) {
        const smartBottom = Math.max(8, Math.min(58, Math.floor(((cutRule.y - 4) / pageHeight) * 100)));
        return { box: { topPct: 3, bottomPct: smartBottom, leftPct: 3, rightPct: 3 }, appliedMarket, unrecognized: false };
      }
    }
  }

  if (appliedMarket === "flipkart") {
    const upperItems = (meta.lines || []).filter((l) => l.y > pageHeight * 0.52).flatMap((l) => l.items);
    const minX = upperItems.length ? Math.min(...upperItems.map((i) => i.x)) : 0;
    const isCenteredFlipkart = upperItems.length > 0 && minX >= pageWidth * 0.19;
    if (isCenteredFlipkart) {
      return {
        box: { topPct: 4, bottomPct: splitBottomPct ?? 52, leftPct: 24, rightPct: 24 },
        appliedMarket,
        unrecognized: false,
      };
    }
    return {
      box: { topPct: 4, bottomPct: splitBottomPct ?? 50, leftPct: 4, rightPct: 4 },
      appliedMarket,
      unrecognized: false,
    };
  }

  if (appliedMarket === "amazon" || appliedMarket === "ajio") {
    return {
      box: { topPct: 4, bottomPct: splitBottomPct ?? 49, leftPct: 4, rightPct: 4 },
      appliedMarket,
      unrecognized: false,
    };
  }

  return {
    box: { topPct: 4, bottomPct: splitBottomPct ?? 50, leftPct: 4, rightPct: 4 },
    appliedMarket,
    unrecognized: false,
  };
}

function formatStampTimestamp(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const hrs = now.getHours();
  const ampm = hrs >= 12 ? "PM" : "AM";
  const h12 = hrs % 12 === 0 ? 12 : hrs % 12;
  return `${pad(now.getDate())}-${pad(now.getMonth() + 1)}-${now.getFullYear()} ${pad(h12)}:${pad(now.getMinutes())} ${ampm}`;
}

function drawCaptionTable(
  page: PDFPage,
  dims: { x: number; y: number; width: number; height: number },
  meta: ExtractedPdfPage,
  stamp: string,
  fields: LabelCaptionFields,
  scale: number,
  fontBold: PDFFont,
  fontReg: PDFFont,
  onWhite = false,
) {
  if (onWhite) {
    page.drawRectangle({ x: dims.x, y: dims.y, width: dims.width, height: dims.height, color: rgb(1, 1, 1) });
  }
  page.drawRectangle({
    x: dims.x,
    y: dims.y,
    width: dims.width,
    height: dims.height,
    borderColor: rgb(0.08, 0.11, 0.18),
    borderWidth: 0.8,
  });

  const parts: string[] = [];
  if (fields.sku) parts.push(`SKU: ${meta.skus.length > 1 ? meta.skus.join(", ") : meta.sku}`);
  if (fields.size && meta.size) parts.push(`Size: ${meta.size}`);
  if (fields.colour && meta.colour) parts.push(`Col: ${meta.colour}`);
  if (fields.qty) parts.push(`QT: ${meta.qty}`);
  if (meta.paymentMode) parts.push(meta.paymentMode);
  if (fields.shipDate && meta.shipDate) parts.push(`Ship: ${meta.shipDate}`);
  if (fields.time) parts.push(stamp);

  const label = toWinAnsiSafe(parts.join("  |  ") || `SKU: ${meta.sku}`);
  const targetPt = Math.min(dims.height * 0.56, Math.max(6.8, 7.6 * scale));
  const maxChars = Math.max(18, Math.floor((dims.width - 10) / (targetPt * 0.54)));
  const shown = label.length > maxChars ? `${label.slice(0, maxChars - 3)}...` : label;

  page.drawText(shown, {
    x: dims.x + 5,
    y: dims.y + (dims.height - targetPt) / 2 + 1.5,
    size: targetPt,
    font: fontBold,
    color: rgb(0.04, 0.06, 0.12),
  });
  void fontReg;
}

function drawMultiQtyStamp(page: PDFPage, xLeft: number, yTop: number, qty: number, fontBold: PDFFont) {
  const txt = `QT: ${qty} CHECK!`;
  const w = Math.max(62, txt.length * 5.2 + 12);
  const h = 14;
  page.drawRectangle({
    x: xLeft,
    y: yTop - h,
    width: w,
    height: h,
    color: rgb(0.06, 0.09, 0.16),
    borderColor: rgb(0.95, 0.45, 0.08),
    borderWidth: 1,
  });
  page.drawText(txt, {
    x: xLeft + 6,
    y: yTop - h + 4,
    size: 7.6,
    font: fontBold,
    color: rgb(1, 0.92, 0.4),
  });
}

function drawPageNumberPill(page: PDFPage, xRight: number, yTop: number, num: number, fontBold: PDFFont) {
  const txt = String(num);
  const w = Math.max(18, txt.length * 6 + 10);
  const h = 14;
  page.drawRectangle({
    x: xRight - w,
    y: yTop - h,
    width: w,
    height: h,
    color: rgb(1, 1, 1),
    borderColor: rgb(0.06, 0.09, 0.16),
    borderWidth: 1,
  });
  page.drawText(txt, {
    x: xRight - w + Math.max(4, (w - txt.length * 5) / 2),
    y: yTop - h + 3.5,
    size: 8.5,
    font: fontBold,
    color: rgb(0.06, 0.09, 0.16),
  });
}

async function appendSummaryPdfPages(
  doc: PDFDocument,
  details: LabelPageDetail[],
  couriers: Record<string, number>,
  accounts: Record<string, number>,
  fontBold: PDFFont,
  fontReg: PDFFont,
  stamp: string,
) {
  let page = doc.addPage([595.28, 841.89]);
  const drawHeader = (pg: PDFPage, title: string) => {
    pg.drawRectangle({ x: 32, y: 780, width: 531, height: 34, color: rgb(0.06, 0.1, 0.18) });
    pg.drawText(toWinAnsiSafe(title), { x: 44, y: 793, size: 12, font: fontBold, color: rgb(1, 1, 1) });
    pg.drawText(toWinAnsiSafe(`Generated: ${stamp}  |  Total Parcels: ${details.length}`), {
      x: 340,
      y: 794,
      size: 8.5,
      font: fontReg,
      color: rgb(0.95, 0.78, 0.3),
    });
  };
  drawHeader(page, "SELLERKING DISPATCH SUMMARY & PICKLIST");

  let y = 760;
  page.drawText("1. COURIER HANDOVER COUNTS", { x: 32, y, size: 10, font: fontBold, color: rgb(0.06, 0.1, 0.18) });
  y -= 16;
  for (const [c, cnt] of Object.entries(couriers)) {
    page.drawText(toWinAnsiSafe(`- ${c}: ${cnt} parcel(s)`), { x: 42, y, size: 9, font: fontReg, color: rgb(0.15, 0.2, 0.3) });
    y -= 14;
  }

  const validAccts = Object.entries(accounts).filter(([k]) => k);
  if (validAccts.length) {
    y -= 8;
    page.drawText("2. SELLER ACCOUNT COUNTS", { x: 32, y, size: 10, font: fontBold, color: rgb(0.06, 0.1, 0.18) });
    y -= 16;
    for (const [acc, cnt] of validAccts) {
      page.drawText(toWinAnsiSafe(`- ${acc}: ${cnt} parcel(s)`), { x: 42, y, size: 9, font: fontReg, color: rgb(0.15, 0.2, 0.3) });
      y -= 14;
    }
  }

  y -= 10;
  page.drawText("3. SKU x SIZE PICKLIST MATRIX", { x: 32, y, size: 10, font: fontBold, color: rgb(0.06, 0.1, 0.18) });
  y -= 16;

  // Pivot SKUs by Size
  const sizeSet = new Set<string>();
  const pivot = new Map<string, { sku: string; colour: string; counts: Record<string, number>; total: number }>();
  for (const d of details) {
    const sz = d.size || "-";
    sizeSet.add(sz);
    const key = `${d.sku}||${d.colour}`;
    const entry = pivot.get(key) || { sku: d.sku, colour: d.colour, counts: {}, total: 0 };
    entry.counts[sz] = (entry.counts[sz] || 0) + d.qty;
    entry.total += d.qty;
    pivot.set(key, entry);
  }
  const sizes = [...sizeSet].sort(compareSizeLabels).slice(0, 7);

  const drawTableHeader = (pg: PDFPage, yy: number) => {
    pg.drawRectangle({ x: 32, y: yy - 4, width: 531, height: 18, color: rgb(0.94, 0.96, 0.98) });
    pg.drawText("SKU", { x: 36, y: yy + 1, size: 8.5, font: fontBold });
    pg.drawText("Colour", { x: 215, y: yy + 1, size: 8.5, font: fontBold });
    sizes.forEach((s, idx) => pg.drawText(toWinAnsiSafe(s), { x: 285 + idx * 34, y: yy + 1, size: 8.5, font: fontBold }));
    pg.drawText("Total", { x: 530, y: yy + 1, size: 8.5, font: fontBold });
  };
  drawTableHeader(page, y);
  y -= 20;

  for (const row of [...pivot.values()].sort((a, b) => naturalCollator.compare(a.sku, b.sku))) {
    if (y < 60) {
      page = doc.addPage([595.28, 841.89]);
      drawHeader(page, "DISPATCH PICKLIST (CONTD.)");
      y = 755;
      drawTableHeader(page, y);
      y -= 20;
    }
    page.drawText(toWinAnsiSafe(row.sku).slice(0, 34), { x: 36, y, size: 8.5, font: fontBold });
    page.drawText(toWinAnsiSafe(row.colour || "-").slice(0, 12), { x: 215, y, size: 8.5, font: fontReg });
    sizes.forEach((s, idx) => {
      const cnt = row.counts[s] || 0;
      page.drawText(cnt ? String(cnt) : "-", { x: 288 + idx * 34, y, size: 8.5, font: cnt ? fontBold : fontReg });
    });
    page.drawText(String(row.total), { x: 534, y, size: 8.5, font: fontBold });
    page.drawLine({ start: { x: 32, y: y - 4 }, end: { x: 563, y: y - 4 }, thickness: 0.4, color: rgb(0.88, 0.9, 0.94) });
    y -= 16;
  }

  const flagged = details.filter((d) => d.riskReasons.length > 0);
  if (flagged.length && y > 90) {
    y -= 12;
    page.drawText("4. ORDERS TO CHECK BEFORE PACKING", { x: 32, y, size: 10, font: fontBold, color: rgb(0.75, 0.12, 0.18) });
    y -= 14;
    for (const f of flagged.slice(0, 12)) {
      if (y < 40) break;
      page.drawText(toWinAnsiSafe(`- ${f.orderId || f.awb || f.sku} (${f.buyerName || "Buyer"}): ${f.riskReasons.join(", ")}`).slice(0, 95), {
        x: 40,
        y,
        size: 8,
        font: fontReg,
        color: rgb(0.6, 0.1, 0.15),
      });
      y -= 13;
    }
  }
}

export async function cropShippingLabelsPdf(
  files: File[],
  opts: LabelCropOptions,
): Promise<{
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
}> {
  interface PageRef {
    pageId: string;
    srcDoc: PDFDocument;
    pageIndex: number;
    pairedInvoice?: { srcDoc: PDFDocument; pageIndex: number };
    meta: ExtractedPdfPage;
    fileName: string;
  }

  const excludedSet = new Set(opts.excludedPageIds || []);
  const rotations = opts.pageRotations || {};
  const loaded: PageRef[] = [];
  const standaloneInvoices: Array<{ srcDoc: PDFDocument; pageIndex: number }> = [];
  const fallbackMarket = opts.market === "auto" ? "unknown" : opts.market;

  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const metas = await extractPdfPages(bytes);
    const allowedPages = parsePageRangeSpec(opts.pageRanges?.[file.name], srcDoc.getPageCount());

    for (let i = 0; i < srcDoc.getPageCount(); i++) {
      if (allowedPages && !allowedPages.has(i + 1)) continue;
      const m: ExtractedPdfPage = metas[i] || {
        pageNumber: i + 1,
        text: "",
        lines: [],
        width: 595,
        height: 842,
        detectedMarket: fallbackMarket,
        courier: "Standard Courier",
        awb: "",
        orderId: "",
        sku: "SKU",
        skus: ["SKU"],
        size: "",
        colour: "",
        qty: 1,
        soldBy: "",
        shipDate: "",
        buyerName: "",
        buyerPin: "",
        buyerPhone: "",
        paymentMode: "",
        hasInvoice: false,
        isInvoiceOnly: false,
        multiQty: false,
      };

      // Skip Amazon/AJIO standalone invoice pages here; pair with immediately preceding label if possible
      if (m.isInvoiceOnly) {
        const prev = loaded[loaded.length - 1];
        if (prev && !prev.pairedInvoice && (prev.meta.detectedMarket === "amazon" || prev.meta.detectedMarket === "ajio")) {
          prev.pairedInvoice = { srcDoc, pageIndex: i };
          if (m.sku && m.sku !== "GEN-SKU") {
            prev.meta.sku = m.sku;
            prev.meta.skus = m.skus;
          }
          if (!prev.meta.size && m.size) prev.meta.size = m.size;
          if (!prev.meta.colour && m.colour) prev.meta.colour = m.colour;
          if (m.qty > prev.meta.qty) {
            prev.meta.qty = m.qty;
            prev.meta.multiQty = m.qty > 1 || prev.meta.skus.length > 1;
          }
          if (!prev.meta.soldBy && m.soldBy) prev.meta.soldBy = m.soldBy;
        } else {
          standaloneInvoices.push({ srcDoc, pageIndex: i });
        }
        continue;
      }

      const pageId = `${file.name}#${i}`;
      loaded.push({ pageId, srcDoc, pageIndex: i, meta: m, fileName: file.name });
    }
  }

  // Flag potential repeat / risky orders across active batch
  const buyerKeyCounts: Record<string, number> = {};
  for (const ref of loaded) {
    if (ref.meta.buyerName && ref.meta.buyerPin) {
      const k = `${ref.meta.buyerName.toLowerCase()}|${ref.meta.buyerPin}`;
      buyerKeyCounts[k] = (buyerKeyCounts[k] || 0) + 1;
    }
  }

  const getPriorityCourierRank = (c: string) => {
    const idx = COURIER_PRIORITY.indexOf(c);
    return idx >= 0 ? idx : COURIER_PRIORITY.length;
  };

  // Optional SKU group aliasing (LabelCropPro SKU groups)
  const skuGroupMap: Record<string, string> = {};
  if (opts.skuGroups) {
    for (const [k, v] of Object.entries(opts.skuGroups)) {
      skuGroupMap[k.trim().toUpperCase()] = v.trim();
    }
  }
  const canonicalSku = (sku: string) => skuGroupMap[sku.trim().toUpperCase()] || sku;

  const skuOrderCounts: Record<string, number> = {};
  for (const ref of loaded) {
    const cSku = canonicalSku(ref.meta.sku);
    skuOrderCounts[cSku] = (skuOrderCounts[cSku] || 0) + 1;
  }

  const compareSkus = (skuA: string, skuB: string) => {
    const cA = canonicalSku(skuA);
    const cB = canonicalSku(skuB);
    const mode = opts.skuSortMode || "az";
    if (mode === "za") return naturalCollator.compare(cB, cA);
    if (mode === "most_orders") return (skuOrderCounts[cB] || 0) - (skuOrderCounts[cA] || 0) || naturalCollator.compare(cA, cB);
    if (mode === "fewest_orders") return (skuOrderCounts[cA] || 0) - (skuOrderCounts[cB] || 0) || naturalCollator.compare(cA, cB);
    return naturalCollator.compare(cA, cB);
  };

  const isFlaggedRef = (ref: PageRef) => {
    const k = ref.meta.buyerName && ref.meta.buyerPin ? `${ref.meta.buyerName.toLowerCase()}|${ref.meta.buyerPin}` : "";
    return (k && (buyerKeyCounts[k] || 0) > 1) || ref.meta.multiQty;
  };

  let sortedAll = [...loaded].sort((a, b) => {
    if (opts.flaggedPlacement === "end" && isFlaggedRef(a) !== isFlaggedRef(b)) {
      return isFlaggedRef(a) ? 1 : -1;
    }
    if (opts.multiLast && a.meta.multiQty !== b.meta.multiQty) {
      return a.meta.multiQty ? 1 : -1;
    }
    switch (opts.sortBy) {
      case "courier":
        return getPriorityCourierRank(a.meta.courier) - getPriorityCourierRank(b.meta.courier) || naturalCollator.compare(a.meta.courier, b.meta.courier);
      case "sku":
        return compareSkus(a.meta.sku, b.meta.sku) || naturalCollator.compare(a.meta.colour, b.meta.colour) || compareSizeLabels(a.meta.size, b.meta.size);
      case "size":
        return compareSizeLabels(a.meta.size, b.meta.size) || compareSkus(a.meta.sku, b.meta.sku);
      case "colour":
        return naturalCollator.compare(a.meta.colour || "~", b.meta.colour || "~") || compareSkus(a.meta.sku, b.meta.sku);
      case "account":
        return naturalCollator.compare(a.meta.soldBy || "~", b.meta.soldBy || "~") || compareSkus(a.meta.sku, b.meta.sku);
      case "ship_date":
        return naturalCollator.compare(a.meta.shipDate || "~", b.meta.shipDate || "~") || compareSkus(a.meta.sku, b.meta.sku);
      case "courier_sku":
        return (
          getPriorityCourierRank(a.meta.courier) - getPriorityCourierRank(b.meta.courier) ||
          naturalCollator.compare(a.meta.courier, b.meta.courier) ||
          compareSkus(a.meta.sku, b.meta.sku) ||
          compareSizeLabels(a.meta.size, b.meta.size)
        );
      default:
        return 0;
    }
  });

  if (opts.pageOrderIds?.length) {
    const byId = new Map<string, PageRef>();
    for (const r of sortedAll) byId.set(r.pageId, r);
    const reordered: PageRef[] = [];
    for (const pid of opts.pageOrderIds) {
      const baseId = pid.includes("::dup") ? pid.split("::dup")[0] : pid;
      const hit = byId.get(baseId);
      if (hit) reordered.push({ ...hit, pageId: pid });
    }
    if (reordered.length > 0) sortedAll = reordered;
  }

  const activeRefs = sortedAll.filter((r) => !excludedSet.has(r.pageId));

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

  const captionFields: LabelCaptionFields = {
    sku: opts.captionFields?.sku ?? true,
    size: opts.captionFields?.size ?? true,
    colour: opts.captionFields?.colour ?? true,
    qty: opts.captionFields?.qty ?? true,
    time: opts.captionFields?.time ?? true,
    shipDate: opts.captionFields?.shipDate ?? true,
  };
  const captionScale = Math.max(1, Math.min(3.0, opts.captionScale ?? 1.2));
  const topMessage = (opts.topMessage || "").trim();
  const stamp = formatStampTimestamp();

  const couriers: Record<string, number> = {};
  const accounts: Record<string, number> = {};
  const skus: Record<string, number> = {};
  const markets: Record<string, number> = {};
  const pageDetails: LabelPageDetail[] = [];

  const gridConfig =
    opts.printSize === "a4_4up"
      ? { cols: 2, rows: 2 }
      : opts.printSize === "a4_6up"
        ? { cols: 2, rows: 3 }
        : opts.printSize === "a4_6up_land"
          ? { cols: 3, rows: 2 }
          : opts.printSize === "a4_8up"
            ? { cols: 2, rows: 4 }
            : null;

  const targetDims =
    opts.printSize === "thermal_3x5"
      ? { w: 216, h: 360 }
      : opts.printSize === "thermal_4x4"
        ? { w: 288, h: 288 }
        : { w: 288, h: 432 };

  const computeRiskReasons = (ref: PageRef) => {
    const reasons: string[] = [];
    if (ref.meta.buyerName && ref.meta.buyerPin) {
      const k = `${ref.meta.buyerName.toLowerCase()}|${ref.meta.buyerPin}`;
      if ((buyerKeyCounts[k] || 0) > 1) reasons.push(`Duplicate buyer+PIN (${buyerKeyCounts[k]}x)`);
    }
    if (ref.meta.multiQty) reasons.push(`Multi-item (${ref.meta.qty} pcs)`);
    return reasons;
  };

  if (gridConfig) {
    const A4_W = 595.28;
    const A4_H = 841.89;
    const outer = 10;
    const gap = 8;
    const cellW = (A4_W - outer * 2 - gap * (gridConfig.cols - 1)) / gridConfig.cols;
    const cellH = (A4_H - outer * 2 - gap * (gridConfig.rows - 1)) / gridConfig.rows;
    const perPage = gridConfig.cols * gridConfig.rows;

    let slotIdx = 0;
    let currentPage: PDFPage | null = null;

    const drawGridGuides = (pg: PDFPage, filledOnSheet: number) => {
      for (let c = 1; c < gridConfig.cols && filledOnSheet > c; c++) {
        const gx = outer + c * cellW + (c - 0.5) * gap;
        pg.drawLine({ start: { x: gx, y: outer }, end: { x: gx, y: A4_H - outer }, thickness: 0.5, dashArray: [4, 3], color: rgb(0.65, 0.7, 0.78) });
      }
      for (let r = 1; r < gridConfig.rows && filledOnSheet > r * gridConfig.cols; r++) {
        const gy = A4_H - outer - r * cellH - (r - 0.5) * gap;
        pg.drawLine({ start: { x: outer, y: gy }, end: { x: A4_W - outer, y: gy }, thickness: 0.5, dashArray: [4, 3], color: rgb(0.65, 0.7, 0.78) });
      }
    };

    for (const ref of activeRefs) {
      const slot = slotIdx % perPage;
      if (slot === 0) {
        if (currentPage) drawGridGuides(currentPage, perPage);
        currentPage = outPdf.addPage([A4_W, A4_H]);
      }
      const col = slot % gridConfig.cols;
      const row = Math.floor(slot / gridConfig.cols);
      const cellX = outer + col * (cellW + gap);
      const cellY = A4_H - outer - (row + 1) * cellH - row * gap;

      const srcPage = ref.srcDoc.getPage(ref.pageIndex);
      const { width, height } = srcPage.getSize();
      const { box: cropBox, appliedMarket, unrecognized } = resolveLabelCropBox(ref.meta, width, height, opts);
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

      const topBar = topMessage ? 14 : 0;
      const capH = opts.skuOverlay ? Math.min(34, 18 * captionScale) : 0;
      const imgAvailH = cellH - topBar - capH - 4;
      const rot = (rotations[ref.pageId] || 0) % 360;
      const turn = rot === 90 || rot === 270;
      const eW = turn ? embedded.height : embedded.width;
      const eH = turn ? embedded.width : embedded.height;
      const sc = Math.min((cellW - 6) / eW, imgAvailH / eH);

      if (topMessage && currentPage) {
        currentPage.drawText(toWinAnsiSafe(topMessage).slice(0, 48), {
          x: cellX + 4,
          y: cellY + cellH - 11,
          size: 7.5,
          font: opts.topMessageBold ? fontBold : fontReg,
          color: rgb(0.08, 0.1, 0.16),
        });
      }

      if (currentPage) {
        const drawW = embedded.width * sc;
        const drawH = embedded.height * sc;
        const baseX = cellX + (cellW - (turn ? drawH : drawW)) / 2;
        const baseY = cellY + capH + (imgAvailH - (turn ? drawW : drawH)) / 2;
        currentPage.drawPage(embedded, {
          x: rot === 90 ? baseX + drawH : baseX,
          y: rot === 270 ? baseY + drawW : rot === 180 ? baseY + drawH : baseY,
          width: drawW,
          height: drawH,
          rotate: rot ? degrees(rot === 90 ? -90 : rot === 270 ? 90 : 180) : undefined,
        });

        if (opts.skuOverlay) {
          drawCaptionTable(
            currentPage,
            { x: cellX + 2, y: cellY + 2, width: cellW - 4, height: capH - 2 },
            ref.meta,
            stamp,
            captionFields,
            Math.min(1.2, captionScale),
            fontBold,
            fontReg,
          );
        }

        if (opts.multiQtyBadge !== false && ref.meta.multiQty) {
          drawMultiQtyStamp(currentPage, cellX + 4, cellY + cellH - 4, ref.meta.qty, fontBold);
        }

        if (opts.pageNumbering) {
          drawPageNumberPill(currentPage, cellX + cellW - 4, cellY + cellH - 4, (opts.pageNumberStart || 1) + slotIdx, fontBold);
        }
      }

      const risks = computeRiskReasons(ref);
      couriers[ref.meta.courier] = (couriers[ref.meta.courier] || 0) + 1;
      if (ref.meta.soldBy) accounts[ref.meta.soldBy] = (accounts[ref.meta.soldBy] || 0) + 1;
      skus[ref.meta.sku] = (skus[ref.meta.sku] || 0) + ref.meta.qty;
      markets[appliedMarket] = (markets[appliedMarket] || 0) + 1;
      pageDetails.push({
        pageId: ref.pageId,
        outputPage: outPdf.getPageCount(),
        detectedMarket: ref.meta.detectedMarket,
        appliedMarket,
        courier: ref.meta.courier,
        sku: ref.meta.sku,
        skus: ref.meta.skus,
        size: ref.meta.size,
        colour: ref.meta.colour,
        soldBy: ref.meta.soldBy,
        shipDate: ref.meta.shipDate,
        qty: ref.meta.qty,
        awb: ref.meta.awb,
        orderId: ref.meta.orderId,
        buyerName: ref.meta.buyerName,
        buyerPin: ref.meta.buyerPin,
        paymentMode: ref.meta.paymentMode,
        multiQty: ref.meta.multiQty,
        unrecognized,
        riskReasons: risks,
        fileName: ref.fileName,
      });
      slotIdx++;
    }
    if (currentPage) drawGridGuides(currentPage, slotIdx % perPage || perPage);
  } else {
    let idx = 0;
    for (const ref of activeRefs) {
      const srcPage = ref.srcDoc.getPage(ref.pageIndex);
      const { width, height } = srcPage.getSize();
      const { box: cropBox, appliedMarket, unrecognized } = resolveLabelCropBox(ref.meta, width, height, opts);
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

      const rot = (rotations[ref.pageId] || 0) % 360;
      const turn = rot === 90 || rot === 270;
      const eW = turn ? embedded.height : embedded.width;
      const eH = turn ? embedded.width : embedded.height;

      const pageW = opts.printSize === "exact_crop" ? Math.max(180, eW + 16) : targetDims.w;
      const useInsideAmazon = Boolean(opts.captionInside && appliedMarket === "amazon");
      const topReserve = topMessage ? 16 : 6;
      const capReserve = opts.skuOverlay && !useInsideAmazon ? Math.round(20 * captionScale) : 0;
      const footerReserve = opts.reviewRequest || qrImg ? (qrImg ? 42 : 16) : 6;
      const invBelowReserve = opts.invoiceMode === "below_label" ? Math.round(128 * (opts.invoiceScale ?? 1)) : 0;
      const totalBottomReserve = capReserve + footerReserve + invBelowReserve;

      const pageH =
        opts.printSize === "exact_crop" ? Math.max(200, eH + topReserve + totalBottomReserve + 8) : targetDims.h;

      const page = outPdf.addPage([pageW, pageH]);
      const availH = pageH - totalBottomReserve - topReserve;
      const availW = pageW - 14;
      const scale = Math.min(availW / eW, availH / eH);

      if (topMessage) {
        page.drawText(toWinAnsiSafe(topMessage).slice(0, 62), {
          x: 8,
          y: pageH - 12,
          size: 8.5,
          font: opts.topMessageBold ? fontBold : fontReg,
          color: rgb(0.06, 0.09, 0.16),
        });
      }

      const drawW = embedded.width * scale;
      const drawH = embedded.height * scale;
      const showW = turn ? drawH : drawW;
      const showH = turn ? drawW : drawH;
      const lblX = (pageW - showW) / 2;
      const lblY = pageH - topReserve - showH;

      page.drawPage(embedded, {
        x: rot === 90 ? lblX + drawH : rot === 180 ? lblX + drawW : lblX,
        y: rot === 270 ? lblY + drawW : rot === 180 ? lblY + drawH : lblY,
        width: drawW,
        height: drawH,
        rotate: rot ? degrees(rot === 90 ? -90 : rot === 270 ? 90 : 180) : undefined,
      });

      if (opts.invoiceMode === "below_label") {
        const invSrcPage = ref.pairedInvoice ? ref.pairedInvoice.srcDoc.getPage(ref.pairedInvoice.pageIndex) : srcPage;
        const invBox = ref.pairedInvoice
          ? { left: 10, bottom: 10, right: invSrcPage.getSize().width - 10, top: invSrcPage.getSize().height - 10 }
          : { left: 10, bottom: 10, right: width - 10, top: Math.max(40, bottom) };
        const invSlice = await outPdf.embedPage(invSrcPage, invBox);
        const invScale = Math.min(availW / invSlice.width, Math.max(50, invBelowReserve - 6) / invSlice.height);
        page.drawPage(invSlice, {
          x: (pageW - invSlice.width * invScale) / 2,
          y: capReserve + footerReserve + 2,
          width: invSlice.width * invScale,
          height: invSlice.height * invScale,
        });
      }

      if (opts.skuOverlay) {
        if (useInsideAmazon) {
          drawCaptionTable(
            page,
            { x: lblX + showW * 0.05, y: lblY + showH * 0.16, width: showW * 0.9, height: Math.max(18, showH * 0.08) },
            ref.meta,
            stamp,
            captionFields,
            1.0,
            fontBold,
            fontReg,
            true,
          );
        } else {
          drawCaptionTable(
            page,
            { x: 7, y: footerReserve + 2, width: pageW - 14 - (qrImg ? 42 : 0), height: Math.max(18, capReserve - 4) },
            ref.meta,
            stamp,
            captionFields,
            captionScale,
            fontBold,
            fontReg,
          );
        }
      }

      if (opts.reviewRequest) {
        page.drawText("Loved your order? Leave a 5-star review!", {
          x: 8,
          y: 6,
          size: 7.2,
          font: fontReg,
          color: rgb(0.2, 0.25, 0.35),
        });
      }

      if (qrImg) {
        page.drawImage(qrImg, { x: pageW - 44, y: 5, width: 37, height: 37 });
      }

      if (opts.multiQtyBadge !== false && ref.meta.multiQty) {
        drawMultiQtyStamp(page, 7, pageH - 5, ref.meta.qty, fontBold);
      }

      if (opts.pageNumbering) {
        drawPageNumberPill(page, pageW - 7, pageH - 5, (opts.pageNumberStart || 1) + idx, fontBold);
      }

      if (opts.invoiceMode === "after_label") {
        const invSrcPage = ref.pairedInvoice ? ref.pairedInvoice.srcDoc.getPage(ref.pairedInvoice.pageIndex) : srcPage;
        const invSize = invSrcPage.getSize();
        const invPage = outPdf.addPage([pageW, pageH]);
        const invSlice = await outPdf.embedPage(
          invSrcPage,
          ref.pairedInvoice
            ? { left: 10, bottom: 10, right: invSize.width - 10, top: invSize.height - 10 }
            : { left: 10, bottom: 10, right: width - 10, top: Math.max(40, bottom) },
        );
        const s2 = Math.min((pageW - 20) / invSlice.width, (pageH - 20) / invSlice.height);
        invPage.drawPage(invSlice, {
          x: (pageW - invSlice.width * s2) / 2,
          y: pageH - invSlice.height * s2 - 10,
          width: invSlice.width * s2,
          height: invSlice.height * s2,
        });
      }

      if (invPdf) {
        const invDims = opts.invoiceMode === "separate_thermal" ? [288, 432] : [595.28, 841.89];
        const invSrcPage = ref.pairedInvoice ? ref.pairedInvoice.srcDoc.getPage(ref.pairedInvoice.pageIndex) : srcPage;
        const invSize = invSrcPage.getSize();
        const ip = invPdf.addPage([invDims[0], invDims[1]]);
        const embInv = await invPdf.embedPage(
          invSrcPage,
          ref.pairedInvoice
            ? { left: 10, bottom: 10, right: invSize.width - 10, top: invSize.height - 10 }
            : { left: 10, bottom: 10, right: width - 10, top: Math.max(40, bottom) },
        );
        const sInv = Math.min((invDims[0] - 24) / embInv.width, (invDims[1] - 24) / embInv.height);
        ip.drawPage(embInv, {
          x: (invDims[0] - embInv.width * sInv) / 2,
          y: invDims[1] - embInv.height * sInv - 12,
          width: embInv.width * sInv,
          height: embInv.height * sInv,
        });
      }

      const risks = computeRiskReasons(ref);
      couriers[ref.meta.courier] = (couriers[ref.meta.courier] || 0) + 1;
      if (ref.meta.soldBy) accounts[ref.meta.soldBy] = (accounts[ref.meta.soldBy] || 0) + 1;
      skus[ref.meta.sku] = (skus[ref.meta.sku] || 0) + ref.meta.qty;
      markets[appliedMarket] = (markets[appliedMarket] || 0) + 1;
      pageDetails.push({
        pageId: ref.pageId,
        outputPage: pageDetails.length + 1,
        detectedMarket: ref.meta.detectedMarket,
        appliedMarket,
        courier: ref.meta.courier,
        sku: ref.meta.sku,
        skus: ref.meta.skus,
        size: ref.meta.size,
        colour: ref.meta.colour,
        soldBy: ref.meta.soldBy,
        shipDate: ref.meta.shipDate,
        qty: ref.meta.qty,
        awb: ref.meta.awb,
        orderId: ref.meta.orderId,
        buyerName: ref.meta.buyerName,
        buyerPin: ref.meta.buyerPin,
        paymentMode: ref.meta.paymentMode,
        multiQty: ref.meta.multiQty,
        unrecognized,
        riskReasons: risks,
        fileName: ref.fileName,
      });
      idx++;
    }
  }

  for (const si of standaloneInvoices) {
    if (invPdf) {
      const [copied] = await invPdf.copyPages(si.srcDoc, [si.pageIndex]);
      invPdf.addPage(copied);
    }
  }

  let summaryPdfBytes: Uint8Array | null = null;
  if (opts.summaryPage === "included" && pageDetails.length > 0) {
    await appendSummaryPdfPages(outPdf, pageDetails, couriers, accounts, fontBold, fontReg, stamp);
  } else if (opts.summaryPage === "separate" && pageDetails.length > 0) {
    const sDoc = await PDFDocument.create();
    const sBold = await sDoc.embedFont(StandardFonts.HelveticaBold);
    const sReg = await sDoc.embedFont(StandardFonts.Helvetica);
    await appendSummaryPdfPages(sDoc, pageDetails, couriers, accounts, sBold, sReg, stamp);
    summaryPdfBytes = await sDoc.save();
  }

  // Exact print scale & tray selection viewer preferences (prevents shrink-to-fit label distortion)
  try {
    outPdf.catalog.set(
      PDFName.of("ViewerPreferences"),
      outPdf.context.obj({
        PrintScaling: PDFName.of("None"),
        ...(gridConfig ? { PickTrayByPDFSize: true } : {}),
      }),
    );
  } catch {}

  return {
    labelPdf: await outPdf.save(),
    invoicePdf: invPdf ? await invPdf.save() : null,
    summaryPdf: summaryPdfBytes,
    summary: {
      totalLabels: pageDetails.length,
      unrecognizedCount: pageDetails.filter((d) => d.unrecognized).length,
      flaggedCount: pageDetails.filter((d) => d.riskReasons.length > 0).length,
      couriers,
      accounts,
      skus,
      markets,
      pageDetails,
    },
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
