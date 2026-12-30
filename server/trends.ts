interface TrendCountryMeta {
  name: string;
  amazon: string;
  currency: string;
}

export interface LiveTrendItem {
  title: string;
  traffic: string;
  pubDate: string;
  newsContext: string;
  shoppingIntent: boolean;
  amazonSearchUrl: string;
  flipkartSearchUrl: string;
}

const COUNTRY_META: Record<string, TrendCountryMeta> = {
  IN: { name: "India", amazon: "amazon.in", currency: "₹" },
  US: { name: "United States", amazon: "amazon.com", currency: "$" },
  GB: { name: "United Kingdom", amazon: "amazon.co.uk", currency: "£" },
  AE: { name: "UAE (Dubai)", amazon: "amazon.ae", currency: "AED" },
  DE: { name: "Germany", amazon: "amazon.de", currency: "€" },
  CA: { name: "Canada", amazon: "amazon.ca", currency: "CA$" },
  AU: { name: "Australia", amazon: "amazon.com.au", currency: "A$" },
  SG: { name: "Singapore", amazon: "amazon.sg", currency: "S$" },
  SA: { name: "Saudi Arabia", amazon: "amazon.sa", currency: "SAR" },
  JP: { name: "Japan", amazon: "amazon.co.jp", currency: "¥" },
  FR: { name: "France", amazon: "amazon.fr", currency: "€" },
  IT: { name: "Italy", amazon: "amazon.it", currency: "€" },
  ES: { name: "Spain", amazon: "amazon.es", currency: "€" },
  NL: { name: "Netherlands", amazon: "amazon.nl", currency: "€" },
  SE: { name: "Sweden", amazon: "amazon.se", currency: "kr" },
  PL: { name: "Poland", amazon: "amazon.pl", currency: "zł" },
  BE: { name: "Belgium", amazon: "amazon.com.be", currency: "€" },
  TR: { name: "Turkey", amazon: "amazon.com.tr", currency: "₺" },
  BR: { name: "Brazil", amazon: "amazon.com.br", currency: "R$" },
  MX: { name: "Mexico", amazon: "amazon.com.mx", currency: "MX$" },
  EG: { name: "Egypt", amazon: "amazon.eg", currency: "E£" },
};

const REGION_DISPLAY =
  typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function"
    ? new Intl.DisplayNames(["en"], { type: "region" })
    : null;

function resolveCountryMeta(code: string): TrendCountryMeta {
  if (COUNTRY_META[code]) return COUNTRY_META[code];
  let name = code;
  try {
    name = REGION_DISPLAY?.of(code) || code;
  } catch {
    name = code;
  }
  return { name, amazon: "amazon.com", currency: "$" };
}

const FALLBACK_ITEMS: Record<string, string[]> = {
  IN: ["Cotton Straight Kurti Set", "Stainless Steel Masala Box", "Portable USB Juicer Blender", "MagSafe Fast Wireless Charger", "Vacuum Compression Storage Bags", "LED Desk Organizer Lamp"],
  US: ["Portable Mini Thermal Printer", "Under-Sink Cabinet Organizer", "LED Sunset Projection Lamp", "Silicone Air Fryer Liners", "Ice Roller Facial Sculptor", "Smart Posture Corrector"],
  GB: ["Dehumidifier Compact Room", "Thermal Insulated Coffee Mug", "Electric Lint Remover", "Velvet Jewellery Travel Case", "Solar Garden Path Lights", "Microfiber Car Wash Kit"],
  AE: ["Luxury Oud Home Diffuser", "Portable Neck Cooling Fan", "Smart Car Dash Cam", "Minimalist Abaya Organizer", "Rechargeable Espresso Maker", "Gold Plated Tray Set"],
  DE: ["Vacuum Food Sealer Bags", "Solar Balcony Power Bracket", "Ergonomic Laptop Stand", "Silicone Baking Mat Set", "Bicycle Phone Mount", "Insulated Lunch Bento Box"],
  CA: ["Magnetic Car Vent Charger", "Heated Travel Mug", "Collapsible Laundry Basket", "Anti-Slip Boot Tray", "LED Makeup Vanity Mirror", "Pet Paw Washer Cup"],
  AU: ["SPF Lip Balm Bulk Pack", "Insulated Beach Cooler Bag", "Compact Travel Packing Cubes", "Solar Pest Repeller", "Reusable Silicone Stretch Lids", "Portable Camp Blender"],
  SG: ["USB Mini Clip Fan", "Anti-Mold Wardrobe Strips", "Foldable Tablet Desk Stand", "Stainless Insulated Tumbler", "Cable Organizer Magnetic Clips", "Travel Wash Bag"],
  SA: ["Car Fragrance Diffuser", "Cordless Garment Steamer", "Islamic Gift Mug Set", "Portable Bidet Travel Sprayer", "Thermal Dates Storage Box", "Smart Prayer Mat"],
  JP: ["Foldable Eco Grocery Tote", "Ultrasonic Eyeglass Cleaner", "Slim RFID Aluminum Cardholder", "Portable Umbrella Holder", "Silicone Rice Cooker Spatula", "Compact Desk Humidifier"],
};

