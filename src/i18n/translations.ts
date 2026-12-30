import { useCallback, useEffect, useState } from "react";
import { loadSellerProfile, saveSellerProfile } from "../engines/sellerProfile";
import type { ToolGroupId } from "../data/catalog";

export type LangMode = "en" | "hinglish";

const LANG_EVENT = "sellerking-profile-updated";

/**
 * React hook synced with localStorage (`sk_seller_vault_v1.langMode`) and custom
 * window events so clicking EN / HINGLISH anywhere updates every visible view instantly.
 */
export function useLangMode(): [LangMode, (next?: LangMode) => void] {
  const [lang, setLang] = useState<LangMode>(() => loadSellerProfile().langMode);

  useEffect(() => {
    const sync = () => {
      const current = loadSellerProfile().langMode;
      setLang(current);
      if (typeof document !== "undefined") {
        document.documentElement.dataset.langMode = current;
      }
    };
    sync();
    window.addEventListener(LANG_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(LANG_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const setOrToggle = useCallback((explicit?: LangMode) => {
    const current = loadSellerProfile().langMode;
    const next: LangMode = explicit ?? (current === "en" ? "hinglish" : "en");
    saveSellerProfile({ langMode: next });
    setLang(next);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.langMode = next;
    }
  }, []);

  return [lang, setOrToggle];
}

export const CATEGORY_HINGLISH: Record<ToolGroupId, { name: string; description: string }> = {
  shipping: {
    name: "Shipping aur Dispatch",
    description: "4×6 label crop, handover sheet, AWB barcode scan, packing video aur courier rates",
  },
  packaging: {
    name: "Packing aur Box Size",
    description: "Fragile stickers, polybag naap, 3-ply/5-ply box size aur bubble wrap finder",
  },
  tags: {
    name: "MRP aur Barcode Tags",
    description: "Legal Metrology MRP stickers, Code128/EAN-13 barcodes, FSSAI aur wash-care labels",
  },
  marketing: {
    name: "Marketing aur Review Cards",
    description: "Thank-You review cards, festive sale posters, WhatsApp order links aur QR buttons",
  },
  support: {
    name: "Claim aur Scam Shield",
    description: "SAFE-T / SPF / Meesho claim ticket writer aur nakli marketplace email checker",
  },
  start: {
    name: "Business Setup Guide",
    description: "Printer/scale hardware checklist, sarkari .gov.in portals aur GST registration guide",
  },
  ads: {
    name: "Profit, Fees aur Ads",
    description: "Payment settlement hisab, GST ITC ke saath selling price, RTO loss aur weight dispute",
  },
  billing: {
    name: "Billing, GST aur Bank",
    description: "GST invoice, HSN code, PDF/Excel converter, bank statement merger aur TDS/TCS",
  },
  compliance: {
    name: "GST aur Legal Rules",
    description: "GSTIN verify, E-Way Bill JSON, GSTR-1 builder, Brand NOC aur Trademark search",
  },
  listing: {
    name: "Catalog, Photo aur SEO",
    description: "Chrome Extension autofill, Meesho/Flipkart bulk Excel, photo resize aur size chart",
  },
  research: {
    name: "Product Research aur Launch",
    description: "Sales Decoder, BSR Estimator, Reverse ASIN Keywords, Country Google Trends aur 90-Day Plan",
  },
};

export const UI_COPY = {
  en: {
    topOpenBadge: "100% OPEN ACCESS",
    topOpenText: "All 85 Seller Tools + Research & Launch OS — Free & No Login Required",
    browseAll: "Browse All Tools",
    browseMegaHeading: "All 85 Tools across 11 Categories",
    searchNavPlaceholder: "Search 85 tools (Ctrl + K)...",
    searchEmpty: "No tool matched",
    businessVault: "Business Vault",
    installApp: "Install App",
    addToChrome: "Add to Chrome",
    extMobile: "Extension",
    githubProfile: "GitHub",
    menuTitle: "SellerKing Menu",
    langToggleBtn: "EN",
    countryAutoLabel: "Auto Country:",
    countryManualLabel: "Selected Country:",
    countryResetAuto: "Reset Auto",
    countryLiveTrendsBtn: "Live Trends",
    heroChipCount: "85 Free E-Commerce Seller Tools",
    heroChipOpen: "No Login · No Daily Cap",
    heroTasksSuffix: "live tasks run",
    heroSearchPlaceholder: "Filter 85 tools (e.g. Country Trends, Sales Decoder, BSR, label, GST)...",
    heroBrowseBtn: "Browse 85 Tools",
    heroMarketHubs: "Marketplace Hubs:",
    popularTitle: "Most Popular Tools",
    popularAction: "1-Click Open",
    coreToolsTitle: "Top 3 Core Seller Tools",
    coreToolsSub: "Start with Label Cropping, Selling Price, and Profit & Loss — all remaining 82 tools follow below.",
    allCategoriesBtn: "All Categories",
    faqTitle: "Frequently Asked Questions for Indian Online Sellers",
    tooltipEyebrow: "What This Tool Does",
    tooltipBrowserOnly: "100% Browser-Only",
    tooltipHybrid: "Live API + Browser",
    toolAllBack: "All 85 Tools",
    toolFreeOpen: "Free · No Login Required",
    toolWorkflowHeading: "Recommended Next Workflow Steps",
    toolRatePrefix: "Rate",
    footerDesc:
      "85 browser-first e-commerce tools + Research & Brand OS + Universal Chrome Extension for Indian sellers on Meesho, Flipkart, Amazon, Myntra & D2C stores.",
    footerExtHintPrefix: "Need browser autofill & Best Sellers scanner? Click",
    footerPopular: "Popular Tools",
    footerMarkets: "Marketplace Hubs",
    footerPlatform: "Platform & Privacy",
    extModalTitle: "Add SellerKing Extension to Chrome",
    extModalSub: "Universal MV3 Copilot · Amazon, Flipkart, Meesho, Myntra, Shopify & WooCommerce",
    extDownloadBtn: "Download Extension (.zip)",
  },
  hinglish: {
    topOpenBadge: "100% FREE & OPEN",
    topOpenText: "Sabhi 85 Seller Tools + Research Studio — Bilkul Free, Bina Login Ke",
    browseAll: "Sabhi Tools Dekhein",
    browseMegaHeading: "11 Categories Mein Sabhi 85 Tools",
    searchNavPlaceholder: "85 tools search karein (Ctrl + K)...",
    searchEmpty: "Koi matching tool nahi mila:",
    businessVault: "Business Vault",
    installApp: "App Install",
    addToChrome: "Chrome Mein Lagayein",
    extMobile: "Extension",
    githubProfile: "GitHub",
    menuTitle: "SellerKing Menu",
    langToggleBtn: "HINGLISH",
    countryAutoLabel: "Auto Desh:",
    countryManualLabel: "Chuna Hua Desh:",
    countryResetAuto: "Auto Detect Karein",
    countryLiveTrendsBtn: "Aaj Ke Trends",
    heroChipCount: "85 Free E-Commerce Seller Tools",
    heroChipOpen: "Bina Login · Roz Free Use",
    heroTasksSuffix: "tasks ab tak complete",
    heroSearchPlaceholder: "Tool khojein (jaise Country Trends, Sales Decoder, BSR, label, GST)...",
    heroBrowseBtn: "Sabhi 85 Tools Dekhein",
    heroMarketHubs: "Marketplace Guides:",
    popularTitle: "Sabse Zyada Use Hone Wale Tools",
    popularAction: "1-Click Mein Kholein",
    coreToolsTitle: "Top 3 Zaroori Seller Tools",
    coreToolsSub: "Sabse pehle Label Cropper, Price Calculator aur Profit & Loss — baaki 82 tools neeche diye gaye hain.",
    allCategoriesBtn: "Sabhi Categories",
    faqTitle: "Online Sellers Ke Aam Sawal aur Jawab (FAQ)",
    tooltipEyebrow: "Ye Tool Kya Karta Hai",
    tooltipBrowserOnly: "100% Browser Mein Safe",
    tooltipHybrid: "Live Server + Browser",
    toolAllBack: "Sabhi 85 Tools",
    toolFreeOpen: "Bilkul Free · Bina Login",
    toolWorkflowHeading: "Agle Useful Steps (Workflow Chain)",
    toolRatePrefix: "Rating dein:",
    footerDesc:
      "Meesho, Flipkart, Amazon, Myntra aur Shopify sellers ke liye 85 free tools + Product Research + ek universal Chrome Extension.",
    footerExtHintPrefix: "Auto-fill aur Best Sellers scanner chahiye? Upar",
    footerPopular: "Popular Tools",
    footerMarkets: "Marketplace Tools",
    footerPlatform: "Platform aur Privacy",
    extModalTitle: "Chrome Mein SellerKing Extension Lagayein",
    extModalSub: "Ek hi MV3 Extension · Amazon, Flipkart, Meesho, Myntra, Shopify aur WooCommerce ke liye",
    extDownloadBtn: "Extension ZIP Download Karein (.zip)",
  },
} as const;
