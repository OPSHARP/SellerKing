import { WAREHOUSE_HUBS } from "../data/shippingData";
import { round2 } from "./calculators";

function findCol(headers: string[], candidates: string[]): number {
  const norm = headers.map((h) => h.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim());
  for (const cand of candidates) {
    const idx = norm.findIndex((h) => h === cand || h.includes(cand));
    if (idx >= 0) return idx;
  }
  return -1;
}

const num = (v: string) => {
  const parsed = parseFloat(String(v || "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
};

const MONTH_MAP: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

/** Parses YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, or DD-MMM-YYYY/YY Indian ledger dates accurately. */
export function parseFlexibleDateMs(raw: string): number | null {
  const s = String(raw || "").trim();
  if (!s) return null;

  // ISO YYYY-MM-DD or YYYY/MM/DD
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) {
    const t = Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isFinite(t) ? t : null;
  }

  // Indian DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (dmy) {
    const d = Number(dmy[1]);
    const m = Number(dmy[2]);
    let y = Number(dmy[3]);
    if (y < 100) y += 2000;
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return Date.UTC(y, m - 1, d);
    }
  }

  // DD-MMM-YYYY or DD MMM YY (e.g. 15-Jan-2026)
  const dMmm = s.match(/^(\d{1,2})[-/\s]([a-zA-Z]{3})[-/\s](\d{2,4})/);
  if (dMmm) {
    const mIdx = MONTH_MAP[dMmm[2].toLowerCase()];
    if (mIdx !== undefined) {
      let y = Number(dMmm[3]);
      if (y < 100) y += 2000;
      return Date.UTC(y, mIdx, Number(dMmm[1]));
    }
  }

  const parsed = Date.parse(s);
  return Number.isFinite(parsed) ? parsed : null;
}

function lookupSkuValue(map: Record<string, number>, sku: string): number | undefined {
  if (sku in map) return map[sku];
  const norm = sku.trim().toUpperCase();
  for (const [k, v] of Object.entries(map)) {
    if (k.trim().toUpperCase() === norm) return v;
  }
  return undefined;
}

