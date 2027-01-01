const statusEl = document.getElementById("status");
const scanSummaryEl = document.getElementById("scanSummary");
const btnExportCsv = document.getElementById("btnExportCsv");
const tabTitleEl = document.getElementById("tabTitle");
const tplSelect = document.getElementById("tplSelect");
const appUrlInput = document.getElementById("appUrl");
const trendGeoSelect = document.getElementById("trendGeo");
const trendStatusEl = document.getElementById("trendStatus");
const trendChipsEl = document.getElementById("trendChips");
const quickToolSelect = document.getElementById("quickTool");

const AMAZON_DOMAINS = {
  IN: "amazon.in",
  US: "amazon.com",
  GB: "amazon.co.uk",
  AE: "amazon.ae",
  DE: "amazon.de",
  CA: "amazon.ca",
  AU: "amazon.com.au",
  SG: "amazon.sg",
  SA: "amazon.sa",
  JP: "amazon.co.jp",
};

let activeTab = null;
let templates = [];
let lastScanRows = [];

function getAppBase() {
  return (appUrlInput.value || "https://sellerking.free.je").replace(/\/$/, "");
}

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTab = tab;
  tabTitleEl.textContent = tab?.title || tab?.url || "Unknown tab";

  const stored = await chrome.storage.local.get(["sellerkingTemplates", "sellerkingAppUrl", "sellerkingTrendGeo"]);
  appUrlInput.value = stored.sellerkingAppUrl || "https://sellerking.free.je";
  if (stored.sellerkingTrendGeo) trendGeoSelect.value = stored.sellerkingTrendGeo;
  templates = Array.isArray(stored.sellerkingTemplates) ? stored.sellerkingTemplates : [];

  if (!templates.length) {
    tplSelect.innerHTML = '<option value="">No saved templates yet (create in SellerKing)</option>';
  } else {
    tplSelect.innerHTML = templates
      .map((t, i) => `<option value="${i}">${t.title || t.sku || "Template " + (i + 1)}</option>`)
      .join("");
  }
}

appUrlInput.addEventListener("change", () => {
  chrome.storage.local.set({ sellerkingAppUrl: appUrlInput.value.trim() });
});

trendGeoSelect.addEventListener("change", () => {
  chrome.storage.local.set({ sellerkingTrendGeo: trendGeoSelect.value });
});

document.getElementById("btnOpenApp").addEventListener("click", () => {
  const path = quickToolSelect.value || "";
  chrome.tabs.create({ url: `${getAppBase()}${path}` });
});

document.getElementById("btnOpenTrendsTool").addEventListener("click", () => {
  chrome.tabs.create({ url: `${getAppBase()}/tools/country-trending-product-finder` });
});

document.getElementById("btnOpenBestSellers").addEventListener("click", () => {
  const dom = AMAZON_DOMAINS[trendGeoSelect.value] || "amazon.in";
  chrome.tabs.create({ url: `https://www.${dom}/gp/bestsellers` });
});

