import {
  HSN_DATABASE,
  INDIA_STATES_EWAY,
  OFFICIAL_EMAIL_DOMAINS,
  TRADEMARK_CLASSES,
} from "../data/complianceData";
import { parseCsvText } from "./csvXlsx";

const GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

const EXTRA_GST_STATES: Record<string, string> = {
  "28": "Andhra Pradesh (Old Code)",
  "97": "Other Territory",
  "99": "Centre Jurisdiction",
};

export function validateGstinSyntax(raw: string) {
  const gstin = String(raw || "")
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .slice(0, 15);
  if (gstin.length < 15) return { ok: false as const, gstin, error: "Enter all 15 characters of the GSTIN." };
  const code = gstin.slice(0, 2);
  const st = INDIA_STATES_EWAY.find((s) => s.code === code);
  const stateName = st?.name || EXTRA_GST_STATES[code];
  if (!stateName) return { ok: false as const, gstin, error: `Invalid GST state code “${code}”.` };
  if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(gstin.slice(2, 12))) {
    return { ok: false as const, gstin, error: "Characters 3–12 must form a valid PAN." };
  }
  if (!/^[1-9A-Z]Z[0-9A-Z]$/.test(gstin.slice(12))) {
    return { ok: false as const, gstin, error: "Characters 13–14 must match entity count (1–9/A–Z) followed by ‘Z’." };
  }
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const val = GSTIN_CHARS.indexOf(gstin[i]);
    const prod = val * (i % 2 === 1 ? 2 : 1);
    sum += Math.floor(prod / 36) + (prod % 36);
  }
  const chk = GSTIN_CHARS[(36 - (sum % 36)) % 36];
  if (chk !== gstin[14]) {
    return { ok: false as const, gstin, error: `Check digit mismatch: expected '${chk}', got '${gstin[14]}'.` };
  }
  return {
    ok: true as const,
    gstin,
    stateCode: code,
    stateName,
    pan: gstin.slice(2, 12),
  };
}

export function checkEwayBill(params: {
  fromState: string;
  toState: string;
  value: number;
  distanceKm: number;
  overDimensional: boolean;
  generatedAtIso: string;
}) {
  const safeVal = Math.max(0, Number.isFinite(params.value) ? params.value : 0);
  const sameState = params.fromState === params.toState;
  const stRule = INDIA_STATES_EWAY.find((s) => s.name === params.fromState);
  const limit = sameState ? stRule?.intraLimit ?? 50000 : 50000;
  const needed = safeVal > limit;
  const kmPerDay = params.overDimensional ? 20 : 200;
  const days = Math.max(1, Math.ceil(Math.max(1, Number.isFinite(params.distanceKm) ? params.distanceKm : 1) / kmPerDay));

  const parsedStart = new Date(params.generatedAtIso || Date.now());
  const start = Number.isNaN(parsedStart.getTime()) ? new Date() : parsedStart;
  const expiry = new Date(start);
  expiry.setDate(expiry.getDate() + days);
  expiry.setHours(23, 59, 0, 0);

  return {
    sameState,
    limit,
    needed,
    days,
    kmPerDay,
    expiryFormatted: expiry.toLocaleString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }),
    ruleNote: sameState ? stRule?.note || "" : "Inter-state consignment over ₹50,000 requires an E-way Bill nationwide.",
  };
}