export function reconcilePayments(rows: string[][], skuCostMap: Record<string, number> = {}) {
  if (rows.length < 2) return null;
  const hdr = rows[0];
  const orderCol = findCol(hdr, ["order id", "sub order", "order no", "order"]);
  const skuCol = findCol(hdr, ["sku", "merchant sku", "fsn", "asin", "product"]);
  const statusCol = findCol(hdr, ["status", "order status", "type", "transaction type"]);
  const grossCol = findCol(hdr, ["sale amount", "gross", "order value", "invoice amount", "selling price", "total"]);
  const feeCol = findCol(hdr, ["commission", "marketplace fee", "fee", "deduction", "charges"]);
  const shipCol = findCol(hdr, ["shipping", "delivery fee", "logistics"]);
  const tcsCol = findCol(hdr, ["tcs", "gst tcs", "tcs amount"]);
  const tdsCol = findCol(hdr, ["tds", "194o", "194 o", "tds amount"]);
  const payoutCol = findCol(hdr, ["net settlement", "settlement", "final payout", "bank payout", "net amount", "payout"]);

  const orders: Array<{
    orderId: string;
    sku: string;
    status: string;
    gross: number;
    deductions: number;
    taxWithheld: number;
    payout: number;
    cogs: number;
    netProfit: number;
    isUnpaidDelivered: boolean;
  }> = [];

  const skuAgg: Record<string, { sku: string; orders: number; returns: number; gross: number; payout: number; profit: number }> = {};

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r.some(Boolean)) continue;
    const orderId = orderCol >= 0 ? r[orderCol] : `ORD-${i}`;
    const sku = (skuCol >= 0 ? r[skuCol] : "DEFAULT-SKU") || "DEFAULT-SKU";
    const status = statusCol >= 0 ? r[statusCol] : "Delivered";
    const gross = grossCol >= 0 ? num(r[grossCol]) : 0;
    const taxWithheld = (tcsCol >= 0 ? Math.abs(num(r[tcsCol])) : 0) + (tdsCol >= 0 ? Math.abs(num(r[tdsCol])) : 0);
    const fees = (feeCol >= 0 ? Math.abs(num(r[feeCol])) : 0) + (shipCol >= 0 ? Math.abs(num(r[shipCol])) : 0);
    const payout = payoutCol >= 0 ? num(r[payoutCol]) : gross - fees - taxWithheld;
    const deductions = gross > 0 ? Math.max(0, gross - payout) : fees + taxWithheld;
    const isRet = /return|rto|refund|cancel/i.test(status);
    const isUnpaidDelivered = !isRet && gross > 0 && payout <= 0;
    const cogs = isRet ? 0 : lookupSkuValue(skuCostMap, sku) || 0;
    const netProfit = payout - cogs;

    orders.push({
      orderId,
      sku,
      status,
      gross: round2(gross),
      deductions: round2(deductions),
      taxWithheld: round2(taxWithheld),
      payout: round2(payout),
      cogs,
      netProfit: round2(netProfit),
      isUnpaidDelivered,
    });

    if (!skuAgg[sku]) skuAgg[sku] = { sku, orders: 0, returns: 0, gross: 0, payout: 0, profit: 0 };
    skuAgg[sku].orders++;
    if (isRet) skuAgg[sku].returns++;
    skuAgg[sku].gross += gross;
    skuAgg[sku].payout += payout;
    skuAgg[sku].profit += netProfit;
  }

  const grossSales = round2(orders.reduce((s, o) => s + o.gross, 0));
  const netSettlement = round2(orders.reduce((s, o) => s + o.payout, 0));
  const totalDeductions = round2(orders.reduce((s, o) => s + o.deductions, 0));
  const totalTaxWithheld = round2(orders.reduce((s, o) => s + o.taxWithheld, 0));
  const permanentFees = round2(Math.max(0, totalDeductions - totalTaxWithheld));
  const lossOrderCount = orders.filter((o) => o.netProfit < 0).length;
  const unpaidDelivered = orders.filter((o) => o.isUnpaidDelivered);
  const retCount = orders.filter((o) => /return|rto|refund/i.test(o.status)).length;
  const returnRatePct = orders.length ? round2((retCount / orders.length) * 100) : 0;

  return {
    orders,
    skuSummary: Object.values(skuAgg).sort((a, b) => a.profit - b.profit),
    metrics: {
      totalOrders: orders.length,
      settledCount: orders.filter((o) => o.payout > 0).length,
      lossOrderCount,
      returnRatePct,
      grossSales,
      totalDeductions,
      totalTaxWithheld,
      permanentFees,
      unpaidDeliveredCount: unpaidDelivered.length,
      unpaidDeliveredValue: round2(unpaidDelivered.reduce((s, o) => s + o.gross, 0)),
      netSettlement,
    },
  };
}

const ECO_GSTIN_BY_PORTAL: Array<[RegExp, string, string]> = [
  [/amazon/i, "27AABCA6617C1ZG", "Amazon.in"],
  [/flipkart|shopsy/i, "29AABCF8078M1Z5", "Flipkart"],
  [/meesho|fashnear/i, "29AAHCF8359R1ZL", "Meesho"],
  [/myntra/i, "29AABCM5925A1ZU", "Myntra"],
  [/ajio|jiomart/i, "27AAACR5055K1Z4", "JioMart / Ajio"],
];

const STATE_ABBR_TO_NAME: Record<string, string> = {
  dl: "Delhi",
  "new delhi": "Delhi",
  mh: "Maharashtra",
  ka: "Karnataka",
  tn: "Tamil Nadu",
  up: "Uttar Pradesh",
  gj: "Gujarat",
  rj: "Rajasthan",
  wb: "West Bengal",
  ts: "Telangana",
  tg: "Telangana",
  ap: "Andhra Pradesh",
  hr: "Haryana",
  pb: "Punjab",
  br: "Bihar",
  mp: "Madhya Pradesh",
  kl: "Kerala",
  or: "Odisha",
  od: "Odisha",
  as: "Assam",
  jh: "Jharkhand",
  cg: "Chhattisgarh",
  uk: "Uttarakhand",
  hp: "Himachal Pradesh",
  ga: "Goa",
  jk: "Jammu and Kashmir",
  ch: "Chandigarh",
};

