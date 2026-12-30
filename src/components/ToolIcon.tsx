import React from "react";
import type { ToolGroupId } from "../data/catalog";

const GROUP_PALETTE: Record<ToolGroupId, { bg1: string; bg2: string; fg: string; accent: string }> = {
  shipping: { bg1: "#e0f2fe", bg2: "#bae6fd", fg: "#0369a1", accent: "#0ea5e9" },
  packaging: { bg1: "#fef3c7", bg2: "#fde68a", fg: "#b45309", accent: "#f59e0b" },
  tags: { bg1: "#d1fae5", bg2: "#a7f3d0", fg: "#047857", accent: "#10b981" },
  marketing: { bg1: "#ffe4e6", bg2: "#fecdd3", fg: "#be123c", accent: "#f43f5e" },
  support: { bg1: "#e0e7ff", bg2: "#c7d2fe", fg: "#4338ca", accent: "#6366f1" },
  start: { bg1: "#ede9fe", bg2: "#ddd6fe", fg: "#6d28d9", accent: "#8b5cf6" },
  ads: { bg1: "#ffedd5", bg2: "#fed7aa", fg: "#c2410c", accent: "#f97316" },
  billing: { bg1: "#ccfbf1", bg2: "#99f6e4", fg: "#0f766e", accent: "#14b8a6" },
  compliance: { bg1: "#cffafe", bg2: "#a5f3fc", fg: "#0e7490", accent: "#06b6d4" },
  listing: { bg1: "#fae8ff", bg2: "#f5d0fe", fg: "#a21caf", accent: "#d946ef" },
  research: { bg1: "#e0e7ff", bg2: "#bae6fd", fg: "#3730a3", accent: "#4f46e5" },
};

