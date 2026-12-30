import React, { useMemo, useState } from "react";
import { Download, ExternalLink, Search } from "lucide-react";
import { INDIA_STATES_EWAY, OFFICIAL_PORTALS } from "../data/complianceData";
import { downloadWordHtml, escapeHtml, exportSheetsToXlsx } from "../engines/csvXlsx";
import { trackToolCount } from "../components/ToolShell";

/* =========================================================================
 * 29. ECOMMERCE SETUP EQUIPMENT PLANNER
 * ========================================================================= */
export const EcommerceSetupEquipmentTool: React.FC = () => {
  const [tier, setTier] = useState<"starter" | "growth" | "warehouse">("starter");

  const kits = {
    starter: [
      { item: "4×6 USB Thermal Label Printer (203 DPI)", spec: "TSC TE244 / TVS LP46 / Zebra ZD230", qty: 1, cost: 8500, priority: "Must Have" },
      { item: "30 kg Digital Bench Weighing Scale", spec: "1g accuracy for weight dispute checks", qty: 1, cost: 1850, priority: "Must Have" },
      { item: "Tamper-Proof Courier Polybags (9×12 & 12×16)", spec: "60 micron w/ POD jacket (500 pcs)", qty: 1, cost: 1450, priority: "Must Have" },
      { item: "4×6 Direct Thermal Sticker Rolls (1000 labels/roll)", spec: "Top-coated waterproof thermal", qty: 2, cost: 750, priority: "Must Have" },
      { item: "Heavy-Duty Tape Dispenser + BOPP Tape", spec: "48 mm dispenser + 6 tape rolls", qty: 1, cost: 550, priority: "Must Have" },
    ],
    growth: [
      { item: "High-Speed 4×6 Thermal Printer (Bluetooth + USB)", spec: "150mm/sec direct thermal", qty: 1, cost: 10500, priority: "Must Have" },
      { item: "2D Wireless Barcode Scanner (Hand-free Stand)", spec: "For Dispatch Scan Checker AWB audits", qty: 1, cost: 2800, priority: "Must Have" },
      { item: "HD 1080p Overhead Webcam + Ring Light", spec: "Continuous timestamped Packing Video proof", qty: 1, cost: 3200, priority: "Dispute Shield" },
      { item: "30 kg Platform Scale + Mini 5kg Jewelry Scale", spec: "For exact slab verification", qty: 1, cost: 2400, priority: "Must Have" },
      { item: "Polybags, 3-Ply Boxes & Bubble Wrap Bulk Pack", spec: "30-day inventory buffer", qty: 1, cost: 4500, priority: "Consumable" },
    ],
    warehouse: [
      { item: "Dual Industrial Thermal Label Printers", spec: "Dedicated FNSKU + 4×6 Shipping rolls", qty: 2, cost: 24000, priority: "Must Have" },
      { item: "2D Omnidirectional Desk Scanners", spec: "High-speed handover manifest scanning", qty: 2, cost: 7500, priority: "Must Have" },
      { item: "Dual Overhead CCTV DVR + Packing Cam", spec: "90-day Safe-T/SPF video retention", qty: 1, cost: 11500, priority: "Dispute Shield" },
      { item: "Steel Slotted-Angle Storage Racks (4 units)", spec: "SKU bin-location tagging", qty: 4, cost: 16000, priority: "Warehouse" },
      { item: "60 kg Heavy Courier Floor Scale", spec: "Master carton & B2B shipments", qty: 1, cost: 4500, priority: "Must Have" },
    ],
  }[tier];

  const totalCapex = kits.reduce((s, k) => s + k.cost, 0);

  return (
    <div className="card space-y-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setTier("starter")} className={`btn text-xs ${tier === "starter" ? "btn-primary" : "btn-ghost"}`}>Starter (1–15 orders/day)</button>
          <button type="button" onClick={() => setTier("growth")} className={`btn text-xs ${tier === "growth" ? "btn-primary" : "btn-ghost"}`}>Growth (15–60 orders/day)</button>
          <button type="button" onClick={() => setTier("warehouse")} className={`btn text-xs ${tier === "warehouse" ? "btn-primary" : "btn-ghost"}`}>Warehouse (60+ orders/day)</button>
        </div>
        <button
          type="button"
          onClick={() => {
            exportSheetsToXlsx(
              { SetupKit: [["Item", "Spec", "Qty", "Est ₹", "Priority"], ...kits.map((k) => [k.item, k.spec, k.qty, k.cost, k.priority])] },
              `ecommerce-${tier}-setup.xlsx`,
            );
            trackToolCount("ecommerce-setup-equipment");
          }}
          className="btn btn-accent text-xs"
        >
          <Download className="h-4 w-4" /> Export CapEx Sheet (.xlsx)
        </button>
      </div>

      <div className="rounded-2xl bg-brand p-4 text-white flex items-center justify-between">
        <div>
          <div className="text-xs text-slate-300 font-bold uppercase">Estimated One-Time Gear Budget</div>
          <div className="text-3xl font-black text-accent">₹{totalCapex.toLocaleString("en-IN")}</div>
        </div>
        <div className="text-xs text-slate-300 max-w-xs text-right">Thermal labels cut ink costs to ₹0 and pay back the printer within ~1,500 shipments.</div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-left text-xs">
          <thead className="bg-soft font-bold">
            <tr><th className="p-2.5">Equipment</th><th className="p-2.5">Recommended Spec</th><th className="p-2.5">Qty</th><th className="p-2.5">Priority</th><th className="p-2.5">Est. Cost</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {kits.map((k) => (
              <tr key={k.item}>
                <td className="p-2.5 font-bold text-brand">{k.item}</td>
                <td className="p-2.5 text-muted">{k.spec}</td>
                <td className="p-2.5">{k.qty}</td>
                <td className="p-2.5"><span className="chip bg-sky-50 text-sky-800">{k.priority}</span></td>
                <td className="p-2.5 font-black">₹{k.cost.toLocaleString("en-IN")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* =========================================================================
 * 30. BUSINESS WEBSITES LIST (.gov.in verified portals)
 * ========================================================================= */
export const ImportantWebsitesTool: React.FC = () => {
  const [cat, setCat] = useState<string>("all");
  const [q, setQ] = useState("");
  const categories = ["all", "Tax & GST", "Company & MSME", "IP & Brand", "Product Compliance", "Marketplace Portals"];

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return OFFICIAL_PORTALS.filter((p) => {
      if (cat !== "all" && p.category !== cat) return false;
      if (!query) return true;
      return p.name.toLowerCase().includes(query) || p.purpose.toLowerCase().includes(query);
    });
  }, [cat, q]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-medium text-amber-900">
        <strong>Scam Alert:</strong> Udyam MSME registration &amp; GST portal are <strong>100% free</strong> on <code>.gov.in</code> domains. Never pay unofficial `.org` or `.com` clones ranking on Google Ads.
      </div>
      <div className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {categories.map((c) => (
              <button key={c} type="button" onClick={() => setCat(c)} className={`btn py-1.5 text-xs ${cat === c ? "btn-primary" : "btn-ghost"}`}>
                {c === "all" ? "All Portals" : c}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input className="input pl-9 text-xs" placeholder="Search GST, Udyam, FSSAI..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((p) => (
            <a
              key={p.url}
              href={p.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-start justify-between gap-3 rounded-2xl border border-line p-4 transition hover:border-accent hover:bg-soft/40"
            >
              <div>
                <div className="chip bg-emerald-50 text-emerald-800">{p.category}</div>
                <div className="mt-1.5 text-sm font-extrabold text-brand">{p.name}</div>
                <div className="mt-1 text-xs text-muted">{p.purpose}</div>
                <div className="mt-1.5 font-mono text-[11px] text-accent-dark">{p.url}</div>
              </div>
              <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 31. BUSINESS REGISTRATION DOCUMENTS & FEES
 * ========================================================================= */
export const BusinessRegistrationDocsTool: React.FC = () => {
  const [stateName, setStateName] = useState("Maharashtra");
  const [entity, setEntity] = useState<"Proprietorship" | "LLP / Partnership" | "Private Limited">("Proprietorship");
  const [scope, setScope] = useState<"enrolment" | "gst">("gst");

  const docs = useMemo(() => {
    const base = [
      { item: "PAN Card (Proprietor / Company PAN)", fee: "₹107 (NSDL)", timeline: "5–7 days" },
      { item: "Aadhaar Card (linked with active mobile for e-Sign)", fee: "Free", timeline: "Instant" },
      { item: "Principal Place Proof (Latest Electricity Bill + Rent Agreement + NOC)", fee: "₹100–500 Stamp Paper", timeline: "1–2 days" },
      scope === "enrolment"
        ? { item: "GST Enrolment ID (CBIC Notification 34/2023 — Intra-state Meesho only, turnover ≤ ₹40L/20L)", fee: "₹0 (Free on gst.gov.in)", timeline: "Instant" }
        : { item: `Regular GSTIN Registration (${stateName}) — Mandatory for Amazon, Flipkart & Inter-state`, fee: "₹0 Govt Fee", timeline: "7–15 working days" },
      { item: "Udyam MSME Registration (Unlocks 50% Trademark discount)", fee: "₹0 (udyamregistration.gov.in)", timeline: "Instant" },
      { item: "Current Bank Account (With GST or Shop Act + Udyam)", fee: "Bank MAB / Zero-balance option", timeline: "2–5 days" },
    ];
    if (entity !== "Proprietorship") {
      base.push({ item: "MCA Certificate of Incorporation + MOA / AOA / LLP Deed + Board Resolution", fee: "MCA Stamp & SPICe+ fees", timeline: "7–12 days" });
    }
    return base;
  }, [stateName, entity, scope]);

  return (
    <div className="card space-y-5 p-5">
      <div className="grid gap-3 md:grid-cols-3">
        <div>
          <label className="label">State / UT</label>
          <select className="input" value={stateName} onChange={(e) => setStateName(e.target.value)}>
            {INDIA_STATES_EWAY.map((s) => (
              <option key={s.code} value={s.name}>{s.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Business Structure</label>
          <select className="input" value={entity} onChange={(e) => setEntity(e.target.value as typeof entity)}>
            <option value="Proprietorship">Solo Proprietorship (Fastest)</option>
            <option value="LLP / Partnership">Partnership / LLP</option>
            <option value="Private Limited">Private Limited Company</option>
          </select>
        </div>
        <div>
          <label className="label">Marketplace Selling Scope</label>
          <select className="input" value={scope} onChange={(e) => setScope(e.target.value as typeof scope)}>
            <option value="gst">Pan-India (Amazon, Flipkart, Meesho)</option>
            <option value="enrolment">Single State Meesho Only (Notif. 34/2023 Enrolment ID)</option>
          </select>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => {
            downloadWordHtml(
              `<h2>E-Commerce Registration Checklist — ${escapeHtml(entity)} (${escapeHtml(stateName)})</h2><ul>${docs.map((d) => `<li><strong>${escapeHtml(d.item)}</strong> — Fee: ${escapeHtml(d.fee)} (${escapeHtml(d.timeline)})</li>`).join("")}</ul>`,
              "business-registration-checklist.doc",
              "Registration Checklist",
            );
            trackToolCount("business-registration-documents");
          }}
          className="btn btn-primary text-xs"
        >
          <Download className="h-4 w-4" /> Download Word Checklist
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-left text-xs">
          <thead className="bg-soft font-bold">
            <tr><th className="p-3">Document / Registration</th><th className="p-3">Official Govt Fee</th><th className="p-3">Typical Timeline</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {docs.map((d) => (
              <tr key={d.item}>
                <td className="p-3 font-bold text-brand">{d.item}</td>
                <td className="p-3 font-semibold text-emerald-700">{d.fee}</td>
                <td className="p-3 text-muted">{d.timeline}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
