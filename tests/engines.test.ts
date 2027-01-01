import { describe, expect, it } from "vitest";
import { CATEGORIES, TOOL_ALIASES, TOOLS, findTool } from "../src/data/catalog";
import { TOOL_ICON_SPECS } from "../src/components/ToolIcon";
import { ALL_COUNTRIES, ALL_ISO_CODES, detectAutoCountryGeo, getCountryMeta } from "../src/engines/country";
import { CATEGORY_HINGLISH, UI_COPY } from "../src/i18n/translations";
import { formatCameraError, isCameraContextSupported, pickSupportedVideoMime } from "../src/engines/camera";
import { compareSizeLabels, parsePageRangeSpec, resolveLabelCropBox } from "../src/engines/pdfEngine";
import {
  calcBoxSize,
  calcChinaImport,
  calcGst,
  calcLoanEmi,
  calcMarketplaceProfit,
  calcMeeshoQuality,
  calcPolybagSize,
  calcReturnLoss,
  calcRoas,
  calcTransportVolumetric,
  calcVolumetric,
  resolveShippingZone,
} from "../src/engines/calculators";
import {
  checkEwayBill,
  checkFakeEmail,
  indianRupeesInWords,
  normalizeIndianPhone,
  parseCodOrders,
  searchHsn,
  searchTrademarkClasses,
  validateGstinSyntax,
} from "../src/engines/compliance";
import { encodeCode128Bars, encodeEan13Bars, validateEan13 } from "../src/engines/barcodeQr";
import {
  analyzeAdsReport,
  analyzeBankStatementRows,
  analyzeReturnReport,
  buildGstr1Tables,
  checkWeightDisputes,
  detectDuplicates,
  optimizeWarehouseLocations,
  parseFlexibleDateMs,
  reconcilePayments,
} from "../src/engines/reconcile";
import {
  SAMPLE_ADS_ROWS,
  SAMPLE_BANK_ROWS,
  SAMPLE_COD_CSV,
  SAMPLE_GSTR1_ROWS,
  SAMPLE_RECON_ROWS,
  SAMPLE_RETURNS_ROWS,
  SAMPLE_WAREHOUSE_ROWS,
  SAMPLE_WEIGHT_ROWS,
} from "../src/engines/samples";
import { computeGstinCheckDigit, validateGstinLocal } from "../server/gst";
import { generateSupportTicket } from "../server/ai";
import {
  build90DayLaunchPlan,
  decodeAsinOpportunity,
  estimateBsrSales,
  generateBrandKitAssets,
  generateKeywordIntelligence,
  matchIndianSuppliers,
} from "../src/engines/marketResearch";

describe("SellerKing Catalog Integrity", () => {
  it("contains all 85 unique seller tools across 11 categories and resolves every alias", () => {
    expect(CATEGORIES.length).toBe(11);
    expect(TOOLS.length).toBe(85);
    const uniqueSlugs = new Set(TOOLS.map((t) => t.slug));
    expect(uniqueSlugs.size).toBe(85);

    for (const tool of TOOLS) {
      expect(findTool(tool.slug)?.tool.slug).toBe(tool.slug);
      expect(TOOL_ICON_SPECS[tool.slug]).toBeDefined();
    }

    for (const alias of Object.keys(TOOL_ALIASES)) {
      expect(findTool(alias)).not.toBeNull();
    }
    expect(findTool("flipkart-bulk-listing-file-maker")?.alias?.market).toBe("flipkart");
  });
});