function renderGlyph(slug: string, fg: string, accent: string) {
  switch (slug) {
    case "label-cropper":
    case "courier-slip-maker":
      return (
        <>
          <rect x="16" y="13" width="32" height="38" rx="4" fill="#fff" stroke={fg} strokeWidth="2.5" />
          <path d="M22 22h20M22 28h14" stroke={fg} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M20 38h24" stroke={accent} strokeWidth="3" strokeDasharray="4 3" strokeLinecap="round" />
          <circle cx="45" cy="43" r="6" fill={accent} />
          <path d="M42 43l2 2 4-4" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "shipment-report":
    case "gstr1-report-maker":
    case "payment-reconciliation":
    case "bank-statement-analyser":
    case "bank-statement-merger":
      return (
        <>
          <rect x="15" y="12" width="34" height="40" rx="5" fill="#fff" stroke={fg} strokeWidth="2.5" />
          <rect x="21" y="19" width="22" height="6" rx="2" fill={accent} />
          <path d="M21 31h22M21 37h16M21 43h12" stroke={fg} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="45" cy="44" r="6.5" fill={fg} />
          <path d="M42 44l2 2 4-4" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case "dispatch-scan-checker":
    case "sku-barcode-labels":
    case "serial-number-sticker-maker":
      return (
        <>
          <rect x="13" y="17" width="38" height="30" rx="5" fill="#fff" stroke={fg} strokeWidth="2.5" />
          <path d="M20 24v16M25 24v16M29 24v12M34 24v16M39 24v12M44 24v16" stroke={fg} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M16 32h32" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
        </>
      );
    case "packing-video-recorder":
    case "return-unpacking-video-recorder":
      return (
        <>
          <rect x="12" y="19" width="28" height="26" rx="5" fill="#fff" stroke={fg} strokeWidth="2.5" />
          <path d="M40 27l12-6v22l-12-6z" fill={accent} stroke={fg} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="22" cy="28" r="4" fill={accent} />
        </>
      );
    case "ecommerce-warehouse-location-optimisation":
    case "address-pincode-checker":
      return (
        <>
          <path d="M32 13c-8.8 0-16 6.8-16 15.2 0 11 16 23.8 16 23.8s16-12.8 16-23.8C48 19.8 40.8 13 32 13z" fill="#fff" stroke={fg} strokeWidth="2.5" />
          <circle cx="32" cy="28" r="6" fill={accent} />
        </>
      );
    case "shipping-rate-calculator":
    case "volumetric-weight-calculator":
    case "export-cost-calculator":
    case "china-import-duty-calculator":
    case "gst-calculator":
    case "roas-calculator":
    case "return-loss-calculator":
    case "ecommerce-price-profit-calculator-india":
    case "business-loan-emi-calculator":
    case "current-account-minimum-balance-calculator":
    case "tds-tcs-calculator":
    case "meesho-quality-score-calculator":
      return (
        <>
          <rect x="16" y="11" width="32" height="42" rx="5" fill="#fff" stroke={fg} strokeWidth="2.5" />
          <rect x="21" y="16" width="22" height="10" rx="2" fill={accent} />
          <circle cx="24" cy="33" r="2.3" fill={fg} />
          <circle cx="32" cy="33" r="2.3" fill={fg} />
          <circle cx="40" cy="33" r="2.3" fill={fg} />
          <circle cx="24" cy="41" r="2.3" fill={fg} />
          <circle cx="32" cy="41" r="2.3" fill={fg} />
          <rect x="37.5" y="38.5" width="5" height="9" rx="2" fill={accent} />
        </>
      );
    case "fragile-sticker-maker":
    case "polybag-size-calculator":
    case "box-size-calculator":
    case "ecommerce-packaging-material-finder":
      return (
        <>
          <path d="M16 23l16-9 16 9v18l-16 9-16-9V23z" fill="#fff" stroke={fg} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M16 23l16 9 16-9M32 32v18" stroke={fg} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M24 18.5l16 9" stroke={accent} strokeWidth="3" strokeLinecap="round" />
        </>
      );
    case "mrp-tag-generator":
    case "food-label-maker":
    case "wash-care-label-maker":
      return (
        <>
          <path d="M16 20l14-6h18v18L34 46 16 28V20z" fill="#fff" stroke={fg} strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="39" cy="22" r="3" fill={accent} />
          <path d="M23 30l9 9M27 25l9 9" stroke={fg} strokeWidth="2.3" strokeLinecap="round" />
        </>
      );
    case "upi-qr-code-generator":
    case "google-review-qr-code-generator":
      return (
        <>
          <rect x="14" y="14" width="36" height="36" rx="5" fill="#fff" stroke={fg} strokeWidth="2.5" />
          <rect x="19" y="19" width="9" height="9" rx="1.5" stroke={fg} strokeWidth="2.5" />
          <rect x="36" y="19" width="9" height="9" rx="1.5" stroke={fg} strokeWidth="2.5" />
          <rect x="19" y="36" width="9" height="9" rx="1.5" stroke={fg} strokeWidth="2.5" />
          <rect x="36" y="36" width="9" height="9" rx="2" fill={accent} />
        </>
      );
    case "gst-invoice-generator":
    case "job-work-challan-maker":
    case "letterpad-maker":
    case "brand-authorization-letter-maker":
      return (
        <>
          <path d="M16 12h24l8 8v32H16V12z" fill="#fff" stroke={fg} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M40 12v8h8" stroke={fg} strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="21" y="24" width="22" height="5" rx="1.5" fill={accent} />
          <path d="M21 34h22M21 40h16M21 46h10" stroke={fg} strokeWidth="2.3" strokeLinecap="round" />
        </>
      );
    case "thank-you-card-maker":
    case "festival-poster-maker":
      return (
        <>
          <rect x="14" y="16" width="36" height="32" rx="5" fill="#fff" stroke={fg} strokeWidth="2.5" />
          <path d="M32 39s-9-5.6-9-11.4c0-3 2.3-5.1 5-5.1 1.8 0 3.3 1 4 2.4.7-1.4 2.2-2.4 4-2.4 2.7 0 5 2.1 5 5.1C41 33.4 32 39 32 39z" fill={accent} />
        </>
      );
    case "whatsapp-link-generator":
    case "cod-confirmation-tool":
      return (
        <>
          <path d="M32 13c-10.5 0-19 7.8-19 17.5 0 3.8 1.3 7.3 3.5 10.2L14 50l9.8-2.6c2.5 1 5.3 1.6 8.2 1.6 10.5 0 19-7.8 19-17.5S42.5 13 32 13z" fill="#fff" stroke={fg} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M26 26c1.5 4.2 5.2 7.8 9.4 9.2l2.8-2.5 3.8 2.2c-1 2.7-3.4 4.1-6 4.1-7.4 0-14-6.6-14-14 0-2.6 1.4-5 4-6l2 3.8-2 3.2z" fill={accent} />
        </>
      );
    case "listing-analyzer":
    case "hsn-code-finder":
    case "trademark-class-finder":
    case "documents-to-sell-online":
    case "gst-verification":
    case "ifsc-code-finder":
    case "fake-email-checker":
      return (
        <>
          <circle cx="29" cy="29" r="13" fill="#fff" stroke={fg} strokeWidth="2.8" />
          <path d="M39 39l11 11" stroke={fg} strokeWidth="4" strokeLinecap="round" />
          <path d="M24 29l3.5 3.5 6.5-7" stroke={accent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "product-infographic-maker":
    case "ecommerce-product-photo-resizer":
    case "size-chart-maker":
    case "meesho-shipping-charge-reducer":
      return (
        <>
          <rect x="13" y="15" width="38" height="34" rx="5" fill="#fff" stroke={fg} strokeWidth="2.5" />
          <circle cx="24" cy="25" r="4" fill={accent} />
          <path d="M16 44l10-10 7 6 6-7 9 11H16z" fill={fg} opacity="0.85" />
        </>
      );
    case "sales-decoder":
    case "bsr-sales-revenue-estimator":
    case "category-brand-insights":
      return (
        <>
          <rect x="14" y="14" width="36" height="36" rx="6" fill="#fff" stroke={fg} strokeWidth="2.5" />
          <path d="M21 40v-8M29 40V26M37 40v-11M44 40V22" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="44" cy="20" r="3" fill={fg} />
        </>
      );
    case "keyword-research-reverse-asin":
    case "supplier-finder-outreach":
      return (
        <>
          <circle cx="28" cy="28" r="12" fill="#fff" stroke={fg} strokeWidth="2.6" />
          <path d="M37 37l12 12" stroke={accent} strokeWidth="4" strokeLinecap="round" />
          <path d="M22 28h12M28 22v12" stroke={fg} strokeWidth="2.4" strokeLinecap="round" />
        </>
      );
    case "brand-machine-kit":
    case "launch-plan-90-day":
      return (
        <>
          <rect x="14" y="14" width="36" height="36" rx="8" fill="#fff" stroke={fg} strokeWidth="2.5" />
          <path d="M32 20l3.5 7.5 8 1-6 5.6 1.5 8-7-3.8-7 3.8 1.5-8-6-5.6 8-1z" fill={accent} />
        </>
      );
    case "country-trending-product-finder":
      return (
        <>
          <circle cx="32" cy="32" r="18" fill="#fff" stroke={fg} strokeWidth="2.5" />
          <ellipse cx="32" cy="32" rx="9" ry="18" stroke={fg} strokeWidth="2" />
          <path d="M15 32h34M22 44l8-8 6 5 10-12" stroke={accent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    default:
      return (
        <>
          <rect x="15" y="14" width="34" height="36" rx="6" fill="#fff" stroke={fg} strokeWidth="2.5" />
          <rect x="21" y="21" width="22" height="7" rx="2" fill={accent} />
          <path d="M21 34h16M21 41h22" stroke={fg} strokeWidth="2.5" strokeLinecap="round" />
        </>
      );
  }
}

export const ToolIcon: React.FC<{ slug: string; group: ToolGroupId; sizeClass?: string }> = ({
  slug,
  group,
  sizeClass = "h-12 w-12",
}) => {
  const pal = GROUP_PALETTE[group] || GROUP_PALETTE.shipping;
  const gradId = `sk-${slug}`;

  return (
    <svg
      viewBox="0 0 64 64"
      className={`${sizeClass} shrink-0 rounded-2xl shadow-xs`}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={pal.bg1} />
          <stop offset="100%" stopColor={pal.bg2} />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gradId})`} />
      {renderGlyph(slug, pal.fg, pal.accent)}
    </svg>
  );
};