function formatIndianIntegerWords(n: number): string {
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const twoDigits = (x: number): string => (x < 20 ? ones[x] : `${tens[Math.floor(x / 10)]}${x % 10 ? " " + ones[x % 10] : ""}`);
  const parts: string[] = [];
  let rem = n;
  const crore = Math.floor(rem / 10000000);
  rem %= 10000000;
  const lakh = Math.floor(rem / 100000);
  rem %= 100000;
  const thousand = Math.floor(rem / 1000);
  rem %= 1000;
  const hundred = Math.floor(rem / 100);
  rem %= 100;
  if (crore) parts.push(`${crore >= 100 ? formatIndianIntegerWords(crore) : twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (hundred) parts.push(`${ones[hundred]} Hundred`);
  if (rem) parts.push(twoDigits(rem));
  return parts.join(" ");
}

export function indianRupeesInWords(num: number): string {
  if (!Number.isFinite(num)) return "Rupees Zero Only";
  const rounded = Math.round(num);
  if (rounded === 0) return "Rupees Zero Only";
  const prefix = rounded < 0 ? "Minus Rupees" : "Rupees";
  return `${prefix} ${formatIndianIntegerWords(Math.abs(rounded))} Only`;
}

export function searchHsn(query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return HSN_DATABASE;
  return HSN_DATABASE.filter(
    (h) =>
      h.hsn.toLowerCase().includes(q) ||
      h.title.toLowerCase().includes(q) ||
      h.keywords.some((k) => k.includes(q) || q.includes(k)),
  );
}

export function searchTrademarkClasses(query: string, kindFilter: "all" | "goods" | "services" = "all") {
  const q = query.trim().toLowerCase();
  return TRADEMARK_CLASSES.filter((c) => {
    if (kindFilter !== "all" && c.kind !== kindFilter) return false;
    if (!q) return true;
    return (
      String(c.num) === q ||
      c.title.toLowerCase().includes(q) ||
      c.items.toLowerCase().includes(q) ||
      c.hinglish.some((h) => h.includes(q) || q.includes(h))
    );
  });
}

export function normalizeIndianPhone(raw: string): string {
  const digits = String(raw || "").replace(/\D/g, "").replace(/^0+/, "");
  return digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
}

export const isValidIndianMobile = (p: string) => /^[6-9]\d{9}$/.test(p);
const PIN_REGEX = /(?<!\d)[1-9]\d{2}\s?\d{3}(?!\d)/;

export interface ParsedCodOrder {
  id: string;
  order: string;
  name: string;
  phone: string;
  amount: string;
  address: string;
  item: string;
  issues: string[];
}

export function parseCodOrders(rawInput: string | string[][]): {
  orders: ParsedCodOrder[];
  prepaidSkipped: number;
  error: string;
} {
  const rows = Array.isArray(rawInput) ? rawInput : parseCsvText(rawInput);
  if (!rows.length) {
    return { orders: [], prepaidSkipped: 0, error: "No orders found. Paste CSV/TSV rows or upload a file." };
  }

  const normHdr = (h: string) => h.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  const headers = rows[0].map(normHdr);

  const aliases: Record<string, string[]> = {
    name: ["shipping name", "customer name", "recipient name", "full name", "customer", "name"],
    phone: ["shipping phone", "phone number", "phone", "mobile number", "mobile", "contact", "contact number", "whatsapp", "whatsapp number", "buyer phone"],
    amount: ["total", "order total", "cod amount", "total amount", "amount", "price"],
    address: ["shipping address1", "shipping address", "full address", "delivery address", "address line 1", "address 1", "address"],
    city: ["shipping city", "city"],
    pin: ["shipping zip", "shipping pincode", "pincode", "pin code", "pin", "zip"],
    item: ["lineitem name", "item name", "product name", "product", "item", "items"],
    pay: ["payment method", "payment mode", "payment type", "payment"],
    order: ["order number", "order id", "order no", "order"],
  };

  const colMap: Record<string, number> = {};
  for (const [key, list] of Object.entries(aliases)) {
    const idx = list.map((a) => headers.indexOf(a)).find((i) => i >= 0);
    if (idx !== undefined) colMap[key] = idx;
  }

  let dataRows = rows.slice(1);
  if (colMap.phone === undefined) {
    // Support headerless rows where first row itself has a valid Indian mobile
    const phoneIdx = rows[0].findIndex((cell) => isValidIndianMobile(normalizeIndianPhone(cell)));
    if (phoneIdx < 0) {
      return {
        orders: [],
        prepaidSkipped: 0,
        error: "No phone column found. Include a header row like Name, Phone, Amount, Address.",
      };
    }
    dataRows = rows;
    colMap.phone = phoneIdx;
    colMap.name = phoneIdx === 0 ? 1 : 0;
    colMap.amount = rows[0].findIndex((c, idx) => idx !== phoneIdx && /^\s*(₹|rs\.?)?\s*\d+([.,]\d+)?\s*$/i.test(c) && !PIN_REGEX.test(c));
    colMap.address = rows[0].findIndex((_, idx) => idx !== phoneIdx && idx !== colMap.name && idx !== colMap.amount);
  }

  const get = (r: string[], key: string) => (colMap[key] !== undefined ? (r[colMap[key]] || "").trim() : "");
  const phoneCounts: Record<string, number> = {};
  const orders: ParsedCodOrder[] = [];
  let prepaidSkipped = 0;

  dataRows.forEach((r, idx) => {
    const pay = get(r, "pay");
    if (pay && !/\bcod\b|cash/i.test(pay)) {
      prepaidSkipped++;
      return;
    }
    const phone = normalizeIndianPhone(get(r, "phone"));
    const name = get(r, "name");
    if (!phone && !name) return;
    if (phone) phoneCounts[phone] = (phoneCounts[phone] || 0) + 1;
    const addr = [get(r, "address"), get(r, "city"), get(r, "pin")].filter(Boolean).join(", ");
    orders.push({
      id: `${get(r, "order") || idx + 1}|${phone}`,
      order: get(r, "order") || `#${idx + 1}`,
      name,
      phone,
      amount: get(r, "amount").replace(/[^\d.]/g, ""),
      address: addr,
      item: get(r, "item"),
      issues: [],
    });
  });

  const STREET_SUFFIX = "(?!\\s+(?:gate|bagh|marg|road|rd|street|st|lane|gali|colony|nagar|vihar|chowk|bazar|bazaar|market|extension|extn|park)\\b)";
  const STATE_PIN_PREFIXES: Array<[RegExp, string[], string]> = [
    [new RegExp(`\\b(?:new\\s+)?delhi${STREET_SUFFIX}`, "i"), ["11"], "Delhi"],
    [new RegExp(`\\bharyana${STREET_SUFFIX}`, "i"), ["12", "13"], "Haryana"],
    [new RegExp(`\\bpunjab${STREET_SUFFIX}`, "i"), ["14", "15", "16"], "Punjab"],
    [new RegExp(`\\buttar\\s+pradesh${STREET_SUFFIX}`, "i"), ["20", "21", "22", "23", "24", "25", "26", "27", "28"], "Uttar Pradesh"],
    [new RegExp(`\\brajasthan${STREET_SUFFIX}`, "i"), ["30", "31", "32", "33", "34"], "Rajasthan"],
    [new RegExp(`\\bgujarat${STREET_SUFFIX}`, "i"), ["36", "37", "38", "39"], "Gujarat"],
    [new RegExp(`\\bmaharashtra${STREET_SUFFIX}`, "i"), ["40", "41", "42", "43", "44"], "Maharashtra"],
    [new RegExp(`\\bmadhya\\s+pradesh${STREET_SUFFIX}`, "i"), ["45", "46", "47", "48"], "Madhya Pradesh"],
    [new RegExp(`\\btelangana${STREET_SUFFIX}`, "i"), ["50"], "Telangana"],
    [new RegExp(`\\bandhra\\s+pradesh${STREET_SUFFIX}`, "i"), ["51", "52", "53"], "Andhra Pradesh"],
    [new RegExp(`\\bkarnataka${STREET_SUFFIX}`, "i"), ["56", "57", "58", "59"], "Karnataka"],
    [new RegExp(`\\btamil\\s+nadu${STREET_SUFFIX}`, "i"), ["60", "61", "62", "63", "64"], "Tamil Nadu"],
    [new RegExp(`\\bkerala${STREET_SUFFIX}`, "i"), ["67", "68", "69"], "Kerala"],
    [new RegExp(`\\bwest\\s+bengal${STREET_SUFFIX}`, "i"), ["70", "71", "72", "73", "74"], "West Bengal"],
    [new RegExp(`\\bodisha${STREET_SUFFIX}`, "i"), ["75", "76", "77"], "Odisha"],
    [new RegExp(`\\bbihar${STREET_SUFFIX}`, "i"), ["80", "81", "82", "83", "84", "85"], "Bihar"],
  ];

  for (const o of orders) {
    const issues: string[] = [];
    if (!isValidIndianMobile(o.phone)) issues.push("Invalid 10-digit mobile");
    const pinMatch = o.address.match(PIN_REGEX);
    if (o.address && !pinMatch) {
      issues.push("Missing 6-digit pincode");
    } else if (pinMatch) {
      if (/^(19|79|744|682)/.test(pinMatch[0])) {
        issues.push(`High-RTO/Remote PIN (${pinMatch[0]})`);
      }
      const p2 = pinMatch[0].slice(0, 2);
      const matchedStates = STATE_PIN_PREFIXES.filter(([re]) => re.test(o.address));
      if (matchedStates.length > 0 && !matchedStates.some(([, allowed]) => allowed.includes(p2))) {
        const [, , firstMismatchState] = matchedStates[matchedStates.length - 1];
        issues.push(`State-PIN mismatch (${firstMismatchState} vs ${pinMatch[0]})`);
      }
    }
    if (o.address && o.address.replace(/[^a-zA-Z0-9]/g, "").length < 15) issues.push("Address too short");
    if (/\b(call me|temple|mandir|masjid|gurudwara|chowk|behind|opposite|opp\.?|near\b)/i.test(o.address) && !/\d/.test(o.address.replace(PIN_REGEX, ""))) {
      issues.push("Landmark-only (no house/flat #)");
    }
    if (/(.)\1{4,}/.test(o.address)) issues.push("Possible gibberish text");
    if (o.phone && phoneCounts[o.phone] > 1) issues.push(`${phoneCounts[o.phone]} orders on this number`);
    o.issues = issues;
  }

  return {
    orders,
    prepaidSkipped,
    error: orders.length ? "" : prepaidSkipped ? "All rows are Prepaid orders." : "No valid rows found.",
  };
}

