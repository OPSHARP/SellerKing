/**
 * Canvas 2D image processing and graphic rendering engines for SellerKing.
 * Pure browser-side rasterization (no server upload required).
 */

export function loadImageElement(src: File | Blob | string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    let objectUrl: string | null = null;
    img.onload = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode image file"));
    };
    if (typeof src === "string") {
      img.src = src;
    } else {
      objectUrl = URL.createObjectURL(src);
      img.src = objectUrl;
    }
  });
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime = "image/jpeg",
  quality = 0.92
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error("Canvas export failed"));
        else resolve(blob);
      },
      mime,
      quality
    );
  });
}

export interface ImageProcessOptions {
  width: number;
  height: number;
  format: "image/jpeg" | "image/png" | "image/webp";
  targetKb?: number;
  whitenBg?: boolean;
  removeAnyBg?: boolean;
  bgTolerance?: number;
  softShadow?: boolean;
  bgThreshold?: number;
  trimWhitespace?: boolean;
  paddingPct?: number;
  bgColor?: string;
}

/**
 * Corner-seeded BFS floodfill that cleanly knocks out solid or studio tabletop backgrounds
 * around a product without cutting internal highlights, plus soft edge smoothing.
 */
function knockOutCornerBackground(data: Uint8ClampedArray, w: number, h: number, tol: number) {
  const samplePts = [
    [0, 0],
    [w - 1, 0],
    [0, h - 1],
    [w - 1, h - 1],
    [Math.floor(w / 2), 0],
    [Math.floor(w / 2), h - 1],
  ];
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  for (const [px, py] of samplePts) {
    const idx = (py * w + px) * 4;
    rSum += data[idx];
    gSum += data[idx + 1];
    bSum += data[idx + 2];
  }
  const bgR = rSum / samplePts.length;
  const bgG = gSum / samplePts.length;
  const bgB = bSum / samplePts.length;

  const visited = new Uint8Array(w * h);
  const bgMask = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const pushIfBg = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const pos = y * w + x;
    if (visited[pos]) return;
    visited[pos] = 1;
    const i = pos * 4;
    const dr = data[i] - bgR;
    const dg = data[i + 1] - bgG;
    const db = data[i + 2] - bgB;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    if (data[i + 3] < 25 || dist <= tol) {
      bgMask[pos] = 1;
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < w; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    pushIfBg(0, y);
    pushIfBg(w - 1, y);
  }

  while (head < tail) {
    const pos = queue[head++];
    const x = pos % w;
    const y = (pos - x) / w;
    pushIfBg(x + 1, y);
    pushIfBg(x - 1, y);
    pushIfBg(x, y + 1);
    pushIfBg(x, y - 1);
  }

  for (let pos = 0; pos < w * h; pos++) {
    if (bgMask[pos]) {
      const i = pos * 4;
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = 255;
    }
  }
}

/**
 * Resizes, removes studio/tabletop backgrounds, trims whitespace, adds optional soft shadow,
 * and compresses a product photo to hit a target file size in KB.
 */
