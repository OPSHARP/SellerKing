import React, { useMemo, useState } from "react";
import { Download, Search, CheckCircle2, AlertTriangle } from "lucide-react";
import { INDIA_STATES_EWAY, NIC_UQC_LIST, SELL_ONLINE_RULES } from "../data/complianceData";
import { round2 } from "../engines/calculators";
import { checkEwayBill, searchTrademarkClasses, validateGstinSyntax } from "../engines/compliance";
import { downloadTextFile, downloadWordHtml, escapeHtml, exportSheetsToXlsx, readSpreadsheetFile } from "../engines/csvXlsx";
import { downloadPdfBytes, toWinAnsiSafe } from "../engines/pdfEngine";
import { buildGstr1Tables } from "../engines/reconcile";
import { loadSellerProfile } from "../engines/sellerProfile";
import { isStaticOnlyHost, safeJsonResponse } from "../services/runtime";
import { StepWizard, trackToolCount } from "../components/ToolShell";
import { PDFDocument, StandardFonts } from "pdf-lib";

/* =========================================================================
 * 62. GST NUMBER VERIFICATION
 * ========================================================================= */
export const GstVerificationTool: React.FC = () => {
  const [gstin, setGstin] = useState("27AAPFU0939F1ZV");
  const [liveData, setLiveData] = useState<Record<string, unknown> | null>(null);
  const [busy, setBusy] = useState(false);

  const localCheck = useMemo(() => validateGstinSyntax(gstin), [gstin]);

  const checkLive = async () => {
    if (!localCheck.ok) return;
    setBusy(true);
    try {
      const staticPayload = {
        ok: true,
        gstin: localCheck.gstin,
        syntaxValid: true,
        stateCode: localCheck.stateCode,
        stateName: localCheck.stateName,
        pan: localCheck.pan,
        liveRegistry: {
          available: false,
          status: isStaticOnlyHost() ? "static_host" : "not_configured",
          message: "Mod-36 checksum, State & PAN verified locally in browser. Connect PHP/Node backend with GST_VERIFY_API_URL for live GSP portal lookups.",
        },
      };
      if (isStaticOnlyHost()) {
        setLiveData(staticPayload);
      } else {
        const res = await fetch(`/api/gst-verify/${encodeURIComponent(localCheck.gstin)}`);
        const data = await safeJsonResponse<Record<string, unknown>>(res);
        setLiveData(data || staticPayload);
      }
      trackToolCount("gst-verification");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-4 p-5 lg:col-span-6">
        <label className="label">Enter 15-Character GSTIN</label>
        <input className="input font-mono uppercase text-base" maxLength={15} value={gstin} onChange={(e) => { setGstin(e.target.value); setLiveData(null); }} />
        <div className={`rounded-2xl border p-4 text-xs ${localCheck.ok ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-rose-200 bg-rose-50 text-rose-900"}`}>
          <div className="flex items-center gap-2 font-black">
            {localCheck.ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <AlertTriangle className="h-4 w-4 text-rose-600" />}
            {localCheck.ok ? "Valid Mod-36 GSTIN Checksum" : localCheck.error}
          </div>
          {localCheck.ok && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div><strong>State Code ({localCheck.stateCode}):</strong> {localCheck.stateName}</div>
              <div><strong>Embedded PAN:</strong> <span className="font-mono">{localCheck.pan}</span></div>
            </div>
          )}
        </div>
        <button type="button" onClick={checkLive} disabled={!localCheck.ok || busy} className="btn btn-accent w-full">
          {busy ? "Querying Registry..." : "Verify Live Portal Record"}
        </button>
      </div>

      <div className="card p-5 lg:col-span-6 text-xs">
        <h3 className="text-sm font-extrabold text-brand">Registry Status Output</h3>
        {liveData ? (
          <pre className="mt-3 overflow-auto rounded-xl bg-soft p-4 font-mono text-[11px]">{JSON.stringify(liveData, null, 2)}</pre>
        ) : (
          <p className="mt-3 text-muted">Instant Mod-36 math check, state resolution, and PAN extraction run offline. Click <strong>Verify Live Portal Record</strong> to check configured GST registry status.</p>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
 * 63. E-WAY BILL CHECKER
 * ========================================================================= */
export const EwayBillCheckerTool: React.FC = () => {
  const [fromState, setFromState] = useState("Maharashtra");
  const [toState, setToState] = useState("Maharashtra");
  const [value, setValue] = useState(75000);
  const [distanceKm, setDistanceKm] = useState(280);
  const [overDimensional, setOverDimensional] = useState(false);

  const res = useMemo(
    () => checkEwayBill({ fromState, toState, value, distanceKm, overDimensional, generatedAtIso: new Date().toISOString() }),
    [fromState, toState, value, distanceKm, overDimensional],
  );

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Origin State / UT</label>
            <select className="input" value={fromState} onChange={(e) => setFromState(e.target.value)}>
              {INDIA_STATES_EWAY.map((s) => <option key={s.code} value={s.name}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Destination State / UT</label>
            <select className="input" value={toState} onChange={(e) => setToState(e.target.value)}>
              {INDIA_STATES_EWAY.map((s) => <option key={s.code} value={s.name}>{s.name}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Consignment Value ₹ (incl. tax)</label><input type="number" className="input" value={value} onChange={(e) => setValue(Number(e.target.value))} /></div>
          <div><label className="label">Distance (km)</label><input type="number" className="input" value={distanceKm} onChange={(e) => setDistanceKm(Number(e.target.value))} /></div>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-bold">
          <input type="checkbox" checked={overDimensional} onChange={(e) => setOverDimensional(e.target.checked)} /> Over-Dimensional Cargo (20 km/day validity instead of 200 km/day)
        </label>
      </div>

      <div className="card space-y-4 p-5 lg:col-span-7">
        <div className={`rounded-2xl p-5 text-white ${res.needed ? "bg-amber-600" : "bg-emerald-700"}`}>
          <div className="text-xs font-bold uppercase opacity-80">{res.sameState ? "Intra-State Rule" : "Inter-State Movement"} (Threshold: ₹{res.limit.toLocaleString("en-IN")})</div>
          <div className="mt-1 text-2xl font-black">{res.needed ? "E-WAY BILL MANDATORY BEFORE DISPATCH" : "E-WAY BILL NOT REQUIRED BY VALUE"}</div>
          <div className="mt-1 text-xs">{res.ruleNote}</div>
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-soft p-4"><div className="text-muted font-bold">Validity Duration ({res.kmPerDay}km/day)</div><div className="text-xl font-black text-brand">{res.days} Day(s)</div></div>
          <div className="rounded-xl bg-soft p-4"><div className="text-muted font-bold">Exact Midnight Expiry</div><div className="font-black text-brand">{res.expiryFormatted}</div></div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 64. E-WAY BILL JSON GENERATOR (5-step wizard)
 * ========================================================================= */
export const EwayBillJsonGeneratorTool: React.FC = () => {
  const vault = useMemo(() => loadSellerProfile(), []);
  const [step, setStep] = useState(0);
  const [supplyType, setSupplyType] = useState("O");
  const [subSupplyType, setSubSupplyType] = useState(1);
  const [docNo, setDocNo] = useState("INV-2026-881");
  const [fromGstin, setFromGstin] = useState(() => vault.gstin || "07ABCDE1234F1Z2");
  const [fromPin, setFromPin] = useState("110020");
  const [toGstin, setToGstin] = useState("27PQRSX9876K1Z5");
  const [toStateCode, setToStateCode] = useState("27");
  const [toPin, setToPin] = useState("400001");
  const [itemHsn, setItemHsn] = useState("6204");
  const [uqc, setUqc] = useState("NOS");
  const [qty, setQty] = useState(120);
  const [taxableVal, setTaxableVal] = useState(64000);
  const [gstRate, setGstRate] = useState(5);
  const [transMode, setTransMode] = useState(1);
  const [transporterId, setTransporterId] = useState("");
  const [distance, setDistance] = useState(1410);
  const [vehicleNo, setVehicleNo] = useState("DL01AB1234");

  const payload = useMemo(() => {
    const cleanFrom = fromGstin.trim().toUpperCase();
    const cleanTo = toGstin.trim().toUpperCase() || "URP";
    const fromCodeNum = /^\d{2}/.test(cleanFrom) ? Number(cleanFrom.slice(0, 2)) : 7;
    const toCodeNum = /^\d{2}/.test(cleanTo) ? Number(cleanTo.slice(0, 2)) : Number(toStateCode) || fromCodeNum;
    const isIntra = fromCodeNum === toCodeNum;
    const taxAmt = round2((Math.max(0, taxableVal) * Math.max(0, gstRate)) / 100);
    const halfTax = round2(taxAmt / 2);
    const now = new Date();
    const strictDmy = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;

    return {
      version: "1.0.0821",
      billLists: [
        {
          userGstin: cleanFrom,
          supplyType,
          subSupplyType,
          docType: "INV",
          docNo,
          docDate: strictDmy,
          fromGstin: cleanFrom,
          fromPincode: Number(fromPin) || 110001,
          fromStateCode: fromCodeNum,
          toGstin: cleanTo,
          toPincode: Number(toPin) || 400001,
          toStateCode: toCodeNum,
          totalValue: taxableVal,
          cgstValue: isIntra ? halfTax : 0,
          sgstValue: isIntra ? halfTax : 0,
          igstValue: isIntra ? 0 : taxAmt,
          totInvValue: round2(taxableVal + taxAmt),
          transMode,
          transporterId: transporterId.trim().toUpperCase() || undefined,
          transDistance: distance,
          transDocDate: strictDmy,
          vehicleNo: vehicleNo.toUpperCase(),
          itemList: [
            {
              productName: "E-Commerce Consignment",
              hsnCode: Number(itemHsn) || 6204,
              quantity: qty,
              qtyUnit: uqc,
              taxableAmount: taxableVal,
              cgstRate: isIntra ? gstRate / 2 : 0,
              sgstRate: isIntra ? gstRate / 2 : 0,
              igstRate: isIntra ? 0 : gstRate,
            },
          ],
        },
      ],
    };
  }, [supplyType, subSupplyType, docNo, fromGstin, fromPin, toGstin, toStateCode, toPin, itemHsn, uqc, qty, taxableVal, gstRate, transMode, transporterId, distance, vehicleNo]);

  return (
    <div className="card p-5">
      <StepWizard titles={["1. Supply & Doc", "2. Supplier", "3. Recipient", "4. HSN & UQC", "5. Transport & JSON"]} step={step} onStep={setStep}>
        {[
          <div key="s1" className="grid gap-3 sm:grid-cols-3">
            <div><label className="label">Supply Direction</label><select className="input" value={supplyType} onChange={(e) => setSupplyType(e.target.value)}><option value="O">Outward (Sales)</option><option value="I">Inward (Purchase)</option></select></div>
            <div><label className="label">Sub-Supply Type</label><select className="input" value={subSupplyType} onChange={(e) => setSubSupplyType(Number(e.target.value))}><option value={1}>1 — Supply (Sale / Transfer)</option><option value={4}>4 — Job Work</option><option value={5}>5 — For Own Use</option><option value={9}>9 — SKD / CKD / Lots</option></select></div>
            <div><label className="label">Invoice Number</label><input className="input" value={docNo} onChange={(e) => setDocNo(e.target.value)} /></div>
          </div>,
          <div key="s2" className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Dispatcher GSTIN</label><input className="input font-mono uppercase" value={fromGstin} onChange={(e) => setFromGstin(e.target.value)} /></div>
            <div><label className="label">Dispatch Pincode</label><input className="input font-mono" value={fromPin} onChange={(e) => setFromPin(e.target.value)} /></div>
          </div>,
          <div key="s3" className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label">Buyer GSTIN (or URP for B2C)</label>
              <input
                className="input font-mono uppercase"
                value={toGstin}
                onChange={(e) => {
                  const v = e.target.value;
                  setToGstin(v);
                  if (/^\d{2}/.test(v)) setToStateCode(v.slice(0, 2));
                }}
              />
            </div>
            <div>
              <label className="label">Recipient State (for URP)</label>
              <select className="input" value={toStateCode} onChange={(e) => setToStateCode(e.target.value)}>
                {INDIA_STATES_EWAY.map((s) => (
                  <option key={s.code} value={s.code}>{s.code} — {s.name}</option>
                ))}
              </select>
            </div>
            <div><label className="label">Delivery Pincode</label><input className="input font-mono" value={toPin} onChange={(e) => setToPin(e.target.value)} /></div>
          </div>,
          <div key="s4" className="grid gap-3 sm:grid-cols-4">
            <div><label className="label">HSN Code</label><input className="input font-mono" value={itemHsn} onChange={(e) => setItemHsn(e.target.value)} /></div>
            <div><label className="label">NIC UQC Unit</label><select className="input" value={uqc} onChange={(e) => setUqc(e.target.value)}>{NIC_UQC_LIST.map((u) => <option key={u} value={u}>{u}</option>)}</select></div>
            <div><label className="label">Qty</label><input type="number" className="input" value={qty} onChange={(e) => setQty(Number(e.target.value))} /></div>
            <div><label className="label">Taxable Value ₹</label><input type="number" className="input" value={taxableVal} onChange={(e) => setTaxableVal(Number(e.target.value))} /></div>
            <div><label className="label">GST %</label><input type="number" className="input" value={gstRate} onChange={(e) => setGstRate(Number(e.target.value))} /></div>
          </div>,
          <div key="s5" className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className="label">Transport Mode</label>
                <select className="input" value={transMode} onChange={(e) => setTransMode(Number(e.target.value))}>
                  <option value={1}>1 — Road</option>
                  <option value={2}>2 — Rail</option>
                  <option value={3}>3 — Air</option>
                  <option value={4}>4 — Ship</option>
                </select>
              </div>
              <div><label className="label">Approx Distance (km)</label><input type="number" className="input" value={distance} onChange={(e) => setDistance(Number(e.target.value))} /></div>
              <div><label className="label">Transporter ID / GSTIN</label><input className="input font-mono uppercase" placeholder="27AAAC... (Optional)" value={transporterId} onChange={(e) => setTransporterId(e.target.value)} /></div>
              <div><label className="label">Vehicle Number</label><input className="input font-mono uppercase" value={vehicleNo} onChange={(e) => setVehicleNo(e.target.value)} /></div>
            </div>
            <pre className="max-h-56 overflow-auto rounded-xl bg-soft p-3 font-mono text-[11px]">{JSON.stringify(payload, null, 2)}</pre>
            <button
              type="button"
              onClick={() => {
                downloadTextFile(JSON.stringify(payload, null, 2), `eway-bulk-${docNo}.json`, "application/json");
                trackToolCount("e-way-bill-json-generator");
              }}
              className="btn btn-accent"
            >
              <Download className="h-4 w-4" /> Download NIC Bulk E-Way .json
            </button>
          </div>,
        ]}
      </StepWizard>
    </div>
  );
};

/* =========================================================================
 * 65. BRAND AUTHORIZATION LETTER MAKER
 * ========================================================================= */
export const BrandAuthorizationLetterTool: React.FC = () => {
  const [marketplace, setMarketplace] = useState("Amazon.in");
  const [brandName, setBrandName] = useState("SELLERKING ORIGINALS");
  const [tmNumber, setTmNumber] = useState("TM-5548291 (Class 25)");
  const [authorizedSeller, setAuthorizedSeller] = useState("BrightStar Retail LLP (GSTIN: 27ABCDE9988K1Z2)");

  const html = `<h2>TO WHOMSOEVER IT MAY CONCERN</h2>
  <p>We, <strong>${escapeHtml(brandName)}</strong> (Trademark: ${escapeHtml(tmNumber)}), hereby authorize <strong>${escapeHtml(authorizedSeller)}</strong> to list, market, and sell authentic branded products of <strong>${escapeHtml(brandName)}</strong> on <strong>${escapeHtml(marketplace)}</strong>.</p>
  <p>We confirm that products sourced by the authorized seller are genuine. This authorization remains valid until revoked in writing.</p>`;

  const exportNocPdf = async () => {
    const doc = await PDFDocument.create();
    const p = doc.addPage([595, 842]);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const reg = await doc.embedFont(StandardFonts.Helvetica);
    p.drawText("BRAND AUTHORIZATION / NOC LETTER", { x: 40, y: 780, size: 15, font: bold });
    p.drawText(toWinAnsiSafe(`Marketplace: ${marketplace}`), { x: 40, y: 745, size: 11, font: bold });
    p.drawText(toWinAnsiSafe(`Brand: ${brandName}  |  Trademark: ${tmNumber}`), { x: 40, y: 722, size: 10, font: reg });
    p.drawText(toWinAnsiSafe(`Authorized Seller: ${authorizedSeller}`), { x: 40, y: 698, size: 10, font: reg });
    p.drawText("We hereby authorize the above entity to list, market, and sell genuine products", { x: 40, y: 660, size: 10, font: reg });
    p.drawText(toWinAnsiSafe(`of ${brandName} on ${marketplace} in compliance with marketplace policies.`), { x: 40, y: 642, size: 10, font: reg });
    p.drawText("Authorized Brand Owner Signature & Stamp: _____________________________", { x: 40, y: 560, size: 10, font: bold });
    downloadPdfBytes(await doc.save(), `brand-noc-${brandName.toLowerCase().replace(/\s+/g, "-")}.pdf`);
    trackToolCount("brand-authorization-letter-maker");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <div>
          <label className="label">Target Marketplace</label>
          <select className="input" value={marketplace} onChange={(e) => setMarketplace(e.target.value)}>
            {["Amazon.in", "Flipkart", "Meesho", "Myntra", "JioMart", "Snapdeal"].map((m) => <option key={m}>{m}</option>)}
          </select>
        </div>
        <div><label className="label">Brand Name</label><input className="input" value={brandName} onChange={(e) => setBrandName(e.target.value)} /></div>
        <div><label className="label">Trademark Application / Reg No.</label><input className="input" value={tmNumber} onChange={(e) => setTmNumber(e.target.value)} /></div>
        <div><label className="label">Authorized Seller Name &amp; GSTIN</label><input className="input" value={authorizedSeller} onChange={(e) => setAuthorizedSeller(e.target.value)} /></div>
        <div className="flex gap-2">
          <button type="button" onClick={exportNocPdf} className="btn btn-accent flex-1 text-xs">
            <Download className="h-4 w-4" /> Download PDF
          </button>
          <button
            type="button"
            onClick={() => {
              downloadWordHtml(html, `brand-noc-${brandName.toLowerCase().replace(/\s+/g, "-")}.doc`, "Brand Authorization NOC");
              trackToolCount("brand-authorization-letter-maker");
            }}
            className="btn btn-primary flex-1 text-xs"
          >
            <Download className="h-4 w-4" /> Word (.doc)
          </button>
        </div>
      </div>
      <div className="card p-6 lg:col-span-7 text-xs leading-relaxed text-slate-700" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
};

/* =========================================================================
 * 66. TRADEMARK CLASS FINDER (All 45 Nice Classes + Hinglish)
 * ========================================================================= */
export const TrademarkClassFinderTool: React.FC = () => {
  const [query, setQuery] = useState("kurti");
  const [kind, setKind] = useState<"all" | "goods" | "services">("all");
  const matches = useMemo(() => searchTrademarkClasses(query, kind), [query, kind]);

  return (
    <div className="card space-y-4 p-5">
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input className="input pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search English or Hinglish (e.g. kurti, masala, saree, chudiyan, shoes, saas)..." />
        </div>
        <div className="flex gap-2">
          {(["all", "goods", "services"] as const).map((k) => (
            <button key={k} type="button" onClick={() => setKind(k)} className={`btn text-xs capitalize ${kind === k ? "btn-primary" : "btn-ghost"}`}>{k}</button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {matches.map((c) => (
          <div key={c.num} className="rounded-2xl border border-line p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-base font-black text-brand">Class {c.num}</span>
              <span className="chip bg-soft uppercase text-slate-700">{c.kind}</span>
            </div>
            <div className="mt-1 font-bold text-slate-900">{c.title}</div>
            <div className="mt-1 text-muted">{c.items}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* =========================================================================
 * 67. DOCUMENTS NEEDED TO SELL ONLINE
 * ========================================================================= */
export const DocumentsToSellOnlineTool: React.FC = () => {
  const [q, setQ] = useState("");
  const filtered = SELL_ONLINE_RULES.filter(
    (r) => !q.trim() || r.name.toLowerCase().includes(q.toLowerCase()) || r.keywords.some((k) => k.includes(q.toLowerCase())),
  );

  return (
    <div className="space-y-4">
      <div className="card space-y-3 p-5">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input className="input pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search product (kurti, ghee, bluetooth speaker, toys, jewellery, lipstick)..." />
        </div>
        <div className="grid gap-2.5 sm:grid-cols-3 text-[11px]">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950">
            <strong>Amazon GTIN Exemption:</strong> Selling unbranded/generic products without GS1 EAN barcodes? Apply with 2–4 plain photos showing permanent product/packaging branding.
          </div>
          <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-3 text-cyan-950">
            <strong>CPCB EPR Plastic Mandate:</strong> Brand owners importing or shipping via polybags/corrugated packs require CPCB EPR Registration (SLA: 15–30 days).
          </div>
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-indigo-950">
            <strong>Portal SLAs:</strong> FSSAI Basic/State (7–21d) · BIS CRS Electronics (30–45d) · WPC ETA Bluetooth/Wi-Fi (10–20d) · LMPC Importer Certificate (15–30d).
          </div>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((rule) => (
          <div key={rule.id} className="card space-y-2.5 p-5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-base font-black text-brand">{rule.name}</span>
              <span className="chip bg-cyan-50 text-cyan-800">HSN {rule.hsn} · GST {rule.gstRate}</span>
            </div>
            <div className="space-y-1 text-slate-700">
              <div><strong>Amazon:</strong> {rule.amazon}</div>
              <div><strong>Flipkart:</strong> {rule.flipkart}</div>
              <div><strong>Meesho:</strong> {rule.meesho}</div>
            </div>
            <div className="rounded-xl bg-soft p-3">
              <div className="font-extrabold text-brand">Mandatory Docs:</div>
              <ul className="mt-1 list-disc pl-4">{rule.registrations.map((d) => <li key={d}>{d}</li>)}</ul>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* =========================================================================
 * 68. GSTR-1 REPORT MAKER
 * ========================================================================= */
export const Gstr1ReportMakerTool: React.FC<{ defaultMarket?: "meesho" | "flipkart" | "amazon" }> = () => {
  const vault = useMemo(() => loadSellerProfile(), []);
  const [sellerGstin, setSellerGstin] = useState(() => vault.gstin || "07ABCDE1234F1Z2");
  const [sellerState, setSellerState] = useState(() => vault.state || "Delhi");
  const [rows, setRows] = useState<string[][]>([]);
  const [fileCount, setFileCount] = useState(0);
  const summary = useMemo(() => buildGstr1Tables(rows, sellerState), [rows, sellerState]);

  const resolvePosCode = (rawState: string) => {
    const clean = rawState.trim().toLowerCase();
    const matched = INDIA_STATES_EWAY.find(
      (s) => s.code === clean || s.name.toLowerCase() === clean || s.name.toLowerCase().includes(clean),
    );
    return matched?.code || (/^\d{2}/.test(sellerGstin) ? sellerGstin.slice(0, 2) : "07");
  };

  const handleFiles = async (fileList: FileList | null) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const canonicalHdr = ["Invoice No", "Transaction Type", "State", "Buyer GSTIN", "HSN", "GST Rate", "Taxable Value", "Qty", "Marketplace"];
    const combined: string[][] = [canonicalHdr];
    const findIdx = (hdr: string[], candidates: string[]) => {
      const norm = hdr.map((h) => String(h || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim());
      for (const c of candidates) {
        const idx = norm.findIndex((h) => h === c || h.includes(c));
        if (idx >= 0) return idx;
      }
      return -1;
    };
    const parseN = (v: string) => {
      const n = parseFloat(String(v || "").replace(/[^0-9.-]/g, ""));
      return Number.isFinite(n) ? n : 0;
    };

    for (const f of files) {
      const s = await readSpreadsheetFile(f);
      const sheetRows = s.sheets[s.sheetNames[0]] || [];
      if (sheetRows.length < 2) continue;
      const hdr = sheetRows[0];
      const invCol = findIdx(hdr, ["invoice number", "invoice no", "inv no", "invoice id", "doc no"]);
      const txCol = findIdx(hdr, ["transaction type", "event sub type", "tx type", "type", "order status", "event"]);
      const stCol = findIdx(hdr, ["state", "ship to state", "place of supply", "pos"]);
      const gstinCol = findIdx(hdr, ["buyer gstin", "customer gstin", "gstin"]);
      const hsnCol = findIdx(hdr, ["hsn", "hsn code"]);
      const rateCol = hdr.findIndex((h) => {
        const n = String(h || "").toLowerCase().replace(/[^a-z0-9%]+/g, " ").trim();
        return n === "rate" || n === "gst" || n === "gst rate" || n === "tax rate" || n === "gst %" || n === "total tax rate";
      });
      const cgstCol = findIdx(hdr, ["cgst rate"]);
      const sgstCol = findIdx(hdr, ["sgst rate", "utgst rate"]);
      const igstCol = findIdx(hdr, ["igst rate"]);
      const taxValCol = findIdx(hdr, ["taxable", "taxable value", "net sales", "base amount", "amount"]);
      const qtyCol = findIdx(hdr, ["qty", "quantity"]);
      const ecoCol = findIdx(hdr, ["gstin of ecommerce", "ecommerce operator", "operator gstin", "eco gstin", "marketplace gstin", "ecommerce gstin", "marketplace", "portal", "channel"]);
      const fileMarket = /amazon|mtr/i.test(f.name)
        ? "Amazon"
        : /flipkart|shopsy/i.test(f.name)
          ? "Flipkart"
          : /meesho|tcs_sales/i.test(f.name)
            ? "Meesho"
            : "";

      for (let i = 1; i < sheetRows.length; i++) {
        const r = sheetRows[i];
        if (!r.some(Boolean)) continue;
        const splitRate =
          (cgstCol >= 0 ? Math.abs(parseN(r[cgstCol])) : 0) +
          (sgstCol >= 0 ? Math.abs(parseN(r[sgstCol])) : 0) +
          (igstCol >= 0 ? Math.abs(parseN(r[igstCol])) : 0);
        const effRate = rateCol >= 0 ? r[rateCol] : splitRate > 0 ? String(round2(splitRate)) : "5";
        const ecoVal = ecoCol >= 0 && r[ecoCol] ? r[ecoCol] : fileMarket;
        combined.push([
          invCol >= 0 ? r[invCol] || "" : "",
          txCol >= 0 ? r[txCol] || "" : /tcs_sales_return|credit/i.test(f.name) ? "Return" : "",
          stCol >= 0 ? r[stCol] || "Maharashtra" : "Maharashtra",
          gstinCol >= 0 ? r[gstinCol] || "" : "",
          hsnCol >= 0 ? r[hsnCol] || "6204" : "6204",
          effRate,
          taxValCol >= 0 ? r[taxValCol] || "0" : "0",
          qtyCol >= 0 ? r[qtyCol] || "1" : "1",
          ecoVal,
        ]);
      }
    }
    setFileCount(files.length);
    setRows(combined);
    trackToolCount("gstr1-report-maker");
  };

  return (
    <div className="space-y-4">
      <div className="card space-y-4 p-5">
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className="label">Your Seller GSTIN</label>
            <input className="input font-mono uppercase text-xs" value={sellerGstin} onChange={(e) => setSellerGstin(e.target.value)} />
          </div>
          <div>
            <label className="label">Origin Registration State</label>
            <select className="input text-xs" value={sellerState} onChange={(e) => setSellerState(e.target.value)}>
              {INDIA_STATES_EWAY.map((s) => (
                <option key={s.code} value={s.name}>{s.code} — {s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Upload MTR / Tax Reports (1+ .csv/.xlsx)</label>
            <input
              type="file"
              multiple
              accept=".csv,.xlsx,.xls"
              className="input text-xs"
              onChange={(e) => handleFiles(e.target.files)}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {fileCount > 0 && (
            <span className="text-xs font-bold text-emerald-700">
              Loaded {fileCount} file(s) · {Math.max(0, rows.length - 1)} rows · Returns netted: -₹{summary?.returnDeductedTaxable || 0}
            </span>
          )}
          {summary && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  exportSheetsToXlsx(
                    {
                      B2CS_Table7: [["Place of Supply", "Rate %", "Taxable ₹", "Tax ₹"], ...summary.b2cs.map((b) => [b.state, b.rate, b.taxable, b.tax])],
                      B2B_Table4: [["Buyer GSTIN", "State", "Rate %", "Taxable ₹", "Tax ₹"], ...summary.b2b.map((b) => [b.gstin, b.state, b.rate, b.taxable, b.tax])],
                      B2CL_Table5: [["Invoice No", "State", "Rate %", "Taxable ₹", "Tax ₹"], ...summary.b2cl.map((b) => [b.invoiceNo, b.state, b.rate, b.taxable, b.tax])],
                      CDNR_Table9B: [["Buyer GSTIN", "Note/Inv #", "State", "Rate %", "Taxable ₹", "Tax ₹"], ...summary.cdnr.map((c) => [c.gstin, c.invoiceNo, c.state, c.rate, c.taxable, c.tax])],
                      HSN_Table12: [
                        ["HSN", "Rate %", "Total Qty", "Taxable ₹", "IGST ₹", "CGST ₹", "SGST ₹"],
                        ...summary.hsnSummary.map((h) => [h.hsn, h.rate, h.qty, h.taxable, h.igst, h.cgst, h.sgst]),
                      ],
                      ECO_Table14: [["ECO GSTIN", "Portal", "Taxable ₹", "Tax ₹"], ...summary.supeco.map((e) => [e.ecoGstin, e.portal, e.taxable, e.tax])],
                      DocIssue_Table13: [["From Inv", "To Inv", "Total Issued", "Cancelled", "Net Issued"], [summary.docIssue.from, summary.docIssue.to, summary.docIssue.totalIssued, summary.docIssue.cancelled, summary.docIssue.netIssued]],
                    },
                    "gstr1-filing-tables.xlsx",
                  )
                }
                className="btn btn-primary text-xs"
              >
                <Download className="h-4 w-4" /> Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => {
                  const sellerPos = resolvePosCode(sellerState);
                  const cleanGstin = sellerGstin.trim().toUpperCase();
                  const gstPortalJson = {
                    gstin: cleanGstin,
                    fp: `${String(new Date().getMonth() + 1).padStart(2, "0")}${new Date().getFullYear()}`,
                    gt: summary.totalTaxable,
                    cur_gt: summary.totalTaxable,
                    totalTaxable: summary.totalTaxable,
                    b2cs: summary.b2cs.map((b) => {
                      const pos = resolvePosCode(b.state);
                      const isIntra = pos === sellerPos;
                      return isIntra
                        ? { sply_ty: "INTRA", rt: b.rate, txval: b.taxable, camt: round2(b.tax / 2), samt: round2(b.tax / 2), iamt: 0, pos }
                        : { sply_ty: "INTER", rt: b.rate, txval: b.taxable, camt: 0, samt: 0, iamt: b.tax, pos };
                    }),
                    b2cl: summary.b2cl.map((b) => ({
                      pos: resolvePosCode(b.state),
                      inv: [{ inum: b.invoiceNo, val: round2(b.taxable + b.tax), itms: [{ num: 1, itm_det: { rt: b.rate, txval: b.taxable, iamt: b.tax } }] }],
                    })),
                    cdnr: summary.cdnr,
                    hsn: {
                      data: summary.hsnSummary.map((h, i) => ({
                        num: i + 1,
                        hsn_sc: h.hsn,
                        uqc: "PCS",
                        qty: h.qty,
                        txval: h.taxable,
                        rt: h.rate,
                        iamt: h.igst,
                        camt: h.cgst,
                        samt: h.sgst,
                      })),
                    },
                    b2b: summary.b2b,
                    doc_issue: { doc_det: [{ doc_num: 1, docs: [{ num: 1, from: summary.docIssue.from, to: summary.docIssue.to, totnum: summary.docIssue.totalIssued, cancel: summary.docIssue.cancelled, net_issue: summary.docIssue.netIssued }] }] },
                    supeco: { clttx: summary.supeco.map((e) => ({ etin: e.ecoGstin, suppval: e.taxable, igst: e.tax })) },
                  };
                  downloadTextFile(JSON.stringify(gstPortalJson, null, 2), "gstr1-portal-summary.json", "application/json");
                }}
                className="btn btn-accent text-xs"
              >
                <Download className="h-4 w-4" /> GSTR-1 JSON
              </button>
            </div>
          )}
        </div>

        {!summary && (
          <p className="rounded-xl bg-soft p-3 text-xs text-muted">
            Upload your Amazon MTR, Flipkart GSTR, or Meesho `tcs_sales` + `tcs_sales_return` CSV/XLSX reports (multi-file supported) to compute Tables 4, 5, 7, 9B, 12 (CGST/SGST/IGST), 13, 14, and GST Portal JSON.
          </p>
        )}

        {summary && (
          <div className="space-y-4 text-xs">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-line p-3.5">
                <div className="font-extrabold text-brand mb-2">Table 7 — State-wise B2CS Net of Returns</div>
                {summary.b2cs.map((b, i) => (
                  <div key={i} className="flex justify-between py-1 border-b border-line last:border-0">
                    <span>{b.state} ({b.rate}%)</span>
                    <span className="font-bold">₹{b.taxable} (+₹{b.tax} tax)</span>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-line p-3.5">
                <div className="font-extrabold text-brand mb-2">Table 12 — HSN Split (Net Taxable: ₹{summary.totalTaxable})</div>
                {summary.hsnSummary.map((h, i) => (
                  <div key={i} className="flex justify-between py-1 border-b border-line last:border-0">
                    <span className="font-mono font-bold">HSN {h.hsn} ({h.rate}% · Qty {h.qty})</span>
                    <span className="font-bold">₹{h.taxable} (I:{h.igst} C:{h.cgst} S:{h.sgst})</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded-xl border border-line bg-soft p-3">
                <div className="font-extrabold text-brand">Table 5 &amp; 9B — B2CL / Credit Notes</div>
                <div className="mt-1 text-muted">B2CL (&gt;₹1L Inter-State): <strong>{summary.b2cl.length}</strong></div>
                <div className="text-muted">B2B Credit Notes (CDNR): <strong>{summary.cdnr.length}</strong></div>
                <div className="text-muted">Unreg Returns Adjusted: <strong>₹{summary.returnDeductedTaxable}</strong></div>
              </div>
              <div className="rounded-xl border border-line bg-soft p-3">
                <div className="font-extrabold text-brand">Table 13 — Documents Issued</div>
                <div className="mt-1 font-mono text-slate-700">{summary.docIssue.from} → {summary.docIssue.to}</div>
                <div className="text-muted">Issued: {summary.docIssue.totalIssued} · Cancelled: {summary.docIssue.cancelled} · Net: {summary.docIssue.netIssued}</div>
              </div>
              <div className="rounded-xl border border-line bg-soft p-3">
                <div className="font-extrabold text-brand">Table 14 — ECO Supplies (u/s 52)</div>
                {summary.supeco.length ? (
                  summary.supeco.map((e, i) => (
                    <div key={i} className="mt-1 flex justify-between text-slate-700">
                      <span className="font-mono">{e.portal} ({e.ecoGstin.slice(0, 6)}…)</span>
                      <strong>₹{e.taxable}</strong>
                    </div>
                  ))
                ) : (
                  <div className="mt-1 text-muted">Include ECO GSTIN / Marketplace column to auto-populate Table 14.</div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