export function checkFakeEmail(input: string) {
  const raw = input.trim().toLowerCase();
  const emailMatch = raw.match(/[a-z0-9._%+-]+@([a-z0-9.-]+\.[a-z]{2,})/);
  const domain = emailMatch ? emailMatch[1] : raw.replace(/^https?:\/\//, "").split(/[/?#]/)[0];
  if (!domain || !domain.includes(".")) {
    return { status: "invalid" as const, domain: "", reason: "Enter a full email address or domain (e.g. seller-support@amazon.in)." };
  }

  for (const [brand, domains] of Object.entries(OFFICIAL_EMAIL_DOMAINS)) {
    if (domains.some((d) => domain === d || domain.endsWith(`.${d}`))) {
      return {
        status: "official" as const,
        brand,
        domain,
        reason: `Verified official ${brand} domain (${domain}).`,
      };
    }
  }

  const brandNames = Object.keys(OFFICIAL_EMAIL_DOMAINS).map((b) => b.toLowerCase());
  const normalizedDomain = domain
    .replace(/0/g, "o")
    .replace(/1/g, "l")
    .replace(/3/g, "e")
    .replace(/5/g, "s")
    .replace(/rn/g, "m");
  const normalizedForI = domain.replace(/1/g, "i");
  const looksLikeBrand = brandNames.find(
    (b) => domain.includes(b) || normalizedDomain.includes(b) || normalizedForI.includes(b),
  );
  if (looksLikeBrand) {
    return {
      status: "fake" as const,
      brand: looksLikeBrand,
      domain,
      reason: `Likely phishing/spoof domain! Contains “${looksLikeBrand}” on an unofficial domain (${domain}). Never share OTPs or bank passwords.`,
    };
  }

  const freeMail = ["gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "rediffmail.com"];
  if (freeMail.includes(domain)) {
    return {
      status: "suspicious" as const,
      domain,
      reason: `Free personal webmail (${domain}) — official marketplaces and banks do not email from free Gmail/Yahoo accounts.`,
    };
  }

  return {
    status: "suspicious" as const,
    domain,
    reason: `Domain “${domain}” is not in the verified marketplace/bank whitelist. Double-check inside your Seller Panel before clicking links.`,
  };
}
