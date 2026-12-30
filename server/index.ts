import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { loadStats, incrementToolTask, addToolRating } from "./stats.js";
import { lookupGstinLive, lookupIfscLive } from "./gst.js";
import { callLLMJson, generateSupportTicket } from "./ai.js";
import { fetchCountryTrends } from "./trends.js";

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "blob:", "https://ssl.gstatic.com", "https://trends.google.com"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:", "blob:", "https:"],
        mediaSrc: ["'self'", "blob:", "mediastream:"],
        connectSrc: ["'self'", "https://ifsc.razorpay.com", "https://fonts.googleapis.com", "https://trends.google.com"],
        frameSrc: ["'self'", "https://trends.google.com"],
        workerSrc: ["'self'", "blob:"],
        objectSrc: ["'none'"],
        frameAncestors: ["'self'"],
      },
    },
  }),
);

app.use(cors());
app.use(express.json({ limit: "12mb" }));

const apiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Rate limit exceeded. Please retry after some time." },
});

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "SellerKing",
    aiConfigured: Boolean(
      process.env.GEMINI_API_KEY?.trim() ||
        process.env.OPENAI_API_KEY?.trim() ||
        process.env.ANTHROPIC_API_KEY?.trim(),
    ),
    gstLiveConfigured: Boolean(process.env.GST_VERIFY_API_URL?.trim() && process.env.GST_VERIFY_API_KEY?.trim()),
    chromeStoreUrl: process.env.VITE_CHROME_STORE_URL?.trim() || "",
  });
});

app.get("/api/stats", (_req, res) => {
  res.json(loadStats());
});

app.post("/api/stats/count", (req, res) => {
  const slug = String(req.body?.tool || "").slice(0, 100);
  res.json(incrementToolTask(slug));
});

app.post("/api/stats/rating", (req, res) => {
  const slug = String(req.body?.tool || "").slice(0, 100);
  const stars = Number(req.body?.stars || 5);
  if (!slug) return res.status(400).json({ error: "Missing tool slug" });
  res.json(addToolRating(slug, stars));
});

app.get("/api/gst-verify/:gstin", apiLimiter, async (req, res) => {
  const result = await lookupGstinLive(String(req.params.gstin || ""));
  res.status(result.statusCode).json(result.payload);
});

app.get("/api/ifsc/:code", apiLimiter, async (req, res) => {
  const result = await lookupIfscLive(String(req.params.code || ""));
  res.status(result.statusCode).json(result.payload);
});

app.get("/api/trends", async (req, res) => {
  const payload = await fetchCountryTrends(String(req.query?.geo || "IN"));
  res.json(payload);
});

app.post("/api/ai/ticket", apiLimiter, async (req, res) => {
  const { marketplace, category, issue, orderId, awb, sku, amount } = req.body || {};
  if (!issue || String(issue).trim().length < 5) {
    return res.status(400).json({ error: "Please describe your issue in at least 5 characters." });
  }
  const result = await generateSupportTicket({
    marketplace: marketplace || "meesho",
    category: category || "other",
    issue: String(issue),
    orderId,
    awb,
    sku,
    amount,
  });
  res.json(result);
});