function canonicalStateName(raw: string): string {
  const clean = raw.trim();
  if (!clean) return "Maharashtra";
  const mapped = STATE_ABBR_TO_NAME[clean.toLowerCase()];
  if (mapped) return mapped;
  return clean.replace(/\b\w/g, (m) => m.toUpperCase());
}

export function buildGstr1Tables(rows: string[][], sellerState = "Delhi") {
  if (rows.length < 2) return null;
  const hdr = rows[0];
  const stateCol = findCol(hdr, ["state", "ship to state", "place of supply", "pos"]);
  const hsnCol = findCol(hdr, ["hsn", "hsn code"]);
  const gstRateCol = hdr.findIndex((h) => {
    const n = String(h || "").toLowerCase().replace(/[^a-z0-9%]+/g, " ").trim();
    return n === "rate" || n === "gst" || n === "gst rate" || n === "tax rate" || n === "gst %" || n === "total tax rate";
  });
  const cgstRateCol = findCol(hdr, ["cgst rate"]);
  const sgstRateCol = findCol(hdr, ["sgst rate", "utgst rate"]);
  const igstRateCol = findCol(hdr, ["igst rate"]);
  const taxableCol = findCol(hdr, ["taxable", "taxable value", "net sales", "base amount", "amount"]);
  const gstinCol = findCol(hdr, ["buyer gstin", "customer gstin", "gstin"]);
  const qtyCol = findCol(hdr, ["qty", "quantity"]);
  const txTypeCol = findCol(hdr, ["transaction type", "event sub type", "tx type", "type", "order status", "event"]);
  const invoiceCol = findCol(hdr, ["invoice number", "invoice no", "inv no", "invoice id", "doc no"]);
  const ecoCol = findCol(hdr, ["gstin of ecommerce", "ecommerce operator", "operator gstin", "eco gstin", "marketplace gstin", "ecommerce gstin", "marketplace", "portal", "channel"]);

  const b2csMap: Record<string, { state: string; rate: number; taxable: number; tax: number }> = {};
  const hsnMap: Record<
    string,
    { hsn: string; rate: number; qty: number; taxable: number; tax: number; igst: number; cgst: number; sgst: number }
  > = {};
  const b2b: Array<{ gstin: string; state: string; rate: number; taxable: number; tax: number }> = [];
  const b2cl: Array<{ invoiceNo: string; state: string; rate: number; taxable: number; tax: number }> = [];
  const cdnr: Array<{ gstin: string; invoiceNo: string; state: string; rate: number; taxable: number; tax: number }> = [];
  const ecoMap: Record<string, { ecoGstin: string; portal: string; taxable: number; tax: number }> = {};
  const invoiceNos: string[] = [];
  let cancelledCount = 0;
  let returnDeductedTaxable = 0;
  let returnDeductedTax = 0;

  const normSellerState = canonicalStateName(sellerState).toLowerCase();

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r.some(Boolean)) continue;
    const state = canonicalStateName(stateCol >= 0 ? r[stateCol] : "Maharashtra");
    const hsn = (hsnCol >= 0 ? r[hsnCol] : "6204").trim() || "6204";
    const splitRateSum =
      (cgstRateCol >= 0 ? Math.abs(num(r[cgstRateCol])) : 0) +
      (sgstRateCol >= 0 ? Math.abs(num(r[sgstRateCol])) : 0) +
      (igstRateCol >= 0 ? Math.abs(num(r[igstRateCol])) : 0);
    const rate = gstRateCol >= 0 ? Math.abs(num(r[gstRateCol])) : splitRateSum > 0 ? round2(splitRateSum) : 5;
    const rawTaxable = taxableCol >= 0 ? num(r[taxableCol]) : 0;
    const txType = txTypeCol >= 0 ? (r[txTypeCol] || "").trim() : "";
    const invoiceNo = invoiceCol >= 0 ? (r[invoiceCol] || "").trim() : "";
    if (invoiceNo) invoiceNos.push(invoiceNo);
    if (/^cancel/i.test(txType)) {
      cancelledCount++;
      if (rawTaxable === 0) continue;
    }

    const isCreditNote = rawTaxable < 0 || /return|refund|credit|tcs_sales_return/i.test(txType);
    const absTaxable = Math.abs(rawTaxable);
    const qty = qtyCol >= 0 ? Math.max(1, Math.abs(num(r[qtyCol]))) : 1;
    const tax = round2((absTaxable * rate) / 100);
    const sign = isCreditNote ? -1 : 1;
    const gstin = gstinCol >= 0 ? r[gstinCol].trim().toUpperCase() : "";
    const isIntra = state.toLowerCase() === normSellerState;

    if (isCreditNote) {
      returnDeductedTaxable = round2(returnDeductedTaxable + absTaxable);
      returnDeductedTax = round2(returnDeductedTax + tax);
    }

    if (gstin.length === 15) {
      if (isCreditNote) {
        cdnr.push({ gstin, invoiceNo: invoiceNo || `CN-${i}`, state, rate, taxable: round2(absTaxable), tax });
      } else {
        b2b.push({ gstin, state, rate, taxable: round2(absTaxable), tax });
      }
    } else if (!isCreditNote && !isIntra && absTaxable > 100000) {
      // Table 5 B2CL: CBIC ₹1 Lakh inter-state unregistered invoice threshold
      b2cl.push({ invoiceNo: invoiceNo || `INV-${i}`, state, rate, taxable: round2(absTaxable), tax });
    } else {
      const k = `${state}|${rate}`;
      if (!b2csMap[k]) b2csMap[k] = { state, rate, taxable: 0, tax: 0 };
      b2csMap[k].taxable = round2(b2csMap[k].taxable + sign * absTaxable);
      b2csMap[k].tax = round2(b2csMap[k].tax + sign * tax);
    }

    const hk = `${hsn}|${rate}`;
    if (!hsnMap[hk]) hsnMap[hk] = { hsn, rate, qty: 0, taxable: 0, tax: 0, igst: 0, cgst: 0, sgst: 0 };
    hsnMap[hk].qty = Math.max(0, hsnMap[hk].qty + sign * qty);
    hsnMap[hk].taxable = round2(hsnMap[hk].taxable + sign * absTaxable);
    hsnMap[hk].tax = round2(hsnMap[hk].tax + sign * tax);
    if (isIntra) {
      const half = round2((sign * tax) / 2);
      hsnMap[hk].cgst = round2(hsnMap[hk].cgst + half);
      hsnMap[hk].sgst = round2(hsnMap[hk].sgst + round2(sign * tax - half));
    } else {
      hsnMap[hk].igst = round2(hsnMap[hk].igst + sign * tax);
    }

    const ecoRaw = ecoCol >= 0 ? (r[ecoCol] || "").trim() : "";
    if (ecoRaw) {
      let ecoGstin = ecoRaw.toUpperCase();
      let portal = ecoRaw;
      if (ecoGstin.length !== 15) {
        const hit = ECO_GSTIN_BY_PORTAL.find(([re]) => re.test(ecoRaw));
        ecoGstin = hit ? hit[1] : "ECO-GSTIN-MISSING";
        portal = hit ? hit[2] : ecoRaw;
      }
      if (!ecoMap[ecoGstin]) ecoMap[ecoGstin] = { ecoGstin, portal, taxable: 0, tax: 0 };
      ecoMap[ecoGstin].taxable = round2(ecoMap[ecoGstin].taxable + sign * absTaxable);
      ecoMap[ecoGstin].tax = round2(ecoMap[ecoGstin].tax + sign * tax);
    }
  }

  const b2cs = Object.values(b2csMap).filter((x) => Math.abs(x.taxable) > 0 || Math.abs(x.tax) > 0);
  const hsnSummary = Object.values(hsnMap).filter((x) => Math.abs(x.taxable) > 0 || Math.abs(x.tax) > 0);
  const sortedInv = [...invoiceNos].sort();
  const docIssue = {
    from: sortedInv[0] || "N/A",
    to: sortedInv[sortedInv.length - 1] || "N/A",
    totalIssued: invoiceNos.length || Math.max(0, rows.length - 1),
    cancelled: cancelledCount,
    netIssued: Math.max(0, (invoiceNos.length || Math.max(0, rows.length - 1)) - cancelledCount),
  };

  const allSupplies = [...b2cs, ...b2b, ...b2cl];
  const cnTaxable = cdnr.reduce((s, c) => s + c.taxable, 0);
  const cnTax = cdnr.reduce((s, c) => s + c.tax, 0);

  return {
    b2b,
    b2cl,
    b2cs,
    cdnr,
    docIssue,
    supeco: Object.values(ecoMap),
    hsnSummary,
    sellerState,
    returnDeductedTaxable,
    returnDeductedTax,
    totalTaxable: round2(allSupplies.reduce((s, r) => s + r.taxable, 0) - cnTaxable),
    totalTax: round2(allSupplies.reduce((s, r) => s + r.tax, 0) - cnTax),
  };
}

