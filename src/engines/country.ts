import { useCallback, useEffect, useState } from "react";

export interface CountryMarketplaceMeta {
  geo: string;
  name: string;
  amazonDomain: string;
  marketplaceId: string;
  currency: string;
  bestSellersUrl: string;
  moversUrl: string;
  defaultKeyword: string;
  extraPortals?: Array<{ label: string; url: string }>;
}

export interface CountryState {
  mode: "auto" | "manual";
  geo: string;
  detectedGeo: string;
}

const COUNTRY_STORAGE_KEY = "sk_country_pref_v1";
const COUNTRY_EVENT = "sellerking-country-updated";

/** Priority marketplace configurations for dedicated Amazon regions & currencies */
export const FEATURED_COUNTRY_META: Record<
  string,
  {
    name: string;
    amazonDomain: string;
    marketplaceId: string;
    currency: string;
    defaultKeyword: string;
    extraPortals?: Array<{ label: string; url: string }>;
  }
> = {
  IN: {
    name: "India",
    amazonDomain: "amazon.in",
    marketplaceId: "amazon.in",
    currency: "₹",
    defaultKeyword: "cotton kurti",
    extraPortals: [
      { label: "Flipkart Top Selling", url: "https://www.flipkart.com/search?q=bestseller+trending&sort=popularity" },
      { label: "Meesho Popular Finds", url: "https://www.meesho.com/search?q=trending" },
    ],
  },
  US: { name: "United States", amazonDomain: "amazon.com", marketplaceId: "amazon.com", currency: "$", defaultKeyword: "wireless earbuds" },
  GB: { name: "United Kingdom", amazonDomain: "amazon.co.uk", marketplaceId: "amazon.co.uk", currency: "£", defaultKeyword: "dehumidifier" },
  AE: { name: "United Arab Emirates", amazonDomain: "amazon.ae", marketplaceId: "amazon.ae", currency: "AED", defaultKeyword: "oud diffuser" },
  DE: { name: "Germany", amazonDomain: "amazon.de", marketplaceId: "amazon.de", currency: "€", defaultKeyword: "laptop stand" },
  CA: { name: "Canada", amazonDomain: "amazon.ca", marketplaceId: "amazon.ca", currency: "CA$", defaultKeyword: "travel mug" },
  AU: { name: "Australia", amazonDomain: "amazon.com.au", marketplaceId: "amazon.com.au", currency: "A$", defaultKeyword: "cooler bag" },
  SG: { name: "Singapore", amazonDomain: "amazon.sg", marketplaceId: "amazon.sg", currency: "S$", defaultKeyword: "usb fan" },
  SA: { name: "Saudi Arabia", amazonDomain: "amazon.sa", marketplaceId: "amazon.sa", currency: "SAR", defaultKeyword: "garment steamer" },
  JP: { name: "Japan", amazonDomain: "amazon.co.jp", marketplaceId: "amazon.co.jp", currency: "¥", defaultKeyword: "eco bag" },
  FR: { name: "France", amazonDomain: "amazon.fr", marketplaceId: "amazon.fr", currency: "€", defaultKeyword: "sac voyage" },
  IT: { name: "Italy", amazonDomain: "amazon.it", marketplaceId: "amazon.it", currency: "€", defaultKeyword: "friggitrice aria" },
  ES: { name: "Spain", amazonDomain: "amazon.es", marketplaceId: "amazon.es", currency: "€", defaultKeyword: "botella termica" },
  NL: { name: "Netherlands", amazonDomain: "amazon.nl", marketplaceId: "amazon.nl", currency: "€", defaultKeyword: "bureau lamp" },
  SE: { name: "Sweden", amazonDomain: "amazon.se", marketplaceId: "amazon.se", currency: "kr", defaultKeyword: "vattenflaska" },
  PL: { name: "Poland", amazonDomain: "amazon.pl", marketplaceId: "amazon.pl", currency: "zł", defaultKeyword: "organizer biurko" },
  BE: { name: "Belgium", amazonDomain: "amazon.com.be", marketplaceId: "amazon.com.be", currency: "€", defaultKeyword: "sac sport" },
  TR: { name: "Turkey", amazonDomain: "amazon.com.tr", marketplaceId: "amazon.com.tr", currency: "₺", defaultKeyword: "termos kupa" },
  BR: { name: "Brazil", amazonDomain: "amazon.com.br", marketplaceId: "amazon.com.br", currency: "R$", defaultKeyword: "garrafa termica" },
  MX: { name: "Mexico", amazonDomain: "amazon.com.mx", marketplaceId: "amazon.com.mx", currency: "MX$", defaultKeyword: "audifonos" },
  EG: { name: "Egypt", amazonDomain: "amazon.eg", marketplaceId: "amazon.eg", currency: "E£", defaultKeyword: "power bank" },
  IE: { name: "Ireland", amazonDomain: "amazon.ie", marketplaceId: "amazon.co.uk", currency: "€", defaultKeyword: "desk organizer" },
};