app.post("/api/ai/listing", apiLimiter, async (req, res) => {
  const { market, title, bullets, description, competitors, attrs } = req.body || {};
  if (!title) {
    return res.status(400).json({ error: "Listing title is required for analysis." });
  }

  const sys = `You are an Indian Marketplace SEO & Conversion Specialist (Amazon.in, Flipkart, Meesho).
Analyze the provided product listing and return JSON with:
{
  "verdict": "strong" | "okay" | "weak",
  "summary": string,
  "suggested_title": string,
  "suggested_bullets": string[],
  "suggested_description": string,
  "recommendations": [{"area":"title"|"description"|"images"|"attributes"|"keywords","priority":"high"|"medium"|"low","problem":string,"fix":string}],
  "keywords": [{"keyword":string,"source":"competitor_titles"|"idea","use_in":"title"|"description"|"search_terms","why":string}],
  "tips": string[]
}`;

  const usr = `Marketplace: ${market || "amazon"}
Title: ${title}
Bullets: ${JSON.stringify(bullets || [])}
Description: ${description || ""}
Attributes: ${JSON.stringify(attrs || {})}
Top competitor titles: ${JSON.stringify(competitors || [])}`;

  const ai = await callLLMJson<Record<string, unknown>>(sys, usr);
  if (ai.ok) {
    return res.json({ mode: `ai:${ai.provider}`, ...ai.data });
  }

  // Deterministic optimization engine fallback (no AI key needed)
  const cleanTitle = String(title).trim();
  const compWords = new Set<string>();
  for (const ct of Array.isArray(competitors) ? competitors : []) {
    for (const w of String(ct).toLowerCase().split(/[^a-z0-9]+/)) {
      if (w.length > 3 && !cleanTitle.toLowerCase().includes(w)) compWords.add(w);
    }
  }
  const missingKeywords = [...compWords].slice(0, 8);
  const recs: Array<{ area: string; priority: string; problem: string; fix: string }> = [];
  if (cleanTitle.length < 60) {
    recs.push({
      area: "title",
      priority: "high",
      problem: "Title is short (< 60 chars) and misses high-intent search modifiers.",
      fix: "Include Brand + Material/Fabric + Key Benefit + Size/Pack Count + Audience (80–140 chars).",
    });
  }
  if (!Array.isArray(bullets) || bullets.length < 4) {
    recs.push({
      area: "description",
      priority: "high",
      problem: "Fewer than 4 structured feature bullet points.",
      fix: "Add 5 benefit-first bullet points covering Material, Fit/Dimensions, Care, Occasion, and Package Contents.",
    });
  }
  if (!description || String(description).trim().length < 120) {
    recs.push({
      area: "description",
      priority: "medium",
      problem: "Thin or missing product description.",
      fix: "Write a 150–300 word description answering sizing, usage, and warranty questions.",
    });
  }
  if (missingKeywords.length > 0) {
    recs.push({
      area: "keywords",
      priority: "high",
      problem: `Missing competitor keywords: ${missingKeywords.slice(0, 5).join(", ")}`,
      fix: "Weave genuine matching attributes naturally into your title and backend search terms.",
    });
  }

  return res.json({
    mode: "rule-engine",
    verdict: recs.some((r) => r.priority === "high") ? "okay" : "strong",
    summary: `Analyzed ${String(market || "marketplace").toUpperCase()} listing structure (${cleanTitle.length} char title, ${(bullets || []).length} feature points).${missingKeywords.length ? ` Found ${missingKeywords.length} competitor keyword gaps.` : ""}`,
    suggested_title:
      cleanTitle.length < 80
        ? `${cleanTitle}${missingKeywords.length ? ` | ${missingKeywords.slice(0, 3).map((k) => k[0].toUpperCase() + k.slice(1)).join(", ")}` : ""} — Premium Quality`
        : cleanTitle,
    suggested_bullets:
      Array.isArray(bullets) && bullets.length >= 4
        ? bullets
        : [
            `PREMIUM QUALITY MATERIAL: Crafted for everyday durability and superior finish.`,
            `IDEAL FOR DAILY & GIFTING USE: Designed for Indian buyers seeking long-lasting value.`,
            `ACCURATE DIMENSIONS & FIT: Check size chart image before ordering for best fit.`,
            `SAFE TAMPER-PROOF PACKAGING: Dispatched with quality inspection and care instructions.`,
            `EASY CARE & SUPPORT: Backed by responsive customer support for any sizing or order query.`,
          ],
    suggested_description:
      description && String(description).length > 100
        ? String(description)
        : `${cleanTitle} is engineered for reliable everyday performance. Carefully quality-checked before dispatch, it ships in protective packaging. Refer to the product specifications and care label for best longevity.`,
    recommendations: recs,
    keywords: missingKeywords.map((kw) => ({
      keyword: kw,
      source: "competitor_titles",
      use_in: "title",
      why: "Appears in top ranking marketplace results for your main keyword.",
    })),
    tips: [
      "Use pure white background for your primary image and 1500+ px resolution for zoom clarity.",
      "Add at least 1 lifestyle/in-use photo and 1 size/dimension infographic.",
    ],
  });
});