export function analyzeAdsReport(rows: string[][], marginPct: number, returnPct: number) {
  if (rows.length < 2) return null;
  const hdr = rows[0];
  const kwCol = findCol(hdr, [
    "customer search term",
    "keyword",
    "search term",
    "ad group",
    "campaign name",
    "campaign",
    "targeting",
    "catalog id",
    "product id",
  ]);
  const spendCol = findCol(hdr, ["ad spend", "spend", "cost", "total spend"]);
  const salesCol = findCol(hdr, [
    "7 day total sales",
    "14 day total sales",
    "direct revenue",
    "sales",
    "revenue",
    "orders value",
  ]);
  const indirectRevCol = findCol(hdr, ["indirect revenue"]);
  const imprCol = findCol(hdr, ["impressions", "views", "impr"]);
  const clicksCol = findCol(hdr, ["clicks"]);
  const ordersCol = findCol(hdr, [
    "7 day total orders",
    "14 day total orders",
    "direct units sold",
    "orders",
    "conversions",
    "units",
  ]);

  const breakEvenAcos = Math.max(1, marginPct * (1 - returnPct / 100));
  const items = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r.some(Boolean)) continue;
    const term = kwCol >= 0 ? r[kwCol] : `Row ${i}`;
    const spend = spendCol >= 0 ? num(r[spendCol]) : 0;
    const baseSales = salesCol >= 0 ? num(r[salesCol]) : 0;
    const indirectSales = indirectRevCol >= 0 && indirectRevCol !== salesCol ? num(r[indirectRevCol]) : 0;
    const sales = baseSales + indirectSales;
    const impressions = imprCol >= 0 ? num(r[imprCol]) : 0;
    const clicks = clicksCol >= 0 ? num(r[clicksCol]) : 0;
    const orders = ordersCol >= 0 ? num(r[ordersCol]) : 0;
    const acos = sales > 0 ? round2((spend / sales) * 100) : spend > 0 ? 999 : 0;
    const ctrPct = impressions > 0 ? round2((clicks / impressions) * 100) : null;
    const cvrPct = clicks > 0 ? round2((orders / clicks) * 100) : null;

    let action = "SCALE UP (Profitable)";
    if (sales === 0 && spend > 0) {
      action = "PAUSE / NEGATIVE (Zero sales bleed)";
    } else if (acos > breakEvenAcos) {
      action = "LOWER BID (ACOS above break-even)";
    }

    let funnelDiagnosis = action;
    if (clicks >= 20 && orders === 0 && sales === 0) {
      funnelDiagnosis = "20+ clicks, 0 orders -> Add as Negative Exact or fix price/hero image";
    } else if (ctrPct !== null && impressions >= 500 && ctrPct < 0.3) {
      funnelDiagnosis = `Low CTR (${ctrPct}%) -> Upgrade main image & title hook`;
    } else if (cvrPct !== null && clicks >= 15 && cvrPct < 3) {
      funnelDiagnosis = `Low CVR (${cvrPct}%) -> Price / reviews / size chart mismatch`;
    }

    items.push({
      term,
      spend: round2(spend),
      sales: round2(sales),
      impressions,
      clicks,
      orders,
      acos,
      ctrPct,
      cvrPct,
      action,
      funnelDiagnosis,
    });
  }

  const totalImpressions = items.reduce((s, x) => s + x.impressions, 0);
  const totalClicks = items.reduce((s, x) => s + x.clicks, 0);
  const totalOrders = items.reduce((s, x) => s + x.orders, 0);

  return {
    breakEvenAcos: round2(breakEvenAcos),
    totalSpend: round2(items.reduce((s, x) => s + x.spend, 0)),
    totalSales: round2(items.reduce((s, x) => s + x.sales, 0)),
    wastedSpend: round2(items.filter((x) => x.sales === 0).reduce((s, x) => s + x.spend, 0)),
    totalImpressions,
    avgCtrPct: totalImpressions > 0 ? round2((totalClicks / totalImpressions) * 100) : null,
    avgCvrPct: totalClicks > 0 ? round2((totalOrders / totalClicks) * 100) : null,
    negativeKeywords: items.filter((x) => x.sales === 0 && x.spend > 0).map((x) => x.term),
    items: items.sort((a, b) => b.spend - a.spend),
  };
}

