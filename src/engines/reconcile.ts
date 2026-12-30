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
  const payoutCol = findCol(hdr, ["net settlement", "settlement", "final payout", "bank payout", "net amount", "payout"]);

  const orders: Array<{
    orderId: string;
    sku: string;
    status: string;
    gross: number;
    deductions: number;
    payout: number;
    cogs: number;
    netProfit: number;
  }> = [];

  const skuAgg: Record<string, { sku: string; orders: number; returns: number; gross: number; payout: number; profit: number }> = {};

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r.some(Boolean)) continue;
    const orderId = orderCol >= 0 ? r[orderCol] : `ORD-${i}`;
    const sku = (skuCol >= 0 ? r[skuCol] : "DEFAULT-SKU") || "DEFAULT-SKU";
    const status = statusCol >= 0 ? r[statusCol] : "Delivered";
    const gross = grossCol >= 0 ? num(r[grossCol]) : 0;
    const fees = (feeCol >= 0 ? Math.abs(num(r[feeCol])) : 0) + (shipCol >= 0 ? Math.abs(num(r[shipCol])) : 0);
    const payout = payoutCol >= 0 ? num(r[payoutCol]) : gross - fees;
    const deductions = gross > 0 ? Math.max(0, gross - payout) : fees;
    const isRet = /return|rto|refund|cancel/i.test(status);
    const cogs = isRet ? 0 : lookupSkuValue(skuCostMap, sku) || 0;
    const netProfit = payout - cogs;

    orders.push({ orderId, sku, status, gross: round2(gross), deductions: round2(deductions), payout: round2(payout), cogs, netProfit: round2(netProfit) });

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
  const lossOrderCount = orders.filter((o) => o.netProfit < 0).length;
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
      netSettlement,
    },
  };
}

export function buildGstr1Tables(rows: string[][]) {
  if (rows.length < 2) return null;
  const hdr = rows[0];
  const stateCol = findCol(hdr, ["state", "ship to state", "place of supply", "pos"]);
  const hsnCol = findCol(hdr, ["hsn", "hsn code"]);
  const gstRateCol = findCol(hdr, ["gst rate", "tax rate", "rate", "gst %"]);
  const taxableCol = findCol(hdr, ["taxable", "taxable value", "net sales", "base amount", "amount"]);
  const gstinCol = findCol(hdr, ["buyer gstin", "customer gstin", "gstin"]);
  const qtyCol = findCol(hdr, ["qty", "quantity"]);

  const b2csMap: Record<string, { state: string; rate: number; taxable: number; tax: number }> = {};
  const hsnMap: Record<string, { hsn: string; rate: number; qty: number; taxable: number; tax: number }> = {};
  const b2b: Array<{ gstin: string; state: string; rate: number; taxable: number; tax: number }> = [];

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r.some(Boolean)) continue;
    const state = (stateCol >= 0 ? r[stateCol] : "Maharashtra") || "Maharashtra";
    const hsn = (hsnCol >= 0 ? r[hsnCol] : "6204") || "6204";
    const rate = gstRateCol >= 0 ? num(r[gstRateCol]) : 5;
    const taxable = taxableCol >= 0 ? num(r[taxableCol]) : 0;
    const qty = qtyCol >= 0 ? Math.max(1, num(r[qtyCol])) : 1;
    const tax = round2((taxable * rate) / 100);
    const gstin = gstinCol >= 0 ? r[gstinCol].trim() : "";

    if (gstin.length === 15) {
      b2b.push({ gstin, state, rate, taxable: round2(taxable), tax });
    } else {
      const k = `${state}|${rate}`;
      if (!b2csMap[k]) b2csMap[k] = { state, rate, taxable: 0, tax: 0 };
      b2csMap[k].taxable = round2(b2csMap[k].taxable + taxable);
      b2csMap[k].tax = round2(b2csMap[k].tax + tax);
    }

    const hk = `${hsn}|${rate}`;
    if (!hsnMap[hk]) hsnMap[hk] = { hsn, rate, qty: 0, taxable: 0, tax: 0 };
    hsnMap[hk].qty += qty;
    hsnMap[hk].taxable = round2(hsnMap[hk].taxable + taxable);
    hsnMap[hk].tax = round2(hsnMap[hk].tax + tax);
  }

  return {
    b2b,
    b2cs: Object.values(b2csMap),
    hsnSummary: Object.values(hsnMap),
    totalTaxable: round2([...Object.values(b2csMap), ...b2b].reduce((s, r) => s + r.taxable, 0)),
    totalTax: round2([...Object.values(b2csMap), ...b2b].reduce((s, r) => s + r.tax, 0)),
  };
}