describe("Shipping, Packaging & Profit Calculators", () => {
  it("computes volumetric weight, chargeable 500g slab, and CFT accurately", () => {
    const res = calcVolumetric(30, 25, 20, "cm", 1200, 5000, 2);
    expect(res.volKg).toBe(3);
    expect(res.deadKg).toBe(1.2);
    expect(res.roundedSlabKg).toBe(3);
    expect(res.totalChargeableKg).toBe(6);
  });

  it("resolves domestic Indian shipping zones consistently", () => {
    expect(resolveShippingZone("110020", "110099").zone).toBe("Local");
    expect(resolveShippingZone("400001", "781001").zone).toBe("NE / J&K / Special");
    expect(resolveShippingZone("110020", "400001").zone).toBe("Metro to Metro");
  });

  it("computes return loss cleanly and blocks >=100% combined return+RTO rate", () => {
    const ok = calcReturnLoss(10, 10, 120, 60, 20);
    expect(ok.ok).toBe(true);
    expect(ok.deliveredPct).toBe(80);
    expect(ok.perDeliveredOrder).toBe(33.5);

    const guard = calcReturnLoss(60, 40, 120, 60, 20);
    expect(guard.ok).toBe(false);
    expect(guard.perDeliveredOrder).toBeNull();
  });

  it("computes ITC-adjusted marketplace prices across Amazon, Flipkart, and Meesho", () => {
    const quotes = calcMarketplaceProfit({
      purchaseInclGst: 250,
      gstPct: 5,
      weightGrams: 400,
      packagingCost: 15,
      lengthCm: 28,
      breadthCm: 22,
      heightCm: 4,
      desiredProfit: 80,
      adsMiscPct: 5,
      returnPct: 10,
      rtoPct: 5,
      rtoPkgLoss: 15,
    });
    expect(quotes).toHaveLength(3);
    const meesho = quotes.find((q) => q.marketplace === "Meesho")!;
    expect(meesho.referralPct).toBe(0);
    expect(meesho.suggestedPrice).toBeGreaterThan(meesho.breakEvenPrice);
    expect(meesho.inputGstCredit).toBeGreaterThan(10);
  });

  it("matches polybags, 3D carton stacking, GST splits, loan APR, Meesho quality & China import duty", () => {
    const bag = calcPolybagSize(30, 20, 4, "cm", "apparel", 2);
    expect(bag.recommended.wIn).toBeGreaterThanOrEqual(bag.minWidthIn);

    const box = calcBoxSize(10, 8, 5, 4, 10, "cm");
    expect(box.boxCm[0]).toBeGreaterThan(10);

    const gst = calcGst(1180, 18, "inclusive", "intra");
    expect(gst.base).toBe(1000);
    expect(gst.cgst).toBe(90);
    expect(gst.sgst).toBe(90);

    const emi = calcLoanEmi(100000, 12, 12, "flat", 2);
    expect(emi.effectiveApr).toBeGreaterThan(20);
    expect(emi.schedule).toHaveLength(12);

    const qual = calcMeeshoQuality(100, 20, 10);
    expect(qual.ok).toBe(true);
    if (qual.ok) {
      expect(qual.zone).toBe("Yellow");
      expect(qual.neededForGreen).toBe(100);
    }

    const roas = calcRoas(5, 1000, 500, 10);
    expect(roas.profitable).toBe(true);
    expect(roas.netProfitPerOrder).toBe(200);

    const imp = calcChinaImport({
      unitFob: 5,
      currency: "USD",
      fxRate: 85,
      qty: 100,
      freightInr: 10000,
      bcdPct: 20,
      igstPct: 18,
      chaPortInr: 5000,
      claimItc: true,
    });
    expect(imp.bcd).toBe(10500);
    expect(imp.sws).toBe(1050);
    expect(imp.perPieceLanded).toBeLessThan(imp.totalCashOutlay / 100);
  });
});

describe("GSTIN, E-way Bill, COD, Anti-Phishing & Barcodes", () => {
  it("validates GSTIN Mod-36 checksums accurately", () => {
    const base14 = "27ABCDE1234F1Z";
    const chk = computeGstinCheckDigit(base14);
    const valid = validateGstinSyntax(base14 + chk);
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.stateName).toBe("Maharashtra");
      expect(valid.pan).toBe("ABCDE1234F");
    }
    expect(validateGstinLocal(base14 + (chk === "0" ? "1" : "0")).ok).toBe(false);
  });

  it("checks E-way Bill state limits, Hinglish TM search, HSN & words", () => {
    const intraMh = checkEwayBill({
      fromState: "Maharashtra",
      toState: "Maharashtra",
      value: 75000,
      distanceKm: 250,
      overDimensional: false,
      generatedAtIso: "2026-12-30T10:00:00Z",
    });
    expect(intraMh.limit).toBe(100000);
    expect(intraMh.needed).toBe(false);

    const inter = checkEwayBill({
      fromState: "Delhi",
      toState: "Haryana",
      value: 75000,
      distanceKm: 40,
      overDimensional: true,
      generatedAtIso: "2026-12-30T10:00:00Z",
    });
    expect(inter.needed).toBe(true);
    expect(inter.days).toBe(2);

    expect(indianRupeesInWords(125450)).toBe("Rupees One Lakh Twenty Five Thousand Four Hundred Fifty Only");
    expect(searchHsn("kurti").some((h) => h.hsn === "6204")).toBe(true);
    expect(searchTrademarkClasses("chudiyan").some((c) => c.num === 14)).toBe(true);
  });

  it("parses COD orders while skipping Prepaid and flagging address/duplicate risks", () => {
    expect(normalizeIndianPhone("+91 98765-43210")).toBe("9876543210");
    const cod = parseCodOrders(SAMPLE_COD_CSV);
    expect(cod.prepaidSkipped).toBe(1);
    expect(cod.orders).toHaveLength(4);
    expect(cod.orders.find((o) => o.order === "SK-103")?.issues.length).toBeGreaterThan(0);
    expect(cod.orders.filter((o) => o.phone === "9876543210")[0].issues.some((i) => i.includes("2 orders"))).toBe(true);
  });

  it("detects official vs spoofed vs free-webmail sender domains", () => {
    expect(checkFakeEmail("support@amazon.in").status).toBe("official");
    expect(checkFakeEmail("alerts@amaz0n-verify.com").status).toBe("fake");
    expect(checkFakeEmail("claims@gmail.com").status).toBe("suspicious");
  });

  it("encodes valid Code128 and EAN-13 bar patterns", () => {
    expect(encodeCode128Bars("SK-100").length).toBeGreaterThan(30);
    const ean = validateEan13("890123456789");
    expect(ean.ok).toBe(true);
    expect(ean.normalized).toHaveLength(13);
    const eanBars = encodeEan13Bars(ean.normalized);
    expect(eanBars).toHaveLength(95);
    expect(eanBars.slice(0, 3)).toEqual([1, 0, 1]);
  });
});