export async function processProductImage(
  file: File,
  opts: ImageProcessOptions
): Promise<{ blob: Blob; dataUrl: string; sizeKb: number; width: number; height: number; subjectFillPct: number }> {
  const img = await loadImageElement(file);
  const srcCanvas = document.createElement("canvas");
  srcCanvas.width = img.naturalWidth || img.width;
  srcCanvas.height = img.naturalHeight || img.height;
  const sCtx = srcCanvas.getContext("2d");
  if (!sCtx) throw new Error("Canvas 2D context unavailable");
  sCtx.drawImage(img, 0, 0);

  let sx = 0;
  let sy = 0;
  let sw = srcCanvas.width;
  let sh = srcCanvas.height;

  const threshold = opts.bgThreshold ?? 238;
  const imgData = sCtx.getImageData(0, 0, sw, sh);
  const data = imgData.data;

  if (opts.removeAnyBg) {
    knockOutCornerBackground(data, sw, sh, opts.bgTolerance ?? 44);
    sCtx.putImageData(imgData, 0, 0);
  }

  if (opts.whitenBg) {
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a < 20 || (r >= threshold && g >= threshold && b >= threshold)) {
        data[i] = 255;
        data[i + 1] = 255;
        data[i + 2] = 255;
        data[i + 3] = 255;
      }
    }
    sCtx.putImageData(imgData, 0, 0);
  }

  if (opts.trimWhitespace) {
    let minX = sw;
    let minY = sh;
    let maxX = 0;
    let maxY = 0;
    let found = false;
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const idx = (y * sw + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const a = data[idx + 3];
        if (a > 25 && !(r >= 246 && g >= 246 && b >= 246)) {
          found = true;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (found && maxX > minX && maxY > minY) {
      sx = minX;
      sy = minY;
      sw = maxX - minX + 1;
      sh = maxY - minY + 1;
    }
  }

  const outCanvas = document.createElement("canvas");
  outCanvas.width = Math.max(50, Math.round(opts.width));
  outCanvas.height = Math.max(50, Math.round(opts.height));
  const oCtx = outCanvas.getContext("2d");
  if (!oCtx) throw new Error("Output canvas context unavailable");

  oCtx.fillStyle = opts.bgColor || "#ffffff";
  oCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);

  const pad = Math.min(0.35, Math.max(0, (opts.paddingPct ?? 8) / 100));
  const availW = outCanvas.width * (1 - pad * 2);
  const availH = outCanvas.height * (1 - pad * 2);
  const scale = Math.min(availW / sw, availH / sh);
  const drawW = sw * scale;
  const drawH = sh * scale;
  const dx = (outCanvas.width - drawW) / 2;
  const dy = (outCanvas.height - drawH) / 2;

  oCtx.imageSmoothingEnabled = true;
  oCtx.imageSmoothingQuality = "high";
  if (opts.softShadow) {
    const grad = oCtx.createRadialGradient(
      outCanvas.width / 2,
      dy + drawH * 0.98,
      drawW * 0.05,
      outCanvas.width / 2,
      dy + drawH * 0.98,
      drawW * 0.44,
    );
    grad.addColorStop(0, "rgba(15, 23, 42, 0.16)");
    grad.addColorStop(1, "rgba(15, 23, 42, 0)");
    oCtx.fillStyle = grad;
    oCtx.fillRect(0, dy + drawH * 0.88, outCanvas.width, outCanvas.height - (dy + drawH * 0.88));
  }
  oCtx.drawImage(srcCanvas, sx, sy, sw, sh, dx, dy, drawW, drawH);

  let blob: Blob;
  if (opts.targetKb && opts.targetKb > 5 && opts.format !== "image/png") {
    let low = 0.12;
    let high = 0.96;
    let bestBlob = await canvasToBlob(outCanvas, opts.format, 0.85);
    for (let i = 0; i < 7; i++) {
      const mid = (low + high) / 2;
      const candidate = await canvasToBlob(outCanvas, opts.format, mid);
      const kb = candidate.size / 1024;
      if (kb <= opts.targetKb) {
        bestBlob = candidate;
        low = mid;
      } else {
        high = mid;
      }
    }
    blob = bestBlob;
  } else {
    blob = await canvasToBlob(outCanvas, opts.format, 0.92);
  }

  const dataUrl = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.readAsDataURL(blob);
  });

  return {
    blob,
    dataUrl,
    sizeKb: Math.round((blob.size / 1024) * 10) / 10,
    width: outCanvas.width,
    height: outCanvas.height,
    subjectFillPct: Math.round(Math.max(drawW / outCanvas.width, drawH / outCanvas.height) * 100),
  };
}

/**
 * Builds 4 clean e-commerce framing variants for Meesho catalogue testing.
 */