export function analyzeAdsReport(rows: string[][], marginPct: number, returnPct: number) {
  if (rows.length < 2) return null;
  const hdr = rows[0];
  const kwCol = findCol(hdr, ["keyword", "search term", "campaign", "targeting"]);
  const spendCol = findCol(hdr, ["spend", "cost", "ad spend"]);
  const salesCol = findCol(hdr, ["sales", "revenue", "orders value"]);
  const clicksCol = findCol(hdr, ["clicks"]);
  const ordersCol = findCol(hdr, ["orders", "conversions", "units"]);

  const breakEvenAcos = Math.max(1, marginPct * (1 - returnPct / 100));
  const items = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r.some(Boolean)) continue;
    const term = kwCol >= 0 ? r[kwCol] : `Row ${i}`;
    const spend = spendCol >= 0 ? num(r[spendCol]) : 0;
    const sales = salesCol >= 0 ? num(r[salesCol]) : 0;
    const clicks = clicksCol >= 0 ? num(r[clicksCol]) : 0;
    const orders = ordersCol >= 0 ? num(r[ordersCol]) : 0;
    const acos = sales > 0 ? round2((spend / sales) * 100) : spend > 0 ? 999 : 0;
    const action =
      sales === 0 && spend > 0
        ? "PAUSE / NEGATIVE (Zero sales bleed)"
        : acos > breakEvenAcos
          ? "LOWER BID (ACOS above break-even)"
          : "SCALE UP (Profitable)";
    items.push({ term, spend: round2(spend), sales: round2(sales), clicks, orders, acos, action });
  }

  return {
    breakEvenAcos: round2(breakEvenAcos),
    totalSpend: round2(items.reduce((s, x) => s + x.spend, 0)),
    totalSales: round2(items.reduce((s, x) => s + x.sales, 0)),
    wastedSpend: round2(items.filter((x) => x.sales === 0).reduce((s, x) => s + x.spend, 0)),
    items: items.sort((a, b) => b.spend - a.spend),
  };
}

export function analyzeReturnReport(rows: string[][]) {
  if (rows.length < 2) return null;
  const hdr = rows[0];
  const skuCol = findCol(hdr, ["sku", "product", "fsn", "asin"]);
  const reasonCol = findCol(hdr, ["reason", "return reason", "comment"]);
  const feeCol = findCol(hdr, ["fee", "charge", "shipping", "loss"]);

  const skuMap: Record<string, { sku: string; count: number; feeLoss: number; reasons: Record<string, number> }> = {};
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r.some(Boolean)) continue;
    const sku = (skuCol >= 0 ? r[skuCol] : "UNKNOWN") || "UNKNOWN";
    const reason = (reasonCol >= 0 ? r[reasonCol] : "Size / Fit Issue") || "Other";
    const fee = feeCol >= 0 ? Math.abs(num(r[feeCol])) : 110;
    if (!skuMap[sku]) skuMap[sku] = { sku, count: 0, feeLoss: 0, reasons: {} };
    skuMap[sku].count++;
    skuMap[sku].feeLoss = round2(skuMap[sku].feeLoss + fee);
    skuMap[sku].reasons[reason] = (skuMap[sku].reasons[reason] || 0) + 1;
  }

  return Object.values(skuMap).sort((a, b) => b.count - a.count);
}

export function checkWeightDisputes(rows: string[][], skuTrueWeightGrams: Record<string, number>) {
  if (rows.length < 2) return null;
  const hdr = rows[0];
  const orderCol = findCol(hdr, ["order", "awb", "tracking"]);
  const skuCol = findCol(hdr, ["sku", "product"]);
  const billedWtCol = findCol(hdr, ["billed weight", "charged weight", "weight"]);
  const billedHeaderKg = billedWtCol >= 0 && /\bkg\b/i.test(hdr[billedWtCol] || "");
  const feeCol = findCol(hdr, ["shipping fee", "charged", "amount"]);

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
    const trueG = lookupSkuValue(skuTrueWeightGrams, sku) ?? 450;
    const billedSlab = Math.ceil(billedG / 500);
    const trueSlab = Math.ceil(trueG / 500);
    if (billedSlab > trueSlab) {
      const claimAmt = (billedSlab - trueSlab) * 28;
      disputes.push({
        orderId,
        sku,
        trueG,
        billedG,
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