const EXTRA_CURRENCY_MAP: Record<string, string> = {
  PK: "Rs",
  BD: "৳",
  LK: "Rs",
  NP: "Rs",
  ID: "Rp",
  MY: "RM",
  TH: "฿",
  VN: "₫",
  PH: "₱",
  KR: "₩",
  CN: "¥",
  HK: "HK$",
  TW: "NT$",
  NZ: "NZ$",
  ZA: "R",
  NG: "₦",
  KE: "KSh",
  CH: "CHF",
  NO: "kr",
  DK: "kr",
  QA: "QAR",
  KW: "KWD",
  OM: "OMR",
  BH: "BHD",
  IL: "₪",
};

/** Complete ISO 3166-1 alpha-2 country list so sellers in any country can auto-detect or manually pick */
export const ALL_ISO_CODES = [
  "AF", "AL", "DZ", "AD", "AO", "AG", "AR", "AM", "AU", "AT", "AZ", "BS", "BH", "BD", "BB", "BY", "BE", "BZ", "BJ", "BT",
  "BO", "BA", "BW", "BR", "BN", "BG", "BF", "BI", "CV", "KH", "CM", "CA", "CF", "TD", "CL", "CN", "CO", "KM", "CG", "CD",
  "CR", "CI", "HR", "CU", "CY", "CZ", "DK", "DJ", "DM", "DO", "EC", "EG", "SV", "GQ", "ER", "EE", "SZ", "ET", "FJ", "FI",
  "FR", "GA", "GM", "GE", "DE", "GH", "GR", "GD", "GT", "GN", "GW", "GY", "HT", "HN", "HK", "HU", "IS", "IN", "ID", "IR",
  "IQ", "IE", "IL", "IT", "JM", "JP", "JO", "KZ", "KE", "KI", "KP", "KR", "KW", "KG", "LA", "LV", "LB", "LS", "LR", "LY",
  "LI", "LT", "LU", "MO", "MG", "MW", "MY", "MV", "ML", "MT", "MH", "MR", "MU", "MX", "FM", "MD", "MC", "MN", "ME", "MA",
  "MZ", "MM", "NA", "NR", "NP", "NL", "NZ", "NI", "NE", "NG", "MK", "NO", "OM", "PK", "PW", "PS", "PA", "PG", "PY", "PE",
  "PH", "PL", "PT", "PR", "QA", "RO", "RU", "RW", "KN", "LC", "VC", "WS", "SM", "ST", "SA", "SN", "RS", "SC", "SL", "SG",
  "SK", "SI", "SB", "SO", "ZA", "SS", "ES", "LK", "SD", "SR", "SE", "CH", "SY", "TW", "TJ", "TZ", "TH", "TL", "TG", "TO",
  "TT", "TN", "TR", "TM", "TV", "UG", "UA", "AE", "GB", "US", "UY", "UZ", "VU", "VA", "VE", "VN", "YE", "ZM", "ZW",
] as const;

export const TOP_ECOM_GEOS = ["IN", "US", "GB", "AE", "DE", "CA", "AU", "SG", "SA", "JP", "FR", "IT", "ES", "BR", "MX"] as const;

const REGION_DISPLAY =
  typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function"
    ? new Intl.DisplayNames(["en"], { type: "region" })
    : null;

export function resolveCountryName(geo: string): string {
  const code = String(geo || "IN").toUpperCase();
  if (FEATURED_COUNTRY_META[code]) return FEATURED_COUNTRY_META[code].name;
  try {
    const resolved = REGION_DISPLAY?.of(code);
    if (resolved && resolved !== code) return resolved;
  } catch {
    // fallback below
  }
  return code;
}

