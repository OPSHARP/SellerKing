import React, { useEffect, useMemo, useState } from "react";
import { Download, Copy, Search, Plus, Trash2 } from "lucide-react";
import { INDIA_STATES_EWAY } from "../data/complianceData";
import { makeQrDataUrl } from "../engines/barcodeQr";
import { calcGst, round2 } from "../engines/calculators";
import { indianRupeesInWords, searchHsn } from "../engines/compliance";
import { downloadWordHtml, escapeHtml, exportSheetsToXlsx, readSpreadsheetFile } from "../engines/csvXlsx";
import { downloadPdfBytes, drawSimpleStickerSheetPdf, toWinAnsiSafe } from "../engines/pdfEngine";
import { loadSellerProfile } from "../engines/sellerProfile";
import { trackToolCount } from "../components/ToolShell";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

/* =========================================================================
 * 42. GST INVOICE GENERATOR
 * ========================================================================= */
export const GstInvoiceGeneratorTool: React.FC = () => {
  const vault = useMemo(() => loadSellerProfile(), []);
  const [sellerName, setSellerName] = useState(() => vault.companyName);
  const [sellerGstin, setSellerGstin] = useState(() => vault.gstin);
  const [sellerState, setSellerState] = useState(() => vault.state || "Delhi");
  const [includePayQr, setIncludePayQr] = useState(true);
  const [ratesInclGst, setRatesInclGst] = useState(false);
  const [freightInr, setFreightInr] = useState(0);
  const [buyerName, setBuyerName] = useState("Asha Fashion Boutique");
  const [buyerGstin, setBuyerGstin] = useState("27PQRSX9876K1Z5");
  const [buyerState, setBuyerState] = useState("Maharashtra");
  const [invNo, setInvNo] = useState("SK-2026-0142");
  const [invDate, setInvDate] = useState(new Date().toISOString().slice(0, 10));
  const [items, setItems] = useState([
    { name: "Cotton Printed Kurti Blue", hsn: "6204", qty: 5, rate: 499, gst: 5 },
    { name: "Silk Festive Saree Red", hsn: "5407", qty: 2, rate: 1099, gst: 5 },
  ]);

  const isIntra = sellerState === buyerState;
  const computed = useMemo(() => {
    let subTotal = 0;
    let totalTax = 0;
    let maxRate = 0;
    const rows = items.map((it) => {
      if (it.gst > maxRate) maxRate = it.gst;
      const lineGross = it.qty * it.rate;
      const taxable = ratesInclGst ? round2(lineGross / (1 + it.gst / 100)) : round2(lineGross);
      const tax = ratesInclGst ? round2(lineGross - taxable) : round2((taxable * it.gst) / 100);
      subTotal += taxable;
      totalTax += tax;
      return { ...it, taxable, tax, total: round2(taxable + tax) };
    });
    const freightTaxable = Math.max(0, round2(freightInr));
    const freightTax = round2((freightTaxable * (maxRate || 18)) / 100);
    subTotal = round2(subTotal + freightTaxable);
    totalTax = round2(totalTax + freightTax);
    const exactTotal = round2(subTotal + totalTax);
    const grandTotal = Math.round(exactTotal);
    const roundOff = round2(grandTotal - exactTotal);
    return { rows, freightTaxable, freightRate: maxRate || 18, freightTax, subTotal, totalTax, exactTotal, roundOff, grandTotal };
  }, [items, ratesInclGst, freightInr]);

  const exportPdf = async () => {
    const doc = await PDFDocument.create();
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const reg = await doc.embedFont(StandardFonts.Helvetica);

    const drawHeader = (pg: ReturnType<typeof doc.addPage>, pageNum: number) => {
      pg.drawRectangle({ x: 36, y: 740, width: 523, height: 70, color: rgb(0.06, 0.09, 0.16) });
      pg.drawText(pageNum === 1 ? "TAX INVOICE (GST COMPLIANT)" : `TAX INVOICE (CONTD. PAGE ${pageNum})`, {
        x: 48,
        y: 785,
        size: 15,
        font: bold,
        color: rgb(1, 1, 1),
      });
      pg.drawText(toWinAnsiSafe(`${sellerName} | GSTIN: ${sellerGstin}`), { x: 48, y: 763, size: 10, font: reg, color: rgb(0.9, 0.9, 0.9) });
      pg.drawText(toWinAnsiSafe(`Invoice No: ${invNo}   |   Date: ${invDate}`), { x: 48, y: 747, size: 9, font: reg, color: rgb(0.95, 0.5, 0.3) });
      pg.drawText(toWinAnsiSafe(`Billed To: ${buyerName} (${buyerState})`), { x: 40, y: 710, size: 11, font: bold });
      pg.drawText(toWinAnsiSafe(`Buyer GSTIN: ${buyerGstin || "B2C Unregistered"} | Supply Type: ${isIntra ? "Intra-State (CGST+SGST)" : "Inter-State (IGST)"}`), { x: 40, y: 692, size: 9, font: reg });
      pg.drawText("Item | HSN | Qty | Rate | Taxable | Tax | Line Total", { x: 40, y: 660, size: 9, font: bold });
    };

    let pageNum = 1;
    let page = doc.addPage([595, 842]);
    drawHeader(page, pageNum);
    let y = 640;

    computed.rows.forEach((r) => {
      if (y < 245) {
        pageNum += 1;
        page = doc.addPage([595, 842]);
        drawHeader(page, pageNum);
        y = 640;
      }
      page.drawText(toWinAnsiSafe(`${r.name.slice(0, 26)} | ${r.hsn} | ${r.qty} | Rs.${r.rate} | Rs.${r.taxable} | ${r.gst}% (Rs.${r.tax}) | Rs.${r.total}`), { x: 40, y, size: 9, font: reg });
      y -= 18;
    });

    if (y < 245) {
      pageNum += 1;
      page = doc.addPage([595, 842]);
      drawHeader(page, pageNum);
      y = 640;
    }

    if (computed.freightTaxable > 0) {
      page.drawText(toWinAnsiSafe(`Freight / Packing Charges | 9965 | 1 | Rs.${computed.freightTaxable} | Rs.${computed.freightTaxable} | ${computed.freightRate}% (Rs.${computed.freightTax}) | Rs.${round2(computed.freightTaxable + computed.freightTax)}`), { x: 40, y, size: 9, font: reg });
      y -= 18;
    }

    y -= 12;
    page.drawText(`Sub-Total: Rs. ${computed.subTotal}   |   ${isIntra ? `CGST: Rs.${round2(computed.totalTax / 2)} + SGST: Rs.${round2(computed.totalTax / 2)}` : `IGST: Rs.${computed.totalTax}`}   |   Round-off: ${computed.roundOff >= 0 ? "+" : ""}Rs.${computed.roundOff}`, { x: 40, y, size: 9.5, font: bold });
    y -= 20;
    page.drawText(`GRAND TOTAL (Rounded): Rs. ${computed.grandTotal}`, { x: 40, y, size: 13, font: bold });
    y -= 18;
    page.drawText(`Amount in Words: ${indianRupeesInWords(computed.grandTotal)}`, { x: 40, y, size: 9, font: reg });

    if (includePayQr && vault.upiId) {
      try {
        const upiUrl = `upi://pay?pa=${encodeURIComponent(vault.upiId)}&pn=${encodeURIComponent(sellerName)}&am=${computed.grandTotal}&cu=INR`;
        const qrData = await makeQrDataUrl(upiUrl, 160);
        const qb = Uint8Array.from(atob(qrData.split(",")[1]), (c) => c.charCodeAt(0));
        const qImg = await doc.embedPng(qb);
        page.drawImage(qImg, { x: 40, y: 70, width: 95, height: 95 });
        page.drawText(toWinAnsiSafe(`Scan to Pay UPI: ${vault.upiId}`), { x: 40, y: 55, size: 8, font: bold });
      } catch {}
    }

    if (vault.stampDataUrl && vault.stampDataUrl.startsWith("data:image/png")) {
      try {
        const sb = Uint8Array.from(atob(vault.stampDataUrl.split(",")[1]), (c) => c.charCodeAt(0));
        const sImg = await doc.embedPng(sb);
        page.drawImage(sImg, { x: 430, y: 70, width: 105, height: 105 });
      } catch {}
    }
    page.drawText(toWinAnsiSafe(`For ${sellerName} (${vault.signatureName || "Authorized Signatory"})`), { x: 350, y: 55, size: 8.5, font: bold });

    downloadPdfBytes(await doc.save(), `tax-invoice-${invNo}.pdf`);
    trackToolCount("gst-invoice-generator");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-6">
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Seller Business Name</label><input className="input" value={sellerName} onChange={(e) => setSellerName(e.target.value)} /></div>
          <div><label className="label">Seller GSTIN</label><input className="input font-mono uppercase" value={sellerGstin} onChange={(e) => setSellerGstin(e.target.value)} /></div>
          <div>
            <label className="label">Origin State</label>
            <select className="input" value={sellerState} onChange={(e) => setSellerState(e.target.value)}>
              {INDIA_STATES_EWAY.map((s) => <option key={s.code} value={s.name}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Place of Supply (Buyer State)</label>
            <select className="input" value={buyerState} onChange={(e) => setBuyerState(e.target.value)}>
              {INDIA_STATES_EWAY.map((s) => <option key={s.code} value={s.name}>{s.name}</option>)}
            </select>
          </div>
          <div><label className="label">Buyer Name</label><input className="input" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} /></div>
          <div><label className="label">Buyer GSTIN (optional)</label><input className="input font-mono uppercase" value={buyerGstin} onChange={(e) => setBuyerGstin(e.target.value)} /></div>
          <div><label className="label">Invoice #</label><input className="input" value={invNo} onChange={(e) => setInvNo(e.target.value)} /></div>
          <div><label className="label">Invoice Date</label><input type="date" className="input" value={invDate} onChange={(e) => setInvDate(e.target.value)} /></div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
            <input type="checkbox" checked={ratesInclGst} onChange={(e) => setRatesInclGst(e.target.checked)} />
            Item Rates Include GST
          </label>
          <div>
            <label className="label">Freight / Packing (₹ Taxable)</label>
            <input type="number" className="input py-1.5 text-xs" value={freightInr} onChange={(e) => setFreightInr(Number(e.target.value))} />
          </div>
        </div>

        <div className="space-y-2 pt-2">
          <div className="flex items-center justify-between">
            <label className="label mb-0">Line Items</label>
            <button type="button" onClick={() => setItems((x) => [...x, { name: "New Product", hsn: "6204", qty: 1, rate: 500, gst: 5 }])} className="btn btn-ghost py-1 text-xs">
              <Plus className="h-3.5 w-3.5" /> Add Row
            </button>
          </div>
          {items.map((it, i) => (
            <div key={i} className="grid grid-cols-12 gap-1.5 text-xs">
              <input className="input col-span-4 py-1.5 text-xs" value={it.name} onChange={(e) => setItems((x) => x.map((r, j) => (j === i ? { ...r, name: e.target.value } : r)))} />
              <input className="input col-span-2 py-1.5 text-xs" placeholder="HSN" value={it.hsn} onChange={(e) => setItems((x) => x.map((r, j) => (j === i ? { ...r, hsn: e.target.value } : r)))} />
              <input type="number" className="input col-span-2 py-1.5 text-xs" value={it.qty} onChange={(e) => setItems((x) => x.map((r, j) => (j === i ? { ...r, qty: Number(e.target.value) } : r)))} />
              <input type="number" className="input col-span-2 py-1.5 text-xs" value={it.rate} onChange={(e) => setItems((x) => x.map((r, j) => (j === i ? { ...r, rate: Number(e.target.value) } : r)))} />
              <select className="input col-span-1 py-1.5 px-1 text-xs" value={it.gst} onChange={(e) => setItems((x) => x.map((r, j) => (j === i ? { ...r, gst: Number(e.target.value) } : r)))}>
                {[0, 3, 5, 12, 18, 28].map((g) => <option key={g} value={g}>{g}%</option>)}
              </select>
              <button type="button" onClick={() => setItems((x) => x.filter((_, j) => j !== i))} className="col-span-1 text-rose-500 hover:text-rose-700"><Trash2 className="mx-auto h-4 w-4" /></button>
            </div>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
          <input type="checkbox" checked={includePayQr} onChange={(e) => setIncludePayQr(e.target.checked)} />
          Include Merchant UPI Payment QR ({vault.upiId || "Configure in Business Vault"}) &amp; Saved Stamp in PDF
        </label>

        <button type="button" onClick={exportPdf} className="btn btn-accent w-full">
          <Download className="h-4 w-4" /> Download A4 GST Invoice PDF
        </button>
      </div>

      <div className="card space-y-4 p-6 lg:col-span-6">
        <div className="flex items-start justify-between border-b border-line pb-4">
          <div>
            <div className="text-lg font-black text-brand">{sellerName}</div>
            <div className="font-mono text-xs text-muted">GSTIN: {sellerGstin} · State: {sellerState}</div>
          </div>
          <div className="text-right text-xs">
            <div className="font-extrabold text-accent-dark">TAX INVOICE #{invNo}</div>
            <div className="text-muted">{invDate}</div>
          </div>
        </div>
        <div className="text-xs">
          <strong>Bill To:</strong> {buyerName} ({buyerState}) {buyerGstin && `· GSTIN: ${buyerGstin}`}
          <span className="ml-2 chip bg-soft text-slate-700">{isIntra ? "Intra-State (CGST+SGST)" : "Inter-State (IGST)"}</span>
        </div>
        <div className="rounded-xl bg-brand p-4 text-white">
          <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-300">
            <span>Taxable: ₹{computed.subTotal}{computed.freightTaxable > 0 ? ` (incl. ₹${computed.freightTaxable} freight)` : ""}</span>
            <span>{isIntra ? `CGST ₹${round2(computed.totalTax / 2)} + SGST ₹${round2(computed.totalTax / 2)}` : `IGST ₹${computed.totalTax}`}</span>
            <span>Round-off: {computed.roundOff >= 0 ? "+" : ""}₹{computed.roundOff}</span>
          </div>
          <div className="mt-2 text-2xl font-black text-accent">Grand Total: ₹{computed.grandTotal.toLocaleString("en-IN")}</div>
          <div className="mt-1 text-xs text-slate-300">{indianRupeesInWords(computed.grandTotal)}</div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 43. HSN CODE FINDER
 * ========================================================================= */
export const HsnCodeFinderTool: React.FC = () => {
  const [query, setQuery] = useState("");
  const results = useMemo(() => searchHsn(query), [query]);

  return (
    <div className="card space-y-4 p-5">
      <div className="relative">
        <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
        <input className="input pl-10" placeholder="Search product or HSN code (e.g. kurti, 6204, ghee, jewellery, speaker)..." value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {results.map((h) => (
          <div key={h.hsn} className="rounded-2xl border border-line p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-base font-black text-brand">HSN {h.hsn}</span>
              <span className="chip bg-emerald-50 text-emerald-800">GST {h.gst}</span>
            </div>
            <div className="mt-1 font-bold text-slate-900">{h.title}</div>
            {h.note && <div className="mt-1 text-[11px] text-amber-800">{h.note}</div>}
            <ul className="mt-2 space-y-1 border-t border-line pt-2 text-[11px] text-muted">
              {h.subcodes.map((s) => (
                <li key={s.code}><strong className="font-mono text-slate-700">{s.code}</strong> — {s.desc} ({s.rate})</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
};

/* =========================================================================
 * 44. GST CALCULATOR
 * ========================================================================= */
export const GstCalculatorTool: React.FC = () => {
  const [amount, setAmount] = useState(1000);
  const [rate, setRate] = useState(18);
  const [mode, setMode] = useState<"exclusive" | "inclusive">("exclusive");
  const [supply, setSupply] = useState<"intra" | "inter">("intra");

  const res = useMemo(() => calcGst(amount, rate, mode, supply), [amount, rate, mode, supply]);

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-4 p-5 lg:col-span-5">
        <div><label className="label">Amount (₹)</label><input type="number" className="input text-lg font-bold" value={amount} onChange={(e) => setAmount(Number(e.target.value))} /></div>
        <div>
          <label className="label">GST Rate Slab</label>
          <div className="flex flex-wrap gap-1.5">
            {[0, 3, 5, 12, 18, 28, 40].map((r) => (
              <button key={r} type="button" onClick={() => setRate(r)} className={`btn py-1.5 text-xs ${rate === r ? "btn-primary" : "btn-ghost"}`}>{r}%</button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Calculation Mode</label>
            <select className="input" value={mode} onChange={(e) => setMode(e.target.value as "exclusive" | "inclusive")}>
              <option value="exclusive">Add GST (+GST)</option>
              <option value="inclusive">Remove GST (−GST)</option>
            </select>
          </div>
          <div>
            <label className="label">Supply Type</label>
            <select className="input" value={supply} onChange={(e) => setSupply(e.target.value as "intra" | "inter")}>
              <option value="intra">Intra-State (CGST+SGST)</option>
              <option value="inter">Inter-State (IGST)</option>
            </select>
          </div>
        </div>
      </div>

      <div className="card space-y-4 p-5 lg:col-span-7">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-soft p-4"><div className="text-xs text-muted font-bold">Net Base Value</div><div className="text-2xl font-black text-brand">₹{res.base}</div></div>
          <div className="rounded-xl bg-cream p-4"><div className="text-xs text-accent-dark font-bold">GST Amount ({rate}%)</div><div className="text-2xl font-black text-brand">₹{res.gst}</div></div>
          <div className="rounded-xl bg-brand p-4 text-white"><div className="text-xs text-slate-300 font-bold">Final Invoice Total</div><div className="text-2xl font-black text-accent">₹{res.total}</div></div>
        </div>
        <div className="rounded-xl border border-line p-4 text-xs flex flex-wrap items-center justify-between gap-2">
          <span>{supply === "intra" ? `CGST (${rate / 2}%): ₹${res.cgst}  |  SGST (${rate / 2}%): ₹${res.sgst}` : `IGST (${rate}%): ₹${res.igst}`}</span>
          <button type="button" onClick={() => navigator.clipboard.writeText(`Base ₹${res.base} + ${rate}% GST ₹${res.gst} = Total ₹${res.total}`)} className="btn btn-ghost py-1.5 text-xs">
            <Copy className="h-3.5 w-3.5" /> Copy Breakdown
          </button>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 45. UPI QR CODE & PAYMENT CARD
 * ========================================================================= */
export const UpiQrGeneratorTool: React.FC = () => {
  const vault = useMemo(() => loadSellerProfile(), []);
  const [vpa, setVpa] = useState(() => vault.upiId || "sellerking@okicici");
  const [name, setName] = useState(() => vault.companyName || "SellerKing Brand Store");
  const [amount, setAmount] = useState("0");
  const [note, setNote] = useState("Order Payment");
  const [qrUrl, setQrUrl] = useState("");

  const upiUri = `upi://pay?pa=${encodeURIComponent(vpa.trim())}&pn=${encodeURIComponent(name.trim())}&cu=INR${Number(amount) > 0 ? `&am=${Number(amount)}` : ""}${note ? `&tn=${encodeURIComponent(note)}` : ""}`;
  const validVpa = /^[a-z0-9._-]+@[a-z]{2,}$/i.test(vpa.trim());

  useEffect(() => {
    makeQrDataUrl(upiUri, 280).then(setQrUrl);
  }, [upiUri]);

  const exportStandeePdf = async () => {
    const bytes = await drawSimpleStickerSheetPdf(
      [{ lines: ["SCAN & PAY VIA ANY UPI APP", name, `UPI ID: ${vpa}`, Number(amount) > 0 ? `Fixed Amount: Rs. ${amount}` : "Open Amount", note], qrOrBarcodeDataUrl: qrUrl }],
      "a4_4up",
    );
    downloadPdfBytes(bytes, "upi-counter-standee.pdf");
    trackToolCount("upi-qr-code-generator");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-6">
        <div>
          <label className="label">Merchant UPI ID (VPA)</label>
          <input className="input font-mono" value={vpa} onChange={(e) => setVpa(e.target.value)} />
          {!validVpa && <p className="mt-1 text-xs text-rose-600">Enter valid VPA like name@okaxis or mobile@ybl</p>}
        </div>
        <div><label className="label">Display Store Name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Fixed ₹ Amount (0 = Open)</label><input type="number" className="input" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
          <div><label className="label">Transaction Note</label><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></div>
        </div>
        <button type="button" onClick={exportStandeePdf} className="btn btn-accent w-full">
          <Download className="h-4 w-4" /> Download Printable Counter Standee PDF
        </button>
      </div>
      <div className="card flex flex-col items-center justify-center space-y-3 p-6 lg:col-span-6">
        <div className="rounded-3xl border-2 border-brand bg-white p-6 text-center shadow-sm">
          <div className="text-sm font-black text-brand">{name}</div>
          {qrUrl && <img src={qrUrl} alt="UPI Payment QR" className="mx-auto my-3 h-52 w-52" />}
          <div className="font-mono text-xs font-bold text-slate-600">{vpa}</div>
        </div>
        {qrUrl && <a href={qrUrl} download="upi-payment-qr.png" className="btn btn-primary text-xs"><Download className="h-3.5 w-3.5" /> Download QR PNG</a>}
      </div>
    </div>
  );
};

/* =========================================================================
 * 46. GOOGLE REVIEW QR CODE & POSTER
 * ========================================================================= */
export const GoogleReviewQrTool: React.FC = () => {
  const [storeName, setStoreName] = useState("SellerKing Flagship Store");
  const [inputUrl, setInputUrl] = useState("ChIJN1t_tDeuEmsRUsoyG83frY4");
  const [copiedLang, setCopiedLang] = useState("");
  const [qrUrl, setQrUrl] = useState("");

  const cleanInput = inputUrl.trim();
  const isValid =
    cleanInput.length >= 8 &&
    (cleanInput.startsWith("http://") || cleanInput.startsWith("https://") || /^[A-Za-z0-9_-]{10,}$/.test(cleanInput));

  const reviewLink = cleanInput.startsWith("http")
    ? cleanInput
    : `https://search.google.com/local/writereview?placeid=${encodeURIComponent(cleanInput || "ChIJ")}`;

  useEffect(() => {
    if (isValid) makeQrDataUrl(reviewLink, 260).then(setQrUrl);
  }, [reviewLink, isValid]);

  const messages = {
    en: `Thank you for shopping with ${storeName}! Please take 10 seconds to share your 5★ Google review: ${reviewLink}`,
    hi: `${storeName} से खरीदारी करने के लिए धन्यवाद! कृपया 10 सेकंड निकालकर हमें 5★ Google रिव्यू दें: ${reviewLink}`,
    hinglish: `Hi! ${storeName} se shopping karne ke liye thank you 🙏 10 sec nikal kar apna 5★ Google review zaroor dein: ${reviewLink}`,
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-4 p-5 lg:col-span-6">
        <div><label className="label">Store / Business Name</label><input className="input" value={storeName} onChange={(e) => setStoreName(e.target.value)} /></div>
        <div>
          <label className="label">Google Place ID or Full Review Link</label>
          <input className="input font-mono text-xs" value={inputUrl} onChange={(e) => setInputUrl(e.target.value)} />
          {!isValid && <p className="mt-1 text-xs font-semibold text-rose-600">Enter a full https:// Google Review link or valid Google Place ID.</p>}
        </div>
        <div className="rounded-xl bg-soft p-3 text-xs space-y-2">
          <div className="font-bold text-brand">Ready WhatsApp Review Ask Templates (EN / Hindi / Hinglish)</div>
          <div className="break-all font-mono text-[11px] text-accent-dark">{reviewLink}</div>
          <div className="flex flex-wrap gap-2">
            {(["en", "hinglish", "hi"] as const).map((k) => (
              <button
                key={k}
                type="button"
                disabled={!isValid}
                onClick={() => {
                  navigator.clipboard.writeText(messages[k]);
                  setCopiedLang(k);
                  setTimeout(() => setCopiedLang(""), 1500);
                  trackToolCount("google-review-qr-code-generator");
                }}
                className="btn btn-primary py-1.5 text-xs"
              >
                <Copy className="h-3.5 w-3.5" /> {copiedLang === k ? "Copied!" : `Copy ${k.toUpperCase()}`}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="card flex flex-col items-center justify-center space-y-3 p-6 lg:col-span-6">
        <div className="rounded-3xl border-2 border-brand bg-white p-6 text-center">
          <div className="text-base font-black text-brand">{storeName}</div>
          <div className="text-xs font-bold text-amber-500">★★★★★ Rate Us On Google</div>
          {isValid && qrUrl ? <img src={qrUrl} alt="Google Review QR" className="mx-auto my-3 h-48 w-48" /> : <div className="my-12 text-xs text-rose-600">Invalid Place ID / Link</div>}
        </div>
        {isValid && qrUrl && <a href={qrUrl} download="google-review-qr.png" className="btn btn-accent text-xs"><Download className="h-3.5 w-3.5" /> Download QR Poster PNG</a>}
      </div>
    </div>
  );
};

/* =========================================================================
 * 50. TDS & TCS CALCULATOR
 * ========================================================================= */
export const TdsTcsCalculatorTool: React.FC = () => {
  const [grossSales, setGrossSales] = useState(100000);
  const [returnsAmt, setReturnsAmt] = useState(0);
  const [salesInclGst, setSalesInclGst] = useState(false);
  const [gstRate, setGstRate] = useState(5);
  const [isIndividual, setIsIndividual] = useState(true);
  const [vendorAmount, setVendorAmount] = useState(50000);
  const [vendorSec, setVendorSec] = useState("194C_1");

  const netSales = Math.max(0, grossSales - Math.max(0, returnsAmt));
  const netTaxableSales = salesInclGst ? round2((netSales * 100) / (100 + gstRate)) : round2(netSales);
  const tcsGst = round2(netTaxableSales * 0.005); // 0.5% Sec 52 GST TCS
  const tds194O = round2(netTaxableSales * 0.001); // 0.1% Sec 194-O (IT Act 2025 Sec 393)
  const vendorRates: Record<string, { label: string; rate: number }> = {
    "194C_1": { label: "Contractor (194C / Sec 393(1) Sl.6) — Individual/HUF (1%)", rate: 1 },
    "194C_2": { label: "Contractor (194C / Sec 393(1) Sl.6) — Company/Firm (2%)", rate: 2 },
    "194J_T": { label: "Technical / Call Centre (194J — 2%)", rate: 2 },
    "194J_P": { label: "CA / Legal / Professional (194J — 10%)", rate: 10 },
    "194H": { label: "Commission / Brokerage (194H — 2%)", rate: 2 },
    "194I": { label: "Warehouse Rent (194I — 10%)", rate: 10 },
  };
  const vRate = vendorRates[vendorSec].rate;
  const vendorTds = round2((vendorAmount * vRate) / 100);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="card space-y-4 p-5">
        <h3 className="text-base font-extrabold text-brand">1. Marketplace Payout Deductions (194-O TDS + Sec 52 GST TCS)</h3>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Gross Marketplace Sales (₹)</label><input type="number" className="input" value={grossSales} onChange={(e) => setGrossSales(Number(e.target.value))} /></div>
          <div><label className="label">Returns &amp; Cancels (₹)</label><input type="number" className="input" value={returnsAmt} onChange={(e) => setReturnsAmt(Number(e.target.value))} /></div>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={salesInclGst} onChange={(e) => setSalesInclGst(e.target.checked)} /> Sales include GST
          </label>
          {salesInclGst && (
            <select className="input w-28 py-1 text-xs" value={gstRate} onChange={(e) => setGstRate(Number(e.target.value))}>
              {[5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}% GST</option>)}
            </select>
          )}
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={isIndividual} onChange={(e) => setIsIndividual(e.target.checked)} /> Individual/HUF (₹5L/yr exempt note)
          </label>
        </div>
        <div className="text-[11px] font-semibold text-muted">Net Taxable Value Considered: <strong>₹{netTaxableSales.toLocaleString("en-IN")}</strong></div>
        <div className="grid grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl bg-soft p-3"><div className="text-muted font-bold">GST TCS (0.5%)</div><div className="text-xl font-black text-brand">₹{tcsGst}</div></div>
          <div className="rounded-xl bg-soft p-3"><div className="text-muted font-bold">194-O TDS (0.1%)</div><div className="text-xl font-black text-brand">₹{tds194O}</div></div>
          <div className="rounded-xl bg-cream p-3"><div className="text-accent-dark font-bold">Total Deducted</div><div className="text-xl font-black text-brand">₹{round2(tcsGst + tds194O)}</div></div>
        </div>
      </div>

      <div className="card space-y-4 p-5">
        <h3 className="text-base font-extrabold text-brand">2. Vendor / Warehouse TDS Deductor</h3>
        <div>
          <label className="label">Nature of Payment (IT Act + New Sec 393 Ref)</label>
          <select className="input text-xs" value={vendorSec} onChange={(e) => setVendorSec(e.target.value)}>
            {Object.entries(vendorRates).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </div>
        <div><label className="label">Invoice Taxable Amount (₹)</label><input type="number" className="input" value={vendorAmount} onChange={(e) => setVendorAmount(Number(e.target.value))} /></div>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-cream p-3"><div className="text-accent-dark font-bold">TDS to Deduct ({vRate}%)</div><div className="text-xl font-black text-brand">₹{vendorTds}</div></div>
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-900"><div className="font-bold">Net Paid to Vendor</div><div className="text-xl font-black">₹{round2(vendorAmount - vendorTds)}</div></div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 60. JOB WORK CHALLAN MAKER (GST Rule 55 + Sec 143)
 * ========================================================================= */
export const JobWorkChallanMakerTool: React.FC = () => {
  const [principal, setPrincipal] = useState("SellerKing Apparel Pvt Ltd (07ABCDE1234F1Z2)");
  const [jobWorker, setJobWorker] = useState("Shree Stiching Unit, Okhla Phase I (07XYZPQ4512R1Z8)");
  const [itemDesc, setItemDesc] = useState("Unstitched Printed Cotton Fabric Rolls — 450 Metres");
  const [value, setValue] = useState(54000);
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));

  const due = new Date(issueDate);
  due.setFullYear(due.getFullYear() + 1);
  const dueStr = due.toISOString().slice(0, 10);

  const exportChallan = () => {
    downloadWordHtml(
      `<h2>GST RULE 55 DELIVERY CHALLAN (JOB WORK — SEC 143)</h2>
       <p><em>Triplicate copies: Original for Consignee, Duplicate for Transporter, Triplicate for Consignor</em></p>
       <p><strong>Principal (Consignor):</strong> ${escapeHtml(principal)}</p>
       <p><strong>Job Worker (Consignee):</strong> ${escapeHtml(jobWorker)}</p>
       <p><strong>Date of Dispatch:</strong> ${escapeHtml(issueDate)} | <strong>Sec 143 Statutory 1-Year Return Deadline:</strong> ${escapeHtml(dueStr)}</p>
       <p><strong>Goods Description:</strong> ${escapeHtml(itemDesc)} | <strong>Taxable Value:</strong> ₹${value.toLocaleString("en-IN")} (Not for Sale — For Job Work Processing)</p>`,
      `job-work-challan-${issueDate}.doc`,
      "GST Rule 55 Job Work Challan",
    );
    trackToolCount("job-work-challan-maker");
  };

  const exportChallanPdf = async () => {
    const doc = await PDFDocument.create();
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const reg = await doc.embedFont(StandardFonts.Helvetica);
    ["ORIGINAL FOR CONSIGNEE", "DUPLICATE FOR TRANSPORTER", "TRIPLICATE FOR CONSIGNOR"].forEach((copyLabel) => {
      const p = doc.addPage([595, 842]);
      p.drawText(`GST RULE 55 DELIVERY CHALLAN (${copyLabel})`, { x: 40, y: 785, size: 13, font: bold });
      p.drawText(toWinAnsiSafe(`Principal (Consignor): ${principal}`), { x: 40, y: 745, size: 10, font: reg });
      p.drawText(toWinAnsiSafe(`Job Worker (Consignee): ${jobWorker}`), { x: 40, y: 725, size: 10, font: reg });
      p.drawText(toWinAnsiSafe(`Dispatch Date: ${issueDate}   |   Sec 143 1-Year Return Deadline: ${dueStr}`), { x: 40, y: 700, size: 10, font: bold });
      p.drawText(toWinAnsiSafe(`Goods: ${itemDesc}`), { x: 40, y: 670, size: 10, font: reg });
      p.drawText(`Taxable Value: Rs. ${value.toLocaleString("en-IN")} (Not for Sale - Job Work Processing)`, { x: 40, y: 650, size: 10, font: bold });
    });
    downloadPdfBytes(await doc.save(), `job-work-challan-3copy-${issueDate}.pdf`);
    trackToolCount("job-work-challan-maker");
  };

  return (
    <div className="card space-y-4 p-5">
      <div className="grid gap-3 md:grid-cols-2">
        <div><label className="label">Principal Business &amp; GSTIN</label><input className="input" value={principal} onChange={(e) => setPrincipal(e.target.value)} /></div>
        <div><label className="label">Job Worker Business &amp; GSTIN</label><input className="input" value={jobWorker} onChange={(e) => setJobWorker(e.target.value)} /></div>
        <div><label className="label">Dispatch Date</label><input type="date" className="input" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} /></div>
        <div><label className="label">Taxable Value (₹)</label><input type="number" className="input" value={value} onChange={(e) => setValue(Number(e.target.value))} /></div>
      </div>
      <div><label className="label">Inputs / Capital Goods Sent for Processing</label><input className="input" value={itemDesc} onChange={(e) => setItemDesc(e.target.value)} /></div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-soft p-4 text-xs">
        <span><strong>Section 143 Input Return Deadline (1 Year):</strong> <span className="font-mono font-bold text-accent-dark">{dueStr}</span> (Must also be reported in quarterly ITC-04)</span>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportChallanPdf} className="btn btn-accent text-xs"><Download className="h-4 w-4" /> 3-Copy PDF</button>
          <button type="button" onClick={() => exportSheetsToXlsx({ Challan: [["Principal", "Job Worker", "Issue Date", "Sec 143 Return Due", "Item", "Value ₹"], [principal, jobWorker, issueDate, dueStr, itemDesc, value]] }, "job-work-challan.xlsx")} className="btn btn-primary text-xs"><Download className="h-4 w-4" /> Excel</button>
          <button type="button" onClick={exportChallan} className="btn btn-ghost text-xs"><Download className="h-4 w-4" /> Word (.doc)</button>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 61. GSTR-1 VS GSTR-3B MISMATCH CHECKER
 * ========================================================================= */
export const Gstr1Vs3bMismatchTool: React.FC = () => {
  const [g1, setG1] = useState({ igst: 42000, cgst: 18500, sgst: 18500 });
  const [g3b, setG3b] = useState({ igst: 39500, cgst: 18500, sgst: 18500 });
  const [delayDays, setDelayDays] = useState(30);

  const diffIgst = round2(g1.igst - g3b.igst);
  const diffCgst = round2(g1.cgst - g3b.cgst);
  const diffSgst = round2(g1.sgst - g3b.sgst);
  const totalShort = round2(Math.max(0, diffIgst) + Math.max(0, diffCgst) + Math.max(0, diffSgst));
  const estInterest18 = round2((totalShort * 0.18 * Math.max(0, delayDays)) / 365);

  const loadCsv = async (target: "g1" | "g3b", file: File | null) => {
    if (!file) return;
    const s = await readSpreadsheetFile(file);
    const grid = s.sheets[s.sheetNames[0]] || [];
    const hdr = (grid[0] || []).map((c) => c.toLowerCase());
    const iCol = hdr.findIndex((h) => h.includes("igst"));
    const cCol = hdr.findIndex((h) => h.includes("cgst"));
    const sCol = hdr.findIndex((h) => h.includes("sgst"));
    let igst = 0;
    let cgst = 0;
    let sgst = 0;
    if (iCol >= 0 || cCol >= 0 || sCol >= 0) {
      for (const r of grid.slice(1)) {
        igst += iCol >= 0 ? parseFloat(String(r[iCol] || "0").replace(/[^0-9.-]/g, "")) || 0 : 0;
        cgst += cCol >= 0 ? parseFloat(String(r[cCol] || "0").replace(/[^0-9.-]/g, "")) || 0 : 0;
        sgst += sCol >= 0 ? parseFloat(String(r[sCol] || "0").replace(/[^0-9.-]/g, "")) || 0 : 0;
      }
      const next = { igst: round2(igst), cgst: round2(cgst), sgst: round2(sgst) };
      target === "g1" ? setG1(next) : setG3b(next);
    }
    trackToolCount("gstr1-vs-gstr3b-mismatch-checker");
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-5 md:grid-cols-2">
        <div className="card space-y-3 p-5">
          <div className="flex items-center justify-between"><h3 className="font-extrabold text-brand">GSTR-1 Tax Liability (₹)</h3><input type="file" accept=".csv,.xlsx" className="text-[11px] w-40" onChange={(e) => loadCsv("g1", e.target.files?.[0] || null)} /></div>
          <div className="grid grid-cols-3 gap-2">
            <div><label className="label">IGST ₹</label><input type="number" className="input" value={g1.igst} onChange={(e) => setG1({ ...g1, igst: Number(e.target.value) })} /></div>
            <div><label className="label">CGST ₹</label><input type="number" className="input" value={g1.cgst} onChange={(e) => setG1({ ...g1, cgst: Number(e.target.value) })} /></div>
            <div><label className="label">SGST ₹</label><input type="number" className="input" value={g1.sgst} onChange={(e) => setG1({ ...g1, sgst: Number(e.target.value) })} /></div>
          </div>
        </div>
        <div className="card space-y-3 p-5">
          <div className="flex items-center justify-between"><h3 className="font-extrabold text-brand">GSTR-3B Tax Paid (₹)</h3><input type="file" accept=".csv,.xlsx" className="text-[11px] w-40" onChange={(e) => loadCsv("g3b", e.target.files?.[0] || null)} /></div>
          <div className="grid grid-cols-3 gap-2">
            <div><label className="label">IGST ₹</label><input type="number" className="input" value={g3b.igst} onChange={(e) => setG3b({ ...g3b, igst: Number(e.target.value) })} /></div>
            <div><label className="label">CGST ₹</label><input type="number" className="input" value={g3b.cgst} onChange={(e) => setG3b({ ...g3b, cgst: Number(e.target.value) })} /></div>
            <div><label className="label">SGST ₹</label><input type="number" className="input" value={g3b.sgst} onChange={(e) => setG3b({ ...g3b, sgst: Number(e.target.value) })} /></div>
          </div>
        </div>
      </div>

      <div className={`card p-5 text-sm ${totalShort > 0 ? "border-rose-300 bg-rose-50 text-rose-900" : "border-emerald-300 bg-emerald-50 text-emerald-900"}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-black text-base">
            {totalShort > 0 ? `DRC-01B Mismatch Risk Detected! Short-Paid Tax: ₹${totalShort.toLocaleString("en-IN")}` : "Exact Match (Zero DRC-01B Short-Payment Gap)"}
          </div>
          {totalShort > 0 && (
            <button
              type="button"
              onClick={() =>
                downloadWordHtml(
                  `<h2>Reply to FORM GST DRC-01B Intimation (Rule 88C)</h2><p><strong>Total Difference (GSTR-1 vs 3B):</strong> Rs. ${totalShort.toLocaleString("en-IN")} (IGST: Rs.${diffIgst}, CGST: Rs.${diffCgst}, SGST: Rs.${diffSgst})</p><p><strong>Estimated Sec 50 Interest (${delayDays} days @ 18% p.a.):</strong> Rs.${estInterest18}</p><p>Respected Proper Officer,<br/>We have reconciled our outward tax difference arising from timing/credit-note adjustment and are discharging differential liability/furnishing Part-B explanation herewith.</p>`,
                  "drc-01b-reply-draft.doc",
                  "DRC-01B Part-B Reply Draft",
                )
              }
              className="btn btn-primary text-xs"
            >
              <Download className="h-3.5 w-3.5" /> Export DRC-01B Reply Draft (.doc)
            </button>
          )}
        </div>
        <div className="mt-2 grid gap-2 text-xs sm:grid-cols-4">
          <div>IGST Variance (1−3B): <strong>₹{diffIgst}</strong></div>
          <div>CGST Variance (1−3B): <strong>₹{diffCgst}</strong></div>
          <div>SGST Variance (1−3B): <strong>₹{diffSgst}</strong></div>
          <div>Sec 50 Interest ({delayDays}d @18%): <strong>₹{estInterest18}</strong></div>
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs">
          <label className="font-bold">Delay Days for Interest Estimate:</label>
          <input type="number" min={0} max={730} className="input w-24 py-1 text-xs" value={delayDays} onChange={(e) => setDelayDays(Number(e.target.value))} />
        </div>
      </div>
    </div>
  );
};
