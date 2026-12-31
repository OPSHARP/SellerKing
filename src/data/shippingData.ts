export interface CourierPartner {
  name: string;
  kind: "aggregator" | "courier";
  base500g: number;
  add500g: number;
  codFlat: number;
  codPct: number;
  remittance: string;
  minRecharge: string;
  bestFor: string;
}

export const COURIER_PARTNERS: CourierPartner[] = [
  // 25 Aggregators
  { name: "Shiprocket", kind: "aggregator", base500g: 26, add500g: 22, codFlat: 30, codPct: 1.5, remittance: "D+2 / Early COD", minRecharge: "₹500", bestFor: "D2C & Shopify multi-carrier" },
  { name: "NimbusPost", kind: "aggregator", base500g: 23, add500g: 19, codFlat: 25, codPct: 1.2, remittance: "D+2", minRecharge: "₹500", bestFor: "High-volume COD automation" },
  { name: "Pickrr (Shiprocket)", kind: "aggregator", base500g: 25, add500g: 21, codFlat: 29, codPct: 1.5, remittance: "D+2", minRecharge: "₹500", bestFor: "NDR WhatsApp confirmation" },
  { name: "iThink Logistics", kind: "aggregator", base500g: 25, add500g: 20, codFlat: 27, codPct: 1.5, remittance: "D+2", minRecharge: "₹500", bestFor: "AI courier allocation" },
  { name: "Shipway", kind: "aggregator", base500g: 24, add500g: 20, codFlat: 28, codPct: 1.4, remittance: "D+2", minRecharge: "₹500", bestFor: "Branded tracking + RTO suite" },
  { name: "Shyplite", kind: "aggregator", base500g: 26, add500g: 21, codFlat: 30, codPct: 1.5, remittance: "Weekly / D+3", minRecharge: "₹0", bestFor: "Zero monthly fee sellers" },
  { name: "RapidShyp", kind: "aggregator", base500g: 23, add500g: 19, codFlat: 25, codPct: 1.25, remittance: "D+2", minRecharge: "₹500", bestFor: "Fast D2C pickup & WhatsApp NDR" },
  { name: "Shipmozo", kind: "aggregator", base500g: 22, add500g: 18, codFlat: 25, codPct: 1.2, remittance: "D+2", minRecharge: "₹500", bestFor: "Budget Zone A/B dispatch" },
  { name: "Fship", kind: "aggregator", base500g: 23, add500g: 18, codFlat: 24, codPct: 1.2, remittance: "D+2", minRecharge: "₹500", bestFor: "Apparel & small parcels" },
  { name: "BigShip", kind: "aggregator", base500g: 24, add500g: 19, codFlat: 25, codPct: 1.5, remittance: "D+3", minRecharge: "₹500", bestFor: "Heavy B2B + LTL freight" },
  { name: "Vamaship", kind: "aggregator", base500g: 26, add500g: 21, codFlat: 28, codPct: 1.5, remittance: "D+3", minRecharge: "₹1,000", bestFor: "Air + international parcels" },
  { name: "Shipyaari", kind: "aggregator", base500g: 25, add500g: 20, codFlat: 28, codPct: 1.5, remittance: "D+2", minRecharge: "₹500", bestFor: "Tier 2/3 pincode reach" },
  { name: "ClickPost", kind: "aggregator", base500g: 27, add500g: 22, codFlat: 30, codPct: 1.5, remittance: "Direct carrier", minRecharge: "Enterprise", bestFor: "Enterprise carrier orchestration" },
  { name: "ParcelX", kind: "aggregator", base500g: 24, add500g: 19, codFlat: 25, codPct: 1.3, remittance: "D+2", minRecharge: "₹500", bestFor: "SME multi-courier shipping" },
  { name: "WareIQ", kind: "aggregator", base500g: 26, add500g: 21, codFlat: 28, codPct: 1.4, remittance: "D+2", minRecharge: "Custom", bestFor: "Distributed dark-store fulfillment" },
  { name: "Prozo", kind: "aggregator", base500g: 27, add500g: 22, codFlat: 30, codPct: 1.5, remittance: "D+3", minRecharge: "Custom", bestFor: "B2B + D2C warehousing" },
  { name: "Eshopbox", kind: "aggregator", base500g: 28, add500g: 22, codFlat: 30, codPct: 1.5, remittance: "D+2", minRecharge: "Custom", bestFor: "Marketplace + D2C fulfillment" },
  { name: "EasyEcom Ship", kind: "aggregator", base500g: 26, add500g: 21, codFlat: 29, codPct: 1.5, remittance: "D+3", minRecharge: "Plan", bestFor: "Inventory + WMS + shipping" },
  { name: "Unicommerce Ship", kind: "aggregator", base500g: 26, add500g: 21, codFlat: 29, codPct: 1.5, remittance: "Direct", minRecharge: "Plan", bestFor: "Omnichannel order routing" },
  { name: "Zopoxo", kind: "aggregator", base500g: 24, add500g: 19, codFlat: 26, codPct: 1.3, remittance: "D+3", minRecharge: "₹500", bestFor: "WooCommerce COD sellers" },
  { name: "QuickShift", kind: "aggregator", base500g: 25, add500g: 20, codFlat: 28, codPct: 1.4, remittance: "D+2", minRecharge: "₹1,000", bestFor: "Same-day / Next-day metro" },
  { name: "Daakia", kind: "aggregator", base500g: 24, add500g: 20, codFlat: 25, codPct: 1.3, remittance: "D+3", minRecharge: "₹500", bestFor: "Regional D2C parcels" },
  { name: "GoKwik Ship", kind: "aggregator", base500g: 26, add500g: 21, codFlat: 27, codPct: 1.3, remittance: "D+2", minRecharge: "Custom", bestFor: "RTO risk-scored COD checkout" },
  { name: "Delhivery One", kind: "aggregator", base500g: 28, add500g: 23, codFlat: 30, codPct: 1.5, remittance: "D+2", minRecharge: "₹500", bestFor: "Direct Delhivery SME portal" },
  { name: "Trackon Prime", kind: "aggregator", base500g: 25, add500g: 20, codFlat: 30, codPct: 1.5, remittance: "D+4", minRecharge: "₹1,000", bestFor: "North & West surface packets" },

  // 18 Direct Couriers
  { name: "Delhivery", kind: "courier", base500g: 29, add500g: 24, codFlat: 32, codPct: 1.5, remittance: "D+2", minRecharge: "Direct", bestFor: "18,600+ pincodes pan-India" },
  { name: "Blue Dart", kind: "courier", base500g: 48, add500g: 36, codFlat: 45, codPct: 1.8, remittance: "D+3", minRecharge: "Contract", bestFor: "High-value Air Express & electronics" },
  { name: "Xpressbees", kind: "courier", base500g: 27, add500g: 22, codFlat: 30, codPct: 1.5, remittance: "D+3", minRecharge: "Contract", bestFor: "E-commerce COD & reverse pickup" },
  { name: "DTDC", kind: "courier", base500g: 32, add500g: 25, codFlat: 35, codPct: 1.5, remittance: "D+4", minRecharge: "Prepaid/Contract", bestFor: "Tier 3/4 & retail franchise drop" },
  { name: "Ekart Logistics", kind: "courier", base500g: 28, add500g: 22, codFlat: 30, codPct: 1.4, remittance: "D+3", minRecharge: "Contract", bestFor: "Flipkart-grade open-box & D2C" },
  { name: "Shadowfax", kind: "courier", base500g: 26, add500g: 21, codFlat: 28, codPct: 1.4, remittance: "D+2", minRecharge: "Contract", bestFor: "Fast reverse pickup & hyperlocal" },
  { name: "Valmo", kind: "courier", base500g: 22, add500g: 18, codFlat: 25, codPct: 1.2, remittance: "Meesho cycle", minRecharge: "Meesho", bestFor: "Lowest-cost Meesho logistics" },
  { name: "Amazon Shipping (ATS)", kind: "courier", base500g: 30, add500g: 24, codFlat: 32, codPct: 1.5, remittance: "D+2", minRecharge: "Contract", bestFor: "High delivery success for D2C" },
  { name: "Ecom Express", kind: "courier", base500g: 28, add500g: 23, codFlat: 30, codPct: 1.5, remittance: "D+3", minRecharge: "Contract", bestFor: "Rural & deep PIN code coverage" },
  { name: "India Post Speed Post", kind: "courier", base500g: 41, add500g: 18, codFlat: 20, codPct: 1.0, remittance: "VPP/BNPL", minRecharge: "Walk-in", bestFor: "100% pincodes incl. remote islands" },
  { name: "Gati (Allcargo)", kind: "courier", base500g: 38, add500g: 24, codFlat: 40, codPct: 1.5, remittance: "D+5", minRecharge: "Contract", bestFor: "Heavy surface cargo > 5 kg" },
  { name: "TCI Express", kind: "courier", base500g: 42, add500g: 22, codFlat: 40, codPct: 1.5, remittance: "D+5", minRecharge: "Contract", bestFor: "B2B pallet & carton express" },
  { name: "Movin (UPS + InterGlobe)", kind: "courier", base500g: 44, add500g: 32, codFlat: 40, codPct: 1.6, remittance: "D+3", minRecharge: "Contract", bestFor: "Reliable B2B time-definite air" },
  { name: "Safexpress", kind: "courier", base500g: 45, add500g: 20, codFlat: 45, codPct: 1.5, remittance: "D+7", minRecharge: "Contract", bestFor: "Bulk commercial & apparel cartons" },
  { name: "Trackon", kind: "courier", base500g: 30, add500g: 22, codFlat: 35, codPct: 1.5, remittance: "D+5", minRecharge: "Walk-in/Contract", bestFor: "Document & small packet surface" },
  { name: "Shree Maruti Courier", kind: "courier", base500g: 31, add500g: 22, codFlat: 35, codPct: 1.5, remittance: "D+4", minRecharge: "Contract", bestFor: "West India & Gujarat/MH lanes" },
  { name: "Professional Couriers", kind: "courier", base500g: 33, add500g: 23, codFlat: 35, codPct: 1.5, remittance: "D+5", minRecharge: "Prepaid", bestFor: "South India wide branch network" },
  { name: "DHL Express India", kind: "courier", base500g: 950, add500g: 380, codFlat: 0, codPct: 0, remittance: "Prepaid", minRecharge: "Account", bestFor: "International exports from India" },
];