describe("Spreadsheet Reconciliation & Support Templates", () => {
  it("runs payment recon, GSTR-1, ads audit, return analysis, weight disputes, warehouse & bank audits", () => {
    const rec = reconcilePayments(SAMPLE_RECON_ROWS, { "KURTI-BLU-M": 200 });
    expect(rec?.metrics.totalOrders).toBe(6);
    expect(rec?.metrics.lossOrderCount).toBe(3);

    const g1 = buildGstr1Tables(SAMPLE_GSTR1_ROWS);
    expect(g1?.b2b).toHaveLength(1);
    expect(g1?.b2cs.length).toBeGreaterThan(0);

    const ads = analyzeAdsReport(SAMPLE_ADS_ROWS, 30, 10);
    expect(ads?.wastedSpend).toBe(620);

    const ret = analyzeReturnReport(SAMPLE_RETURNS_ROWS);
    expect(ret?.[0].sku).toBe("KURTI-BLU-M");
    expect(ret?.[0].count).toBe(3);

    const wt = checkWeightDisputes(SAMPLE_WEIGHT_ROWS, { "KURTI-BLU-M": 380, "SAREE-RED-01": 450 });
    expect(wt?.disputes.length).toBe(2);

    const wh = optimizeWarehouseLocations(SAMPLE_WAREHOUSE_ROWS, 2);
    expect(wh?.recommendedHubs).toHaveLength(2);

    const bank = analyzeBankStatementRows(SAMPLE_BANK_ROWS);
    expect(bank?.totalInflow).toBe(73700);
    const dups = detectDuplicates(SAMPLE_BANK_ROWS, 5, 1000);
    expect(dups).toHaveLength(1);
  });

  it("drafts support tickets cleanly without requiring external AI keys", async () => {
    const ticket = await generateSupportTicket({
      marketplace: "meesho",
      category: "return",
      orderId: "ORD-12345",
      issue: "Customer sent wrong torn shirt in return packet",
    });
    expect(ticket.subject).toContain("ORD-12345");
    expect(ticket.portal.where).toContain("Meesho");
  });
});

