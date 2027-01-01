import React, { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { calcLoanEmi, round2 } from "../engines/calculators";
import { exportSheetsToXlsx, downloadTextFile, readSpreadsheetFile, toCsvString } from "../engines/csvXlsx";
import { analyzeBankStatementRows, detectDuplicates, parseFlexibleDateMs } from "../engines/reconcile";
import { extractPdfPages } from "../engines/pdfEngine";
import { trackToolCount } from "../components/ToolShell";
import { isStaticOnlyHost } from "../services/runtime";

function parseBankPdfTextToRows(pages: Awaited<ReturnType<typeof extractPdfPages>>): string[][] {
  const out: string[][] = [["Date", "Narration", "Debit", "Credit"]];
  const dateLineRe = /^(\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{1,2}[-\s][A-Za-z]{3}[-\s]\d{2,4})\s+(.+)$/;
  const amtRe = /(\d[\d,]*\.\d{2})\b/g;
  for (const p of pages) {
    for (const ln of p.lines) {
      const m = ln.text.trim().match(dateLineRe);
      if (!m) continue;
      const dateStr = m[1];
      const rest = m[2];
      const amts = [...rest.matchAll(amtRe)].map((x) => x[1].replace(/,/g, ""));
      if (!amts.length) continue;
      const narr = rest.replace(amtRe, "").replace(/\s+/g, " ").trim() || "Bank Entry";

      // If both Debit and Credit columns print explicitly (e.g. "0.00 15400.00 84210.50")
      if (amts.length >= 3) {
        const drVal = parseFloat(amts[amts.length - 3]) || 0;
        const crVal = parseFloat(amts[amts.length - 2]) || 0;
        if (drVal > 0 || crVal > 0) {
          out.push([dateStr, narr, drVal > 0 ? String(drVal) : "0", crVal > 0 ? String(crVal) : "0"]);
          continue;
        }
      }

      // Standard [Txn Amount, Running Balance] or single amount line
      const val = amts.length >= 2 ? amts[amts.length - 2] : amts[0];
      const isCredit =
        /\bcr\b|credit|deposit|neft|imps|rtgs|settlement|payout|amazon|flipkart|meesho|razorpay/i.test(rest) &&
        !/\bdr\b|debit|withdrawal|charge|fee/i.test(rest);
      out.push([dateStr, narr, isCredit ? "0" : val, isCredit ? val : "0"]);
    }
  }
  return out;
}

/* =========================================================================
 * 53. IFSC CODE & BANK BRANCH FINDER
 * ========================================================================= */
export const IfscCodeFinderTool: React.FC = () => {
  const [ifsc, setIfsc] = useState("");
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<Record<string, string | boolean> | null>(null);
  const [err, setErr] = useState("");

  const lookup = async (codeOverride?: string) => {
    const code = (codeOverride ?? ifsc).trim().toUpperCase();
    setIfsc(code);
    setBusy(true);
    setErr("");
    try {
      let json: Record<string, unknown> | null = null;
      let resOk = false;
      let status404 = false;
      if (!isStaticOnlyHost()) {
        const res = await fetch(`/api/ifsc/${encodeURIComponent(code)}`);
        resOk = res.ok;
        status404 = res.status === 404;
        const text = await res.text();
        try { json = JSON.parse(text); } catch { json = null; }
      }
      if (resOk && json && !json.fallbackBrowser && json.ok !== false) {
        setData((json.data as Record<string, string | boolean>) || (json as Record<string, string | boolean>));
      } else if (json && !json.fallbackBrowser && status404) {
        setErr(String(json.error || "IFSC not found"));
      } else {
        // Direct CORS fallback (supports InfinityFree free tier & static GitHub Pages)
        const direct = await fetch(`https://ifsc.razorpay.com/${encodeURIComponent(code)}`);
        if (!direct.ok) {
          setErr(String(json?.error || `IFSC ${code} not found`));
        } else {
          setData(await direct.json());
        }
      }
      trackToolCount("ifsc-code-finder");
    } catch {
      setErr("Network error while looking up IFSC.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card space-y-4 p-5">
      <div className="flex flex-wrap gap-2">
        <input className="input max-w-xs font-mono uppercase" maxLength={11} value={ifsc} onChange={(e) => setIfsc(e.target.value)} placeholder="11-char IFSC (e.g. HDFC0000001)" />
        <button type="button" onClick={() => lookup()} disabled={busy} className="btn btn-accent">
          <Search className="h-4 w-4" /> {busy ? "Looking up..." : "Verify IFSC Branch"}
        </button>
      </div>

      {err && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{err}</p>}

      {data && (
        <div className="grid gap-3 rounded-2xl border border-line bg-soft/50 p-4 text-xs sm:grid-cols-2">
          <div><div className="text-muted font-bold">Bank Name</div><div className="text-base font-black text-brand">{String(data.BANK || "")}</div></div>
          <div><div className="text-muted font-bold">Branch &amp; MICR</div><div className="font-bold text-slate-900">{String(data.BRANCH || "")} (MICR: {String(data.MICR || "N/A")})</div></div>
          <div className="sm:col-span-2"><div className="text-muted font-bold">Address</div><div>{String(data.ADDRESS || "")}, {String(data.CITY || "")}, {String(data.STATE || "")}</div></div>
          <div className="sm:col-span-2 flex flex-wrap gap-2">
            {(["NEFT", "RTGS", "IMPS", "UPI"] as const).map((rail) => (
              <span key={rail} className={`chip ${data[rail] ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-500"}`}>
                {rail}: {data[rail] ? "Supported" : "No"}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* =========================================================================
 * 54. CURRENT ACCOUNT MINIMUM BALANCE CALCULATOR
 * ========================================================================= */
export const MinimumBalanceCalculatorTool: React.FC = () => {
  const [requiredMab, setRequiredMab] = useState(25000);
  const [daysInMonth, setDaysInMonth] = useState(30);
  const [daysPassed, setDaysPassed] = useState(18);
  const [avgSoFar, setAvgSoFar] = useState(16500);
  const [shortfallPenalty, setShortfallPenalty] = useState(750);
  const [dailyNote, setDailyNote] = useState("");

  const importDailyCsv = async (file: File | null) => {
    if (!file) return;
    const s = await readSpreadsheetFile(file);
    const grid = s.sheets[s.sheetNames[0]] || [];
    const hdr = (grid[0] || []).map((c) => c.toLowerCase());
    const balCol = hdr.findIndex((h) => h.includes("balance") || h.includes("closing"));
    const targetCol = balCol >= 0 ? balCol : grid[0]?.length - 1 || 0;
    const vals = grid
      .slice(1)
      .map((r) => parseFloat(String(r[targetCol] || "").replace(/[^0-9.-]/g, "")))
      .filter((n) => Number.isFinite(n));
    if (vals.length) {
      const avg = round2(vals.reduce((sum, v) => sum + v, 0) / vals.length);
      setDaysPassed(Math.min(daysInMonth, vals.length));
      setAvgSoFar(avg);
      setDailyNote(`Computed average ₹${avg.toLocaleString("en-IN")} from ${vals.length} closing balance rows.`);
      trackToolCount("current-account-minimum-balance-calculator");
    }
  };

  const daysLeft = Math.max(1, daysInMonth - daysPassed);
  const totalNeededSum = requiredMab * daysInMonth;
  const currentSum = avgSoFar * daysPassed;
  const dailyTargetRemaining = Math.max(0, round2((totalNeededSum - currentSum) / daysLeft));
  const penaltyWithGst = round2(shortfallPenalty * 1.18);

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <div>
          <label className="label">Optional: Upload Statement CSV/XLSX (Auto-Reads Closing Balances)</label>
          <input type="file" accept=".csv,.xlsx,.xls" className="input text-xs" onChange={(e) => importDailyCsv(e.target.files?.[0] || null)} />
          {dailyNote && <p className="mt-1 text-xs font-semibold text-emerald-700">{dailyNote}</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Bank Required MAB/QAB (₹)</label><input type="number" className="input" value={requiredMab} onChange={(e) => setRequiredMab(Number(e.target.value))} /></div>
          <div><label className="label">Cycle Days (30/31/90)</label><input type="number" className="input" value={daysInMonth} onChange={(e) => setDaysInMonth(Number(e.target.value))} /></div>
          <div><label className="label">Days Elapsed</label><input type="number" className="input" value={daysPassed} onChange={(e) => setDaysPassed(Number(e.target.value))} /></div>
          <div><label className="label">Avg Balance So Far (₹)</label><input type="number" className="input" value={avgSoFar} onChange={(e) => setAvgSoFar(Number(e.target.value))} /></div>
        </div>
        <div><label className="label">Bank Non-Maintenance Charge Slab (₹ ex-GST)</label><input type="number" className="input" value={shortfallPenalty} onChange={(e) => setShortfallPenalty(Number(e.target.value))} /></div>
      </div>

      <div className="card grid gap-4 p-5 sm:grid-cols-2 lg:col-span-7">
        <div className="rounded-2xl bg-brand p-5 text-white">
          <div className="text-xs font-bold text-slate-300 uppercase">Hold This Daily Closing Balance ({daysLeft} days left)</div>
          <div className="mt-1 text-4xl font-black text-accent">₹{dailyTargetRemaining.toLocaleString("en-IN")}</div>
          <div className="mt-1 text-xs text-slate-300">Required sum of closing balances: ₹{totalNeededSum.toLocaleString("en-IN")}</div>
        </div>
        <div className="rounded-2xl bg-rose-50 p-5 text-rose-900">
          <div className="text-xs font-bold uppercase">Penalty Risk If Missed (incl. 18% GST)</div>
          <div className="mt-1 text-3xl font-black">₹{penaltyWithGst}</div>
          <div className="mt-1 text-xs">Keep buffer above target to avoid auto-debit fee.</div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 55. BUSINESS LOAN EMI CALCULATOR
 * ========================================================================= */
export const BusinessLoanEmiTool: React.FC = () => {
  const [principal, setPrincipal] = useState(500000);
  const [rate, setRate] = useState(14);
  const [months, setMonths] = useState(24);
  const [kind, setKind] = useState<"reducing" | "flat">("reducing");
  const [procFeePct, setProcFeePct] = useState(2);
  const [procFeeGst, setProcFeeGst] = useState(true);

  const res = useMemo(() => calcLoanEmi(principal, rate, months, kind, procFeePct, procFeeGst ? 18 : 0), [principal, rate, months, kind, procFeePct, procFeeGst]);

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Loan Amount (₹)</label><input type="number" className="input" value={principal} onChange={(e) => setPrincipal(Number(e.target.value))} /></div>
          <div><label className="label">Tenure (Months)</label><input type="number" className="input" value={months} onChange={(e) => setMonths(Number(e.target.value))} /></div>
          <div><label className="label">Quoted Annual Rate %</label><input type="number" step="0.5" className="input" value={rate} onChange={(e) => setRate(Number(e.target.value))} /></div>
          <div><label className="label">Processing Fee %</label><input type="number" step="0.25" className="input" value={procFeePct} onChange={(e) => setProcFeePct(Number(e.target.value))} /></div>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
          <input type="checkbox" checked={procFeeGst} onChange={(e) => setProcFeeGst(e.target.checked)} />
          Add 18% GST on bank processing fee (₹{res.procFee.toLocaleString("en-IN")} total fee)
        </label>
        <div>
          <label className="label">Interest Method</label>
          <select className="input" value={kind} onChange={(e) => setKind(e.target.value as "reducing" | "flat")}>
            <option value="reducing">Reducing Balance (Standard Bank/OD)</option>
            <option value="flat">Flat Interest Rate (NBFC / Equipment Trap Check)</option>
          </select>
        </div>
        <button
          type="button"
          onClick={() => {
            exportSheetsToXlsx(
              { EMI_Schedule: [["Month", "Opening ₹", "EMI ₹", "Principal ₹", "Interest ₹", "Closing ₹"], ...res.schedule.map((s) => [s.month, s.opening, s.emi, s.principal, s.interest, s.closing])] },
              "loan-amortization-schedule.xlsx",
            );
            trackToolCount("business-loan-emi-calculator");
          }}
          className="btn btn-accent w-full text-xs"
        >
          <Download className="h-4 w-4" /> Download Full Schedule (.xlsx)
        </button>
      </div>

      <div className="card space-y-4 p-5 lg:col-span-7">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-brand p-4 text-white"><div className="text-xs text-slate-300 font-bold">Monthly EMI</div><div className="text-2xl font-black text-accent">₹{res.emi.toLocaleString("en-IN")}</div><div className="mt-1 text-[10px] text-slate-300">In-Hand: ₹{res.netDisbursed.toLocaleString("en-IN")}</div></div>
          <div className="rounded-xl bg-cream p-4"><div className="text-xs text-accent-dark font-bold">True APR (w/ Fee)</div><div className="text-2xl font-black text-brand">{res.effectiveApr}%</div>{kind === "flat" && <div className="mt-1 text-[10px] font-bold text-rose-700">Eq. {res.equivalentReducingRate}% reducing</div>}</div>
          <div className="rounded-xl bg-soft p-4"><div className="text-xs text-muted font-bold">Interest + Fee</div><div className="text-xl font-black text-brand">₹{round2(res.totalInterest + res.procFee).toLocaleString("en-IN")}</div></div>
          <div className="rounded-xl bg-soft p-4"><div className="text-xs text-muted font-bold">You Pay in All</div><div className="text-xl font-black text-brand">₹{res.totalPayable.toLocaleString("en-IN")}</div></div>
        </div>
        <div className="max-h-56 overflow-y-auto rounded-xl border border-line">
          <table className="w-full text-left text-xs">
            <thead className="bg-soft font-bold"><tr><th className="p-2">Mo</th><th className="p-2">EMI</th><th className="p-2">Principal</th><th className="p-2">Interest</th><th className="p-2">Closing Bal</th></tr></thead>
            <tbody className="divide-y divide-line">
              {res.schedule.slice(0, 12).map((s) => (
                <tr key={s.month}><td className="p-2">{s.month}</td><td className="p-2">₹{s.emi}</td><td className="p-2">₹{s.principal}</td><td className="p-2">₹{s.interest}</td><td className="p-2">₹{s.closing}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 56. BANK STATEMENT ANALYSER
 * ========================================================================= */
export const BankStatementAnalyserTool: React.FC = () => {
  const [rows, setRows] = useState<string[][]>([]);
  const [pdfPassword, setPdfPassword] = useState("");
  const [errMsg, setErrMsg] = useState("");
  const analysis = useMemo(() => analyzeBankStatementRows(rows), [rows]);

  const handleUpload = async (f: File) => {
    setErrMsg("");
    try {
      if (f.name.toLowerCase().endsWith(".pdf")) {
        const pages = await extractPdfPages(new Uint8Array(await f.arrayBuffer()), pdfPassword || undefined);
        const parsed = parseBankPdfTextToRows(pages);
        if (parsed.length < 2) {
          setErrMsg("No date-stamped statement lines found in PDF. Try uploading CSV/XLSX from netbanking.");
        }
        setRows(parsed);
      } else {
        const s = await readSpreadsheetFile(f);
        setRows(s.sheets[s.sheetNames[0]] || []);
      }
      trackToolCount("bank-statement-analyser");
    } catch {
      setErrMsg("Unable to read statement. If this PDF is password-protected, enter the password first.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="file"
              accept=".csv,.xlsx,.xls,.pdf"
              className="input max-w-xs text-xs"
              onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
            />
            <input
              type="password"
              className="input w-48 text-xs"
              placeholder="PDF Password (optional)"
              value={pdfPassword}
              onChange={(e) => setPdfPassword(e.target.value)}
            />
          </div>

          {analysis && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  exportSheetsToXlsx(
                    {
                      Categories: [["Category", "Inflow ₹", "Outflow ₹"], ...analysis.categories.map((c) => [c.category, c.inflow, c.outflow])],
                      Transactions: [["Date", "Narration", "Category", "Debit ₹", "Credit ₹"], ...analysis.txns.map((t) => [t.date, t.desc, t.category, t.debit, t.credit])],
                    },
                    "bank-cashflow-audit.xlsx",
                  )
                }
                className="btn btn-primary text-xs"
              >
                <Download className="h-4 w-4" /> Export Cashflow .xlsx
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    toCsvString([
                      ["Date", "VoucherType", "Particulars", "Ledger", "Debit", "Credit"],
                      ...analysis.txns.map((t) => [t.date, t.debit > 0 ? "Payment" : "Receipt", t.desc, t.category, t.debit, t.credit]),
                    ]),
                    "tally-bank-import.csv",
                  )
                }
                className="btn btn-ghost text-xs"
              >
                <Download className="h-4 w-4" /> Tally CSV
              </button>
            </div>
          )}
        </div>

        {errMsg && <p className="rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-800">{errMsg}</p>}
        {!analysis && (
          <p className="text-xs text-muted">
            Upload an HDFC, ICICI, SBI, or Axis bank statement (.csv / .xlsx / password-protected .pdf) above to categorize payouts, taxes, courier &amp; supplier cashflows.
          </p>
        )}

        {analysis && (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-emerald-50 p-3.5 text-emerald-900"><div className="text-xs font-bold">Total Inflows</div><div className="text-2xl font-black">₹{analysis.totalInflow.toLocaleString("en-IN")}</div></div>
              <div className="rounded-xl bg-rose-50 p-3.5 text-rose-900"><div className="text-xs font-bold">Total Outflows</div><div className="text-2xl font-black">₹{analysis.totalOutflow.toLocaleString("en-IN")}</div></div>
              <div className="rounded-xl bg-soft p-3.5"><div className="text-xs font-bold text-muted">Net Cash Movement</div><div className="text-2xl font-black text-brand">₹{round2(analysis.totalInflow - analysis.totalOutflow).toLocaleString("en-IN")}</div></div>
            </div>
            <div className="grid gap-2 sm:grid-cols-3 text-xs">
              {analysis.categories.map((c) => (
                <div key={c.category} className="rounded-xl border border-line p-3">
                  <div className="font-bold text-brand">{c.category}</div>
                  <div className="mt-1 flex justify-between text-muted"><span>In: ₹{c.inflow}</span><span>Out: ₹{c.outflow}</span></div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
 * 58. BANK STATEMENT MERGER
 * ========================================================================= */
export const BankStatementMergerTool: React.FC = () => {
  const [merged, setMerged] = useState<Array<{ date: string; desc: string; debit: number; credit: number }>>([]);
  const [pdfPassword, setPdfPassword] = useState("");
  const [errMsg, setErrMsg] = useState("");

  const handleFiles = async (list: FileList | null) => {
    if (!list) return;
    setErrMsg("");
    const all: typeof merged = [];
    const seen = new Set<string>();
    try {
      for (const f of Array.from(list)) {
        let rawRows: string[][];
        if (f.name.toLowerCase().endsWith(".pdf")) {
          rawRows = parseBankPdfTextToRows(await extractPdfPages(new Uint8Array(await f.arrayBuffer()), pdfPassword || undefined));
        } else {
          const s = await readSpreadsheetFile(f);
          rawRows = s.sheets[s.sheetNames[0]] || [];
        }
        const parsed = analyzeBankStatementRows(rawRows);
        parsed?.txns.forEach((t) => {
          const key = `${t.date}|${t.desc.slice(0, 20)}|${t.debit}|${t.credit}`;
          if (!seen.has(key)) {
            seen.add(key);
            all.push({ date: t.date, desc: t.desc, debit: t.debit, credit: t.credit });
          }
        });
      }
      all.sort((a, b) => {
        const ta = parseFlexibleDateMs(a.date);
        const tb = parseFlexibleDateMs(b.date);
        if (ta !== null && tb !== null) return ta - tb;
        return a.date.localeCompare(b.date);
      });
      setMerged(all);
      trackToolCount("bank-statement-merger");
    } catch {
      setErrMsg("Could not merge all files — check if any PDF requires its password.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input type="file" multiple accept=".csv,.xlsx,.xls,.pdf" className="input max-w-xs text-xs" onChange={(e) => handleFiles(e.target.files)} />
            <input
              type="password"
              className="input w-48 text-xs"
              placeholder="PDF Password (optional)"
              value={pdfPassword}
              onChange={(e) => setPdfPassword(e.target.value)}
            />
          </div>
          {merged.length > 0 && (
            <button
              type="button"
              onClick={() =>
                exportSheetsToXlsx(
                  { MergedStatement: [["Date", "Narration", "Debit ₹", "Credit ₹"], ...merged.map((m) => [m.date, m.desc, m.debit, m.credit])] },
                  "merged-bank-statement.xlsx",
                )
              }
              className="btn btn-accent text-xs"
            >
              <Download className="h-4 w-4" /> Export Merged .xlsx ({merged.length} rows)
            </button>
          )}
        </div>
        {errMsg && <p className="rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-800">{errMsg}</p>}
        {merged.length > 0 && (
          <div className="max-h-72 overflow-auto rounded-xl border border-line text-xs">
            <table className="w-full text-left">
              <thead className="bg-soft font-bold"><tr><th className="p-2">Date</th><th className="p-2">Narration</th><th className="p-2">Debit</th><th className="p-2">Credit</th></tr></thead>
              <tbody className="divide-y divide-line">
                {merged.map((m, i) => <tr key={i}><td className="p-2">{m.date}</td><td className="p-2">{m.desc}</td><td className="p-2 text-rose-700">{m.debit || "-"}</td><td className="p-2 text-emerald-700">{m.credit || "-"}</td></tr>)}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
 * 59. DUPLICATE PAYMENT DETECTOR
 * ========================================================================= */
export const DuplicatePaymentDetectorTool: React.FC = () => {
  const [rows, setRows] = useState<string[][]>([]);
  const [windowDays, setWindowDays] = useState(7);
  const [minAmount, setMinAmount] = useState(500);

  const flagged = useMemo(() => detectDuplicates(rows, windowDays, minAmount), [rows, windowDays, minAmount]);

  return (
    <div className="space-y-4">
      <div className="card space-y-4 p-5">
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className="label">Upload Ledger CSV/XLSX</label>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              className="input text-xs"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const s = await readSpreadsheetFile(f);
                setRows(s.sheets[s.sheetNames[0]] || []);
                trackToolCount("duplicate-payment-detector");
              }}
            />
          </div>
          <div><label className="label">Match Window (0–31 days)</label><input type="number" min={0} max={31} className="input" value={windowDays} onChange={(e) => setWindowDays(Number(e.target.value))} /></div>
          <div><label className="label">Min Debit Amount (₹)</label><input type="number" className="input" value={minAmount} onChange={(e) => setMinAmount(Number(e.target.value))} /></div>
        </div>

        <div className="space-y-2 text-xs">
          {rows.length === 0 ? (
            <div className="rounded-xl bg-soft p-4 text-muted">Upload a bank statement CSV/XLSX above to scan for duplicate vendor payouts.</div>
          ) : flagged.length === 0 ? (
            <div className="rounded-xl bg-emerald-50 p-4 font-bold text-emerald-800">No duplicate vendor payments detected in this window.</div>
          ) : (
            flagged.map((f, i) => (
              <div key={i} className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-rose-900">
                <div className="font-black">Possible Double Payment: ₹{f.a.debit.toLocaleString("en-IN")} ({f.gapDays} day gap)</div>
                <div>#1: {f.a.date} — {f.a.desc}</div>
                <div>#2: {f.b.date} — {f.b.desc}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