export function analyzeReturnReport(rows: string[][]) {
  if (rows.length < 2) return null;
  const hdr = rows[0];
  const skuCol = findCol(hdr, ["sku", "product", "fsn", "asin"]);
  const reasonCol = findCol(hdr, ["reason", "return reason", "comment"]);
  const typeCol = findCol(hdr, ["return type", "sub type", "disposition", "status", "type"]);
  const feeCol = findCol(hdr, ["fee", "charge", "shipping", "loss"]);

  const skuMap: Record<
    string,
    {
      sku: string;
      count: number;
      rtoCount: number;
      customerReturnCount: number;
      sizeFitCount: number;
      feeLoss: number;
      reasons: Record<string, number>;
    }
  > = {};
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r.some(Boolean)) continue;
    const sku = (skuCol >= 0 ? r[skuCol] : "UNKNOWN") || "UNKNOWN";
    const reason = (reasonCol >= 0 ? r[reasonCol] : "Size / Fit Issue") || "Other";
    const retType = typeCol >= 0 ? (r[typeCol] || "") : "";
    const isRto = /\brto\b|undelivered|courier\s*return|refused|in[\s-]*transit/i.test(`${retType} ${reason}`);
    const isSizeFit = /\b(size|fit|small|large|tight|loose|measurement)\b/i.test(reason);
    const fee = feeCol >= 0 ? Math.abs(num(r[feeCol])) : isRto ? 0 : 110;
    if (!skuMap[sku]) {
      skuMap[sku] = { sku, count: 0, rtoCount: 0, customerReturnCount: 0, sizeFitCount: 0, feeLoss: 0, reasons: {} };
    }
    skuMap[sku].count++;
    if (isRto) skuMap[sku].rtoCount++;
    else skuMap[sku].customerReturnCount++;
    if (isSizeFit) skuMap[sku].sizeFitCount++;
    skuMap[sku].feeLoss = round2(skuMap[sku].feeLoss + fee);
    skuMap[sku].reasons[reason] = (skuMap[sku].reasons[reason] || 0) + 1;
  }

  return Object.values(skuMap).sort((a, b) => b.count - a.count);
}