describe("MarketBaaz Research & Brand Launch Suite", () => {
  it("estimates BSR sales, decodes ASIN 10-reports, generates keywords, suppliers, brand kit & 90-day plan", () => {
    const est = estimateBsrSales({
      marketplace: "amazon.in",
      categoryId: "home-kitchen",
      bsr: 400,
      price: 699,
      reviews: 240,
      rating: 4.3,
      fulfillment: "FBA",
      activeSellers: 2,
      cogs: 200,
    });
    expect(est.monthlyUnits).toBeGreaterThan(500);
    expect(est.privateLabelScore).toBeGreaterThan(50);

    const decoded = decodeAsinOpportunity({
      asin: "B0TEST1234",
      title: "Stainless Steel Airtight Masala Dabba Spice Container Box 7 Cups with Transparent Lid",
      marketplace: "amazon.in",
      categoryId: "home-kitchen",
      bsr: 450,
      price: 749,
      cogs: 220,
      reviews: 190,
      rating: 4.2,
      imageCount: 6,
      bulletCount: 5,
      hasVideo: true,
      fulfillment: "FBA",
      activeSellers: 1,
    });
    expect(decoded.subReports).toHaveLength(9);
    expect(decoded.actionPlan7Day).toHaveLength(7);
    expect(decoded.overallScore).toBeGreaterThan(60);

    const kws = generateKeywordIntelligence("masala box", "amazon.in");
    expect(kws).toHaveLength(10);
    expect(kws[0].exactSearches).toBeGreaterThan(0);

    const sup = matchIndianSuppliers("cotton printed kurti");
    expect(sup.clusters.length).toBeGreaterThan(0);
    expect(sup.portals).toHaveLength(3);

    const kit = generateBrandKitAssets({
      brandName: "AuraVibe",
      product: "Masala Box",
      audience: "Indian Kitchens",
      tone: "Minimal Luxury",
      primaryColor: "#0f172a",
      accentColor: "#f0663b",
      priceInr: 799,
    });
    expect(Object.keys(kit.docs)).toHaveLength(6);
    expect(kit.svgLogo).toContain("<svg");

    const plan = build90DayLaunchPlan("AuraVibe", "amazon");
    expect(plan.phases).toHaveLength(6);
    expect(plan.days).toHaveLength(90);

    const usEst = estimateBsrSales({
      marketplace: "amazon.com",
      categoryId: "home-kitchen",
      bsr: 400,
      price: 29.99,
      reviews: 150,
      rating: 4.4,
      fulfillment: "FBA",
      activeSellers: 2,
      cogs: 7,
    });
    expect(usEst.currency).toBe("$");
    expect(usEst.feeEst).toBeLessThan(12);
    expect(usEst.netMarginPerUnit).toBeGreaterThan(10);

    const rtoAudit = parseCodOrders("Order ID,Name,Phone,Address,Payment\nORD1,Ramesh,9876543210,Near Hanuman Mandir Imphal 795001,COD");
    expect(rtoAudit.orders[0].issues.some((i) => i.includes("Remote PIN"))).toBe(true);
    expect(rtoAudit.orders[0].issues.some((i) => i.includes("Landmark-only"))).toBe(true);
  });
});