const SHOPPING_RE =
  /\b(phone|iphone|samsung|pixel|xiaomi|redmi|watch|shoes|sneaker|kurti|saree|shirt|dress|bag|laptop|earbud|headphone|speaker|blender|mixer|lamp|bottle|ac|air conditioner|cooler|heater|fan|sale|deal|discount|offer|festival|gold|perfume|gift|toy|camera|printer|cover|trimmer)\b/i;

function decodeXml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

export async function fetchCountryTrends(rawGeo: string) {
  const geo = String(rawGeo || "IN")
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 2);
  const code = geo.length === 2 ? geo : "IN";
  const meta = resolveCountryMeta(code);

  const makeLinks = (title: string) => ({
    amazonSearchUrl: `https://www.${meta.amazon}/s?k=${encodeURIComponent(title)}`,
    flipkartSearchUrl: code === "IN" ? `https://www.flipkart.com/search?q=${encodeURIComponent(title)}` : "",
  });

  const items: LiveTrendItem[] = [];
  let source: "google-trends-live-rss" | "curated-fallback" = "curated-fallback";

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(`https://trends.google.com/trending/rss?geo=${encodeURIComponent(code)}`, {
      signal: controller.signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; SellerKingBot/1.0)" },
    });
    clearTimeout(timer);

    if (resp.ok) {
      const xml = await resp.text();
      for (const match of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
        const block = match[1];
        const title = decodeXml((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "");
        if (!title) continue;
        const traffic = decodeXml((block.match(/<ht:approx_traffic>([\s\S]*?)<\/ht:approx_traffic>/) || [])[1] || "") || "Daily Spike";
        const pubDate = decodeXml((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || "");
        const newsContext = decodeXml((block.match(/<ht:news_item_title>([\s\S]*?)<\/ht:news_item_title>/) || [])[1] || "");
        const links = makeLinks(title);
        items.push({
          title,
          traffic,
          pubDate,
          newsContext,
          shoppingIntent: SHOPPING_RE.test(`${title} ${newsContext}`),
          ...links,
        });
        if (items.length >= 12) break;
      }
      if (items.length > 0) source = "google-trends-live-rss";
    }
  } catch {
    // Clean fallback below
  }

  if (items.length === 0) {
    const list = FALLBACK_ITEMS[code] || FALLBACK_ITEMS.IN;
    list.forEach((title, idx) => {
      items.push({
        title,
        traffic: `${50 - idx * 6}K+ est.`,
        pubDate: new Date().toUTCString(),
        newsContext: `Seasonal high-velocity e-commerce demand in ${meta.name}`,
        shoppingIntent: true,
        ...makeLinks(title),
      });
    });
  }

  return {
    ok: true,
    geo: code,
    countryName: meta.name,
    amazonDomain: meta.amazon,
    source,
    updatedAt: new Date().toISOString(),
    items,
  };
}
