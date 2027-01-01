import React, { useState } from "react";
import { Copy, ShieldCheck, ShieldAlert, AlertTriangle, Sparkles } from "lucide-react";
import { OFFICIAL_EMAIL_DOMAINS } from "../data/complianceData";
import { checkFakeEmail } from "../engines/compliance";
import { trackToolCount } from "../components/ToolShell";
import { isStaticOnlyHost } from "../services/runtime";

/* =========================================================================
 * 27. AI TICKET WRITER
 * ========================================================================= */
export const TicketWriterTool: React.FC = () => {
  const qs = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const qMkt = qs?.get("marketplace");
  const qCat = qs?.get("category");
  const [marketplace, setMarketplace] = useState<"Amazon" | "Flipkart" | "Meesho">(
    qMkt === "Amazon" || qMkt === "Flipkart" || qMkt === "Meesho" ? qMkt : "Meesho",
  );
  const [category, setCategory] = useState<"return" | "payment" | "order" | "listing" | "account" | "other">(
    qCat === "return" || qCat === "payment" || qCat === "order" || qCat === "listing" || qCat === "account" || qCat === "other" ? qCat : "return",
  );
  const [orderId, setOrderId] = useState(qs?.get("orderId") || "ORD-99201441");
  const [details, setDetails] = useState(
    qs?.get("issue") || "Customer returned empty polybag instead of Cotton Kurti. Unpacking video with AWB seal intact recorded.",
  );
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ subject: string; portal?: { where: string; path: string }; description: string; checklist?: string[]; priorityNote?: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const generateTicket = async () => {
    setBusy(true);
    try {
      let data: typeof result = null;
      if (!isStaticOnlyHost()) {
        const res = await fetch("/api/ai/ticket", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ marketplace: marketplace.toLowerCase(), category, issue: details, orderId }),
        });
        const text = await res.text();
        data = (() => { try { return res.ok ? JSON.parse(text) : null; } catch { return null; } })();
      }
      if (!data?.subject) throw new Error("Fallback local ticket");
      setResult(data);
      trackToolCount("ticket-writer");
    } catch {
      const slaNote =
        marketplace === "Amazon"
          ? "SLA Rule: Submit SAFE-T claim within 7–15 days with <=20 MB unboxing video + outer AWB label photos."
          : marketplace === "Flipkart"
            ? "SLA Rule: Submit Flipkart SPF claim within 14 days of return/RTO delivery with shipping label proof."
            : "SLA Rule: Submit Meesho Claim within 7 days with continuous unpacking video (<=25 MB) & 8-side photos. Reopen within 48h if auto-closed.";
      setResult({
        subject: `[Urgent Claim] ${marketplace} Claim — Order ${orderId}`,
        portal: { where: `${marketplace} Seller Support`, path: "Claims > Raise Support Ticket" },
        description: `Dear ${marketplace} Seller Support Team,\n\nI am raising a claim for Order ID: ${orderId}.\n\nDetails: ${details}\n\nPlease verify the attached evidence and process reimbursement at the earliest.`,
        checklist: [
          "Continuous IST-timestamped unpacking video showing AWB barcode before opening seal",
          "Clear outer polybag, reverse AWB label & damaged/wrong item photos",
        ],
        priorityNote: slaNote,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Marketplace</label>
            <select className="input" value={marketplace} onChange={(e) => setMarketplace(e.target.value as typeof marketplace)}>
              <option value="Meesho">Meesho</option>
              <option value="Flipkart">Flipkart</option>
              <option value="Amazon">Amazon.in</option>
            </select>
          </div>
          <div>
            <label className="label">Issue Category</label>
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>
              <option value="return">Wrong / Damaged Return Claim</option>
              <option value="payment">Settlement / Weight Deduction</option>
              <option value="order">Missed Pickup / Dispatch</option>
              <option value="listing">Suppressed Listing Appeal</option>
              <option value="account">Account / KYC Verification</option>
              <option value="other">General Support</option>
            </select>
          </div>
        </div>
        <div><label className="label">Order ID / AWB / SKU</label><input className="input font-mono" value={orderId} onChange={(e) => setOrderId(e.target.value)} /></div>
        <div><label className="label">Describe Problem (EN / Hindi / Hinglish ok)</label><textarea rows={4} className="input" value={details} onChange={(e) => setDetails(e.target.value)} /></div>
        <button type="button" onClick={generateTicket} disabled={busy} className="btn btn-accent w-full">
          <Sparkles className="h-4 w-4" /> {busy ? "Drafting Formal Ticket..." : "Generate Support Ticket (Free · No Login)"}
        </button>
      </div>

      <div className="card space-y-4 p-5 lg:col-span-7">
        {!result ? (
          <div className="rounded-2xl border border-dashed border-line bg-soft/60 p-8 text-center text-sm text-muted">
            Fill in your order ID and issue on the left and click <strong>Generate Support Ticket</strong>. Works immediately without login!
          </div>
        ) : (
          <>
            <div className="rounded-xl bg-soft p-3 text-xs">
              <div className="font-bold text-slate-500">Exact Portal Click Path ({result.portal?.where || marketplace})</div>
              <div className="mt-0.5 font-extrabold text-brand">{result.portal?.path || "Seller Support > Raise Ticket"}</div>
            </div>
            <div>
              <label className="label">Ticket Subject Line</label>
              <input readOnly className="input font-bold" value={result.subject} />
            </div>
            <div>
              <label className="label">Escalation-Ready Ticket Body</label>
              <textarea rows={8} readOnly className="input text-xs leading-relaxed" value={result.description} />
            </div>
            {result.checklist && result.checklist.length > 0 && (
              <div className="rounded-xl border border-line p-3 text-xs">
                <div className="font-bold text-brand">Proofs to Attach:</div>
                <ul className="mt-1 list-disc pl-4 text-slate-700">{result.checklist.map((c) => <li key={c}>{c}</li>)}</ul>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-amber-800">{result.priorityNote}</span>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(`${result.subject}\n\n${result.description}`);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="btn btn-primary text-xs"
              >
                <Copy className="h-3.5 w-3.5" /> {copied ? "Copied!" : "Copy Full Ticket"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
 * 28. FAKE CUSTOMER EMAIL CHECKER
 * ========================================================================= */
export const FakeEmailCheckerTool: React.FC = () => {
  const [input, setInput] = useState("seller-verify@amaz0n-support.in");
  const verdict = checkFakeEmail(input);

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-4 p-5 lg:col-span-6">
        <label className="label">Paste Suspicious Sender Email or Domain</label>
        <input className="input font-mono" value={input} onChange={(e) => setInput(e.target.value)} placeholder="e.g. support@flipkart-claims.com" />
        <div className="flex flex-wrap gap-2 text-xs">
          {["seller-support@amazon.in", "claims@amaz0n-india.com", "noreply@meesho.com", "kyc-update@gmail.com"].map((ex) => (
            <button key={ex} type="button" onClick={() => setInput(ex)} className="btn btn-ghost py-1 text-xs font-mono">
              Test: {ex}
            </button>
          ))}
        </div>

        <div
          className={`rounded-2xl border p-4 text-sm ${
            verdict.status === "official"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : verdict.status === "fake"
                ? "border-rose-300 bg-rose-50 text-rose-900"
                : "border-amber-300 bg-amber-50 text-amber-900"
          }`}
        >
          <div className="flex items-center gap-2 font-black">
            {verdict.status === "official" ? (
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
            ) : verdict.status === "fake" ? (
              <ShieldAlert className="h-5 w-5 text-rose-600" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-amber-600" />
            )}
            <span className="uppercase">{verdict.status}</span>
          </div>
          <p className="mt-1.5 text-xs">{verdict.reason}</p>
        </div>
      </div>

      <div className="card p-5 lg:col-span-6">
        <h3 className="text-sm font-extrabold text-brand">Verified Official Marketplace &amp; Govt Domains</h3>
        <div className="mt-3 space-y-2 text-xs">
          {Object.entries(OFFICIAL_EMAIL_DOMAINS).map(([brand, domains]) => (
            <div key={brand} className="flex items-center justify-between rounded-xl bg-soft px-3 py-2">
              <span className="font-bold text-brand">{brand}</span>
              <span className="font-mono text-slate-600">{domains.join(", ")}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