export interface PolybagStock {
  label: string;
  wIn: number;
  lIn: number;
}

export const STANDARD_POLYBAGS: PolybagStock[] = [
  { label: '6 × 8"', wIn: 6, lIn: 8 },
  { label: '8 × 10"', wIn: 8, lIn: 10 },
  { label: '9 × 12"', wIn: 9, lIn: 12 },
  { label: '10 × 12"', wIn: 10, lIn: 12 },
  { label: '10 × 14"', wIn: 10, lIn: 14 },
  { label: '12 × 16"', wIn: 12, lIn: 16 },
  { label: '14 × 18"', wIn: 14, lIn: 18 },
  { label: '16 × 20"', wIn: 16, lIn: 20 },
  { label: '18 × 24"', wIn: 18, lIn: 24 },
];

export const PACKAGING_GUIDES: Record<
  string,
  { bag: string; wrap: string; box: string; tape: string; costEstimate: string; tips: string[] }
> = {
  apparel: {
    bag: "55–60 micron Tamper-Proof Pod-Jacket Courier Polybag",
    wrap: "Inner 25-micron clear polythene garment sleeve (moisture shield)",
    box: "Not needed for single kurtis/tees; use 3-ply box only for boxed sarees/suits",
    tape: "48 mm transparent BOPP tape (seal flap edge if extra heavy)",
    costEstimate: "₹4.50 – ₹8.50 / order",
    tips: ["Fold tightly to keep height < 4 cm and save courier volumetric slab.", "Put MRP + Wash Care tag visibly on inner poly sleeve."],
  },
  glassware: {
    bag: "Outer polybag over box (waterproofing) + Fragile sticker",
    wrap: "Double-layer 10 mm Bubble Wrap (or Honeycomb paper + corrugated dividers)",
    box: "5-Ply Virgin Kraft Corrugated Box (ECT 32+) with 2 cm clearance per wall",
    tape: "H-taping method with 48 mm / 72 mm 45-micron BOPP brown/printed tape",
    costEstimate: "₹24 – ₹55 / order",
    tips: ["Shake-test the sealed box — zero rattle inside.", "Add 'FRAGILE' and 'THIS WAY UP' labels on two opposite faces."],
  },
  electronics: {
    bag: "Opaque black/white Tamper-Proof Security Polybag (high tear resistance)",
    wrap: "Anti-static bubble sleeve + EPE foam corner guards",
    box: "Rigid 5-Ply Box with inner product tray",
    tape: "Tamper-evident branded security tape",
    costEstimate: "₹18 – ₹42 / order",
    tips: ["Record continuous packing video with IMEI/Serial visible.", "Avoid loose air void that crushes under courier sorting belts."],
  },
  cosmetics: {
    bag: "Leak-sealed inner zip pouch + courier bag / mailer box",
    wrap: "Tape bottle caps tightly + 2 wraps of small-bubble film",
    box: "3-Ply Die-Cut Mailer Box for combos / glass dropper serums",
    tape: "48 mm BOPP tape + shrink neck band on liquid pumps",
    costEstimate: "₹12 – ₹26 / order",
    tips: ["Seal pump necks with cello tape so transit vibration doesn't leak oil/serum.", "Check expiry/batch/MRP legibility before sealing."],
  },
  books: {
    bag: "60-micron Courier Polybag + corner protector",
    wrap: "Kraft paper inner sleeve + corrugated cardboard stiffener",
    box: "3-Ply wrap-around book mailer for hardcover/sets",
    tape: "48 mm BOPP tape",
    costEstimate: "₹7 – ₹16 / order",
    tips: ["Use cardboard stiffeners on corners so paperback edges don't bend in transit."],
  },
  jewellery: {
    bag: "6×8\" Tamper-Proof Courier Bag",
    wrap: "Bubble pouch around rigid small jewelry gift box",
    box: "Small 3-Ply Kraft Mailer Box (minimum 15×10×4 cm so label fits flat)",
    tape: "48 mm BOPP tape",
    costEstimate: "₹9 – ₹18 / order",
    tips: ["Never ship tiny flat envelopes under 4×6\" — thermal shipping labels curl and scanners miss barcodes."],
  },
};