app.post("/api/ai/reconcile-summary", apiLimiter, async (req, res) => {
  const { language = "hinglish", metrics } = req.body || {};
  if (!metrics) return res.status(400).json({ error: "Reconciliation metrics are required." });

  const sys = `You are an Indian E-commerce CA & Seller Profit Coach.
Summarize the payment reconciliation numbers clearly in ${language}.
Return JSON: { "headline": string, "highlights": string[], "lossAlerts": string[], "nextSteps": string[] }`;

  const ai = await callLLMJson<Record<string, unknown>>(sys, JSON.stringify(metrics));
  if (ai.ok) {
    return res.json({ mode: `ai:${ai.provider}`, ...ai.data });
  }

  const net = Number(metrics.netSettlement || 0);
  const gross = Number(metrics.grossSales || 0);
  const retRate = Number(metrics.returnRatePct || 0);
  const lossCount = Number(metrics.lossOrderCount || 0);
  const isHi = language === "hindi";
  const isHinglish = language === "hinglish";

  return res.json({
    mode: "rule-engine",
    headline: isHi
      ? `कुल ₹${gross.toLocaleString("en-IN")} बिक्री पर नेट सेटलमेंट ₹${net.toLocaleString("en-IN")} (रिटर्न दर ${retRate.toFixed(1)}%)`
      : isHinglish
        ? `Total ₹${gross.toLocaleString("en-IN")} sales par net bank settlement ₹${net.toLocaleString("en-IN")} raha (${retRate.toFixed(1)}% return rate)`
        : `Net settlement of ₹${net.toLocaleString("en-IN")} on ₹${gross.toLocaleString("en-IN")} gross sales (${retRate.toFixed(1)}% return rate)`,
    highlights: [
      isHinglish
        ? `${metrics.settledCount || 0} orders settle hue aur ${lossCount} orders negative/loss mein gaye.`
        : `${metrics.settledCount || 0} orders settled; ${lossCount} orders showed negative net payout.`,
      isHinglish
        ? `Total marketplace fees + shipping deductions: ₹${Number(metrics.totalDeductions || 0).toLocaleString("en-IN")}.`
        : `Total marketplace deductions (commission, shipping, TCS/TDS): ₹${Number(metrics.totalDeductions || 0).toLocaleString("en-IN")}.`,
    ],
    lossAlerts: [
      retRate > 18
        ? isHinglish
          ? "Alert: Return rate 18% se zyada hai — high-return SKUs par size chart aur photo match improve karein."
          : "High return rate (>18%): Review top returned SKUs for size/quality mismatch."
        : isHinglish
          ? "Return rate control mein hai, phir bhi negative-payout orders par weight dispute check karein."
          : "Return rate is moderate; audit negative-payout orders for excess shipping weight deductions.",
    ],
    nextSteps: [
      isHinglish
        ? "1) Top 3 loss-making SKUs ka selling price ₹30–₹50 badhayein ya ads band karein."
        : "1) Raise price or pause ads on top loss-making SKUs.",
      isHinglish
        ? "2) Weight overcharge waale orders ko Weight Dispute Checker mein claim karein."
        : "2) Raise support claims for orders with excess shipping weight charges.",
    ],
  });
});

app.post("/api/ai/ocr", apiLimiter, async (req, res) => {
  const { imageBase64, mimeType = "image/jpeg", task = "notes" } = req.body || {};
  if (!imageBase64) return res.status(400).json({ error: "Image payload is required." });

  const prompts: Record<string, string> = {
    scale: `Read the digital weighing scale reading from this photo. Return JSON: {"weightGrams": number | null, "unitDetected": string, "confidence": "high"|"medium"|"low", "note": string}.`,
    invoice: `Extract Indian GST invoice fields from this document. Return JSON: {"sellerGstin": string, "sellerName": string, "buyerGstin": string, "buyerName": string, "invoiceNo": string, "invoiceDate": string, "items": [{"name":string,"hsn":string,"qty":number,"rate":number,"gstRate":number}]}.`,
    notes: `Transcribe all text and tables cleanly from this image. Return JSON: {"title": string, "paragraphs": string[], "rows": string[][]}.`,
  };

  const ai = await callLLMJson<Record<string, unknown>>(
    "Extract structured data accurately from the user image and return strict JSON.",
    prompts[task] || prompts.notes,
    { mimeType, data: String(imageBase64).replace(/^data:[^;]+;base64,/, "") },
  );

  if (!ai.ok) {
    return res.status(200).json({
      mode: "manual-fallback",
      aiAvailable: false,
      message:
        "Server AI vision key (GEMINI_API_KEY / OPENAI_API_KEY / ANTHROPIC_API_KEY) is not configured in .env yet. You can continue using the manual/local mode with zero interruption.",
    });
  }
  return res.json({ mode: `ai:${ai.provider}`, aiAvailable: true, data: ai.data });
});

app.get("/api/extension/download", async (_req, res) => {
  const extDir = path.resolve(process.cwd(), "extension");
  if (!fs.existsSync(extDir)) {
    return res.status(404).json({ error: "Extension directory not found." });
  }
  try {
    const zip = new JSZip();
    const walk = (dir: string, rel = "") => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        const zipPath = rel ? `${rel}/${entry.name}` : entry.name;
        if (entry.isDirectory()) {
          walk(full, zipPath);
        } else {
          zip.file(zipPath, fs.readFileSync(full));
        }
      }
    };
    walk(extDir);
    const buffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", 'attachment; filename="sellerking-chrome-extension.zip"');
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to bundle extension." });
  }
});

const distDir = path.resolve(process.cwd(), "dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { index: false }));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(distDir, "index.html"));
  });
}

app.listen(PORT, () => {
  console.log(`SellerKing server listening on http://localhost:${PORT}`);
});