describe("Pro-Seller Audit Bug Regressions", () => {
  it("flags 100%+ combined return+RTO rate instead of silently zeroing return drain", () => {
    const quotes = calcMarketplaceProfit({
      purchaseInclGst: 250,
      gstPct: 5,
      weightGrams: 400,
      packagingCost: 15,
      lengthCm: 28,
      breadthCm: 22,
      heightCm: 4,
      desiredProfit: 80,
      adsMiscPct: 5,
      returnPct: 60,
      rtoPct: 45,
      rtoPkgLoss: 15,
    });
    expect(quotes.every((q) => q.zeroDeliveryRate && !Number.isFinite(q.returnDrainPerDelivered))).toBe(true);
  });

  it("handles sub-1.0 FX rates in China/global import math and clamps ROAS edge inputs", () => {
    const jpyImport = calcChinaImport({
      unitFob: 500,
      currency: "RMB",
      fxRate: 0.58,
      qty: 100,
      freightInr: 1000,
      bcdPct: 10,
      igstPct: 18,
      chaPortInr: 1000,
      claimItc: false,
    });
    expect(jpyImport.fobTotalInr).toBe(29000);
    const roas = calcRoas(5, 1000, 500, -10);
    expect(roas.marginBeforeAds).toBe(500);
  });

  it("parses Indian DD/MM/YYYY dates, UTR duplicates, kg weights, and case-insensitive SKUs accurately", () => {
    expect(parseFlexibleDateMs("15/01/2026")).toBe(Date.UTC(2026, 0, 15));
    expect(parseFlexibleDateMs("02/03/2026")).toBe(Date.UTC(2026, 2, 2));

    const recon = reconcilePayments(SAMPLE_RECON_ROWS, { "  kurti-blu-m ": 200 });
    expect(recon?.metrics.lossOrderCount).toBe(3);

    const kgDisputes = checkWeightDisputes(
      [
        ["Order ID", "SKU", "Charged Weight (kg)", "Shipping Fee"],
        ["ORD-KG-1", "kurti-blu-m", "1.2", "110"],
      ],
      { "KURTI-BLU-M": 380 },
    );
    expect(kgDisputes?.disputes).toHaveLength(1);
    expect(kgDisputes?.disputes[0].billedG).toBe(1200);

    const indianBankRows = [
      ["Date", "Narration", "Debit", "Credit"],
      ["15/01/2026", "UPI/41920188/DELHIVERY FREIGHT", "4800", "0"],
      ["18/01/2026", "UPI/41999921/DELHIVERY FREIGHT", "4800", "0"],
      ["25/05/2026", "UPI/49111222/DELHIVERY FREIGHT", "4800", "0"],
      ["16/01/2026", "NEFT-HDFC0001/ALPHA TEXTILES", "12000", "0"],
      ["17/01/2026", "NEFT-HDFC0002/BETA PACKAGING", "12000", "0"],
    ];
    const dups = detectDuplicates(indianBankRows, 7, 1000);
    expect(dups).toHaveLength(1);
    expect(dups[0].gapDays).toBe(3);
  });

  it("handles negative/large numbers in Indian words, strict GSTIN 13th char, and homoglyph phishing emails", () => {
    expect(indianRupeesInWords(-1250)).toBe("Minus Rupees One Thousand Two Hundred Fifty Only");
    expect(indianRupeesInWords(1250000000)).toContain("Hundred");
    expect(indianRupeesInWords(1250000000)).not.toContain("undefined");

    const badEntityGstin = "27ABCDE1234F0Z" + computeGstinCheckDigit("27ABCDE1234F0Z");
    expect(validateGstinSyntax(badEntityGstin).ok).toBe(false);

    const apOldGstin = "28ABCDE1234F1Z" + computeGstinCheckDigit("28ABCDE1234F1Z");
    expect(validateGstinSyntax(apOldGstin).ok).toBe(true);

    expect(checkFakeEmail("alerts@arnazon-support.com").status).toBe("fake");
    expect(checkFakeEmail("seller@f1ipkart-pay.in").status).toBe("fake");
  });

  it("formats camera errors, checks context support, and picks video mime safely", () => {
    expect(formatCameraError(Object.assign(new Error("denied"), { name: "NotAllowedError" })).code).toBe("denied");
    expect(formatCameraError(Object.assign(new Error("missing"), { name: "NotFoundError" })).code).toBe("not_found");
    expect(formatCameraError(Object.assign(new Error("in use"), { name: "NotReadableError" })).code).toBe("busy");
    expect(isCameraContextSupported().ok).toBe(false); // Node environment lacks window
    expect(["webm", "mp4"]).toContain(pickSupportedVideoMime().ext);
  });

  it("resolves all global countries, currencies, auto-detection, and bilingual EN/Hinglish dictionaries", () => {
    expect(ALL_COUNTRIES).toHaveLength(ALL_ISO_CODES.length);
    expect(ALL_COUNTRIES.length).toBeGreaterThanOrEqual(195);
    expect(getCountryMeta("IN").amazonDomain).toBe("amazon.in");
    expect(getCountryMeta("FR").amazonDomain).toBe("amazon.fr");
    expect(getCountryMeta("FR").currency).toBe("€");
    expect(getCountryMeta("BR").currency).toBe("R$");
    expect(getCountryMeta("NG").currency).toBe("₦");
    expect(detectAutoCountryGeo()).toMatch(/^[A-Z]{2}$/);

    // Bilingual coverage checks
    expect(Object.keys(UI_COPY.hinglish).sort()).toEqual(Object.keys(UI_COPY.en).sort());
    for (const cat of CATEGORIES) {
      expect(CATEGORY_HINGLISH[cat.id].name.length).toBeGreaterThan(2);
      expect(CATEGORY_HINGLISH[cat.id].description.length).toBeGreaterThan(5);
    }

    // Every catalog tool has concise explanation text for hover/click ? tooltips
    for (const tool of TOOLS) {
      expect(tool.description.length).toBeGreaterThan(15);
      expect(tool.tagline.length).toBeGreaterThan(5);
    }
    expect(findTool("amazon-demand-finder")?.tool.slug).toBe("country-trending-product-finder");
  });

  it("auto-detects mixed Meesho, centered Flipkart, Amazon, and pre-cropped 4x6 label coordinates", () => {
    const meesho = resolveLabelCropBox(
      { detectedMarket: "meesho", lines: [{ y: 780, text: "MEESHO LABEL", items: [{ x: 48, text: "MEESHO" }] }], width: 595, height: 842 },
      595,
      842,
      { market: "auto", cropMode: "auto", customBox: { topPct: 4, bottomPct: 50, leftPct: 4, rightPct: 4 } },
    );
    expect(meesho.appliedMarket).toBe("meesho");
    expect(meesho.box.leftPct).toBe(4);

    const centeredFlipkart = resolveLabelCropBox(
      {
        detectedMarket: "flipkart",
        lines: [
          { y: 780, text: "FLIPKART EKART", items: [{ x: 170, text: "FLIPKART" }] },
          { y: 390, text: "TAX INVOICE", items: [{ x: 48, text: "TAX INVOICE" }] },
        ],
        width: 595,
        height: 842,
      },
      595,
      842,
      { market: "auto", cropMode: "auto", customBox: { topPct: 4, bottomPct: 50, leftPct: 4, rightPct: 4 } },
    );
    expect(centeredFlipkart.appliedMarket).toBe("flipkart");
    expect(centeredFlipkart.box.leftPct).toBe(24);
    expect(centeredFlipkart.box.bottomPct).toBe(48);

    const thermalAmazon = resolveLabelCropBox(
      { detectedMarket: "amazon", lines: [{ y: 390, text: "AMAZON ATS", items: [{ x: 20, text: "AMAZON" }] }], width: 288, height: 432 },
      288,
      432,
      { market: "auto", cropMode: "auto", customBox: { topPct: 4, bottomPct: 50, leftPct: 4, rightPct: 4 } },
    );
    expect(thermalAmazon.appliedMarket).toBe("amazon");
    expect(thermalAmazon.box.bottomPct).toBe(2);

    const snapdeal = resolveLabelCropBox(
      { detectedMarket: "snapdeal", lines: [{ y: 400, text: "Snapdeal", items: [{ x: 40, text: "Snapdeal" }] }], width: 842, height: 595 },
      842,
      595,
      { market: "auto", cropMode: "auto", customBox: { topPct: 4, bottomPct: 50, leftPct: 4, rightPct: 4 } },
    );
    expect(snapdeal.appliedMarket).toBe("snapdeal");
    expect(snapdeal.box.rightPct).toBe(50);

    const unrecognized = resolveLabelCropBox(
      { detectedMarket: "unknown", lines: [{ y: 700, text: "Random Document", items: [{ x: 30, text: "Doc" }] }], width: 595, height: 842 },
      595,
      842,
      { market: "auto", cropMode: "auto", customBox: { topPct: 4, bottomPct: 50, leftPct: 4, rightPct: 4 } },
    );
    expect(unrecognized.unrecognized).toBe(true);
    expect(unrecognized.box.bottomPct).toBe(2);

    expect(compareSizeLabels("S", "M")).toBeLessThan(0);
    expect(compareSizeLabels("M", "XL")).toBeLessThan(0);
    expect(compareSizeLabels("28", "32")).toBeLessThan(0);
  });

  it("matches MarkRTD, MarketBaaz & LabelCropPro parity formulas and thresholds", () => {
    // 1. MarkRTD Price Rate Card parity (5%+5% / Rs.70+25 on Amz/FK, 0% / Rs.70+30 on Meesho)
    const mrtdQuotes = calcMarketplaceProfit({
      purchaseInclGst: 250,
      gstPct: 5,
      weightGrams: 350,
      packagingCost: 15,
      lengthCm: 25,
      breadthCm: 20,
      heightCm: 5,
      desiredProfit: 100,
      adsMiscPct: 5,
      returnPct: 12,
      rtoPct: 8,
      rtoPkgLoss: 15,
      rateCards: {
        "Amazon.in": { refPct: 5, otherPct: 5, closingFee: 0, shipBase: 70, shipAdd: 25, revShip: 142, fwdLossPct: 0 },
        Flipkart: { refPct: 5, otherPct: 5, closingFee: 0, shipBase: 70, shipAdd: 25, revShip: 142, fwdLossPct: 0 },
        Meesho: { refPct: 0, otherPct: 0, closingFee: 0, shipBase: 70, shipAdd: 30, revShip: 142, fwdLossPct: 0 },
      },
    });
    expect(mrtdQuotes.find((q) => q.marketplace === "Amazon.in")?.lowestPriceForGoal).toBe(558);
    expect(mrtdQuotes.find((q) => q.marketplace === "Amazon.in")?.suggestedPrice).toBe(599);
    expect(mrtdQuotes.find((q) => q.marketplace === "Meesho")?.lowestPriceForGoal).toBe(496);
    expect(mrtdQuotes.find((q) => q.marketplace === "Meesho")?.suggestedPrice).toBe(499);

    // 2. Meesho Quality 15% Green / 22% Yellow / 25% Red / >25% Blocked & 43 bad buffer
    const mq = calcMeeshoQuality(366, 60);
    expect(mq.ok).toBe(true);
    if (mq.ok) {
      expect(mq.badPct).toBe(16.39);
      expect(mq.zone).toBe("Yellow");
      expect(mq.neededForGreen).toBe(34);
      expect(mq.badBufferBeforeBlocked).toBe(43);
    }

    // 3. China Import w/ 1.125% marine insurance (500 pcs @ $1 * Rs.92.5 -> ~Rs.164.08 / Rs.140.27 ITC)
    const cn = calcChinaImport({
      unitFob: 1,
      currency: "USD",
      fxRate: 92.5,
      qty: 500,
      freightInr: 10000,
      insurancePct: 1.125,
      bcdPct: 15,
      igstPct: 18,
      chaPortInr: 4000,
      claimItc: false,
    });
    expect(cn.perPieceLanded).toBeCloseTo(164.08, 0);

    // 4. Loan EMI w/ 18% GST on 2% processing fee (Flat & Reducing)
    const flatLoan = calcLoanEmi(500000, 14, 24, "flat", 2, 18);
    expect(Math.round(flatLoan.emi)).toBe(26667);
    expect(Math.round(flatLoan.totalPayable)).toBe(651800);
    expect(flatLoan.netDisbursed).toBe(488200);

    const redLoan = calcLoanEmi(500000, 14, 24, "reducing", 2, 18);
    expect(Math.round(redLoan.emi)).toBe(24006);
    expect(Math.round(redLoan.totalPayable)).toBe(587955);

    // 5. E-Way Bill updated state intra-limits (Punjab, Bihar, Jharkhand, MP = Rs.1L)
    for (const st of ["Punjab", "Bihar", "Jharkhand", "Madhya Pradesh"]) {
      const rule = checkEwayBill({
        fromState: st,
        toState: st,
        value: 60000,
        distanceKm: 120,
        overDimensional: false,
        generatedAtIso: "2026-12-30T10:00:00Z",
      });
      expect(rule.limit).toBe(100000);
      expect(rule.needed).toBe(false);
    }

    // 6. Transport CFT Volumetric + PDF page range parser
    const ptl = calcTransportVolumetric(30, 20, 15, "cm", 1.2, 6, 1);
    expect(ptl.chargeableKg).toBeGreaterThanOrEqual(2);
    const pgSet = parsePageRangeSpec("1-3, 5", 8);
    expect([...(pgSet || [])]).toEqual([1, 2, 3, 5]);
  });

  it("supports GSTR-1 Tables 5/9B/13/14, TCS/TDS recon, multi-portal ads funnel, volumetric weight trap & Meesho RTO=0", () => {
    // 1. GSTR-1 Table 5 (B2CL > 1L inter-state), Table 9B (Credit Notes), Table 12 CGST/SGST intra vs IGST inter, Table 14 ECO
    const gstrRows = [
      ["Invoice No", "Transaction Type", "State", "Buyer GSTIN", "HSN", "GST Rate", "Taxable Value", "Qty", "Marketplace"],
      ["INV-001", "Shipment", "Delhi", "", "6204", "5", "10000", "10", "Amazon"],
      ["INV-002", "Shipment", "Maharashtra", "", "6204", "12", "120000", "50", "Flipkart"],
      ["INV-003", "Return", "Delhi", "", "6204", "5", "1000", "1", "Meesho"],
      ["INV-004", "Credit Note", "Maharashtra", "27AABCU9603R1ZM", "6204", "5", "2000", "2", "Amazon"],
    ];
    const g1 = buildGstr1Tables(gstrRows, "Delhi");
    expect(g1).not.toBeNull();
    expect(g1?.b2cl).toHaveLength(1);
    expect(g1?.cdnr).toHaveLength(1);
    expect(g1?.supeco.length).toBeGreaterThanOrEqual(2);
    expect(g1?.docIssue.from).toBe("INV-001");
    expect(g1?.docIssue.to).toBe("INV-004");
    const intraHsn = g1?.hsnSummary.find((h) => h.rate === 5);
    expect(intraHsn?.cgst).toBeGreaterThan(0);
    expect(intraHsn?.cgst).toBe(intraHsn?.sgst);

    // 2. Payment Recon with TCS + TDS + Shipped-but-Unpaid order
    const recon = reconcilePayments(
      [
        ["Order ID", "SKU", "Status", "Gross", "Marketplace Fee", "TCS", "TDS", "Net Settlement"],
        ["ORD-1", "KURTI-1", "Delivered", "1000", "120", "5", "1", "874"],
        ["ORD-2", "KURTI-1", "Delivered", "800", "0", "0", "0", "0"],
      ],
      { "KURTI-1": 200 },
    );
    expect(recon?.metrics.totalTaxWithheld).toBe(6);
    expect(recon?.metrics.unpaidDeliveredCount).toBe(1);
    expect(recon?.metrics.unpaidDeliveredValue).toBe(800);

    // 3. Multi-portal Ads (Impressions, CTR%, CVR%, Direct+Indirect Revenue)
    const amzAds = analyzeAdsReport(
      [
        ["Customer Search Term", "Impressions", "Clicks", "Ad Spend", "7 Day Total Orders", "7 Day Total Sales"],
        ["cotton kurti", "2000", "30", "180", "3", "1800"],
        ["partywear gown", "1500", "25", "250", "0", "0"],
      ],
      30,
      10,
    );
    expect(amzAds?.totalImpressions).toBe(3500);
    expect(amzAds?.negativeKeywords).toEqual(["partywear gown"]);
    expect(amzAds?.items[1].ctrPct).toBe(1.5);

    // 4. Return Report RTO vs Customer Return & Size/Fit flag
    const ret = analyzeReturnReport([
      ["SKU", "Return Type", "Return Reason", "Shipping"],
      ["KURTI-1", "Customer Return", "Size too small", "130"],
      ["KURTI-1", "Courier RTO", "Undelivered - Buyer unreachable", "0"],
    ]);
    expect(ret?.[0].customerReturnCount).toBe(1);
    expect(ret?.[0].rtoCount).toBe(1);
    expect(ret?.[0].sizeFitCount).toBe(1);

    // 5. Weight Dispute volumetric trap vs real overcharge
    const wt = checkWeightDisputes(
      [
        ["Order ID", "SKU", "Charged Weight", "Shipping Fee"],
        ["ORD-DEAD-ERR", "KURTI-M", "1200", "105"],
        ["ORD-BULKY-BOX", "PILLOW-XL", "2000", "140"],
      ],
      { "KURTI-M": 400, "PILLOW-XL": 350 },
      { "PILLOW-XL": { l: 40, b: 30, h: 10 } }, // volumetric = 2400g -> not overcharged!
    );
    expect(wt?.disputes).toHaveLength(1);
    expect(wt?.disputes[0].orderId).toBe("ORD-DEAD-ERR");
    expect(wt?.disputes[0].overcharge).toBe(63); // Slab 1 -> 3 = 28 + 35

    // 6. Marketplace Profit Meesho RTO=0 & Amazon Auto Closing Tier
    const baseMeeshoOff = calcMarketplaceProfit({
      purchaseInclGst: 250,
      gstPct: 5,
      weightGrams: 400,
      packagingCost: 15,
      lengthCm: 25,
      breadthCm: 20,
      heightCm: 4,
      desiredProfit: 80,
      adsMiscPct: 4,
      returnPct: 12,
      rtoPct: 15,
      rtoPkgLoss: 15,
      meeshoZeroRto: false,
    }).find((q) => q.marketplace === "Meesho")!;
    const realMeeshoZeroRto = calcMarketplaceProfit({
      purchaseInclGst: 250,
      gstPct: 5,
      weightGrams: 400,
      packagingCost: 15,
      lengthCm: 25,
      breadthCm: 20,
      heightCm: 4,
      desiredProfit: 80,
      adsMiscPct: 4,
      returnPct: 12,
      rtoPct: 15,
      rtoPkgLoss: 15,
      meeshoZeroRto: true,
      amazonClosingAutoTier: true,
    });
    const mZero = realMeeshoZeroRto.find((q) => q.marketplace === "Meesho")!;
    const aTier = realMeeshoZeroRto.find((q) => q.marketplace === "Amazon.in")!;
    expect(mZero.returnDrainPerDelivered).toBeLessThan(baseMeeshoOff.returnDrainPerDelivered);
    expect([4, 9, 30, 61]).toContain(aTier.closingFee);

    // 7. COD State-PIN prefix mismatch check (avoiding road/colony street suffix false positives!)
    const codBadPin = parseCodOrders("Order,Name,Phone,Address,Payment\nSK-9,Riya,9876543210,12 MG Road Mumbai Maharashtra 110001,COD");
    expect(codBadPin.orders[0].issues.some((i) => i.includes("State-PIN mismatch"))).toBe(true);
    const codStreetOk = parseCodOrders(
      "Order,Name,Phone,Address,Payment\nSK-10,Aman,9876543211,Flat 4 Delhi Gate Agra Uttar Pradesh 282002,COD\nSK-11,Neha,9876543212,14 Punjab Bagh New Delhi 110026,COD",
    );
    expect(codStreetOk.orders.every((o) => !o.issues.some((i) => i.includes("State-PIN mismatch")))).toBe(true);

    // 8. GSTR-1 state abbreviations ("DL", "MH") + separate CGST/SGST/IGST rate columns (Amazon MTR)
    const mtrSplitCols = buildGstr1Tables(
      [
        ["Invoice No", "Transaction Type", "Ship To State", "HSN Code", "CGST Rate", "SGST Rate", "IGST Rate", "Taxable Value"],
        ["AMZ-1", "Shipment", "DL", "8518", "9", "9", "0", "2000"],
        ["AMZ-2", "Shipment", "MH", "8518", "0", "0", "18", "3000"],
      ],
      "Delhi",
    );
    expect(mtrSplitCols?.hsnSummary[0].rate).toBe(18);
    expect(mtrSplitCols?.hsnSummary[0].cgst).toBe(180);
    expect(mtrSplitCols?.hsnSummary[0].sgst).toBe(180);
    expect(mtrSplitCols?.hsnSummary[0].igst).toBe(540);
  });
});