export function checkWeightDisputes(
  rows: string[][],
  skuTrueWeightGrams: Record<string, number>,
  skuDimsMap: Record<string, { l: number; b: number; h: number }> = {},
) {
  if (rows.length < 2) return null;
  const hdr = rows[0];
  const orderCol = findCol(hdr, ["order", "awb", "tracking"]);
  const skuCol = findCol(hdr, ["sku", "product"]);
  const billedWtCol = findCol(hdr, ["billed weight", "charged weight", "weight"]);
  const billedHeaderKg = billedWtCol >= 0 && /\bkg\b/i.test(hdr[billedWtCol] || "");
  const volCol = findCol(hdr, ["volumetric weight", "vol weight", "dim weight"]);
  const feeCol = findCol(hdr, ["shipping fee", "charged", "amount"]);

  const normDimsLookup = (sku: string) => {
    if (sku in skuDimsMap) return skuDimsMap[sku];
    const upper = sku.trim().toUpperCase();
    for (const [k, v] of Object.entries(skuDimsMap)) {
      if (k.trim().toUpperCase() === upper) return v;
    }
    return undefined;
  };

  const disputes = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r.some(Boolean)) continue;
    const orderId = orderCol >= 0 ? r[orderCol] : `ORD-${i}`;
    const sku = (skuCol >= 0 ? r[skuCol] : "SKU-1") || "SKU-1";
    const rawWtStr = billedWtCol >= 0 ? String(r[billedWtCol] || "") : "";
    let billedG = billedWtCol >= 0 ? num(rawWtStr) : 1000;
    if (billedG > 0 && (billedHeaderKg || /\bkg\b/i.test(rawWtStr) || (billedG < 30 && rawWtStr.includes(".")))) {
      billedG = round2(billedG * 1000);
    }
    const deadG = lookupSkuValue(skuTrueWeightGrams, sku) ?? 450;
    const dims = normDimsLookup(sku);
    const dimsVolG = dims && dims.l > 0 && dims.b > 0 && dims.h > 0
      ? Math.round(((dims.l * dims.b * dims.h) / 5000) * 1000)
      : 0;
    const sheetVolRaw = volCol >= 0 ? num(r[volCol]) : 0;
    const sheetVolG = sheetVolRaw > 0 && sheetVolRaw < 30 ? Math.round(sheetVolRaw * 1000) : Math.round(sheetVolRaw);
    const trueVolG = Math.max(dimsVolG, sheetVolG);
    const trueG = Math.max(deadG, trueVolG);
    const isVolumetricTrap = trueVolG > deadG && Math.ceil(trueVolG / 500) >= Math.ceil(billedG / 500);

    const billedSlab = Math.ceil(billedG / 500);
    const trueSlab = Math.ceil(trueG / 500);
    if (billedSlab > trueSlab) {
      let claimAmt = 0;
      for (let s = trueSlab + 1; s <= billedSlab; s++) {
        claimAmt += s <= 2 ? 28 : 35;
      }
      disputes.push({
        orderId,
        sku,
        deadG,
        trueVolG,
        trueG,
        billedG,
        billedSlab,
        trueSlab,
        isVolumetricTrap,
        billedFee: feeCol >= 0 ? num(r[feeCol]) : billedSlab * 35,
        overcharge: claimAmt,
      });
    }
  }
  return {
    disputes,
    totalClaimable: round2(disputes.reduce((s, d) => s + d.overcharge, 0)),
  };
}