export const WAREHOUSE_HUBS = [
  { city: "Delhi NCR (Gurugram)", zonePrefix: ["1"], lat: 28.46, lon: 77.03, region: "North" },
  { city: "Jaipur / Indore (Central-West)", zonePrefix: ["3", "45", "46", "47", "48"], lat: 24.9, lon: 75.8, region: "Central" },
  { city: "Mumbai / Bhiwandi", zonePrefix: ["4"], lat: 19.29, lon: 73.06, region: "West" },
  { city: "Bengaluru", zonePrefix: ["5", "6"], lat: 12.97, lon: 77.59, region: "South" },
  { city: "Hyderabad", zonePrefix: ["50", "51", "52", "53"], lat: 17.38, lon: 78.48, region: "South-Central" },
  { city: "Kolkata", zonePrefix: ["7", "8"], lat: 22.57, lon: 88.36, region: "East" },
  { city: "Lucknow / Kanpur", zonePrefix: ["2"], lat: 26.85, lon: 80.95, region: "North-East UP" },
];

export interface FlipkartSecurityBagSpec {
  code: string;
  wIn: number;
  lIn: number;
  note: string;
}

export const FLIPKART_SECURITY_BAGS: FlipkartSecurityBagSpec[] = [
  { code: "SB0", wIn: 6, lIn: 7, note: "Jewellery, watches, small cables" },
  { code: "SB1", wIn: 8.5, lIn: 11, note: "Cosmetics, phone covers, tops" },
  { code: "SB1.5", wIn: 5, lIn: 20, note: "Long umbrella, bottle, posters" },
  { code: "SB2", wIn: 10, lIn: 13, note: "Single kurti, tee, book, wallet" },
  { code: "SB2.5", wIn: 5, lIn: 27, note: "Rolled poster / tripod sleeve" },
  { code: "SB3", wIn: 12.5, lIn: 15, note: "Kurtis, shirts, slim shoe box" },
  { code: "SB3.5", wIn: 14, lIn: 18, note: "Sarees, jeans, bedsheet, hoodie" },
  { code: "SB4", wIn: 16, lIn: 20, note: "Double kurti combo, footwear box" },
  { code: "SB5", wIn: 20, lIn: 23, note: "Quilts, heavy winter wear, bulk" },
  { code: "SB6", wIn: 25, lIn: 28, note: "Large ethnic sets & cushions" },
  { code: "SB7", wIn: 7, lIn: 25, note: "Bats, rods, long home hardware" },
  { code: "SB8", wIn: 12.5, lIn: 18, note: "Tall apparel box & multi-pack" },
];