export function getCountryMeta(rawGeo: string): CountryMarketplaceMeta {
  const geo = String(rawGeo || "IN").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2) || "IN";
  const featured = FEATURED_COUNTRY_META[geo];
  if (featured) {
    return {
      geo,
      name: featured.name,
      amazonDomain: featured.amazonDomain,
      marketplaceId: featured.marketplaceId,
      currency: featured.currency,
      bestSellersUrl: `https://www.${featured.amazonDomain}/gp/bestsellers`,
      moversUrl: `https://www.${featured.amazonDomain}/gp/movers-and-shakers`,
      defaultKeyword: featured.defaultKeyword,
      extraPortals: featured.extraPortals,
    };
  }
  const euEuroGeos = new Set(["AT", "FI", "GR", "LU", "PT", "SK", "SI", "EE", "LV", "LT", "CY", "MT", "HR", "MC", "AD", "SM", "VA"]);
  const currency = EXTRA_CURRENCY_MAP[geo] || (euEuroGeos.has(geo) ? "€" : "$");
  return {
    geo,
    name: resolveCountryName(geo),
    amazonDomain: "amazon.com",
    marketplaceId: "amazon.com",
    currency,
    bestSellersUrl: "https://www.amazon.com/gp/bestsellers",
    moversUrl: "https://www.amazon.com/gp/movers-and-shakers",
    defaultKeyword: "trending gadgets",
  };
}

export const ALL_COUNTRIES: CountryMarketplaceMeta[] = [...ALL_ISO_CODES]
  .map((code) => getCountryMeta(code))
  .sort((a, b) => a.name.localeCompare(b.name));

export const TOP_ECOM_COUNTRIES: CountryMarketplaceMeta[] = TOP_ECOM_GEOS.map((code) => getCountryMeta(code));

/** IANA Timezone -> ISO Alpha-2 map for accurate zero-permission country detection */
const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  "Asia/Kolkata": "IN",
  "Asia/Calcutta": "IN",
  "Asia/Dubai": "AE",
  "Asia/Muscat": "OM",
  "Asia/Riyadh": "SA",
  "Asia/Qatar": "QA",
  "Asia/Bahrain": "BH",
  "Asia/Kuwait": "KW",
  "Asia/Singapore": "SG",
  "Asia/Tokyo": "JP",
  "Asia/Karachi": "PK",
  "Asia/Dhaka": "BD",
  "Asia/Colombo": "LK",
  "Asia/Kathmandu": "NP",
  "Asia/Katmandu": "NP",
  "Asia/Kuala_Lumpur": "MY",
  "Asia/Jakarta": "ID",
  "Asia/Bangkok": "TH",
  "Asia/Ho_Chi_Minh": "VN",
  "Asia/Saigon": "VN",
  "Asia/Manila": "PH",
  "Asia/Seoul": "KR",
  "Asia/Shanghai": "CN",
  "Asia/Hong_Kong": "HK",
  "Asia/Taipei": "TW",
  "Asia/Jerusalem": "IL",
  "Europe/London": "GB",
  "Europe/Dublin": "IE",
  "Europe/Berlin": "DE",
  "Europe/Paris": "FR",
  "Europe/Rome": "IT",
  "Europe/Madrid": "ES",
  "Europe/Amsterdam": "NL",
  "Europe/Brussels": "BE",
  "Europe/Stockholm": "SE",
  "Europe/Warsaw": "PL",
  "Europe/Istanbul": "TR",
  "Europe/Zurich": "CH",
  "Europe/Vienna": "AT",
  "Europe/Lisbon": "PT",
  "Europe/Oslo": "NO",
  "Europe/Copenhagen": "DK",
  "Europe/Helsinki": "FI",
  "Europe/Athens": "GR",
  "Europe/Bucharest": "RO",
  "Europe/Prague": "CZ",
  "Europe/Budapest": "HU",
  "Europe/Kiev": "UA",
  "Europe/Kyiv": "UA",
  "Europe/Moscow": "RU",
  "America/New_York": "US",
  "America/Chicago": "US",
  "America/Denver": "US",
  "America/Los_Angeles": "US",
  "America/Phoenix": "US",
  "America/Anchorage": "US",
  "Pacific/Honolulu": "US",
  "America/Toronto": "CA",
  "America/Vancouver": "CA",
  "America/Montreal": "CA",
  "America/Edmonton": "CA",
  "America/Winnipeg": "CA",
  "America/Halifax": "CA",
  "America/Sao_Paulo": "BR",
  "America/Mexico_City": "MX",
  "America/Cancun": "MX",
  "America/Monterrey": "MX",
  "America/Buenos_Aires": "AR",
  "America/Argentina/Buenos_Aires": "AR",
  "America/Santiago": "CL",
  "America/Bogota": "CO",
  "America/Lima": "PE",
  "Pacific/Auckland": "NZ",
  "Africa/Cairo": "EG",
  "Africa/Johannesburg": "ZA",
  "Africa/Lagos": "NG",
  "Africa/Nairobi": "KE",
  "Africa/Casablanca": "MA",
};