export function optimizeWarehouseLocations(rows: string[][], hubCount: number) {
  if (rows.length < 2) return null;
  const hdr = rows[0];
  const pinCol = findCol(hdr, ["pincode", "pin", "postal", "zip"]);
  const ordersByPrefix: Record<string, number> = {};
  let totalOrders = 0;

  for (let i = 1; i < rows.length; i++) {
    const pin = pinCol >= 0 ? rows[i][pinCol].replace(/\D/g, "") : "";
    if (pin.length < 6) continue;
    totalOrders++;
    const p1 = pin[0];
    const p2 = pin.slice(0, 2);
    for (const h of WAREHOUSE_HUBS) {
      if (h.zonePrefix.includes(p2) || h.zonePrefix.includes(p1)) {
        ordersByPrefix[h.city] = (ordersByPrefix[h.city] || 0) + 1;
      }
    }
  }

  const ranked = WAREHOUSE_HUBS.map((h) => {
    const localCount = ordersByPrefix[h.city] || 0;
    const sharePct = totalOrders ? round2((localCount / totalOrders) * 100) : 0;
    const estSavings = round2(localCount * 24); // avg ₹24 saved on local vs national zone
    return { city: h.city, region: h.region, localCount, sharePct, estSavings };
  }).sort((a, b) => b.localCount - a.localCount);

  return {
    totalOrders,
    recommendedHubs: ranked.slice(0, Math.max(1, hubCount)),
    allHubs: ranked,
  };
}