export interface ExportCountryTariff {
  code: string;
  name: string;
  currency: "USD" | "GBP" | "EUR" | "AED";
  fx: number;
  itpsBaseInr: number;
  itpsAdd50gInr: number;
  emsBaseInr: number;
  emsAdd500gInr: number;
}

export const EXPORT_COUNTRY_TARIFFS: ExportCountryTariff[] = [
  { code: "US", name: "United States (amazon.com / Etsy)", currency: "USD", fx: 92.5, itpsBaseInr: 499, itpsAdd50gInr: 45, emsBaseInr: 1970, emsAdd500gInr: 680 },
  { code: "GB", name: "United Kingdom (amazon.co.uk)", currency: "GBP", fx: 117.5, itpsBaseInr: 445, itpsAdd50gInr: 36, emsBaseInr: 1680, emsAdd500gInr: 540 },
  { code: "DE", name: "Germany & EU (amazon.de)", currency: "EUR", fx: 99.5, itpsBaseInr: 455, itpsAdd50gInr: 38, emsBaseInr: 1720, emsAdd500gInr: 560 },
  { code: "AE", name: "United Arab Emirates (amazon.ae)", currency: "AED", fx: 25.2, itpsBaseInr: 365, itpsAdd50gInr: 28, emsBaseInr: 1320, emsAdd500gInr: 410 },
  { code: "CA", name: "Canada (amazon.ca)", currency: "USD", fx: 92.5, itpsBaseInr: 490, itpsAdd50gInr: 44, emsBaseInr: 1940, emsAdd500gInr: 660 },
  { code: "AU", name: "Australia (amazon.com.au)", currency: "USD", fx: 92.5, itpsBaseInr: 465, itpsAdd50gInr: 40, emsBaseInr: 1790, emsAdd500gInr: 590 },
  { code: "SG", name: "Singapore (amazon.sg)", currency: "USD", fx: 92.5, itpsBaseInr: 350, itpsAdd50gInr: 25, emsBaseInr: 1210, emsAdd500gInr: 360 },
];

