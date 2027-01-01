import React, { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { FLIPKART_SECURITY_BAGS, PACKAGING_GUIDES } from "../data/shippingData";
import { calcBoxSize, calcPolybagSize, round2 } from "../engines/calculators";
import { downloadPdfBytes, drawSimpleStickerSheetPdf } from "../engines/pdfEngine";
import { trackToolCount } from "../components/ToolShell";

/* =========================================================================
 * 14. FRAGILE STICKER & CARTON LABEL MAKER
 * ========================================================================= */
export const FragileStickerMakerTool: React.FC = () => {
  const [mode, setMode] = useState<"warning" | "carton">("warning");
  const [warningType, setWarningType] = useState("FRAGILE — HANDLE WITH CARE");
  const [subNote, setSubNote] = useState("GLASS / BREAKABLE INSIDE • DO NOT DROP OR STACK HEAVY");
  const [cartonFrom, setCartonFrom] = useState("SellerKing Brand Studio, Okhla Phase II, New Delhi");
  const [cartonTo, setCartonTo] = useState("Amazon FC DEL4, Jamalpur, Gurugram 122503");
  const [boxSpec, setBoxSpec] = useState("Box 1 of 4 | PO #44910 | Gross Wt: 12.4 kg");
  const [layout, setLayout] = useState<"a4_4up" | "thermal_100x50">("a4_4up");
  const [copies, setCopies] = useState(4);

  const exportPdf = async () => {
    const items = Array.from({ length: Math.max(1, Math.min(100, copies)) }, (_, idx) => ({
      lines:
        mode === "warning"
          ? [warningType, subNote, "THIS WAY UP  ^   |   KEEP DRY", `Sticker #${idx + 1}`]
          : ["MASTER CARTON SHIPPING LABEL", `FROM: ${cartonFrom}`, `TO: ${cartonTo}`, `${boxSpec} (Copy ${idx + 1})`],
    }));
    const bytes = await drawSimpleStickerSheetPdf(items, layout);
    downloadPdfBytes(bytes, `${mode === "warning" ? "fragile-stickers" : "master-carton-labels"}.pdf`);
    trackToolCount("fragile-sticker-maker");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-4 p-5 lg:col-span-6">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setMode("warning")} className={`btn text-xs ${mode === "warning" ? "btn-primary" : "btn-ghost"}`}>
            Warning Stickers
          </button>
          <button type="button" onClick={() => setMode("carton")} className={`btn text-xs ${mode === "carton" ? "btn-primary" : "btn-ghost"}`}>
            Master Carton Label
          </button>
        </div>

        {mode === "warning" ? (
          <>
            <div>
              <label className="label">Warning Preset</label>
              <select className="input" value={warningType} onChange={(e) => setWarningType(e.target.value)}>
                <option value="FRAGILE — HANDLE WITH CARE">FRAGILE — HANDLE WITH CARE</option>
                <option value="THIS WAY UP — DO NOT TILT">THIS WAY UP — DO NOT TILT</option>
                <option value="KEEP DRY — PROTECT FROM RAIN">KEEP DRY — PROTECT FROM RAIN</option>
                <option value="DO NOT BEND OR FOLD">DO NOT BEND OR FOLD</option>
                <option value="OPEN BOX UNDER CCTV VIDEO">OPEN BOX UNDER CCTV VIDEO</option>
              </select>
            </div>
            <div>
              <label className="label">Instruction Subtitle</label>
              <input className="input" value={subNote} onChange={(e) => setSubNote(e.target.value)} />
            </div>
          </>
        ) : (
          <>
            <div><label className="label">Ship From (Supplier)</label><input className="input" value={cartonFrom} onChange={(e) => setCartonFrom(e.target.value)} /></div>
            <div><label className="label">Ship To (FC / Buyer)</label><input className="input" value={cartonTo} onChange={(e) => setCartonTo(e.target.value)} /></div>
            <div><label className="label">Carton Count / PO / Gross Weight</label><input className="input" value={boxSpec} onChange={(e) => setBoxSpec(e.target.value)} /></div>
          </>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Sheet Layout</label>
            <select className="input" value={layout} onChange={(e) => setLayout(e.target.value as "a4_4up" | "thermal_100x50")}>
              <option value="a4_4up">A4 4-up Labels</option>
              <option value="thermal_100x50">Thermal 100×50 mm</option>
            </select>
          </div>
          <div>
            <label className="label">Sticker Count</label>
            <input type="number" min={1} max={100} className="input" value={copies} onChange={(e) => setCopies(Number(e.target.value))} />
          </div>
        </div>

        <button type="button" onClick={exportPdf} className="btn btn-accent w-full">
          <Download className="h-4 w-4" /> Download Printable PDF
        </button>
      </div>

      <div className="card flex items-center justify-center p-6 lg:col-span-6">
        {mode === "warning" ? (
          <div className="w-full max-w-md rounded-2xl border-4 border-rose-600 bg-rose-50 p-6 text-center">
            <div className="text-3xl font-black tracking-tight text-rose-700">{warningType}</div>
            <div className="mt-2 border-y border-rose-300 py-2 text-xs font-extrabold text-rose-900">{subNote}</div>
            <div className="mt-3 flex justify-center gap-6 text-xs font-bold text-rose-800">
              <span>↑ THIS WAY UP</span>
              <span>☂ KEEP DRY</span>
              <span>⚠ NO STACK</span>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-md rounded-2xl border-2 border-brand bg-white p-5 text-xs">
            <div className="bg-brand px-3 py-1.5 text-center text-sm font-black text-white">MASTER CARTON SHIPPING LABEL</div>
            <div className="mt-3"><strong>FROM:</strong> {cartonFrom}</div>
            <div className="mt-2"><strong>TO:</strong> {cartonTo}</div>
            <div className="mt-3 rounded-lg bg-soft p-2.5 font-mono font-bold text-brand">{boxSpec}</div>
          </div>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
 * 15. POLYBAG SIZE CALCULATOR
 * ========================================================================= */
export const PolybagSizeCalculatorTool: React.FC = () => {
  const [unit, setUnit] = useState<"cm" | "in">("cm");
  const [shape, setShape] = useState<"box" | "apparel" | "cylinder">("apparel");
  const [l, setL] = useState(30);
  const [b, setB] = useState(22);
  const [h, setH] = useState(4);
  const [flap, setFlap] = useState(1);

  const res = useMemo(() => calcPolybagSize(l, b, h, unit, shape, flap), [l, b, h, unit, shape, flap]);
  const fkMatch =
    FLIPKART_SECURITY_BAGS.find((sb) => sb.wIn >= res.minWidthIn && sb.lIn >= res.minLengthIn) ||
    FLIPKART_SECURITY_BAGS[FLIPKART_SECURITY_BAGS.length - 1];

  return (
    <div className="space-y-4">
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="card space-y-4 p-5 lg:col-span-5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Product Shape</label>
              <select className="input" value={shape} onChange={(e) => setShape(e.target.value as "box" | "apparel" | "cylinder")}>
                <option value="apparel">Folded Garment / Pouch</option>
                <option value="box">Rigid Box / Carton</option>
                <option value="cylinder">Bottle / Cylinder</option>
              </select>
            </div>
            <div>
              <label className="label">Unit</label>
              <select className="input" value={unit} onChange={(e) => setUnit(e.target.value as "cm" | "in")}>
                <option value="cm">Centimeters (cm)</option>
                <option value="in">Inches (in)</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div><label className="label">Length</label><input type="number" className="input" value={l} onChange={(e) => setL(Number(e.target.value))} /></div>
            <div><label className="label">Breadth</label><input type="number" className="input" value={b} onChange={(e) => setB(Number(e.target.value))} /></div>
            <div><label className="label">Height</label><input type="number" className="input" value={h} onChange={(e) => setH(Number(e.target.value))} /></div>
          </div>
          <div>
            <label className="label">Closure Margin / Flap (inches — 1&quot; = 2.5 cm)</label>
            <input type="number" step="0.5" className="input" value={flap} onChange={(e) => setFlap(Number(e.target.value))} />
          </div>
        </div>

        <div className="card grid gap-4 p-5 sm:grid-cols-3 lg:col-span-7">
          <div className="rounded-2xl bg-brand p-4 text-white">
            <div className="text-xs font-bold uppercase text-slate-300">Recommended Polybag</div>
            <div className="mt-1 text-3xl font-black text-accent">{res.recommended.label}</div>
            <div className="mt-1 text-[11px] text-slate-300">
              Exact min: {round2(res.minWidthIn * 2.54)} × {round2(res.minLengthIn * 2.54)} cm
            </div>
          </div>
          <div className="rounded-2xl bg-cream p-4 ring-1 ring-accent/30">
            <div className="text-xs font-bold uppercase text-accent-dark">Flipkart Security Bag</div>
            <div className="mt-1 text-2xl font-black text-brand">{fkMatch.code} ({fkMatch.wIn}&quot; × {fkMatch.lIn}&quot;)</div>
            <div className="mt-1 text-[11px] text-slate-700">{fkMatch.note}</div>
          </div>
          <div className="rounded-2xl bg-soft p-4">
            <div className="text-xs font-bold uppercase text-muted">Min Opening Needed</div>
            <div className="mt-1 text-2xl font-black text-brand">{res.minWidthIn}&quot; × {res.minLengthIn}&quot;</div>
            <div className="mt-1 text-[11px] text-muted">Includes gusset + {flap}&quot; flap</div>
          </div>
        </div>
      </div>

      <details className="card p-4 text-xs">
        <summary className="cursor-pointer font-extrabold text-brand">Official Flipkart Security Bag Reference Chart (SB0 – SB8)</summary>
        <div className="mt-3 grid gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {FLIPKART_SECURITY_BAGS.map((sb) => (
            <div key={sb.code} className={`rounded-xl border p-2.5 ${sb.code === fkMatch.code ? "border-accent bg-cream/60" : "border-line bg-soft/40"}`}>
              <div className="font-black text-brand">{sb.code} — {sb.wIn}&quot; × {sb.lIn}&quot;</div>
              <div className="text-[11px] text-muted">{sb.note}</div>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
};

/* =========================================================================
 * 16. BOX SIZE CALCULATOR
 * ========================================================================= */
export const BoxSizeCalculatorTool: React.FC = () => {
  const [unit, setUnit] = useState<"cm" | "in">("cm");
  const [l, setL] = useState(14);
  const [b, setB] = useState(10);
  const [h, setH] = useState(6);
  const [qty, setQty] = useState(4);
  const [paddingMm, setPaddingMm] = useState(20);
  const [plyWallMm, setPlyWallMm] = useState(3.5);

  const res = useMemo(() => calcBoxSize(l, b, h, qty, paddingMm, unit), [l, b, h, qty, paddingMm, unit]);
  const wallAddCm = round2((plyWallMm * 2) / 10);
  const outsideCm = res.boxCm.map((d) => round2(d + wallAddCm));
  const outsideVolKg = round2((outsideCm[0] * outsideCm[1] * outsideCm[2]) / 5000);
  const chargeableHalfKg = outsideVolKg > 0 ? Math.ceil(outsideVolKg * 2) / 2 : 0;

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-4 p-5 lg:col-span-5">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Item Unit</label>
            <select className="input" value={unit} onChange={(e) => setUnit(e.target.value as "cm" | "in")}>
              <option value="cm">Centimeters (cm)</option>
              <option value="in">Inches (in)</option>
            </select>
          </div>
          <div>
            <label className="label">Units Per Box</label>
            <input type="number" min={1} max={100} className="input" value={qty} onChange={(e) => setQty(Number(e.target.value))} />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div><label className="label">Item L</label><input type="number" className="input" value={l} onChange={(e) => setL(Number(e.target.value))} /></div>
          <div><label className="label">Item B</label><input type="number" className="input" value={b} onChange={(e) => setB(Number(e.target.value))} /></div>
          <div><label className="label">Item H</label><input type="number" className="input" value={h} onChange={(e) => setH(Number(e.target.value))} /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Padding / Wall (mm — 20mm = +4cm)</label>
            <input type="number" className="input" min={0} max={50} value={paddingMm} onChange={(e) => setPaddingMm(Number(e.target.value))} />
          </div>
          <div>
            <label className="label">Board Thickness</label>
            <select className="input text-xs" value={plyWallMm} onChange={(e) => setPlyWallMm(Number(e.target.value))}>
              <option value={3.5}>3-Ply (+3.5 mm wall)</option>
              <option value={7}>5-Ply (+7 mm wall)</option>
              <option value={11}>7-Ply (+11 mm wall)</option>
            </select>
          </div>
        </div>
      </div>

      <div className="card grid gap-4 p-5 sm:grid-cols-2 lg:col-span-7">
        <div className="rounded-2xl bg-brand p-5 text-white">
          <div className="text-xs font-bold uppercase text-slate-300">Box to Order (Inside L×B×H)</div>
          <div className="mt-1 text-2xl font-black text-accent">{res.boxCm.join(" × ")} cm</div>
          <div className="mt-1 text-xs text-slate-300">({res.boxIn.join(" × ")} inches) · 3D Grid {res.stacking}</div>
          <div className="mt-2 border-t border-white/15 pt-2 text-xs text-slate-200">
            Outside Carton: <strong>{outsideCm.join(" × ")} cm</strong>
          </div>
        </div>
        <div className="rounded-2xl bg-soft p-5">
          <div className="text-xs font-bold uppercase text-muted">Courier Volumetric &amp; Spec</div>
          <div className="mt-1 text-xl font-black text-brand">{plyWallMm >= 7 ? "5-Ply Heavy Duty" : res.ply}</div>
          <div className="mt-1 text-xs text-slate-700">Outside Vol Wt: <strong>{outsideVolKg} kg</strong> (Chargeable slab: <strong>{chargeableHalfKg} kg</strong>)</div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 17. PACKAGING MATERIAL FINDER
 * ========================================================================= */
export const PackagingMaterialFinderTool: React.FC = () => {
  const keys = Object.keys(PACKAGING_GUIDES);
  const [selected, setSelected] = useState(keys[0]);
  const guide = PACKAGING_GUIDES[selected];

  return (
    <div className="card space-y-5 p-5">
      <div className="flex flex-wrap gap-2">
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setSelected(k)}
            className={`btn text-xs capitalize ${selected === k ? "btn-primary" : "btn-ghost"}`}
          >
            {k}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-line p-4">
          <div className="text-xs font-bold uppercase text-muted">Outer Polybag / Sleeve</div>
          <div className="mt-1 font-bold text-brand">{guide.bag}</div>
        </div>
        <div className="rounded-2xl border border-line p-4">
          <div className="text-xs font-bold uppercase text-muted">Cushion / Protective Wrap</div>
          <div className="mt-1 font-bold text-brand">{guide.wrap}</div>
        </div>
        <div className="rounded-2xl border border-line p-4">
          <div className="text-xs font-bold uppercase text-muted">Corrugated Box Spec</div>
          <div className="mt-1 font-bold text-brand">{guide.box}</div>
        </div>
        <div className="rounded-2xl border border-line p-4">
          <div className="text-xs font-bold uppercase text-muted">Tape &amp; Cost Estimate</div>
          <div className="mt-1 font-bold text-brand">{guide.tape}</div>
          <div className="mt-1 inline-block rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-black text-emerald-800">
            Est. Cost: {guide.costEstimate}
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-cream p-4 text-xs text-slate-800">
        <div className="font-extrabold text-accent-dark">Damage-Reduction Checklist</div>
        <ul className="mt-1.5 list-disc space-y-1 pl-4">
          {guide.tips.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>
    </div>
  );
};