export function analyzeBankStatementRows(rows: string[][]) {
  if (rows.length < 2) return null;
  const hdr = rows[0];
  const dateCol = findCol(hdr, ["date", "txn date", "value date"]);
  const descCol = findCol(hdr, ["narration", "description", "particulars", "remarks", "details"]);
  const debitCol = findCol(hdr, ["debit", "withdrawal", "dr"]);
  const creditCol = findCol(hdr, ["credit", "deposit", "cr"]);
  const amtCol = findCol(hdr, ["amount"]);

  const txns: Array<{ date: string; desc: string; debit: number; credit: number; category: string }> = [];
  const catTotals: Record<string, { inflow: number; outflow: number }> = {};

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r.some(Boolean)) continue;
    const date = dateCol >= 0 ? r[dateCol] : "";
    const desc = descCol >= 0 ? r[descCol] : r.join(" ");
    const debit = debitCol >= 0 ? Math.abs(num(r[debitCol])) : amtCol >= 0 && num(r[amtCol]) < 0 ? Math.abs(num(r[amtCol])) : 0;
    const credit = creditCol >= 0 ? Math.abs(num(r[creditCol])) : amtCol >= 0 && num(r[amtCol]) > 0 ? num(r[amtCol]) : 0;
    if (!debit && !credit) continue;

    const dLow = desc.toLowerCase();
    const category = /amazon|flipkart|meesho|razorpay|payu|cashfree/.test(dLow)
      ? "Marketplace / PG Payout"
      : /gst|tax|challan|tds/.test(dLow)
        ? "GST & Tax"
        : /emi|loan|bajaj|hdfc bank loan/.test(dLow)
          ? "Loan / EMI"
          : /delhivery|shiprocket|bluedart|courier|freight/.test(dLow)
            ? "Logistics & Courier"
            : /salary|rent|electric|internet/.test(dLow)
              ? "Rent & Payroll"
              : /upi|imps|neft|rtgs/.test(dLow)
                ? "Supplier / UPI Transfer"
                : "General Business";

    txns.push({ date, desc, debit: round2(debit), credit: round2(credit), category });
    if (!catTotals[category]) catTotals[category] = { inflow: 0, outflow: 0 };
    catTotals[category].inflow = round2(catTotals[category].inflow + credit);
    catTotals[category].outflow = round2(catTotals[category].outflow + debit);
  }

  return {
    txns,
    totalInflow: round2(txns.reduce((s, t) => s + t.credit, 0)),
    totalOutflow: round2(txns.reduce((s, t) => s + t.debit, 0)),
    categories: Object.entries(catTotals).map(([category, vals]) => ({ category, ...vals })),
  };
}

function normalizePartySignature(desc: string): string {
  return desc
    .toLowerCase()
    .replace(/\b(upi|neft|imps|rtgs|ach|nach|pos|atm|txn|ref|utr|transfer|payment)\b/g, " ")
    .replace(/[0-9]{4,}/g, " ")
    .replace(/[^a-z]+/g, " ")
    .trim()
    .slice(0, 20);
}

export function detectDuplicates(rows: string[][], windowDays: number, minAmount: number) {
  const parsed = analyzeBankStatementRows(rows);
  if (!parsed) return [];
  const outflows = parsed.txns.filter((t) => t.debit >= minAmount);
  const flagged: Array<{ a: typeof outflows[0]; b: typeof outflows[0]; gapDays: number }> = [];

  for (let i = 0; i < outflows.length; i++) {
    for (let j = i + 1; j < outflows.length; j++) {
      if (Math.abs(outflows[i].debit - outflows[j].debit) < 0.01) {
        const d1 = parseFlexibleDateMs(outflows[i].date);
        const d2 = parseFlexibleDateMs(outflows[j].date);
        let gap: number;
        if (d1 !== null && d2 !== null) {
          gap = Math.abs(Math.round((d2 - d1) / 86400000));
        } else if (outflows[i].date.trim() && outflows[i].date.trim() === outflows[j].date.trim()) {
          gap = 0;
        } else {
          continue;
        }
        const sigA = normalizePartySignature(outflows[i].desc);
        const sigB = normalizePartySignature(outflows[j].desc);
        const sameParty = sigA.length >= 4 && (sigA === sigB || sigA.startsWith(sigB.slice(0, 10)) || sigB.startsWith(sigA.slice(0, 10)));
        if (gap <= windowDays && sameParty) {
          flagged.push({ a: outflows[i], b: outflows[j], gapDays: gap });
        }
      }
    }
  }
  return flagged;
}
