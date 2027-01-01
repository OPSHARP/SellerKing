import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Download, Sparkles, Copy, Save } from "lucide-react";
import {
  calcChinaImport,
  calcMarketplaceProfit,
  calcReturnLoss,
  calcRoas,
  round2,
  type MarketplaceRateOverride,
} from "../engines/calculators";
import { downloadWordHtml, escapeHtml, exportSheetsToXlsx, readSpreadsheetFile } from "../engines/csvXlsx";
import { loadSellerProfile, saveSellerProfile } from "../engines/sellerProfile";
import {
  analyzeAdsReport,
  analyzeReturnReport,
  checkWeightDisputes,
  reconcilePayments,
} from "../engines/reconcile";
import { trackToolCount } from "../components/ToolShell";
import { isStaticOnlyHost } from "../services/runtime";

/* =========================================================================
 * 32. PAYMENT RECONCILIATION (w/ COGS + AI Summary)
 * ========================================================================= */
export const PaymentReconciliationTool: React.FC = () => {
  const [rows, setRows] = useState<string[][]>([]);
  const [defaultCogs, setDefaultCogs] = useState(210);
  const [skuCostsText, setSkuCostsText] = useState("KURTI-BLU-M=210, SAREE-RED-01=580, TEE-BLK-L=140, KURTI-PNK-S=225");
  const [lang, setLang] = useState<"en" | "hinglish">("en");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiResult, setAiResult] = useState<{ headline: string; highlights?: string[]; lossAlerts?: string[]; nextSteps?: string[] } | null>(null);

  // Instant Business Profit & Loss (P&L) Statement inputs
  const [pnlOrders, setPnlOrders] = useState(250);
  const [pnlAvgSp, setPnlAvgSp] = useState(549);
  const [pnlRetPct, setPnlRetPct] = useState(14);
  const [pnlCogsPerUnit, setPnlCogsPerUnit] = useState(185);
  const [pnlCommPct, setPnlCommPct] = useState(12);
  const [pnlShipPerOrder, setPnlShipPerOrder] = useState(68);
  const [pnlAdsSpend, setPnlAdsSpend] = useState(9500);
  const [pnlPkgFixed, setPnlPkgFixed] = useState(6500);

  const pnl = useMemo(() => {
    const dispatched = Math.max(0, pnlOrders);
    const delivered = Math.max(0, Math.round(dispatched * (1 - pnlRetPct / 100)));
    const returned = dispatched - delivered;
    const grossSales = round2(delivered * pnlAvgSp);
    const totalCogs = round2(delivered * pnlCogsPerUnit);
    const platformFees = round2(grossSales * (pnlCommPct / 100));
    const shippingCost = round2(dispatched * pnlShipPerOrder + returned * (pnlShipPerOrder * 0.9));
    const totalExpenses = round2(totalCogs + platformFees + shippingCost + pnlAdsSpend + pnlPkgFixed);
    const netProfit = round2(grossSales - totalExpenses);
    const netMarginPct = grossSales > 0 ? round2((netProfit / grossSales) * 100) : 0;
    const perDeliveredProfit = delivered > 0 ? round2(netProfit / delivered) : 0;
    return { dispatched, delivered, returned, grossSales, totalCogs, platformFees, shippingCost, totalExpenses, netProfit, netMarginPct, perDeliveredProfit };
  }, [pnlOrders, pnlAvgSp, pnlRetPct, pnlCogsPerUnit, pnlCommPct, pnlShipPerOrder, pnlAdsSpend, pnlPkgFixed]);

  const costMap = useMemo(() => {
    const map: Record<string, number> = {};
    skuCostsText.split(",").forEach((pair) => {
      const [k, v] = pair.split("=").map((s) => s.trim());
      if (k && Number.isFinite(Number(v))) map[k] = Number(v);
    });
    return map;
  }, [skuCostsText]);

  const parsed = useMemo(() => {
    const enrichedCost: Record<string, number> = { ...costMap };
    const r = reconcilePayments(rows, new Proxy(enrichedCost, {
      get: (target, prop: string) => (prop in target ? target[prop] : defaultCogs),
    }));
    return r;
  }, [rows, costMap, defaultCogs]);

  const askAi = async () => {
    if (!parsed) return;
    setAiBusy(true);
    try {
      let data: typeof aiResult = null;
      if (!isStaticOnlyHost()) {
        const res = await fetch("/api/ai/reconcile-summary", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ language: lang, metrics: parsed.metrics }),
        });
        const text = await res.text();
        data = (() => { try { return res.ok ? JSON.parse(text) : null; } catch { return null; } })();
      }
      if (data?.headline) {
        setAiResult(data);
      } else {
        setAiResult({
          headline: `Net settlement ₹${parsed.metrics.netSettlement.toLocaleString("en-IN")} on ₹${parsed.metrics.grossSales.toLocaleString("en-IN")} gross (${parsed.metrics.returnRatePct}% return rate)`,
          highlights: [`${parsed.metrics.lossOrderCount} negative-payout orders detected.`, `Total deductions: ₹${parsed.metrics.totalDeductions.toLocaleString("en-IN")}.`],
          lossAlerts: [parsed.metrics.returnRatePct > 15 ? "Return rate exceeds 15%: tighten sizing/packaging QA." : "Audit negative-payout orders in Weight Dispute Checker."],
          nextSteps: ["Adjust pricing on loss SKUs or file courier weight claims."],
        });
      }
      trackToolCount("payment-reconciliation");
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Quick Business Profit & Loss (P&L) Statement */}
      <div className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <div>
            <h3 className="text-base font-extrabold text-brand">Monthly / Batch Profit &amp; Loss Statement (P&amp;L)</h3>
            <p className="text-xs text-muted">Enter your monthly orders, COGS, returns, shipping &amp; ad spend for instant Net Profit &amp; Loss — or upload a marketplace payment sheet below.</p>
          </div>
          <button
            type="button"
            onClick={() =>
              exportSheetsToXlsx(
                {
                  Profit_And_Loss: [
                    ["Line Item", "Amount (₹)"],
                    ["Dispatched Orders", pnl.dispatched],
                    ["Delivered Orders", pnl.delivered],
                    ["Returns / RTO Orders", pnl.returned],
                    ["Gross Delivered Revenue", pnl.grossSales],
                    ["Less: Product COGS", -pnl.totalCogs],
                    ["Less: Marketplace Commission & Closing", -pnl.platformFees],
                    ["Less: Forward + Return Shipping", -pnl.shippingCost],
                    ["Less: Ad Spend", -pnlAdsSpend],
                    ["Less: Packaging & Fixed Overhead", -pnlPkgFixed],
                    ["NET PROFIT / LOSS", pnl.netProfit],
                    ["Net Margin %", pnl.netMarginPct],
                  ],
                },
                "seller-profit-and-loss-statement.xlsx",
              )
            }
            className="btn btn-primary text-xs"
          >
            <Download className="h-4 w-4" /> Export P&amp;L .xlsx
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-4 lg:grid-cols-8">
          <div><label className="label">Total Orders</label><input type="number" className="input" value={pnlOrders} onChange={(e) => setPnlOrders(Number(e.target.value))} /></div>
          <div><label className="label">Avg SP ₹</label><input type="number" className="input" value={pnlAvgSp} onChange={(e) => setPnlAvgSp(Number(e.target.value))} /></div>
          <div><label className="label">Return/RTO %</label><input type="number" className="input" value={pnlRetPct} onChange={(e) => setPnlRetPct(Number(e.target.value))} /></div>
          <div><label className="label">COGS / Unit ₹</label><input type="number" className="input" value={pnlCogsPerUnit} onChange={(e) => setPnlCogsPerUnit(Number(e.target.value))} /></div>
          <div><label className="label">Platform Fee %</label><input type="number" className="input" value={pnlCommPct} onChange={(e) => setPnlCommPct(Number(e.target.value))} /></div>
          <div><label className="label">Ship / Order ₹</label><input type="number" className="input" value={pnlShipPerOrder} onChange={(e) => setPnlShipPerOrder(Number(e.target.value))} /></div>
          <div><label className="label">Total Ad Spend ₹</label><input type="number" className="input" value={pnlAdsSpend} onChange={(e) => setPnlAdsSpend(Number(e.target.value))} /></div>
          <div><label className="label">Pkg + Fixed ₹</label><input type="number" className="input" value={pnlPkgFixed} onChange={(e) => setPnlPkgFixed(Number(e.target.value))} /></div>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-soft p-3.5"><div className="text-xs text-muted font-bold">Delivered Revenue ({pnl.delivered} pcs)</div><div className="text-xl font-black text-brand">₹{pnl.grossSales.toLocaleString("en-IN")}</div></div>
          <div className="rounded-2xl bg-soft p-3.5"><div className="text-xs text-muted font-bold">Total Costs (COGS + Fees + Ads)</div><div className="text-xl font-black text-rose-700">₹{pnl.totalExpenses.toLocaleString("en-IN")}</div></div>
          <div className={`rounded-2xl p-3.5 ${pnl.netProfit >= 0 ? "bg-emerald-50" : "bg-rose-50"}`}>
            <div className={`text-xs font-bold ${pnl.netProfit >= 0 ? "text-emerald-800" : "text-rose-800"}`}>
              Net {pnl.netProfit >= 0 ? "Profit" : "Loss"} ({pnl.netMarginPct}%)
            </div>
            <div className={`text-xl font-black ${pnl.netProfit >= 0 ? "text-emerald-900" : "text-rose-900"}`}>
              ₹{pnl.netProfit.toLocaleString("en-IN")}
            </div>
          </div>
          <div className="rounded-2xl bg-cream p-3.5"><div className="text-xs font-bold text-accent-dark">Profit / Delivered Order</div><div className="text-xl font-black text-brand">₹{pnl.perDeliveredProfit}</div></div>
        </div>
      </div>

      {/* Order-by-Order Marketplace Payment CSV / XLSX Settlement Audit */}
      <div className="card space-y-4 p-5">
        <div className="text-sm font-extrabold text-brand">Upload Payment Settlement File (Amazon / Flipkart / Meesho CSV or XLSX)</div>
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className="label">Upload Payment CSV / XLSX</label>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              className="input text-xs"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const s = await readSpreadsheetFile(f);
                setRows(s.sheets[s.sheetNames[0]] || []);
                trackToolCount("payment-reconciliation");
              }}
            />
          </div>
          <div>
            <label className="label">Fallback COGS / Unit (₹)</label>
            <input type="number" className="input" value={defaultCogs} onChange={(e) => setDefaultCogs(Number(e.target.value))} />
          </div>
          <div>
            <label className="label">Per-SKU COGS Map (SKU=₹)</label>
            <input className="input font-mono text-xs" value={skuCostsText} onChange={(e) => setSkuCostsText(e.target.value)} />
          </div>
        </div>

        {parsed && (
          <>
            <div className="grid gap-3 sm:grid-cols-5">
              <div className="rounded-2xl bg-soft p-3.5"><div className="text-xs text-muted font-bold">Gross Sales</div><div className="text-xl font-black text-brand">₹{parsed.metrics.grossSales.toLocaleString("en-IN")}</div></div>
              <div className="rounded-2xl bg-soft p-3.5"><div className="text-xs text-muted font-bold">Permanent Fees &amp; Logistics</div><div className="text-xl font-black text-rose-700">₹{parsed.metrics.permanentFees.toLocaleString("en-IN")}</div></div>
              <div className="rounded-2xl bg-cyan-50 p-3.5"><div className="text-xs text-cyan-800 font-bold">Recoverable TCS/TDS</div><div className="text-xl font-black text-cyan-900">₹{parsed.metrics.totalTaxWithheld.toLocaleString("en-IN")}</div></div>
              <div className="rounded-2xl bg-emerald-50 p-3.5"><div className="text-xs text-emerald-800 font-bold">Net Bank Settlement</div><div className="text-xl font-black text-emerald-900">₹{parsed.metrics.netSettlement.toLocaleString("en-IN")}</div></div>
              <div className="rounded-2xl bg-amber-50 p-3.5">
                <div className="text-xs text-amber-800 font-bold">Loss ({parsed.metrics.returnRatePct}% Ret)</div>
                <div className="text-xl font-black text-amber-900">{parsed.metrics.lossOrderCount} / {parsed.metrics.totalOrders}</div>
                {parsed.metrics.unpaidDeliveredCount > 0 && (
                  <div className="mt-0.5 text-[10px] font-bold text-rose-700">{parsed.metrics.unpaidDeliveredCount} unpaid Delivered (₹{parsed.metrics.unpaidDeliveredValue})</div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <select className="input w-36 py-2 text-xs" value={lang} onChange={(e) => setLang(e.target.value as "en" | "hinglish")}>
                  <option value="en">English AI Audit</option>
                  <option value="hinglish">Hinglish AI Audit</option>
                </select>
                <button type="button" onClick={askAi} disabled={aiBusy} className="btn btn-accent text-xs">
                  <Sparkles className="h-4 w-4" /> {aiBusy ? "Analyzing..." : "Generate AI Profit Summary"}
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  exportSheetsToXlsx(
                    {
                      Orders: [
                        ["Order ID", "SKU", "Status", "Gross ₹", "Deductions ₹", "TCS/TDS ₹", "Payout ₹", "COGS ₹", "Net Profit ₹", "Unpaid Delivered"],
                        ...parsed.orders.map((o) => [o.orderId, o.sku, o.status, o.gross, o.deductions, o.taxWithheld, o.payout, o.cogs, o.netProfit, o.isUnpaidDelivered ? "YES" : "NO"]),
                      ],
                      SKU_Summary: [["SKU", "Orders", "Returns", "Gross ₹", "Net Payout ₹", "True Profit ₹"], ...parsed.skuSummary.map((s) => [s.sku, s.orders, s.returns, round2(s.gross), round2(s.payout), round2(s.profit)])],
                    },
                    "payment-reconciliation-report.xlsx",
                  )
                }
                className="btn btn-primary text-xs"
              >
                <Download className="h-4 w-4" /> Download Reconciled .xlsx
              </button>
            </div>

            {aiResult && (
              <div className="rounded-2xl border border-accent/30 bg-cream/60 p-4 text-xs space-y-2">
                <div className="font-black text-brand text-sm">{aiResult.headline}</div>
                <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                  {(aiResult.highlights || []).map((f, i) => <li key={i}>{f}</li>)}
                  {(aiResult.lossAlerts || []).map((f, i) => <li key={`a${i}`} className="font-bold text-rose-700">{f}</li>)}
                </ul>
                <div className="pt-1 font-bold text-slate-800">{(aiResult.nextSteps || []).join(" · ")}</div>
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-left text-xs">
                <thead className="bg-soft font-bold">
                  <tr><th className="p-2.5">SKU</th><th className="p-2.5">Orders</th><th className="p-2.5">Returns</th><th className="p-2.5">Gross ₹</th><th className="p-2.5">Settlement ₹</th><th className="p-2.5">True Profit ₹</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {parsed.skuSummary.map((s) => (
                    <tr key={s.sku}>
                      <td className="p-2.5 font-mono font-bold text-brand">{s.sku}</td>
                      <td className="p-2.5">{s.orders}</td>
                      <td className="p-2.5">{s.returns}</td>
                      <td className="p-2.5">₹{round2(s.gross)}</td>
                      <td className="p-2.5">₹{round2(s.payout)}</td>
                      <td className={`p-2.5 font-black ${s.profit < 0 ? "text-rose-700" : "text-emerald-700"}`}>₹{round2(s.profit)}</td>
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
 * 33. ECOMMERCE PRICE & PROFIT CALCULATOR INDIA
 * ========================================================================= */
export const MarketplaceProfitCalculatorTool: React.FC = () => {
  const [ratePreset, setRatePreset] = useState<"realistic" | "markrtd" | "custom">("realistic");
  const [showRateEditor, setShowRateEditor] = useState(false);
  const [rateCards, setRateCards] = useState<Record<"Amazon.in" | "Flipkart" | "Meesho", MarketplaceRateOverride>>({
    "Amazon.in": { refPct: 12, otherPct: 0, closingFee: 25, shipBase: 68, shipAdd: 28, revShip: 110, fwdLossPct: 50 },
    Flipkart: { refPct: 13, otherPct: 0, closingFee: 20, shipBase: 64, shipAdd: 26, revShip: 115, fwdLossPct: 50 },
    Meesho: { refPct: 0, otherPct: 0, closingFee: 0, shipBase: 69, shipAdd: 25, revShip: 125, fwdLossPct: 50 },
  });
  const applyRatePreset = (preset: "realistic" | "markrtd") => {
    setRatePreset(preset);
    if (preset === "markrtd") {
      setAmazonClosingAutoTier(false);
      setMeeshoZeroRto(false);
      setRateCards({
        "Amazon.in": { refPct: 5, otherPct: 5, closingFee: 0, shipBase: 70, shipAdd: 25, revShip: 142, fwdLossPct: 0 },
        Flipkart: { refPct: 5, otherPct: 5, closingFee: 0, shipBase: 70, shipAdd: 25, revShip: 142, fwdLossPct: 0 },
        Meesho: { refPct: 0, otherPct: 0, closingFee: 0, shipBase: 70, shipAdd: 30, revShip: 142, fwdLossPct: 0 },
      });
    } else {
      setAmazonClosingAutoTier(true);
      setMeeshoZeroRto(true);
      setRateCards({
        "Amazon.in": { refPct: 12, otherPct: 0, closingFee: 25, shipBase: 68, shipAdd: 28, revShip: 110, fwdLossPct: 50 },
        Flipkart: { refPct: 13, otherPct: 0, closingFee: 20, shipBase: 64, shipAdd: 26, revShip: 115, fwdLossPct: 50 },
        Meesho: { refPct: 0, otherPct: 0, closingFee: 0, shipBase: 69, shipAdd: 25, revShip: 125, fwdLossPct: 50 },
      });
    }
  };
  const [purchaseInclGst, setPurchaseInclGst] = useState(250);
  const [gstPct, setGstPct] = useState(5);
  const [weightGrams, setWeightGrams] = useState(420);
  const [packagingCost, setPackagingCost] = useState(14);
  const [lengthCm, setLengthCm] = useState(28);
  const [breadthCm, setBreadthCm] = useState(22);
  const [heightCm, setHeightCm] = useState(4);
  const [desiredProfit, setDesiredProfit] = useState(80);
  const [customSellingPrice, setCustomSellingPrice] = useState(0);
  const [adsMiscPct, setAdsMiscPct] = useState(4);
  const [returnPct, setReturnPct] = useState(12);
  const [rtoPct, setRtoPct] = useState(6);
  const [rtoPkgLoss, setRtoPkgLoss] = useState(15);
  const [amazonClosingAutoTier, setAmazonClosingAutoTier] = useState(true);
  const [flipkartCodMode, setFlipkartCodMode] = useState(false);
  const [meeshoZeroRto, setMeeshoZeroRto] = useState(true);

  const quotes = useMemo(
    () =>
      calcMarketplaceProfit({
        purchaseInclGst,
        gstPct,
        weightGrams,
        packagingCost,
        lengthCm,
        breadthCm,
        heightCm,
        desiredProfit,
        customSellingPrice,
        adsMiscPct,
        returnPct,
        rtoPct,
        rtoPkgLoss,
        amazonClosingAutoTier,
        flipkartCodMode,
        meeshoZeroRto,
        rateCards,
      }),
    [purchaseInclGst, gstPct, weightGrams, packagingCost, lengthCm, breadthCm, heightCm, desiredProfit, customSellingPrice, adsMiscPct, returnPct, rtoPct, rtoPkgLoss, amazonClosingAutoTier, flipkartCodMode, meeshoZeroRto, rateCards],
  );
  const apparelGstJumpWarn = gstPct === 5 && quotes.some((q) => !q.zeroDeliveryRate && q.suggestedPrice > 2500);

  return (
    <div className="space-y-5">
      <div className="card space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-line pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-muted">Category Presets:</span>
            {[
              { label: "Apparel / Kurti (5% GST)", gst: 5, wt: 340, pkg: 14, ret: 14 },
              { label: "Home & Kitchen (18% GST)", gst: 18, wt: 650, pkg: 24, ret: 8 },
              { label: "Electronics / Audio (18% GST)", gst: 18, wt: 280, pkg: 18, ret: 10 },
              { label: "Beauty & Skincare (18% GST)", gst: 18, wt: 220, pkg: 16, ret: 6 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setGstPct(p.gst);
                  setWeightGrams(p.wt);
                  setPackagingCost(p.pkg);
                  setReturnPct(p.ret);
                }}
                className="btn btn-ghost py-1 text-xs"
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyRatePreset("realistic")}
              className={`btn py-1 text-[11px] ${ratePreset === "realistic" ? "btn-primary" : "btn-ghost"}`}
            >
              Full Slab Rates
            </button>
            <button
              type="button"
              onClick={() => applyRatePreset("markrtd")}
              className={`btn py-1 text-[11px] ${ratePreset === "markrtd" ? "btn-primary" : "btn-ghost"}`}
            >
              MarkRTD Rate Card (5%+5% / ₹70)
            </button>
            <button
              type="button"
              onClick={() => setShowRateEditor((v) => !v)}
              className="btn btn-ghost py-1 text-[11px]"
            >
              {showRateEditor ? "Hide Rate Card" : "Edit Rate Card"}
            </button>
          </div>
        </div>
        {showRateEditor && (
          <div className="grid gap-3 rounded-2xl border border-line bg-soft/60 p-3 text-xs md:grid-cols-3">
            {(["Amazon.in", "Flipkart", "Meesho"] as const).map((mk) => (
              <div key={mk} className="space-y-2 rounded-xl bg-white p-3">
                <div className="font-extrabold text-brand">{mk} Rate Card</div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-muted">Commission %</label>
                    <input type="number" className="input py-1 text-xs" value={rateCards[mk].refPct ?? 0} onChange={(e) => { setRatePreset("custom"); setRateCards((p) => ({ ...p, [mk]: { ...p[mk], refPct: Number(e.target.value) } })); }} />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-muted">Other Fee %</label>
                    <input type="number" className="input py-1 text-xs" value={rateCards[mk].otherPct ?? 0} onChange={(e) => { setRatePreset("custom"); setRateCards((p) => ({ ...p, [mk]: { ...p[mk], otherPct: Number(e.target.value) } })); }} />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-muted">Fixed/Closing ₹</label>
                    <input
                      type="number"
                      className="input py-1 text-xs"
                      value={rateCards[mk].closingFee ?? 0}
                      onChange={(e) => {
                        setRatePreset("custom");
                        if (mk === "Amazon.in") setAmazonClosingAutoTier(false);
                        setRateCards((p) => ({ ...p, [mk]: { ...p[mk], closingFee: Number(e.target.value) } }));
                      }}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-muted">Ship 500g Base ₹</label>
                    <input type="number" className="input py-1 text-xs" value={rateCards[mk].shipBase ?? 70} onChange={(e) => { setRatePreset("custom"); setRateCards((p) => ({ ...p, [mk]: { ...p[mk], shipBase: Number(e.target.value) } })); }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div><label className="label">Purchase Cost ₹ (incl GST)</label><input type="number" className="input" value={purchaseInclGst} onChange={(e) => setPurchaseInclGst(Number(e.target.value))} /></div>
        <div><label className="label">Product GST %</label><select className="input" value={gstPct} onChange={(e) => setGstPct(Number(e.target.value))}>{[0, 3, 5, 12, 18, 28].map((g) => <option key={g} value={g}>{g}%</option>)}</select></div>
        <div><label className="label">Packed Wt (g)</label><input type="number" className="input" value={weightGrams} onChange={(e) => setWeightGrams(Number(e.target.value))} /></div>
        <div><label className="label">Packaging ₹</label><input type="number" className="input" value={packagingCost} onChange={(e) => setPackagingCost(Number(e.target.value))} /></div>
        <div><label className="label">Target Profit ₹/order</label><input type="number" className="input" value={desiredProfit} onChange={(e) => setDesiredProfit(Number(e.target.value))} /></div>
        <div><label className="label">Test Custom Price (₹, 0=Auto)</label><input type="number" className="input" value={customSellingPrice} onChange={(e) => setCustomSellingPrice(Number(e.target.value))} /></div>
        <div><label className="label">Box L (cm)</label><input type="number" className="input" value={lengthCm} onChange={(e) => setLengthCm(Number(e.target.value))} /></div>
        <div><label className="label">Box B (cm)</label><input type="number" className="input" value={breadthCm} onChange={(e) => setBreadthCm(Number(e.target.value))} /></div>
        <div><label className="label">Box H (cm)</label><input type="number" className="input" value={heightCm} onChange={(e) => setHeightCm(Number(e.target.value))} /></div>
        <div><label className="label">Ads / Misc %</label><input type="number" className="input" value={adsMiscPct} onChange={(e) => setAdsMiscPct(Number(e.target.value))} /></div>
        <div><label className="label">Customer Return %</label><input type="number" className="input" value={returnPct} onChange={(e) => setReturnPct(Number(e.target.value))} /></div>
        <div><label className="label">RTO % (1-way fail)</label><input type="number" className="input" value={rtoPct} onChange={(e) => setRtoPct(Number(e.target.value))} /></div>
        <div><label className="label">Return Damage ₹</label><input type="number" className="input" value={rtoPkgLoss} onChange={(e) => setRtoPkgLoss(Number(e.target.value))} /></div>
        </div>
        <div className="flex flex-wrap gap-4 border-t border-line pt-2 text-xs font-semibold text-slate-700">
          <label className="inline-flex items-center gap-1.5">
            <input type="checkbox" checked={amazonClosingAutoTier} onChange={(e) => setAmazonClosingAutoTier(e.target.checked)} />
            Amazon Auto Closing Tier (₹4 / ₹9 / ₹30 / ₹61)
          </label>
          <label className="inline-flex items-center gap-1.5">
            <input type="checkbox" checked={flipkartCodMode} onChange={(e) => setFlipkartCodMode(e.target.checked)} />
            Flipkart COD Collection (+2%)
          </label>
          <label className="inline-flex items-center gap-1.5">
            <input type="checkbox" checked={meeshoZeroRto} onChange={(e) => setMeeshoZeroRto(e.target.checked)} />
            Meesho ₹0 RTO Courier Charge
          </label>
        </div>
        {apparelGstJumpWarn && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
            GST Apparel Slab Alert: Suggested selling price exceeds ₹2,500 — switch Product GST from 5% to 18% if selling apparel/garments above ₹2,500.
          </div>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {quotes.map((q) => (
          <div key={q.marketplace} className="card space-y-3 p-5">
            <div className="flex items-center justify-between">
              <span className="text-lg font-black text-brand">{q.marketplace}</span>
              <span className="chip bg-soft text-slate-700">{q.referralPct}% Ref</span>
            </div>
            <div className="rounded-2xl bg-brand p-4 text-white">
              <div className="text-xs font-bold uppercase text-slate-300">{customSellingPrice > 0 ? "Tested Selling Price" : "Suggested Selling Price (49/99)"}</div>
              <div className="text-3xl font-black text-accent">
                {q.zeroDeliveryRate ? "N/A (0% Delivery)" : `₹${q.suggestedPrice}`}
              </div>
              <div className={`mt-1 text-xs font-bold ${q.profitAtSuggested >= 0 && !q.zeroDeliveryRate ? "text-emerald-300" : "text-rose-300"}`}>
                {q.zeroDeliveryRate
                  ? "Return + RTO ≥ 100% — zero delivered orders possible!"
                  : `Net Profit / Delivered Order: ₹${q.profitAtSuggested}`}
              </div>
            </div>
            <dl className="space-y-1.5 text-xs">
              <div className="flex justify-between"><dt className="text-muted">Lowest SP for Target Profit</dt><dd className="font-bold text-brand">{Number.isFinite(q.lowestPriceForGoal) ? `₹${q.lowestPriceForGoal}` : "N/A"}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Break-Even Price (0 profit)</dt><dd className="font-bold text-rose-700">{Number.isFinite(q.breakEvenPrice) ? `₹${q.breakEvenPrice}` : "Impossible (100%+ Ret/RTO)"}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Gross Bank Settlement</dt><dd className="font-bold text-emerald-700">₹{q.grossSettlement}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Commission + Closing (₹{q.closingFee})</dt><dd className="font-bold">₹{round2(q.commissionAmt + q.otherFeeAmt)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Forward Shipping Fee</dt><dd className="font-bold">₹{q.shippingFee}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Return &amp; RTO Drain / Delivered</dt><dd className="font-bold text-amber-800">{Number.isFinite(q.returnDrainPerDelivered) ? `₹${q.returnDrainPerDelivered}` : "∞ (100% loss)"}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Output GST (on SP)</dt><dd className="font-bold">₹{q.outputGst}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Input GST Credit (ITC)</dt><dd className="font-bold text-emerald-700">−₹{q.inputGstCredit}</dd></div>
              <div className="flex justify-between border-t border-line pt-1.5"><dt className="font-bold">Net GST Payable</dt><dd className="font-black text-brand">₹{q.netGstPayable}</dd></div>
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
};

/* =========================================================================
 * 34. RETURN LOSS CALCULATOR
 * ========================================================================= */
export const ReturnLossCalculatorTool: React.FC = () => {
  const [retPct, setRetPct] = useState(14);
  const [rtoPct, setRtoPct] = useState(8);
  const [revFee, setRevFee] = useState(120);
  const [fwdFee, setFwdFee] = useState(65);
  const [dmgLoss, setDmgLoss] = useState(20);

  const res = useMemo(() => calcReturnLoss(retPct, rtoPct, revFee, fwdFee, dmgLoss), [retPct, rtoPct, revFee, fwdFee, dmgLoss]);

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Customer Return %</label><input type="number" className="input" value={retPct} onChange={(e) => setRetPct(Number(e.target.value))} /></div>
          <div><label className="label">RTO / Undelivered %</label><input type="number" className="input" value={rtoPct} onChange={(e) => setRtoPct(Number(e.target.value))} /></div>
          <div><label className="label">Reverse Return Fee (₹)</label><input type="number" className="input" value={revFee} onChange={(e) => setRevFee(Number(e.target.value))} /></div>
          <div><label className="label">Lost Forward Freight (₹)</label><input type="number" className="input" value={fwdFee} onChange={(e) => setFwdFee(Number(e.target.value))} /></div>
        </div>
        <div><label className="label">Packaging &amp; Refurbish Damage per Return (₹)</label><input type="number" className="input" value={dmgLoss} onChange={(e) => setDmgLoss(Number(e.target.value))} /></div>
      </div>

      <div className="card flex flex-col justify-center p-6 lg:col-span-7">
        {!res.ok ? (
          <div className="rounded-2xl bg-rose-50 p-5 text-sm font-bold text-rose-800">{res.message}</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl bg-brand p-4 text-white">
              <div className="text-xs font-bold text-slate-300">True Drain / Delivered Order</div>
              <div className="mt-1 text-3xl font-black text-accent">₹{res.perDeliveredOrder}</div>
            </div>
            <div className="rounded-2xl bg-soft p-4">
              <div className="text-xs font-bold text-muted">Delivered Rate</div>
              <div className="mt-1 text-3xl font-black text-brand">{res.deliveredPct}%</div>
            </div>
            <div className="rounded-2xl bg-rose-50 p-4 text-rose-900">
              <div className="text-xs font-bold">Total Loss / 100 Orders</div>
              <div className="mt-1 text-2xl font-black">₹{res.monthlyDrainPer100Orders.toLocaleString("en-IN")}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
 * 35. ADS REPORT ANALYZER
 * ========================================================================= */
export const AdsReportAnalyzerTool: React.FC = () => {
  const [rows, setRows] = useState<string[][]>([]);
  const [marginPct, setMarginPct] = useState(28);
  const [retPct, setRetPct] = useState(12);

  const report = useMemo(() => analyzeAdsReport(rows, marginPct, retPct), [rows, marginPct, retPct]);

  return (
    <div className="space-y-4">
      <div className="card space-y-4 p-5">
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className="label">Upload Ads CSV/XLSX</label>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              className="input text-xs"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const s = await readSpreadsheetFile(f);
                setRows(s.sheets[s.sheetNames[0]] || []);
                trackToolCount("ads-report-analyzer");
              }}
            />
          </div>
          <div><label className="label">Net Profit Margin Before Ads %</label><input type="number" className="input" value={marginPct} onChange={(e) => setMarginPct(Number(e.target.value))} /></div>
          <div><label className="label">Avg Return Rate %</label><input type="number" className="input" value={retPct} onChange={(e) => setRetPct(Number(e.target.value))} /></div>
        </div>

        {report && (
          <>
            <div className="grid gap-3 sm:grid-cols-5">
              <div className="rounded-xl bg-soft p-3"><div className="text-xs text-muted font-bold">Total Ad Spend</div><div className="text-xl font-black text-brand">₹{report.totalSpend}</div></div>
              <div className="rounded-xl bg-soft p-3"><div className="text-xs text-muted font-bold">Ad Sales</div><div className="text-xl font-black text-emerald-700">₹{report.totalSales}</div></div>
              <div className="rounded-xl bg-rose-50 p-3 text-rose-800"><div className="text-xs font-bold">0-Sale Wasted Spend</div><div className="text-xl font-black">₹{report.wastedSpend}</div></div>
              <div className="rounded-xl bg-cream p-3"><div className="text-xs font-bold text-accent-dark">Break-Even ACOS Ceiling</div><div className="text-xl font-black text-brand">{report.breakEvenAcos}%</div></div>
              <div className="rounded-xl bg-soft p-3"><div className="text-xs text-muted font-bold">Funnel CTR / CVR</div><div className="text-sm font-black text-brand">{report.avgCtrPct !== null ? `${report.avgCtrPct}% CTR` : "No Impr."} · {report.avgCvrPct !== null ? `${report.avgCvrPct}% CVR` : "—"}</div></div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {(() => {
                const negTerms = report.items.filter((x) => x.orders === 0 && x.spend > 0).map((x) => x.term);
                if (!negTerms.length) return <span className="text-xs text-muted">No 0-sale bleed search terms in this sheet.</span>;
                return (
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(negTerms.join("\n"))}
                    className="btn btn-accent text-xs"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy {negTerms.length} Negative Exact Keywords
                  </button>
                );
              })()}
              <button
                type="button"
                onClick={() =>
                  exportSheetsToXlsx(
                    {
                      AdsAudit: [
                        ["Keyword/Campaign", "Impressions", "Clicks", "CTR %", "Spend", "Orders", "CVR %", "Sales", "ACOS %", "Diagnosis"],
                        ...report.items.map((x) => [x.term, x.impressions, x.clicks, x.ctrPct ?? "-", x.spend, x.orders, x.cvrPct ?? "-", x.sales, x.acos, x.funnelDiagnosis]),
                      ],
                      Negative_Exact_Bulk: [
                        ["Keyword / Search Term", "Match Type", "Spend Wasted ₹", "Clicks"],
                        ...report.items.filter((x) => x.sales === 0 && x.spend > 0).map((x) => [x.term, "Negative Exact", x.spend, x.clicks]),
                      ],
                    },
                    "ads-report-action-plan.xlsx",
                  )
                }
                className="btn btn-primary text-xs"
              >
                <Download className="h-4 w-4" /> Export Action Sheet .xlsx
              </button>
            </div>
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-left text-xs">
                <thead className="bg-soft font-bold">
                  <tr><th className="p-2.5">Keyword / Campaign</th><th className="p-2.5">Clicks</th><th className="p-2.5">Spend ₹</th><th className="p-2.5">Orders</th><th className="p-2.5">Sales ₹</th><th className="p-2.5">ACOS / CTR / CVR</th><th className="p-2.5">Recommended Action</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {report.items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="p-2.5 font-bold">{item.term}</td>
                      <td className="p-2.5">{item.clicks}</td>
                      <td className="p-2.5">₹{item.spend}</td>
                      <td className="p-2.5">{item.orders}</td>
                      <td className="p-2.5">₹{item.sales}</td>
                      <td className="p-2.5 font-mono">{item.acos}%{item.ctrPct !== null ? ` · CTR ${item.ctrPct}%` : ""}{item.cvrPct !== null ? ` · CVR ${item.cvrPct}%` : ""}</td>
                      <td className="p-2.5"><span className={`chip ${item.action.startsWith("SCALE") ? "bg-emerald-50 text-emerald-700" : item.action.startsWith("PAUSE") ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800"}`}>{item.funnelDiagnosis}</span></td>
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
 * 36. RETURN REPORT ANALYZER
 * ========================================================================= */
export const ReturnReportAnalyzerTool: React.FC = () => {
  const [rows, setRows] = useState<string[][]>([]);
  const items = useMemo(() => analyzeReturnReport(rows) || [], [rows]);

  return (
    <div className="space-y-4">
      <div className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            className="input max-w-md text-xs"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const s = await readSpreadsheetFile(f);
              setRows(s.sheets[s.sheetNames[0]] || []);
              trackToolCount("return-report-analyzer");
            }}
          />
          <button
            type="button"
            disabled={!items.length}
            onClick={() =>
              exportSheetsToXlsx(
                { ReturnAudit: [["SKU", "Total Returns", "Customer Returns", "Courier RTO", "Fee Loss ₹", "Top Reasons"], ...items.map((x) => [x.sku, x.count, x.customerReturnCount, x.rtoCount, x.feeLoss, Object.entries(x.reasons).map(([r, n]) => `${r} (${n})`).join("; ")])] },
                "return-report-sku-breakdown.xlsx",
              )
            }
            className="btn btn-primary text-xs disabled:opacity-50"
          >
            <Download className="h-4 w-4" /> Export Return Breakdown .xlsx
          </button>
        </div>

        {items.length === 0 ? (
          <p className="rounded-xl bg-soft p-3 text-xs text-muted">
            Upload your Amazon, Flipkart, or Meesho Return Report (.csv / .xlsx) above to inspect high-return SKUs, Customer Return vs Courier RTO split, and loss estimates.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full text-left text-xs">
              <thead className="bg-soft font-bold"><tr><th className="p-2.5">SKU</th><th className="p-2.5">Total Returns</th><th className="p-2.5">Cust. Return vs RTO</th><th className="p-2.5">Est. Reverse Fee Loss</th><th className="p-2.5">Customer Reasons</th></tr></thead>
              <tbody className="divide-y divide-line">
                {items.map((r) => (
                  <tr key={r.sku}>
                    <td className="p-2.5 font-mono font-bold text-brand">{r.sku}</td>
                    <td className="p-2.5 font-black text-rose-700">{r.count}</td>
                    <td className="p-2.5">{r.customerReturnCount} Cust · {r.rtoCount} RTO</td>
                    <td className="p-2.5 font-bold">₹{r.feeLoss}</td>
                    <td className="p-2.5 text-muted">
                      {Object.entries(r.reasons).map(([k, v]) => `${k} (${v})`).join(", ")}
                      {r.sizeFitCount > 0 && (
                        <Link to="/tools/size-chart-maker" className="ml-2 font-bold text-accent-dark underline">
                          Fix Size Chart →
                        </Link>
                      )}
                    </td>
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
 * 37. WEIGHT DISPUTE CHECKER
 * ========================================================================= */
export const WeightDisputeCheckerTool: React.FC = () => {
  const vault = useMemo(() => loadSellerProfile(), []);
  const [rows, setRows] = useState<string[][]>([]);
  const [skuWtMapText, setSkuWtMapText] = useState(() => vault.skuWeightsText || "KURTI-BLU-M=380, TEE-BLK-L=260, SAREE-RED-01=480");
  const [skuDimsMapText, setSkuDimsMapText] = useState("KURTI-BLU-M=28x22x4, TEE-BLK-L=25x20x3");
  const [savedVault, setSavedVault] = useState(false);

  const wtMap = useMemo(() => {
    const m: Record<string, number> = {};
    skuWtMapText.split(",").forEach((p) => {
      const [k, v] = p.split("=").map((s) => s.trim());
      if (k && Number.isFinite(Number(v))) m[k] = Number(v);
    });
    return m;
  }, [skuWtMapText]);

  const dimsMap = useMemo(() => {
    const m: Record<string, { l: number; b: number; h: number }> = {};
    skuDimsMapText.split(",").forEach((p) => {
      const [k, v] = p.split("=").map((s) => s.trim());
      if (!k || !v) return;
      const parts = v.toLowerCase().split(/[x*×]/).map((n) => Number(n.trim()));
      if (parts.length === 3 && parts.every((n) => Number.isFinite(n) && n > 0)) {
        m[k] = { l: parts[0], b: parts[1], h: parts[2] };
      }
    });
    return m;
  }, [skuDimsMapText]);

  const audit = useMemo(() => checkWeightDisputes(rows, wtMap, dimsMap), [rows, wtMap, dimsMap]);

  return (
    <div className="space-y-4">
      <div className="card space-y-4 p-5">
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className="label">Upload Shipping / Billing Weight CSV/XLSX</label>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              className="input text-xs"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const s = await readSpreadsheetFile(f);
                setRows(s.sheets[s.sheetNames[0]] || []);
                trackToolCount("weight-dispute-checker");
              }}
            />
          </div>
          <div>
            <label className="label">True Packed SKU Weights (SKU=grams)</label>
            <div className="flex gap-2">
              <input className="input font-mono text-xs" value={skuWtMapText} onChange={(e) => setSkuWtMapText(e.target.value)} />
              <button
                type="button"
                onClick={() => {
                  saveSellerProfile({ skuWeightsText: skuWtMapText });
                  setSavedVault(true);
                  setTimeout(() => setSavedVault(false), 1800);
                }}
                className="btn btn-ghost shrink-0 text-xs"
                title="Save true weights to Business Vault"
              >
                <Save className="h-3.5 w-3.5" /> {savedVault ? "Saved!" : "Vault"}
              </button>
            </div>
          </div>
          <div>
            <label className="label">Packed Box Dimensions (SKU=LxBxH cm)</label>
            <input className="input font-mono text-xs" value={skuDimsMapText} onChange={(e) => setSkuDimsMapText(e.target.value)} placeholder="KURTI-BLU-M=28x22x4" />
          </div>
        </div>
        <div className="rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-2 text-[11px] text-cyan-950">
          <strong>Dispute Proof Checklist (Flipkart / Meesho / Shiprocket):</strong> Capture 2 photos before raising ticket — (1) Packet on calibrated digital scale with clear AWB barcode, (2) Measuring tape showing L × B × H (cm) to prove Volumetric Wt = (L×B×H)/5000.
        </div>

        {audit && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-50 p-4 text-xs">
              <div>
                <div className="font-bold text-amber-900">Disputed Orders Found: <strong>{audit.disputes.length}</strong></div>
                <div className="text-lg font-black text-brand">Estimated Claimable Overcharge: ₹{audit.totalClaimable}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportSheetsToXlsx(
                      { WeightClaims: [["Order ID", "SKU", "Dead Wt (g)", "Volumetric Wt (g)", "Applicable True Wt (g)", "Billed Wt (g)", "Overcharge Claim ₹"], ...audit.disputes.map((d) => [d.orderId, d.sku, d.deadG, d.trueVolG, d.trueG, d.billedG, d.overcharge])] },
                      "weight-dispute-claims.xlsx",
                    )
                  }
                  className="btn btn-accent text-xs"
                >
                  <Download className="h-4 w-4" /> Download Dispute Claim Sheet .xlsx
                </button>
                {audit.disputes.length > 0 && (
                  <Link
                    to={`/tools/ticket-writer?category=payment&orderId=${encodeURIComponent(audit.disputes.map((d) => d.orderId).slice(0, 3).join(", "))}&issue=${encodeURIComponent(`Excess shipping weight billed on ${audit.disputes.length} order(s). Total claimable overcharge: Rs.${audit.totalClaimable}.`)}`}
                    className="btn btn-primary text-xs"
                  >
                    Draft Weight Claim Ticket
                  </Link>
                )}
              </div>
            </div>
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-left text-xs">
                <thead className="bg-soft font-bold"><tr><th className="p-2.5">Order ID</th><th className="p-2.5">SKU</th><th className="p-2.5">Applicable True Wt (Dead / Vol)</th><th className="p-2.5">Billed Wt</th><th className="p-2.5">Overcharge Est.</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {audit.disputes.map((d) => (
                    <tr key={d.orderId}>
                      <td className="p-2.5 font-mono font-bold">{d.orderId}</td>
                      <td className="p-2.5">{d.sku}</td>
                      <td className="p-2.5 text-emerald-700 font-bold">{d.trueG} g {d.trueVolG > d.deadG ? `(Vol ${d.trueVolG}g)` : ""}</td>
                      <td className="p-2.5 text-rose-700 font-bold">{d.billedG} g</td>
                      <td className="p-2.5 font-black">₹{d.overcharge}</td>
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
 * 38. ROI / ROAS CALCULATOR
 * ========================================================================= */
export const RoasCalculatorTool: React.FC = () => {
  const [inputMode, setInputMode] = useState<"roas" | "spend_sales">("roas");
  const [roas, setRoas] = useState(4.5);
  const [adSpend, setAdSpend] = useState(2000);
  const [adSales, setAdSales] = useState(9000);
  const [sellingPrice, setSellingPrice] = useState(699);
  const [landedCost, setLandedCost] = useState(390);
  const [returnPct, setReturnPct] = useState(0);

  const effectiveRoas = inputMode === "spend_sales" ? (adSpend > 0 ? adSales / adSpend : 0) : roas;
  const acosPct = effectiveRoas > 0 ? round2(100 / effectiveRoas) : 0;
  const res = useMemo(() => calcRoas(effectiveRoas, sellingPrice, landedCost, returnPct), [effectiveRoas, sellingPrice, landedCost, returnPct]);
  const maxAdSpendBreakEven = Number.isFinite(res.breakEvenRoas) && inputMode === "spend_sales" ? round2(adSales / res.breakEvenRoas) : 0;

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setInputMode("roas")} className={`btn py-1.5 text-xs ${inputMode === "roas" ? "btn-primary" : "btn-ghost"}`}>ROAS / ROI I Got</button>
          <button type="button" onClick={() => setInputMode("spend_sales")} className={`btn py-1.5 text-xs ${inputMode === "spend_sales" ? "btn-primary" : "btn-ghost"}`}>Ad Spend &amp; Sales</button>
        </div>
        {inputMode === "roas" ? (
          <div><label className="label">Campaign ROAS (e.g. 4.5 = ₹4.5 sale / ₹1 ad)</label><input type="number" step="0.1" className="input" value={roas} onChange={(e) => setRoas(Number(e.target.value))} /></div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Ad Spend (₹)</label><input type="number" className="input" value={adSpend} onChange={(e) => setAdSpend(Number(e.target.value))} /></div>
            <div><label className="label">Sales From Ads (₹)</label><input type="number" className="input" value={adSales} onChange={(e) => setAdSales(Number(e.target.value))} /></div>
          </div>
        )}
        <div><label className="label">Product Selling Price (₹)</label><input type="number" className="input" value={sellingPrice} onChange={(e) => setSellingPrice(Number(e.target.value))} /></div>
        <div><label className="label">Total Landed Cost excl. Ads (₹ COGS+Ship+Fee+GST)</label><input type="number" className="input" value={landedCost} onChange={(e) => setLandedCost(Number(e.target.value))} /></div>
        <div><label className="label">Return / RTO Loss % (0 if none)</label><input type="number" className="input" value={returnPct} onChange={(e) => setReturnPct(Number(e.target.value))} /></div>
      </div>

      <div className="card grid gap-4 p-5 sm:grid-cols-2 lg:col-span-7">
        <div className={`rounded-2xl p-5 text-white ${res.profitable ? "bg-emerald-700" : "bg-rose-700"}`}>
          <div className="text-xs font-bold uppercase opacity-80">True Net Profit / Ad Order</div>
          <div className="mt-1 text-4xl font-black">₹{res.netProfitPerOrder}</div>
          <div className="mt-1 text-xs">{res.profitable ? "Profitable ROAS — safe to scale!" : "Losing money on every ad order — raise bid efficiency!"}</div>
        </div>
        <div className="rounded-2xl bg-soft p-5">
          <div className="text-xs font-bold uppercase text-muted">Minimum Break-Even ROAS</div>
          <div className="mt-1 text-3xl font-black text-brand">{Number.isFinite(res.breakEvenRoas) ? `${res.breakEvenRoas}x` : "N/A"}</div>
          <div className="mt-1 text-xs text-slate-600">
            Actual ROAS: {round2(effectiveRoas)}x · ACoS: {acosPct}% · Ad spend/order: ₹{Number.isFinite(res.adSpendPerOrder) ? res.adSpendPerOrder : "∞"}
          </div>
          {inputMode === "spend_sales" && (
            <div className="mt-1 text-xs font-bold text-brand">Max break-even spend on ₹{adSales} sales: ₹{maxAdSpendBreakEven}</div>
          )}
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 39. GARMENT COSTING SHEET MAKER
 * ========================================================================= */
export const GarmentCostingTool: React.FC = () => {
  const [styleName, setStyleName] = useState("Women Anarkali Cotton Kurti");
  const [fabricMeters, setFabricMeters] = useState(2.25);
  const [fabricRate, setFabricRate] = useState(115);
  const [cmt, setCmt] = useState(95);
  const [trims, setTrims] = useState(28);
  const [finishing, setFinishing] = useState(22);
  const [sampleSetupCost, setSampleSetupCost] = useState(0);
  const [overheadPct, setOverheadPct] = useState(8);
  const [marginPct, setMarginPct] = useState(25);
  const [marginBasis, setMarginBasis] = useState<"markup" | "selling">("markup");
  const [batchQty, setBatchQty] = useState(250);

  const safeQty = Math.max(1, batchQty);
  const safeMargin = Math.max(0, Math.min(marginBasis === "selling" ? 95 : 500, marginPct));
  const fabricCost = round2(Math.max(0, fabricMeters) * Math.max(0, fabricRate));
  const oneTimePerPc = Math.max(0, sampleSetupCost) / safeQty;
  const primeCost = fabricCost + Math.max(0, cmt) + Math.max(0, trims) + Math.max(0, finishing) + oneTimePerPc;
  const overhead = round2((primeCost * Math.max(0, overheadPct)) / 100);
  const totalUnitCost = round2(primeCost + overhead);
  const wholesalePrice =
    marginBasis === "selling"
      ? round2(totalUnitCost / Math.max(0.05, 1 - safeMargin / 100))
      : round2(totalUnitCost * (1 + safeMargin / 100));
  const batchProfit = round2((wholesalePrice - totalUnitCost) * safeQty);

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-6">
        <div><label className="label">Garment Style Name</label><input className="input" value={styleName} onChange={(e) => setStyleName(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Fabric Consumption (Metres/pc)</label><input type="number" step="0.05" className="input" value={fabricMeters} onChange={(e) => setFabricMeters(Number(e.target.value))} /></div>
          <div><label className="label">Fabric Rate (₹/Metre)</label><input type="number" className="input" value={fabricRate} onChange={(e) => setFabricRate(Number(e.target.value))} /></div>
          <div><label className="label">Cut-Make-Trim (CMT) ₹</label><input type="number" className="input" value={cmt} onChange={(e) => setCmt(Number(e.target.value))} /></div>
          <div><label className="label">Trims / Buttons / Lace ₹</label><input type="number" className="input" value={trims} onChange={(e) => setTrims(Number(e.target.value))} /></div>
          <div><label className="label">Finishing / Iron / Polybag ₹</label><input type="number" className="input" value={finishing} onChange={(e) => setFinishing(Number(e.target.value))} /></div>
          <div><label className="label">Pattern / Sample Setup (₹ once)</label><input type="number" className="input" value={sampleSetupCost} onChange={(e) => setSampleSetupCost(Number(e.target.value))} /></div>
          <div><label className="label">Factory Overhead &amp; Wastage %</label><input type="number" className="input" value={overheadPct} onChange={(e) => setOverheadPct(Number(e.target.value))} /></div>
          <div><label className="label">Batch Quantity (pcs)</label><input type="number" min={1} className="input" value={batchQty} onChange={(e) => setBatchQty(Number(e.target.value))} /></div>
          <div>
            <label className="label">Profit Mode</label>
            <select className="input text-xs" value={marginBasis} onChange={(e) => setMarginBasis(e.target.value as "markup" | "selling")}>
              <option value="markup">Markup on Cost %</option>
              <option value="selling">% of Selling Price (MarkRTD)</option>
            </select>
          </div>
          <div><label className="label">{marginBasis === "selling" ? "Profit % of Selling Price" : "Target Markup on Cost %"}</label><input type="number" min={0} className="input" value={marginPct} onChange={(e) => setMarginPct(Number(e.target.value))} /></div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              exportSheetsToXlsx(
                { CostSheet: [["Style", styleName], ["Fabric ₹", fabricCost], ["CMT ₹", cmt], ["Trims ₹", trims], ["Finishing ₹", finishing], ["Overhead ₹", overhead], ["Total Cost/pc ₹", totalUnitCost], ["Quoted Price/pc ₹", wholesalePrice], ["Batch Qty", safeQty], ["Batch Net Profit ₹", batchProfit]] },
                "garment-cost-sheet.xlsx",
              );
              trackToolCount("garment-costing-calculator");
            }}
            className="btn btn-accent flex-1 text-xs"
          >
            <Download className="h-4 w-4" /> Export Excel Cost Sheet
          </button>
          <button
            type="button"
            onClick={() =>
              downloadWordHtml(
                `<h2>Garment Tech Cost Sheet — ${escapeHtml(styleName)}</h2><p><strong>Unit Cost:</strong> ₹${totalUnitCost} | <strong>Quoted Price:</strong> ₹${wholesalePrice}</p><p><strong>Batch (${safeQty} pcs) Profit:</strong> ₹${batchProfit.toLocaleString("en-IN")}</p>`,
                "garment-costing.doc",
                `Garment Costing - ${styleName}`,
              )
            }
            className="btn btn-ghost flex-1 text-xs"
          >
            Word Summary
          </button>
        </div>
      </div>

      <div className="card space-y-4 p-5 lg:col-span-6">
        <div className="rounded-2xl bg-brand p-5 text-white">
          <div className="text-xs font-bold uppercase text-slate-300">True Manufacturing Cost / Piece</div>
          <div className="mt-1 text-4xl font-black text-accent">₹{totalUnitCost}</div>
          <div className="mt-1 text-xs text-slate-300">Suggested Quote ({safeMargin}% markup): ₹{wholesalePrice} / pc</div>
        </div>
        <div className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900">
          <div className="text-xs font-bold">Total Batch ({safeQty} pcs) Net Profit</div>
          <div className="text-2xl font-black">₹{batchProfit.toLocaleString("en-IN")}</div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 40. FABRIC CALCULATOR (Kg <-> Metre + SVG Marker)
 * ========================================================================= */
export const FabricCalculatorTool: React.FC = () => {
  const [kg, setKg] = useState(10);
  const [gsm, setGsm] = useState(160);
  const [widthIn, setWidthIn] = useState(58);
  const [garmentLenCm, setGarmentLenCm] = useState(102);

  const widthMeters = widthIn * 0.0254;
  const metersPerKg = gsm > 0 && widthMeters > 0 ? 1000 / (gsm * widthMeters) : 0;
  const totalMeters = round2(kg * metersPerKg);
  const piecesEst = Math.floor(totalMeters / Math.max(0.5, (garmentLenCm + 8) / 100));

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Fabric Roll Weight (kg)</label><input type="number" className="input" value={kg} onChange={(e) => setKg(Number(e.target.value))} /></div>
          <div><label className="label">Fabric GSM (g/m²)</label><input type="number" className="input" value={gsm} onChange={(e) => setGsm(Number(e.target.value))} /></div>
          <div><label className="label">Fabric Panna / Width (in)</label><input type="number" className="input" value={widthIn} onChange={(e) => setWidthIn(Number(e.target.value))} /></div>
          <div><label className="label">Garment Cut Length (cm)</label><input type="number" className="input" value={garmentLenCm} onChange={(e) => setGarmentLenCm(Number(e.target.value))} /></div>
        </div>
      </div>
      <div className="card space-y-4 p-5 lg:col-span-7">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-brand p-4 text-white"><div className="text-xs text-slate-300 font-bold">Total Metres Yield</div><div className="text-3xl font-black text-accent">{totalMeters} m</div></div>
          <div className="rounded-xl bg-soft p-4"><div className="text-xs text-muted font-bold">Yield per Kg</div><div className="text-2xl font-black text-brand">{round2(metersPerKg)} m/kg</div></div>
          <div className="rounded-xl bg-emerald-50 p-4 text-emerald-900"><div className="text-xs font-bold">Est. Cut Pieces</div><div className="text-3xl font-black">{piecesEst} pcs</div></div>
        </div>
        <div className="rounded-xl border border-line bg-soft p-3 text-xs">
          <div className="font-bold text-slate-600 mb-2">Cutting Table Lay Diagram ({widthIn}&quot; Panna width)</div>
          <svg viewBox="0 0 400 70" className="w-full">
            <rect x="4" y="6" width="392" height="58" rx="6" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />
            {[0, 1, 2, 3].map((i) => (
              <rect key={i} x={14 + i * 94} y="14" width="84" height="42" rx="4" fill="#fff5f0" stroke="#f0663b" strokeWidth="1.5" />
            ))}
            <text x="200" y="40" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#0f172a">
              Pattern Lay · {round2(garmentLenCm / 100)}m repeat
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 41. CHINA IMPORT DUTY & LANDED COST CALCULATOR
 * ========================================================================= */
export const ChinaImportDutyTool: React.FC = () => {
  const presets = [
    { name: "Toys / Plastic Puzzles (HSN 9503)", bcd: 60, igst: 18 },
    { name: "Bluetooth Speaker / Earbuds (HSN 8518)", bcd: 20, igst: 18 },
    { name: "Apparel & Kurtis (HSN 6204)", bcd: 20, igst: 12 },
    { name: "Kitchen Tools / Organizer (HSN 3924)", bcd: 15, igst: 18 },
    { name: "LED Lights / Strips (HSN 9405)", bcd: 20, igst: 18 },
    { name: "Mobile Covers (HSN 3926)", bcd: 15, igst: 18 },
  ];

  const [presetIdx, setPresetIdx] = useState(1);
  const [currency, setCurrency] = useState<"USD" | "RMB">("USD");
  const [fxRate, setFxRate] = useState(85.5);
  const [unitFob, setUnitFob] = useState(3.2);
  const [qty, setQty] = useState(500);
  const [freightInr, setFreightInr] = useState(28000);
  const [insurancePct, setInsurancePct] = useState(1.125);
  const [bcdPct, setBcdPct] = useState(20);
  const [igstPct, setIgstPct] = useState(18);
  const [chaPortInr, setChaPortInr] = useState(16000);
  const [claimItc, setClaimItc] = useState(true);

  const res = useMemo(
    () => calcChinaImport({ unitFob, currency, fxRate, qty, freightInr, insurancePct, bcdPct, igstPct, chaPortInr, claimItc }),
    [unitFob, currency, fxRate, qty, freightInr, insurancePct, bcdPct, igstPct, chaPortInr, claimItc],
  );

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <div>
          <label className="label">HSN Duty Preset</label>
          <select
            className="input text-xs"
            value={presetIdx}
            onChange={(e) => {
              const idx = Number(e.target.value);
              setPresetIdx(idx);
              const p = presets[idx];
              if (p) {
                setBcdPct(p.bcd);
                setIgstPct(p.igst);
              }
            }}
          >
            {presets.map((p, i) => <option key={p.name} value={i}>{p.name}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Supplier FOB Currency</label>
            <select
              className="input"
              value={currency}
              onChange={(e) => {
                const c = e.target.value as "USD" | "RMB";
                setCurrency(c);
                setFxRate(c === "RMB" ? 11.9 : 85.5);
              }}
            >
              <option value="USD">USD ($)</option>
              <option value="RMB">Chinese Yuan (RMB ¥)</option>
            </select>
          </div>
          <div><label className="label">Exchange Rate (₹)</label><input type="number" step="0.1" className="input" value={fxRate} onChange={(e) => setFxRate(Number(e.target.value))} /></div>
          <div><label className="label">Unit FOB Price ({currency})</label><input type="number" step="0.1" className="input" value={unitFob} onChange={(e) => setUnitFob(Number(e.target.value))} /></div>
          <div><label className="label">Import Quantity</label><input type="number" className="input" value={qty} onChange={(e) => setQty(Number(e.target.value))} /></div>
          <div><label className="label">Sea/Air Freight (₹)</label><input type="number" className="input" value={freightInr} onChange={(e) => setFreightInr(Number(e.target.value))} /></div>
          <div><label className="label">Customs Insurance (% FOB, std 1.125%)</label><input type="number" step="0.125" className="input" value={insurancePct} onChange={(e) => setInsurancePct(Number(e.target.value))} /></div>
          <div><label className="label">CHA + Port Clearance (₹)</label><input type="number" className="input" value={chaPortInr} onChange={(e) => setChaPortInr(Number(e.target.value))} /></div>
          <div><label className="label">Basic Customs Duty (BCD %)</label><input type="number" className="input" value={bcdPct} onChange={(e) => setBcdPct(Number(e.target.value))} /></div>
          <div><label className="label">Import IGST %</label><input type="number" className="input" value={igstPct} onChange={(e) => setIgstPct(Number(e.target.value))} /></div>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
          <input type="checkbox" checked={claimItc} onChange={(e) => setClaimItc(e.target.checked)} />
          Deduct refundable IGST Input Tax Credit (GST registered importer)
        </label>
      </div>

      <div className="card space-y-4 p-5 lg:col-span-7">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-brand p-5 text-white">
            <div className="text-xs font-bold text-slate-300 uppercase">Net Landed Cost / Piece</div>
            <div className="mt-1 text-4xl font-black text-accent">₹{res.perPieceLanded}</div>
            <div className="mt-1 text-xs text-slate-300">Net Batch Cost: ₹{res.netLandedTotal.toLocaleString("en-IN")}</div>
          </div>
          <div className="rounded-2xl bg-soft p-5">
            <div className="text-xs font-bold text-muted uppercase">Upfront Cash Outlay (Incl. IGST)</div>
            <div className="mt-1 text-2xl font-black text-brand">₹{res.totalCashOutlay.toLocaleString("en-IN")}</div>
            <div className="mt-1 text-xs text-slate-600">FOB Value: ₹{res.fobTotalInr.toLocaleString("en-IN")}</div>
          </div>
        </div>
        <dl className="grid gap-2 rounded-2xl border border-line p-4 text-xs sm:grid-cols-4">
          <div><dt className="text-muted">CIF Value (incl. Ins ₹{res.insurance})</dt><dd className="font-black text-brand">₹{res.cifValue.toLocaleString("en-IN")}</dd></div>
          <div><dt className="text-muted">Basic Customs Duty (BCD)</dt><dd className="font-black text-brand">₹{res.bcd.toLocaleString("en-IN")}</dd></div>
          <div><dt className="text-muted">10% Social Welfare (SWS)</dt><dd className="font-black text-brand">₹{res.sws.toLocaleString("en-IN")}</dd></div>
          <div><dt className="text-muted">Customs IGST ({igstPct}%)</dt><dd className="font-black text-emerald-700">₹{res.igst.toLocaleString("en-IN")}</dd></div>
        </dl>
      </div>
    </div>
  );
};