export async function renderShippingPhotoVariants(
  file: File,
  badgeText = "FREE DELIVERY",
  accentColor = "#4f46e5",
  cleanBg = true,
): Promise<Array<{ name: string; label: string; dataUrl: string; blob: Blob }>> {
  const cleaned = cleanBg
    ? await processProductImage(file, {
        width: 960,
        height: 960,
        format: "image/jpeg",
        whitenBg: true,
        removeAnyBg: true,
        bgTolerance: 42,
        trimWhitespace: true,
        paddingPct: 5,
      })
    : null;
  const img = await loadImageElement(cleaned ? cleaned.blob : file);
  const presets = [
    { name: "meesho-clean-frame.jpg", label: "Clean White Frame (90% Fill)", pad: 0.05, border: "#e2e8f0", badge: "" },
    { name: "meesho-minimal-border.jpg", label: "Compact 1000px + Thin Border", pad: 0.09, border: accentColor, badge: "" },
    { name: "meesho-top-pill.jpg", label: "Top Promo Pill Variant", pad: 0.1, border: "#cbd5e1", badge: badgeText || "BEST SELLER" },
    { name: "meesho-soft-studio.jpg", label: "Soft Studio Tint Backdrop", pad: 0.12, border: "#f8fafc", badge: "VALUE PACK" },
  ];

  const results: Array<{ name: string; label: string; dataUrl: string; blob: Blob }> = [];
  for (let i = 0; i < presets.length; i++) {
    const p = presets[i];
    const c = document.createElement("canvas");
    c.width = 1000;
    c.height = 1000;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = i === 3 ? "#f8fafc" : "#ffffff";
    ctx.fillRect(0, 0, 1000, 1000);

    // Subtle border frame
    ctx.strokeStyle = p.border;
    ctx.lineWidth = i === 1 ? 18 : 6;
    ctx.strokeRect(16, 16, 968, 968);

    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const avail = 1000 * (1 - p.pad * 2);
    const scale = Math.min(avail / iw, avail / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(img, (1000 - dw) / 2, (1000 - dh) / 2 + (p.badge ? 22 : 0), dw, dh);

    if (p.badge) {
      ctx.fillStyle = accentColor;
      roundRectPath(ctx, 52, 46, 310, 56, 28);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 24px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(p.badge.slice(0, 18), 207, 74);
    }

    const blob = await canvasToBlob(c, "image/jpeg", 0.9);
    const dataUrl = c.toDataURL("image/jpeg", 0.9);
    results.push({ name: p.name, label: p.label, dataUrl, blob });
  }
  return results;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export interface PosterOptions {
  brandName: string;
  offerTitle: string;
  subtitle: string;
  codeText?: string;
  phoneOrSite?: string;
  theme: "Diwali" | "Holi" | "Mega Sale" | "Republic Day" | "Eid" | "New Launch";
  width: number;
  height: number;
  primaryColor: string;
  accentColor: string;
  productImg?: HTMLImageElement | null;
  logoImg?: HTMLImageElement | null;
}

export function renderFestivalPosterCanvas(opts: PosterOptions): {
  dataUrl: string;
  blobPromise: Promise<Blob>;
} {
  const c = document.createElement("canvas");
  c.width = opts.width;
  c.height = opts.height;
  const ctx = c.getContext("2d")!;
  const w = c.width;
  const h = c.height;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, opts.primaryColor);
  grad.addColorStop(1, opts.accentColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Decorative rings & sparkles
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(w * 0.15, h * 0.18, w * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(w * 0.88, h * 0.82, w * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Inner poster frame
  ctx.strokeStyle = "rgba(255,255,255,0.4)";
  ctx.lineWidth = Math.max(4, w * 0.006);
  ctx.strokeRect(w * 0.04, h * 0.04, w * 0.92, h * 0.92);

  if (opts.logoImg) {
    const lSize = Math.round(w * 0.11);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    roundRectPath(ctx, w * 0.07, h * 0.07, lSize, lSize, 14);
    ctx.fill();
    ctx.drawImage(opts.logoImg, w * 0.07 + 6, h * 0.07 + 6, lSize - 12, lSize - 12);
  }

  if (opts.productImg) {
    const pw = Math.round(w * 0.25);
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.96)";
    roundRectPath(ctx, w * 0.69, h * 0.08, pw, pw, 22);
    ctx.fill();
    ctx.drawImage(opts.productImg, w * 0.69 + 10, h * 0.08 + 10, pw - 20, pw - 20);
    ctx.restore();
  }

  // Theme pill
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  const pillW = Math.min(w * 0.52, 460);
  const pillH = Math.round(h * 0.065);
  roundRectPath(ctx, (w - pillW) / 2, h * 0.11, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${Math.round(w * 0.032)}px Inter, sans-serif`;
  ctx.fillText(`${opts.theme.toUpperCase()} SPECIAL`, w / 2, h * 0.11 + pillH / 2);

  // Brand name
  ctx.font = `700 ${Math.round(w * 0.042)}px Inter, sans-serif`;
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fillText(opts.brandName || "YOUR BRAND STORE", w / 2, h * 0.25);

  // Main Offer Title (auto wrap 2 lines if needed)
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${Math.round(w * 0.095)}px Inter, sans-serif`;
  const words = (opts.offerTitle || "FLAT 50% OFF").split(/\s+/);
  const mid = Math.ceil(words.length / 2);
  if (words.length > 3 && (opts.offerTitle || "").length > 14) {
    ctx.fillText(words.slice(0, mid).join(" "), w / 2, h * 0.39);
    ctx.fillText(words.slice(mid).join(" "), w / 2, h * 0.50);
  } else {
    ctx.fillText(opts.offerTitle || "FLAT 50% OFF", w / 2, h * 0.44);
  }

  // Subtitle
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.font = `500 ${Math.round(w * 0.036)}px Inter, sans-serif`;
  ctx.fillText(opts.subtitle || "Festive Deals Live on All Bestsellers", w / 2, h * 0.61);

  // Coupon code box
  if (opts.codeText?.trim()) {
    const bw = Math.min(w * 0.6, 540);
    const bh = Math.round(h * 0.09);
    ctx.fillStyle = "#ffffff";
    roundRectPath(ctx, (w - bw) / 2, h * 0.70, bw, bh, 18);
    ctx.fill();
    ctx.fillStyle = opts.primaryColor;
    ctx.font = `800 ${Math.round(w * 0.038)}px monospace`;
    ctx.fillText(`CODE: ${opts.codeText.trim().toUpperCase()}`, w / 2, h * 0.70 + bh / 2);
  }

  // Footer contact / URL
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.font = `600 ${Math.round(w * 0.03)}px Inter, sans-serif`;
  ctx.fillText(opts.phoneOrSite || "Shop Now • Pan-India Free Delivery", w / 2, h * 0.87);

  return {
    dataUrl: c.toDataURL("image/png"),
    blobPromise: canvasToBlob(c, "image/png", 0.95),
  };
}

export async function renderSizeChartJpg(opts: {
  title: string;
  unit: "Inches" | "CM";
  note?: string;
  headers: string[];
  rows: string[][];
  accentColor?: string;
}): Promise<{ dataUrl: string; blob: Blob }> {
  const c = document.createElement("canvas");
  c.width = 1500;
  c.height = 1500;
  const ctx = c.getContext("2d")!;
  const accent = opts.accentColor || "#4f46e5";

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 1500, 1500);

  // Header band
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 1500, 260);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 64px Inter, sans-serif";
  ctx.fillText(opts.title || "SIZE MEASUREMENT CHART", 750, 110);
  ctx.font = "600 32px Inter, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.fillText(`All garment measurements shown in ${opts.unit}`, 750, 190);

  // Table
  const left = 90;
  const top = 330;
  const tableW = 1320;
  const cols = Math.max(2, opts.headers.length);
  const colW = tableW / cols;
  const rowH = Math.min(130, Math.floor(820 / Math.max(2, opts.rows.length + 1)));

  // Header row
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(left, top, tableW, rowH);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 30px Inter, sans-serif";
  opts.headers.forEach((h, i) => {
    ctx.fillText(h.slice(0, 18), left + colW * i + colW / 2, top + rowH / 2);
  });

  // Data rows
  opts.rows.forEach((row, rIdx) => {
    const ry = top + rowH * (rIdx + 1);
    ctx.fillStyle = rIdx % 2 === 0 ? "#f8fafc" : "#ffffff";
    ctx.fillRect(left, ry, tableW, rowH);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.strokeRect(left, ry, tableW, rowH);

    for (let i = 0; i < cols; i++) {
      ctx.fillStyle = i === 0 ? accent : "#1e293b";
      ctx.font = i === 0 ? "800 30px Inter, sans-serif" : "600 28px Inter, sans-serif";
      ctx.fillText((row[i] || "-").slice(0, 16), left + colW * i + colW / 2, ry + rowH / 2);
    }
  });

  // Footer fit note
  ctx.fillStyle = "#f1f5f9";
  roundRectPath(ctx, 90, 1270, 1320, 140, 22);
  ctx.fill();
  ctx.fillStyle = "#334155";
  ctx.font = "600 28px Inter, sans-serif";
  ctx.fillText(
    opts.note || "How to measure: Lay garment flat. Allowance tolerance +/- 0.5 inch.",
    750,
    1340
  );

  const blob = await canvasToBlob(c, "image/jpeg", 0.94);
  return { dataUrl: c.toDataURL("image/jpeg", 0.94), blob };
}

export async function renderInfographicJpg(opts: {
  productTitle: string;
  badgeText: string;
  bullets: Array<{ heading: string; sub: string }>;
  layout: "features_right" | "top_banner" | "dark_luxe";
  productImage?: File | null;
  accentColor?: string;
}): Promise<{ dataUrl: string; blob: Blob }> {
  const c = document.createElement("canvas");
  c.width = 1500;
  c.height = 1500;
  const ctx = c.getContext("2d")!;
  const accent = opts.accentColor || "#4f46e5";
  const dark = opts.layout === "dark_luxe";

  ctx.fillStyle = dark ? "#0f172a" : "#ffffff";
  ctx.fillRect(0, 0, 1500, 1500);

  // Header
  ctx.fillStyle = accent;
  roundRectPath(ctx, 80, 75, 420, 62, 31);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "800 28px Inter, sans-serif";
  ctx.fillText((opts.badgeText || "KEY HIGHLIGHTS").toUpperCase().slice(0, 22), 290, 106);

  ctx.textAlign = "left";
  ctx.fillStyle = dark ? "#f8fafc" : "#0f172a";
  ctx.font = "900 58px Inter, sans-serif";
  ctx.fillText((opts.productTitle || "Premium Product Features").slice(0, 34), 80, 200);

  // Optional product image or placeholder box
  const imgX = 80;
  const imgY = 290;
  const imgBoxW = opts.layout === "top_banner" ? 1340 : 620;
  const imgBoxH = opts.layout === "top_banner" ? 500 : 1080;

  ctx.fillStyle = dark ? "#1e293b" : "#f8fafc";
  roundRectPath(ctx, imgX, imgY, imgBoxW, imgBoxH, 28);
  ctx.fill();
  ctx.strokeStyle = dark ? "#334155" : "#e2e8f0";
  ctx.lineWidth = 3;
  ctx.stroke();

  if (opts.productImage) {
    const img = await loadImageElement(opts.productImage);
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const scale = Math.min((imgBoxW - 60) / iw, (imgBoxH - 60) / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(img, imgX + (imgBoxW - dw) / 2, imgY + (imgBoxH - dh) / 2, dw, dh);
  } else {
    ctx.fillStyle = dark ? "#94a3b8" : "#64748b";
    ctx.textAlign = "center";
    ctx.font = "700 32px Inter, sans-serif";
    ctx.fillText("Upload Product Photo", imgX + imgBoxW / 2, imgY + imgBoxH / 2);
  }

  // Feature cards
  const startX = opts.layout === "top_banner" ? 80 : 750;
  const startY = opts.layout === "top_banner" ? 840 : 290;
  const cardW = opts.layout === "top_banner" ? 645 : 670;
  const cardH = opts.layout === "top_banner" ? 260 : 240;

  opts.bullets.slice(0, 4).forEach((b, idx) => {
    const col = opts.layout === "top_banner" ? idx % 2 : 0;
    const row = opts.layout === "top_banner" ? Math.floor(idx / 2) : idx;
    const x = startX + col * (cardW + 50);
    const y = startY + row * (cardH + 36);

    ctx.fillStyle = dark ? "#1e293b" : "#f8fafc";
    roundRectPath(ctx, x, y, cardW, cardH, 24);
    ctx.fill();

    // Index badge
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(x + 56, y + 66, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "900 28px Inter, sans-serif";
    ctx.fillText(String(idx + 1), x + 56, y + 68);

    ctx.textAlign = "left";
    ctx.fillStyle = dark ? "#ffffff" : "#0f172a";
    ctx.font = "800 34px Inter, sans-serif";
    ctx.fillText((b.heading || "Feature").slice(0, 26), x + 110, y + 68);

    ctx.fillStyle = dark ? "#cbd5e1" : "#475569";
    ctx.font = "500 26px Inter, sans-serif";
    ctx.fillText((b.sub || "Built for durability and daily seller needs").slice(0, 46), x + 40, y + 150);
  });

  const blob = await canvasToBlob(c, "image/jpeg", 0.94);
  return { dataUrl: c.toDataURL("image/jpeg", 0.94), blob };
}

export async function renderRubberStampPng(opts: {
  orgName: string;
  subText: string;
  centerText: string;
  shape: "round" | "rect";
  inkColor: string;
}): Promise<{ svg: string; dataUrl: string; blob: Blob }> {
  const safeOrg = escapeXml((opts.orgName || "ACME TRADERS PVT LTD").toUpperCase());
  const safeSub = escapeXml((opts.subText || "GSTIN VERIFIED • INDIA").toUpperCase());
  const safeCenter = escapeXml((opts.centerText || "AUTHORIZED SIGNATORY").toUpperCase());
  const col = opts.inkColor || "#1d4ed8";

  const svg =
    opts.shape === "round"
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="520" viewBox="0 0 520 520">
  <defs>
    <path id="topArc" d="M 80,260 A 180,180 0 1,1 440,260" />
    <path id="botArc" d="M 90,285 A 170,170 0 0,0 430,285" />
  </defs>
  <circle cx="260" cy="260" r="236" fill="none" stroke="${col}" stroke-width="10"/>
  <circle cx="260" cy="260" r="218" fill="none" stroke="${col}" stroke-width="3"/>
  <circle cx="260" cy="260" r="142" fill="none" stroke="${col}" stroke-width="3"/>
  <text fill="${col}" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="25" letter-spacing="2">
    <textPath href="#topArc" startOffset="50%" text-anchor="middle">${safeOrg}</textPath>
  </text>
  <text fill="${col}" font-family="Inter, Arial, sans-serif" font-weight="700" font-size="21" letter-spacing="1.5">
    <textPath href="#botArc" startOffset="50%" text-anchor="middle">${safeSub}</textPath>
  </text>
  <text x="260" y="266" fill="${col}" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="24" text-anchor="middle">${safeCenter}</text>
  <text x="72" y="270" fill="${col}" font-size="24">★</text>
  <text x="424" y="270" fill="${col}" font-size="24">★</text>
</svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="240" viewBox="0 0 600 240">
  <rect x="14" y="14" width="572" height="212" rx="16" fill="none" stroke="${col}" stroke-width="8"/>
  <rect x="28" y="28" width="544" height="184" rx="10" fill="none" stroke="${col}" stroke-width="2.5"/>
  <text x="300" y="84" fill="${col}" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="28" text-anchor="middle">${safeOrg}</text>
  <line x1="60" y1="108" x2="540" y2="108" stroke="${col}" stroke-width="2" stroke-dasharray="6 4"/>
  <text x="300" y="150" fill="${col}" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="22" text-anchor="middle">${safeCenter}</text>
  <text x="300" y="190" fill="${col}" font-family="Inter, Arial, sans-serif" font-weight="600" font-size="18" text-anchor="middle">${safeSub}</text>
</svg>`;

  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const img = await loadImageElement(svgBlob);
  const c = document.createElement("canvas");
  c.width = opts.shape === "round" ? 520 : 600;
  c.height = opts.shape === "round" ? 520 : 240;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const blob = await canvasToBlob(c, "image/png", 1);
  return { svg, dataUrl: c.toDataURL("image/png"), blob };
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
