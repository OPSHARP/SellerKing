/**
 * Shared Browser-First Seller Profile Vault, Dispatch Logs, Backup/Restore,
 * Bilingual Hinglish Hint Layer & Cross-Tool Workflow Recommendations.
 */

export interface SellerProfileVault {
  companyName: string;
  gstin: string;
  state: string;
  address: string;
  phone: string;
  email: string;
  upiId: string;
  fssai: string;
  signatureName: string;
  brandColor: string;
  logoDataUrl: string;
  stampDataUrl: string;
  skuWeightsText: string;
  langMode: "en" | "hinglish";
}

export interface DispatchHistoryRecord {
  id: string;
  createdAt: string;
  totalManifest: number;
  matched: number;
  missing: number;
  duplicateOrExtra: number;
}

const VAULT_KEY = "sk_seller_vault_v1";
const DISPATCH_HIST_KEY = "sk_dispatch_history_v1";
const BACKUP_KEYS = [
  VAULT_KEY,
  DISPATCH_HIST_KEY,
  "sellerking_templates",
  "sk_supplier_shortlist",
  "sk_90day_done",
] as const;

export const DEFAULT_SELLER_PROFILE: SellerProfileVault = {
  companyName: "SellerKing Brand Studio Pvt Ltd",
  gstin: "27AAPFU0939F1ZV",
  state: "Maharashtra",
  address: "Plot 18, Okhla Industrial Phase II, New Delhi 110020",
  phone: "9876543210",
  email: "care@sellerking.in",
  upiId: "sellerking@icici",
  fssai: "10021011000412",
  signatureName: "Authorized Signatory",
  brandColor: "#0f172a",
  logoDataUrl: "",
  stampDataUrl: "",
  skuWeightsText: "KURTI-BLU-M=340, SAREE-RED-01=480, TEE-BLK-L=260",
  langMode: "en",
};

export function loadSellerProfile(): SellerProfileVault {
  try {
    const raw = localStorage.getItem(VAULT_KEY);
    if (!raw) return { ...DEFAULT_SELLER_PROFILE };
    return { ...DEFAULT_SELLER_PROFILE, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SELLER_PROFILE };
  }
}

export function saveSellerProfile(patch: Partial<SellerProfileVault>): SellerProfileVault {
  const next = { ...loadSellerProfile(), ...patch };
  try {
    localStorage.setItem(VAULT_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("sellerking-profile-updated", { detail: next }));
  } catch {}
  return next;
}

export function exportFullBackupJson(): string {
  const payload: Record<string, unknown> = {
    app: "SellerKing",
    exportedAt: new Date().toISOString(),
    data: {} as Record<string, string | null>,
  };
  const dataMap = payload.data as Record<string, string | null>;
  for (const k of BACKUP_KEYS) {
    try {
      dataMap[k] = localStorage.getItem(k);
    } catch {
      dataMap[k] = null;
    }
  }
  return JSON.stringify(payload, null, 2);
}

export function importFullBackupJson(rawJson: string): { ok: boolean; restoredKeys: number; error?: string } {
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || parsed.app !== "SellerKing" || typeof parsed.data !== "object") {
      return { ok: false, restoredKeys: 0, error: "Invalid SellerKing backup JSON format." };
    }
    let restoredKeys = 0;
    for (const k of BACKUP_KEYS) {
      if (parsed.data[k] !== undefined && parsed.data[k] !== null) {
        localStorage.setItem(k, String(parsed.data[k]));
        restoredKeys++;
      }
    }
    window.dispatchEvent(new CustomEvent("sellerking-profile-updated", { detail: loadSellerProfile() }));
    return { ok: true, restoredKeys };
  } catch {
    return { ok: false, restoredKeys: 0, error: "Could not parse JSON backup file." };
  }
}

