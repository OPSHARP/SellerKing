import React from "react";
import {
  ArrowLeftRight,
  Award,
  BadgeCheck,
  BadgePercent,
  Banknote,
  Barcode,
  BookOpenCheck,
  Box,
  Boxes,
  Calculator,
  CalendarDays,
  Camera,
  ChartColumn,
  ChartPie,
  CheckCheck,
  Chrome,
  ClipboardList,
  CopyCheck,
  Crop,
  Factory,
  FileCheck2,
  FileJson,
  FileOutput,
  FilePenLine,
  FileSpreadsheet,
  FileText,
  Flame,
  FolderCheck,
  Gauge,
  GitCompareArrows,
  Globe,
  Hash,
  Heart,
  Image,
  Images,
  IndianRupee,
  KeyRound,
  Landmark,
  Layers,
  LayoutGrid,
  ListChecks,
  MailCheck,
  MapPinCheck,
  Maximize2,
  Megaphone,
  Merge,
  MessageCircle,
  MessageSquarePlus,
  Minimize2,
  Package,
  PackageOpen,
  PackageX,
  Palette,
  PartyPopper,
  PenTool,
  Percent,
  PiggyBank,
  PlaneTakeoff,
  Printer,
  QrCode,
  Radar,
  ReceiptIndianRupee,
  RotateCcw,
  Route,
  Ruler,
  Scale,
  ScanBarcode,
  Scissors,
  ScrollText,
  SearchCheck,
  Sheet,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Ship,
  Shirt,
  ShoppingBag,
  Sparkles,
  SquareKanban,
  Stamp,
  Star,
  Table2,
  Tag,
  Target,
  TrendingUp,
  TriangleAlert,
  Truck,
  Utensils,
  Video,
  Wallet,
  WandSparkles,
  Warehouse,
  WashingMachine,
  Weight,
  Wine,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { ToolGroupId } from "../data/catalog";

interface ToolVisualSpec {
  icon: LucideIcon;
  badge?: LucideIcon;
  from: string;
  to: string;
  ink: string;
  accent: string;
}

export const TOOL_ICON_SPECS: Record<string, ToolVisualSpec> = {
  // 1. SHIPPING & LOGISTICS (13)
  "label-cropper": { icon: Scissors, badge: Printer, from: "#dbeafe", to: "#93c5fd", ink: "#1e3a8a", accent: "#0284c7" },
  "shipment-report": { icon: ClipboardList, badge: FileCheck2, from: "#e0f2fe", to: "#7dd3fc", ink: "#0c4a6e", accent: "#0369a1" },
  "dispatch-scan-checker": { icon: ScanBarcode, badge: CheckCheck, from: "#cffafe", to: "#67e8f9", ink: "#164e63", accent: "#0891b2" },
  "packing-video-recorder": { icon: Video, badge: Package, from: "#ffe4e6", to: "#fda4af", ink: "#881337", accent: "#e11d48" },
  "return-unpacking-video-recorder": { icon: PackageOpen, badge: Video, from: "#ffedd5", to: "#fdba74", ink: "#7c2d12", accent: "#ea580c" },
  "ecommerce-warehouse-location-optimisation": { icon: Warehouse, badge: MapPinCheck, from: "#e0e7ff", to: "#a5b4fc", ink: "#312e81", accent: "#4338ca" },
  "courier-slip-maker": { icon: MailCheck, badge: Scissors, from: "#dcfce7", to: "#86efac", ink: "#14532d", accent: "#16a34a" },
  "shipping-rate-calculator": { icon: Truck, badge: IndianRupee, from: "#fef3c7", to: "#fcd34d", ink: "#78350f", accent: "#d97706" },
  "courier-aggregator-comparison": { icon: GitCompareArrows, badge: Truck, from: "#f0f9ff", to: "#bae6fd", ink: "#0369a1", accent: "#0284c7" },
  "volumetric-weight-calculator": { icon: Box, badge: Scale, from: "#ede9fe", to: "#c4b5fd", ink: "#4c1d95", accent: "#7c3aed" },
  "address-pincode-checker": { icon: MapPinCheck, badge: ShieldCheck, from: "#ccfbf1", to: "#5eead4", ink: "#134e4a", accent: "#0d9488" },
  "cod-confirmation-tool": { icon: CheckCheck, badge: MessageCircle, from: "#d1fae5", to: "#6ee7b7", ink: "#064e3b", accent: "#059669" },
  "export-cost-calculator": { icon: PlaneTakeoff, badge: Globe, from: "#e0e7ff", to: "#93c5fd", ink: "#1e3a8a", accent: "#2563eb" },

  // 2. PACKAGING & CARTON SIZING (4)
  "fragile-sticker-maker": { icon: Wine, badge: TriangleAlert, from: "#fee2e2", to: "#fca5a5", ink: "#7f1d1d", accent: "#dc2626" },
  "polybag-size-calculator": { icon: ShoppingBag, badge: Ruler, from: "#fef3c7", to: "#fbbf24", ink: "#78350f", accent: "#d97706" },
  "box-size-calculator": { icon: Boxes, badge: Maximize2, from: "#ffedd5", to: "#fb923c", ink: "#7c2d12", accent: "#ea580c" },
  "ecommerce-packaging-material-finder": { icon: Layers, badge: Shield, from: "#ecfccb", to: "#bef264", ink: "#365314", accent: "#65a30d" },

  // 3. PRODUCT LABELS, TAGS & BARCODES (6)
  "mrp-tag-generator": { icon: Tag, badge: IndianRupee, from: "#d1fae5", to: "#6ee7b7", ink: "#064e3b", accent: "#059669" },
  "sku-barcode-labels": { icon: Barcode, badge: Tag, from: "#f1f5f9", to: "#cbd5e1", ink: "#0f172a", accent: "#334155" },
  "serial-number-sticker-maker": { icon: Shield, badge: QrCode, from: "#e0e7ff", to: "#a5b4fc", ink: "#312e81", accent: "#4f46e5" },
  "food-label-maker": { icon: Utensils, badge: BadgeCheck, from: "#dcfce7", to: "#86efac", ink: "#14532d", accent: "#15803d" },
  "sku-id-generator": { icon: Hash, badge: Sparkles, from: "#fef9c3", to: "#fde047", ink: "#713f12", accent: "#ca8a04" },
  "wash-care-label-maker": { icon: WashingMachine, badge: Shirt, from: "#cffafe", to: "#67e8f9", ink: "#164e63", accent: "#0891b2" },

  // 4. MARKETING & RETENTION (3)
  "thank-you-card-maker": { icon: Heart, badge: Star, from: "#ffe4e6", to: "#fda4af", ink: "#881337", accent: "#e11d48" },
  "festival-poster-maker": { icon: PartyPopper, badge: Sparkles, from: "#fef3c7", to: "#fb923c", ink: "#9a3412", accent: "#ea580c" },
  "whatsapp-link-generator": { icon: MessageCircle, badge: QrCode, from: "#dcfce7", to: "#4ade80", ink: "#14532d", accent: "#16a34a" },

  // 5. CUSTOMER SUPPORT & PROTECTION (2)
  "ticket-writer": { icon: MessageSquarePlus, badge: WandSparkles, from: "#e0e7ff", to: "#818cf8", ink: "#312e81", accent: "#4f46e5" },
  "fake-email-checker": { icon: ShieldAlert, badge: MailCheck, from: "#fee2e2", to: "#f87171", ink: "#7f1d1d", accent: "#dc2626" },

  // 6. START A BUSINESS & VAULT (3)
  "ecommerce-setup-equipment": { icon: Printer, badge: Zap, from: "#ede9fe", to: "#a78bfa", ink: "#4c1d95", accent: "#7c3aed" },
  "important-websites-for-business-owners": { icon: Globe, badge: ShieldCheck, from: "#dbeafe", to: "#60a5fa", ink: "#1e3a8a", accent: "#2563eb" },
  "business-registration-documents": { icon: FolderCheck, badge: FileCheck2, from: "#d1fae5", to: "#34d399", ink: "#064e3b", accent: "#059669" },

  // 7. PROFIT, FINANCE & COSTING (10)
  "payment-reconciliation": { icon: Wallet, badge: CheckCheck, from: "#ffedd5", to: "#fdba74", ink: "#7c2d12", accent: "#ea580c" },
  "ecommerce-price-profit-calculator-india": { icon: IndianRupee, badge: TrendingUp, from: "#fef3c7", to: "#f59e0b", ink: "#78350f", accent: "#d97706" },
  "return-loss-calculator": { icon: RotateCcw, badge: IndianRupee, from: "#fee2e2", to: "#fca5a5", ink: "#7f1d1d", accent: "#dc2626" },
  "ads-report-analyzer": { icon: Megaphone, badge: ChartColumn, from: "#ede9fe", to: "#c4b5fd", ink: "#4c1d95", accent: "#7c3aed" },
  "return-report-analyzer": { icon: PackageX, badge: ClipboardList, from: "#ffe4e6", to: "#fda4af", ink: "#881337", accent: "#e11d48" },
  "weight-dispute-checker": { icon: Scale, badge: TriangleAlert, from: "#fef9c3", to: "#facc15", ink: "#713f12", accent: "#ca8a04" },
  "roas-calculator": { icon: Target, badge: Percent, from: "#dcfce7", to: "#86efac", ink: "#14532d", accent: "#16a34a" },
  "garment-costing-calculator": { icon: Shirt, badge: Ruler, from: "#fae8ff", to: "#e879f9", ink: "#701a75", accent: "#c026d3" },
  "fabric-calculator": { icon: ScrollText, badge: Scissors, from: "#e0f2fe", to: "#38bdf8", ink: "#0c4a6e", accent: "#0284c7" },
  "china-import-duty-calculator": { icon: Ship, badge: Globe, from: "#dbeafe", to: "#93c5fd", ink: "#1e3a8a", accent: "#1d4ed8" },

  // 8. BILLING, GST & BANKING (20)
  "gst-invoice-generator": { icon: ReceiptIndianRupee, badge: Printer, from: "#ccfbf1", to: "#5eead4", ink: "#134e4a", accent: "#0d9488" },
  "hsn-code-finder": { icon: BookOpenCheck, badge: SearchCheck, from: "#e0f2fe", to: "#7dd3fc", ink: "#0c4a6e", accent: "#0284c7" },
  "gst-calculator": { icon: Percent, badge: Calculator, from: "#d1fae5", to: "#6ee7b7", ink: "#064e3b", accent: "#059669" },
  "upi-qr-code-generator": { icon: QrCode, badge: IndianRupee, from: "#ede9fe", to: "#c4b5fd", ink: "#4c1d95", accent: "#7c3aed" },
  "google-review-qr-code-generator": { icon: Star, badge: QrCode, from: "#fef3c7", to: "#fcd34d", ink: "#78350f", accent: "#d97706" },
  "pdf-editor": { icon: PenTool, badge: FilePenLine, from: "#fee2e2", to: "#fca5a5", ink: "#7f1d1d", accent: "#dc2626" },
  "image-to-pdf": { icon: Camera, badge: FileOutput, from: "#e0e7ff", to: "#a5b4fc", ink: "#312e81", accent: "#4338ca" },
  "pdf-to-excel-converter": { icon: FileSpreadsheet, badge: ArrowLeftRight, from: "#dcfce7", to: "#4ade80", ink: "#14532d", accent: "#16a34a" },
  "tds-tcs-calculator": { icon: Calculator, badge: BadgePercent, from: "#ffedd5", to: "#fdba74", ink: "#7c2d12", accent: "#ea580c" },
  "letterpad-maker": { icon: FileText, badge: Sparkles, from: "#f1f5f9", to: "#94a3b8", ink: "#0f172a", accent: "#475569" },
  "business-stamp-maker": { icon: Stamp, badge: Award, from: "#dbeafe", to: "#60a5fa", ink: "#1e3a8a", accent: "#1d4ed8" },
  "ifsc-code-finder": { icon: Landmark, badge: SearchCheck, from: "#cffafe", to: "#22d3ee", ink: "#164e63", accent: "#0891b2" },
  "current-account-minimum-balance-calculator": { icon: PiggyBank, badge: IndianRupee, from: "#ecfccb", to: "#a3e635", ink: "#365314", accent: "#65a30d" },
  "business-loan-emi-calculator": { icon: Banknote, badge: CalendarDays, from: "#fef9c3", to: "#fde047", ink: "#713f12", accent: "#ca8a04" },
  "bank-statement-analyser": { icon: TrendingUp, badge: Landmark, from: "#d1fae5", to: "#34d399", ink: "#064e3b", accent: "#059669" },
  "excel-viewer-editor": { icon: Table2, badge: PenTool, from: "#dcfce7", to: "#86efac", ink: "#14532d", accent: "#15803d" },
  "bank-statement-merger": { icon: Merge, badge: FileSpreadsheet, from: "#e0e7ff", to: "#93c5fd", ink: "#1e3a8a", accent: "#2563eb" },
  "duplicate-payment-detector": { icon: CopyCheck, badge: TriangleAlert, from: "#ffe4e6", to: "#fb7185", ink: "#881337", accent: "#e11d48" },
  "job-work-challan-maker": { icon: FileOutput, badge: Factory, from: "#ffedd5", to: "#fb923c", ink: "#7c2d12", accent: "#ea580c" },
  "gstr1-vs-gstr3b-mismatch-checker": { icon: ArrowLeftRight, badge: TriangleAlert, from: "#fee2e2", to: "#f87171", ink: "#7f1d1d", accent: "#dc2626" },

  // 9. COMPLIANCE & TAX REGISTRATION (7)
  "gst-verification": { icon: BadgeCheck, badge: ShieldCheck, from: "#cffafe", to: "#67e8f9", ink: "#164e63", accent: "#0891b2" },
  "e-way-bill-checker": { icon: Route, badge: Truck, from: "#dbeafe", to: "#93c5fd", ink: "#1e3a8a", accent: "#2563eb" },
  "e-way-bill-json-generator": { icon: FileJson, badge: Route, from: "#e0e7ff", to: "#818cf8", ink: "#312e81", accent: "#4f46e5" },
  "brand-authorization-letter-maker": { icon: FilePenLine, badge: Stamp, from: "#fae8ff", to: "#f0abfc", ink: "#701a75", accent: "#a21caf" },
  "trademark-class-finder": { icon: Award, badge: SearchCheck, from: "#ede9fe", to: "#a78bfa", ink: "#4c1d95", accent: "#7c3aed" },
  "documents-to-sell-online": { icon: ListChecks, badge: FolderCheck, from: "#ccfbf1", to: "#2dd4bf", ink: "#134e4a", accent: "#0d9488" },
  "gstr1-report-maker": { icon: FileCheck2, badge: FileJson, from: "#d1fae5", to: "#34d399", ink: "#064e3b", accent: "#059669" },

  // 10. LISTING, CATALOG & AI STUDIO (9)
  "amazon-meesho-flipkart-listing-ai-autofill": { icon: Chrome, badge: Zap, from: "#ffedd5", to: "#fb923c", ink: "#7c2d12", accent: "#ea580c" },
  "meesho-bulk-listing-file-maker": { icon: Sheet, badge: SquareKanban, from: "#fae8ff", to: "#e879f9", ink: "#701a75", accent: "#c026d3" },
  "listing-analyzer": { icon: SearchCheck, badge: WandSparkles, from: "#e0e7ff", to: "#a5b4fc", ink: "#312e81", accent: "#4f46e5" },
  "meesho-shipping-charge-reducer": { icon: Minimize2, badge: Images, from: "#ffe4e6", to: "#fda4af", ink: "#881337", accent: "#e11d48" },
  "meesho-quality-score-calculator": { icon: Gauge, badge: Star, from: "#dcfce7", to: "#4ade80", ink: "#14532d", accent: "#16a34a" },
  "size-chart-maker": { icon: Ruler, badge: Shirt, from: "#e0f2fe", to: "#38bdf8", ink: "#0c4a6e", accent: "#0284c7" },
  "product-infographic-maker": { icon: LayoutGrid, badge: Sparkles, from: "#fef3c7", to: "#fbbf24", ink: "#78350f", accent: "#d97706" },
  "ecommerce-product-photo-resizer": { icon: Crop, badge: Image, from: "#f3e8ff", to: "#c084fc", ink: "#581c87", accent: "#9333ea" },
  "ecommerce-product-weight-size-recorder": { icon: Weight, badge: Ruler, from: "#ccfbf1", to: "#5eead4", ink: "#134e4a", accent: "#0d9488" },

  // 11. PRODUCT RESEARCH & BRAND LAUNCH OS (8)
  "sales-decoder": { icon: Radar, badge: Sparkles, from: "#312e81", to: "#4f46e5", ink: "#ffffff", accent: "#f0663b" },
  "bsr-sales-revenue-estimator": { icon: ChartColumn, badge: TrendingUp, from: "#1e3a8a", to: "#2563eb", ink: "#ffffff", accent: "#d97706" },
  "keyword-research-reverse-asin": { icon: KeyRound, badge: SearchCheck, from: "#fef3c7", to: "#fcd34d", ink: "#78350f", accent: "#b45309" },
  "category-brand-insights": { icon: ChartPie, badge: Award, from: "#701a75", to: "#c026d3", ink: "#ffffff", accent: "#701a75" },
  "supplier-finder-outreach": { icon: Factory, badge: MessageCircle, from: "#064e3b", to: "#059669", ink: "#ffffff", accent: "#064e3b" },
  "brand-machine-kit": { icon: Palette, badge: Sparkles, from: "#881337", to: "#e11d48", ink: "#ffffff", accent: "#be123c" },
  "launch-plan-90-day": { icon: CalendarDays, badge: CheckCheck, from: "#134e4a", to: "#0d9488", ink: "#ffffff", accent: "#0f766e" },
  "country-trending-product-finder": { icon: Flame, badge: Globe, from: "#ffedd5", to: "#fb923c", ink: "#7c2d12", accent: "#dc2626" },
};

const GROUP_FALLBACK: Record<ToolGroupId, ToolVisualSpec> = {
  shipping: { icon: Truck, from: "#e0f2fe", to: "#bae6fd", ink: "#0369a1", accent: "#0ea5e9" },
  packaging: { icon: Box, from: "#fef3c7", to: "#fde68a", ink: "#b45309", accent: "#f59e0b" },
  tags: { icon: Tag, from: "#d1fae5", to: "#a7f3d0", ink: "#047857", accent: "#10b981" },
  marketing: { icon: Sparkles, from: "#ffe4e6", to: "#fecdd3", ink: "#be123c", accent: "#f43f5e" },
  support: { icon: ShieldCheck, from: "#e0e7ff", to: "#c7d2fe", ink: "#4338ca", accent: "#6366f1" },
  start: { icon: Zap, from: "#ede9fe", to: "#ddd6fe", ink: "#6d28d9", accent: "#8b5cf6" },
  ads: { icon: IndianRupee, from: "#ffedd5", to: "#fed7aa", ink: "#c2410c", accent: "#f97316" },
  billing: { icon: ReceiptIndianRupee, from: "#ccfbf1", to: "#99f6e4", ink: "#0f766e", accent: "#14b8a6" },
  compliance: { icon: BadgeCheck, from: "#cffafe", to: "#a5f3fc", ink: "#0e7490", accent: "#06b6d4" },
  listing: { icon: Images, from: "#fae8ff", to: "#f5d0fe", ink: "#a21caf", accent: "#d946ef" },
  research: { icon: Radar, from: "#e0e7ff", to: "#bae6fd", ink: "#3730a3", accent: "#4f46e5" },
};

export const ToolIcon: React.FC<{ slug: string; group: ToolGroupId; sizeClass?: string }> = ({
  slug,
  group,
  sizeClass = "h-12 w-12",
}) => {
  const spec = TOOL_ICON_SPECS[slug] || GROUP_FALLBACK[group] || GROUP_FALLBACK.shipping;
  const MainIcon = spec.icon;
  const BadgeIcon = spec.badge;
  const isCompact = sizeClass.includes("h-10");

  return (
    <div
      className={`${sizeClass} relative grid shrink-0 place-items-center rounded-2xl shadow-xs ring-1 ring-black/5`}
      style={{
        background: `linear-gradient(135deg, ${spec.from} 0%, ${spec.to} 100%)`,
        color: spec.ink,
      }}
      aria-hidden="true"
    >
      <MainIcon className={isCompact ? "h-5 w-5" : "h-6 w-6"} strokeWidth={2.2} />
      {BadgeIcon && (
        <span
          className={`absolute -bottom-1 -right-1 grid place-items-center rounded-lg bg-white shadow-xs ring-1 ring-slate-200 ${isCompact ? "h-4 w-4" : "h-5 w-5"}`}
          style={{ color: spec.accent }}
        >
          <BadgeIcon className={isCompact ? "h-2.5 w-2.5" : "h-3 w-3"} strokeWidth={2.4} />
        </span>
      )}
    </div>
  );
};