/**
 * Automatically detects the user's country inside the browser with zero permissions or IP tracking.
 * Prefers IANA timezone first (handles en-US browsers used in India/UAE/UK accurately),
 * then inspects navigator.languages / navigator.language region subtags.
 */
export function detectAutoCountryGeo(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) {
      if (TIMEZONE_TO_COUNTRY[tz]) return TIMEZONE_TO_COUNTRY[tz];
      if (tz.startsWith("Australia/")) return "AU";
      if (tz.startsWith("America/Argentina/")) return "AR";
      if (tz.startsWith("America/Indiana/") || tz.startsWith("America/Kentucky/")) return "US";
    }
  } catch {
    // ignore
  }

  try {
    const langs =
      typeof navigator !== "undefined"
        ? [...(navigator.languages || []), navigator.language].filter(Boolean)
        : [];
    for (const lang of langs) {
      const match = String(lang).match(/[-_]([A-Za-z]{2})\b/);
      if (match) {
        const code = match[1].toUpperCase();
        if ((ALL_ISO_CODES as readonly string[]).includes(code)) return code;
      }
    }
  } catch {
    // ignore
  }

  return "IN";
}

export function loadCountryState(): CountryState {
  const detectedGeo = detectAutoCountryGeo();
  try {
    const raw = localStorage.getItem(COUNTRY_STORAGE_KEY);
    if (!raw) return { mode: "auto", geo: detectedGeo, detectedGeo };
    const parsed = JSON.parse(raw) as Partial<CountryState>;
    if (parsed.mode === "manual" && parsed.geo) {
      const normalized = parsed.geo.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2);
      if ((ALL_ISO_CODES as readonly string[]).includes(normalized)) {
        return { mode: "manual", geo: normalized, detectedGeo };
      }
    }
  } catch {
    // fallback to auto
  }
  return { mode: "auto", geo: detectedGeo, detectedGeo };
}

export function setCountryManual(geo: string): CountryState {
  const detectedGeo = detectAutoCountryGeo();
  const clean = String(geo || detectedGeo).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2) || detectedGeo;
  const next: CountryState = { mode: "manual", geo: clean, detectedGeo };
  try {
    localStorage.setItem(COUNTRY_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(COUNTRY_EVENT, { detail: next }));
  } catch {
    // ignore storage quota error
  }
  return next;
}

export function resetCountryToAuto(): CountryState {
  const detectedGeo = detectAutoCountryGeo();
  const next: CountryState = { mode: "auto", geo: detectedGeo, detectedGeo };
  try {
    localStorage.removeItem(COUNTRY_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(COUNTRY_EVENT, { detail: next }));
  } catch {
    // ignore
  }
  return next;
}

export function useCountryState() {
  const [state, setState] = useState<CountryState>(() => loadCountryState());

  useEffect(() => {
    const onSync = () => setState(loadCountryState());
    window.addEventListener(COUNTRY_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(COUNTRY_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, []);

  const selectCountry = useCallback((geo: string) => {
    setState(setCountryManual(geo));
  }, []);

  const resetAuto = useCallback(() => {
    setState(resetCountryToAuto());
  }, []);

  return {
    ...state,
    meta: getCountryMeta(state.geo),
    selectCountry,
    resetAuto,
  };
}