export function loadDispatchHistory(): DispatchHistoryRecord[] {
  try {
    const list = JSON.parse(localStorage.getItem(DISPATCH_HIST_KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveDispatchHistory(rec: Omit<DispatchHistoryRecord, "id" | "createdAt">): DispatchHistoryRecord[] {
  const next: DispatchHistoryRecord[] = [
    {
      id: `dh-${Date.now()}`,
      createdAt: new Date().toLocaleString("en-IN"),
      ...rec,
    },
    ...loadDispatchHistory(),
  ].slice(0, 20);
  try {
    localStorage.setItem(DISPATCH_HIST_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

/** Curated Tool-to-Tool Workflow Chains shown under every tool */
export const NEXT_TOOL_CHAINS: Record<string, Array<{ slug: string; why: string }>> = {
  "label-cropper": [
    { slug: "shipment-report", why: "Combine cropped PDFs into courier handover sheet" },
    { slug: "dispatch-scan-checker", why: "Scan AWBs before courier pickup" },
    { slug: "thank-you-card-maker", why: "Extract buyer names into personalised review insert cards" },
  ],
  "shipment-report": [
    { slug: "dispatch-scan-checker", why: "Verify every manifest AWB with barcode scanner" },
    { slug: "packing-video-recorder", why: "Record timestamped claim video before dispatch" },
  ],
  "dispatch-scan-checker": [
    { slug: "packing-video-recorder", why: "Record proof clip for dispatched AWBs" },
    { slug: "ticket-writer", why: "Raise missing-pickup / handover dispute ticket" },
  ],
  "packing-video-recorder": [
    { slug: "return-unpacking-video-recorder", why: "Use matching unboxing workflow for customer returns" },
    { slug: "ticket-writer", why: "Draft Safe-T / SPF / Meesho claim ticket using Order ID" },
  ],
  "return-unpacking-video-recorder": [
    { slug: "ticket-writer", why: "Turn unboxing proof into ready Safe-T / SPF claim email" },
    { slug: "return-report-analyzer", why: "Identify high-return defect SKUs in bulk CSV" },
  ],
  "ecommerce-product-weight-size-recorder": [
    { slug: "weight-dispute-checker", why: "Catch courier overcharge against recorded SKU weights" },
    { slug: "volumetric-weight-calculator", why: "Check slab jump risk on outer carton dims" },
  ],
  "weight-dispute-checker": [
    { slug: "ticket-writer", why: "Draft courier overcharge claim dispute ticket" },
    { slug: "meesho-shipping-charge-reducer", why: "Optimize product framing to reduce Meesho weight tier" },
  ],
  "payment-reconciliation": [
    { slug: "ecommerce-price-profit-calculator-india", why: "Re-price loss SKUs cleanly with GST ITC" },
    { slug: "gstr1-report-maker", why: "Build monthly GSTR-1 B2CS & HSN filing tables" },
  ],
  "business-stamp-maker": [
    { slug: "gst-invoice-generator", why: "Auto-stamp your tax invoices (via Profile Vault)" },
    { slug: "letterpad-maker", why: "Auto-apply company stamp on official letterhead" },
    { slug: "brand-authorization-letter-maker", why: "Attach NOC letter & stamp for marketplace gating" },
  ],
  "sales-decoder": [
    { slug: "keyword-research-reverse-asin", why: "Extract buyer keywords & 249-byte backend terms" },
    { slug: "ecommerce-price-profit-calculator-india", why: "Check landed margin & break-even after RTO/GST" },
    { slug: "brand-machine-kit", why: "Create launch brand identity, logo & assets ZIP" },
  ],
  "keyword-research-reverse-asin": [
    { slug: "listing-analyzer", why: "Check how many high-volume keywords fit your title" },
    { slug: "ads-report-analyzer", why: "Cut 0-order bleed search terms from PPC" },
  ],
  "brand-machine-kit": [
    { slug: "launch-plan-90-day", why: "Follow 90-day execution checklist & calendar" },
    { slug: "gst-invoice-generator", why: "Sync brand color & name via Profile Vault" },
  ],
  "country-trending-product-finder": [
    { slug: "sales-decoder", why: "Validate margin & profit of any trending product" },
    { slug: "keyword-research-reverse-asin", why: "Extract exact search volume & 249-byte keywords" },
    { slug: "supplier-finder-outreach", why: "Find Surat / Delhi / Ludhiana wholesale factories" },
  ],
};

export const HINGLISH_HINTS: Record<string, string> = {
  shipping: "Tip: Dispatch se pehle Dispatch Scan + Packing Video zaroor banayein taaki galat return / pickup dispute mein 100% claim mile.",
  packaging: "Tip: Box padding aur polybag sahi naap ke lene se volumetric weight charge aur transit breakage dono kam hote hain.",
  tags: "Tip: Legal Metrology (MRP, Net Qty, Month/Year, Care contact) aur Code128 FNSKU lagane se warehouse rejection nahi hota.",
  marketing: "Tip: Har parcel ke andar Thank-You Review QR card daalne se organic 5-star reviews aur repeat WhatsApp orders badhte hain.",
  support: "Tip: Pehli ticket reply mein hi Order ID + unboxing video frame attach karein aur fake phishing domains se bachein.",
  start: "Tip: Business Vault (top bar) mein ek baar GSTIN, Address aur Logo save karein — sabhi invoices aur letters mein auto-fill hoga.",
  ads: "Tip: Settlement CSV mein hidden weight deduction aur 0-sale PPC keywords check karke turant profitability 10–18% badh sakti hai.",
  billing: "Tip: Invoice, Stamp aur GSTR-1 reconciliation har mahine ke 10 tarikh se pehle match kar lein taaki ITC notice na aaye.",
  compliance: "Tip: Dusre state ₹50,000+ dispatch par E-Way Bill zaroori hai; Brand NOC ke sath Trademark class jaroor verify karein.",
  listing: "Tip: Pure white background + 85% product fill photo se Meesho shipping slab sasta aur Amazon conversion high hota hai.",
  research: "Tip: Kam reviews + achhe margin + kam dominant brands wale niche chunkar 90-Day Plan follow karein.",
};