document.getElementById("btnLoadTrends").addEventListener("click", async () => {
  const geo = trendGeoSelect.value || "IN";
  trendStatusEl.textContent = `Loading today's live trends (${geo})...`;
  trendChipsEl.innerHTML = "";
  try {
    const res = await fetch(`${getAppBase()}/api/trends?geo=${encodeURIComponent(geo)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const rawList = Array.isArray(data.items) ? data.items : [];
    const sorted = [...rawList.filter((x) => x.shoppingIntent), ...rawList.filter((x) => !x.shoppingIntent)];
    const list = sorted.slice(0, 10);
    trendStatusEl.textContent = `${list.length} daily queries loaded (${data.source || "live"}) — click any to search ${data.amazonDomain}:`;
    trendStatusEl.style.color = "#047857";
    list.forEach((it) => {
      const a = document.createElement("a");
      a.className = "chip";
      a.textContent = `${it.shoppingIntent ? "🔥 " : ""}${it.title} (${it.traffic})`;
      a.href = it.amazonSearchUrl;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      trendChipsEl.appendChild(a);
    });
  } catch (err) {
    trendStatusEl.textContent = `Could not reach ${getAppBase()}/api/trends (${err?.message || "network"}). Check App URL below.`;
    trendStatusEl.style.color = "#b45309";
  }
});

document.getElementById("btnScanPage").addEventListener("click", async () => {
  if (!activeTab?.id) return;
  try {
    let res;
    try {
      res = await chrome.tabs.sendMessage(activeTab.id, { type: "panelScanMarket" });
    } catch {
      await chrome.scripting.executeScript({ target: { tabId: activeTab.id }, files: ["content-panel.js"] });
      res = await chrome.tabs.sendMessage(activeTab.id, { type: "panelScanMarket" });
    }
    if (res?.rows?.length) {
      lastScanRows = res.rows;
      btnExportCsv.disabled = false;
      scanSummaryEl.textContent = `Found ${res.count} products · Avg Price ₹${res.avgPrice} · Est. ${res.totalSales.toLocaleString()} units/mo`;
      scanSummaryEl.style.color = "#047857";
    } else {
      scanSummaryEl.textContent = "Open any Amazon Best Sellers / Search, Flipkart, or Meesho tab to scan live products.";
      scanSummaryEl.style.color = "#b45309";
    }
  } catch (err) {
    scanSummaryEl.textContent = err?.message || "Cannot scan this restricted tab.";
    scanSummaryEl.style.color = "#b91c1c";
  }
});

btnExportCsv.addEventListener("click", () => {
  if (!lastScanRows.length) return;
  const csv = [
    "ASIN,Title,Price,Rating,Reviews,EstMonthlyUnits,EstMonthlyRevenue,OppScore,Badge",
    ...lastScanRows.map((r) =>
      [r.asin, `"${r.title.replace(/"/g, '""')}"`, r.price, r.rating, r.reviews, r.estMonthlyUnits, r.estRevenue, r.oppScore, r.badge || (r.isFba ? "FBA" : "FBM")].join(","),
    ),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "sellerking-page-scan.csv";
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("btnAutofill").addEventListener("click", async () => {
  const idx = Number(tplSelect.value);
  const tpl = templates[idx];
  if (!tpl || !activeTab?.id) {
    statusEl.textContent = "Save a template in Auto Listing Studio first.";
    statusEl.style.color = "#b91c1c";
    return;
  }
  try {
    let res;
    try {
      res = await chrome.tabs.sendMessage(activeTab.id, { type: "panelAutofill", template: tpl });
    } catch {
      await chrome.scripting.executeScript({ target: { tabId: activeTab.id }, files: ["content-panel.js"] });
      res = await chrome.tabs.sendMessage(activeTab.id, { type: "panelAutofill", template: tpl });
    }
    statusEl.textContent = res?.filled
      ? `✓ Autofilled ${res.filled} fields on this seller panel!`
      : "No matching listing inputs detected on this tab.";
    statusEl.style.color = res?.filled ? "#047857" : "#b45309";
  } catch (err) {
    statusEl.textContent = err?.message || "Could not access this tab (try a normal http/https seller page).";
    statusEl.style.color = "#b91c1c";
  }
});

document.getElementById("btnExtract").addEventListener("click", async () => {
  let params = "";
  if (activeTab?.id) {
    try {
      let info;
      try {
        info = await chrome.tabs.sendMessage(activeTab.id, { type: "panelExtract" });
      } catch {
        await chrome.scripting.executeScript({ target: { tabId: activeTab.id }, files: ["content-panel.js"] });
        info = await chrome.tabs.sendMessage(activeTab.id, { type: "panelExtract" });
      }
      if (info?.ok) {
        const q = new URLSearchParams();
        if (info.asin) q.set("asin", info.asin);
        if (info.title) q.set("title", info.title.slice(0, 180));
        if (info.price) q.set("price", String(info.price));
        if (info.bsr) q.set("bsr", String(info.bsr));
        if (info.topComplaint) q.set("complaint", info.topComplaint);
        if (info.url) q.set("url", info.url);
        params = `?${q.toString()}`;
      }
    } catch {
      // Fallback to URL-only param
    }
  }
  chrome.tabs.create({ url: `${getAppBase()}/tools/sales-decoder${params}` });
});

const QUICK_TOOL_HELP = {
  "": "Opens all 85 browser-first shipping, GST, profit, catalog & product research tools in SellerKing.",
  "/tools/country-trending-product-finder": "Shows today's live country-by-country shopping trends from Google Trends RSS and Amazon Best Sellers with zero API keys.",
  "/tools/label-cropper": "Crops Meesho, Flipkart & Amazon A4 label PDFs into thermal 4x6 sheets sorted by SKU in 1 click.",
  "/tools/dispatch-scan-checker": "Scans AWB barcodes with your webcam or USB scanner before courier pickup to catch missing or duplicate packets.",
  "/tools/ecommerce-price-profit-calculator-india": "Calculates exact marketplace selling price after shipping, GST ITC, commission, ads, and return/RTO losses.",
  "/tools/gst-invoice-generator": "Creates print-ready GST Tax Invoices with CGST/SGST or IGST auto-split and embedded UPI QR.",
  "/tools/meesho-shipping-charge-reducer": "Optimizes product photos and borders to help drop Meesho catalog shipping weight slabs.",
};

const helpPopEl = document.getElementById("helpPop");
const quickToolHelpBtn = document.getElementById("quickToolHelp");
let pinnedHelpBtn = null;

function showHelpFor(btn, text) {
  if (!helpPopEl || !btn || !text) return;
  const r = btn.getBoundingClientRect();
  helpPopEl.textContent = text;
  helpPopEl.style.display = "block";
  const topBelow = r.bottom + 6;
  if (window.innerHeight - r.bottom < 86 && r.top > 86) {
    helpPopEl.style.top = "auto";
    helpPopEl.style.bottom = `${window.innerHeight - r.top + 6}px`;
  } else {
    helpPopEl.style.bottom = "auto";
    helpPopEl.style.top = `${topBelow}px`;
  }
}

function hideHelp(force = false) {
  if (!helpPopEl) return;
  if (!force && pinnedHelpBtn) return;
  helpPopEl.style.display = "none";
  if (pinnedHelpBtn) {
    pinnedHelpBtn.classList.remove("active");
    pinnedHelpBtn = null;
  }
}

if (quickToolSelect && quickToolHelpBtn) {
  const syncQuickHelp = () => {
    quickToolHelpBtn.dataset.help = QUICK_TOOL_HELP[quickToolSelect.value] || QUICK_TOOL_HELP[""];
  };
  quickToolSelect.addEventListener("change", syncQuickHelp);
  syncQuickHelp();
}

document.querySelectorAll(".help-dot").forEach((btn) => {
  btn.addEventListener("mouseenter", () => {
    if (!pinnedHelpBtn) showHelpFor(btn, btn.dataset.help);
  });
  btn.addEventListener("mouseleave", () => hideHelp(false));
  btn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    if (pinnedHelpBtn === btn) {
      hideHelp(true);
    } else {
      hideHelp(true);
      pinnedHelpBtn = btn;
      btn.classList.add("active");
      showHelpFor(btn, btn.dataset.help);
    }
  });
});

document.addEventListener("click", (ev) => {
  if (pinnedHelpBtn && ev.target !== pinnedHelpBtn && !helpPopEl?.contains(ev.target)) {
    hideHelp(true);
  }
});

init();
