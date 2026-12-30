import React, { useEffect, useState } from "react";
import { X, Save, Download, Upload, CheckCircle2, Building2, Trash2 } from "lucide-react";
import {
  exportFullBackupJson,
  importFullBackupJson,
  loadSellerProfile,
  saveSellerProfile,
  type SellerProfileVault,
} from "../engines/sellerProfile";
import { downloadTextFile } from "../engines/csvXlsx";
import { INDIA_STATES_EWAY } from "../data/complianceData";

interface SellerVaultModalProps {
  open: boolean;
  onClose: () => void;
}

export const SellerVaultModal: React.FC<SellerVaultModalProps> = ({ open, onClose }) => {
  const [form, setForm] = useState<SellerProfileVault>(() => loadSellerProfile());
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (open) {
      setForm(loadSellerProfile());
      setStatus("");
    }
  }, [open]);

  if (!open) return null;

  const readImageAsDataUrl = (file: File | null, field: "logoDataUrl" | "stampDataUrl") => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({ ...prev, [field]: String(reader.result || "") }));
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    saveSellerProfile(form);
    setStatus("Saved! All invoices, letterpads, stamps, MRP tags & weight tools now auto-use this profile.");
  };

  const handleRestore = async (file: File | null) => {
    if (!file) return;
    const text = await file.text();
    const res = importFullBackupJson(text);
    if (res.ok) {
      setForm(loadSellerProfile());
      setStatus(`Restored ${res.restoredKeys} workspace store(s) cleanly!`);
    } else {
      setStatus(res.error || "Restore failed.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs" role="dialog" aria-modal="true" aria-labelledby="vault-title">
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
        <button type="button" onClick={onClose} aria-label="Close Seller Profile Vault" className="absolute right-4 top-4 rounded-full p-2 text-slate-500 hover:bg-soft hover:text-slate-900">
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-brand text-accent">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <h2 id="vault-title" className="text-lg font-black text-brand">Seller Profile Vault &amp; Workspace Backup</h2>
            <p className="text-xs text-muted">Save GSTIN, Brand Logo, Stamp &amp; SKU Weights once — auto-filled across SellerKing (stored 100% locally).</p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 text-xs">
          <div><label className="label">Legal / Brand Business Name</label><input className="input" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} /></div>
          <div><label className="label">15-Digit GSTIN</label><input className="input font-mono uppercase" maxLength={15} value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} /></div>
          <div>
            <label className="label">Home State (GST Place of Supply)</label>
            <select className="input" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })}>
              {INDIA_STATES_EWAY.map((s) => <option key={s.code} value={s.name}>{s.name}</option>)}
            </select>
          </div>
          <div><label className="label">Merchant UPI ID (for QR / Invoices)</label><input className="input font-mono" value={form.upiId} onChange={(e) => setForm({ ...form, upiId: e.target.value })} /></div>
          <div className="sm:col-span-2"><label className="label">Registered Warehouse / Billing Address</label><input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          <div><label className="label">Support Phone / WhatsApp</label><input className="input font-mono" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div><label className="label">Care Email &amp; FSSAI (optional)</label><div className="flex gap-1.5"><input className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /><input className="input font-mono" placeholder="FSSAI 14-digit" value={form.fssai} onChange={(e) => setForm({ ...form, fssai: e.target.value })} /></div></div>
          <div className="sm:col-span-2"><label className="label">Saved True SKU Weights (SKU=grams, comma separated — synced to Weight Dispute Checker)</label><input className="input font-mono" value={form.skuWeightsText} onChange={(e) => setForm({ ...form, skuWeightsText: e.target.value })} /></div>

          <div>
            <label className="label">Brand Logo PNG (for Invoices &amp; Posters)</label>
            <div className="flex items-center gap-2">
              <input type="file" accept="image/*" className="input text-[11px]" onChange={(e) => readImageAsDataUrl(e.target.files?.[0] || null, "logoDataUrl")} />
              {form.logoDataUrl && (
                <button type="button" onClick={() => setForm({ ...form, logoDataUrl: "" })} className="btn btn-ghost p-2 text-rose-600" title="Clear logo">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
            {form.logoDataUrl && <img src={form.logoDataUrl} alt="Saved brand logo" className="mt-2 h-12 rounded-lg border border-line object-contain p-1" />}
          </div>

          <div>
            <label className="label">Digital Stamp PNG (from Stamp Maker or Upload)</label>
            <div className="flex items-center gap-2">
              <input type="file" accept="image/*" className="input text-[11px]" onChange={(e) => readImageAsDataUrl(e.target.files?.[0] || null, "stampDataUrl")} />
              {form.stampDataUrl && (
                <button type="button" onClick={() => setForm({ ...form, stampDataUrl: "" })} className="btn btn-ghost p-2 text-rose-600" title="Clear stamp">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
            {form.stampDataUrl && <img src={form.stampDataUrl} alt="Saved business stamp" className="mt-2 h-12 rounded-lg border border-line object-contain p-1" />}
          </div>
        </div>

        {status && (
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" /> {status}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => downloadTextFile(exportFullBackupJson(), `sellerking-backup-${new Date().toISOString().slice(0, 10)}.json`, "application/json")}
              className="btn btn-ghost text-xs"
            >
              <Download className="h-3.5 w-3.5" /> Backup All Data (.json)
            </button>
            <label className="btn btn-ghost cursor-pointer text-xs">
              <Upload className="h-3.5 w-3.5" /> Restore Backup
              <input type="file" accept=".json" className="hidden" onChange={(e) => handleRestore(e.target.files?.[0] || null)} />
            </label>
          </div>
          <button type="button" onClick={handleSave} className="btn btn-accent text-xs">
            <Save className="h-4 w-4" /> Save Profile Vault
          </button>
        </div>
      </div>
    </div>
  );
};
