// Universal SellerKing Seller Panel Copilot + On-Page Market Research Scanner
(function () {
  if (window.__sellerKingPanelLoaded) return;
  window.__sellerKingPanelLoaded = true;

  const host = location.hostname.toLowerCase();
  const path = location.pathname.toLowerCase();
  const showFloatingBadge =
    host.includes("seller") ||
    host.includes("supplier") ||
    host.includes("partners") ||
    host.includes("shopify") ||
    host.includes("amazon.") ||
    host.includes("flipkart.") ||
    host.includes("meesho.") ||
    host.includes("myntra.") ||
    host.includes("jiomart.") ||
    host.includes("snapdeal.") ||
    path.includes("/wp-admin") ||
    path.includes("/dp/") ||
    path.includes("/p/") ||
    path.includes("/product");

  function setNativeValue(el, value) {
    if (el instanceof HTMLSelectElement) {
      const targetLow = String(value).toLowerCase();
      const opt = [...el.options].find(
        (o) => o.value.toLowerCase() === targetLow || o.textContent?.toLowerCase().includes(targetLow),
      );
      if (opt) {
        el.value = opt.value;
        el.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      }
      return false;
    }
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) setter.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  function autofillFromTemplate(tpl) {
    let filled = 0;
    const weightVal = tpl.weight ?? tpl.weightGrams;
    const inputs = [
      ...document.querySelectorAll("input:not([type=hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled])"),
    ];

    for (const el of inputs) {
      const hint = [
        el.getAttribute("name"),
        el.getAttribute("id"),
        el.getAttribute("placeholder"),
        el.getAttribute("aria-label"),
        el.closest("label")?.textContent,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .replace(/[_-]+/g, " ");

      if (tpl.title && /\b(title|post title|product name|item name|catalog name)\b/.test(hint)) {
        if (setNativeValue(el, tpl.title)) filled++;
      } else if (tpl.brand && /\b(brand|brand name)\b/.test(hint)) {
        if (setNativeValue(el, tpl.brand)) filled++;
      } else if (tpl.description && /\b(description|excerpt|about|details)\b/.test(hint)) {
        if (setNativeValue(el, tpl.description)) filled++;
      } else if (tpl.sku && /\b(sku|seller sku|style code)\b/.test(hint)) {
        if (setNativeValue(el, tpl.sku)) filled++;
      } else if (tpl.hsn && /\b(hsn|hsn code)\b/.test(hint)) {
        if (setNativeValue(el, tpl.hsn)) filled++;
      } else if (tpl.gst && /\b(gst|tax slab|tax code)\b/.test(hint)) {
        if (setNativeValue(el, String(tpl.gst))) filled++;
      } else if (tpl.mrp && /\b(mrp|max retail|regular price|compare at)\b/.test(hint)) {
        if (setNativeValue(el, String(tpl.mrp))) filled++;
      } else if (tpl.price && /\b(selling price|your price|offer price|sale price|price)\b/.test(hint) && !/mrp|compare|regular/.test(hint)) {
        if (setNativeValue(el, String(tpl.price))) filled++;
      } else if (weightVal && /\b(weight|packet weight|shipping weight)\b/.test(hint)) {
        if (setNativeValue(el, String(weightVal))) filled++;
      } else if (tpl.keywords && /\b(keyword|search term|search terms|tags)\b/.test(hint)) {
        if (setNativeValue(el, tpl.keywords)) filled++;
      }
    }
    return filled;
  }

  function scanSearchResultsOnPage() {
    const cards = [
      ...document.querySelectorAll(
        "div[data-component-type='s-search-result'], #gridItemRoot, .zg-grid-general-faceout, div[id^='p13n-asin-index-'], div[data-id], div[class*='ProductList__GridCol'], .product-card, li.product",
      ),
    ].slice(0, 36);

    const rows = [];
    const seenIds = new Set();
    for (const card of cards) {
      const titleCandidates = [
        ...card.querySelectorAll(
          "h2 span, h2, ._cDEzb_p13n-sc-css-line-clamp-3_g3dy1, ._cDEzb_p13n-sc-css-line-clamp-2_EWgCb, a.a-link-normal span div, a.wjcEIp, div.KzDlHZ, p[class*='ProductTitle'], .woocommerce-loop-product__title, a[href*='/dp/'], p",
        ),
      ];
      const title =
        titleCandidates
          .map((el) => el.textContent?.trim() || "")
          .find((t) => t.length >= 8 && !/^[\d.]+\s*out of\s*5/i.test(t)) || "";
      if (!title || title.length < 6) continue;
      const hrefAsin = card.querySelector("a[href*='/dp/']")?.getAttribute("href")?.match(/\/dp\/([A-Z0-9]{10})/i)?.[1];
      const asin = card.getAttribute("data-asin") || hrefAsin || card.getAttribute("data-id") || `ITEM-${rows.length + 1}`;
      if (asin !== `ITEM-${rows.length + 1}` && seenIds.has(asin)) continue;
      seenIds.add(asin);

      const text = card.innerText || card.textContent || "";
      const cardDomPriceText =
        card.querySelector(".a-price .a-offscreen, .a-price-whole, .Nx9bqj, .woocommerce-Price-amount, [data-testid='product-price']")?.textContent?.trim() || "";
      const cardDomMatch = cardDomPriceText.match(/([\d,]+(?:\.\d{1,2})?)/);
      const priceMatch = text.match(/(?:₹|Rs\.?|\$|£|AED)\s?([\d,]+(?:\.\d{1,2})?)/i);
      const price = cardDomMatch
        ? Math.round(Number(cardDomMatch[1].replace(/,/g, "")))
        : priceMatch
          ? Math.round(Number(priceMatch[1].replace(/,/g, "")))
          : 0;
      const ratingMatch = text.match(/\b([234]\.\d|5\.0)\b/);
      const rating = ratingMatch ? Number(ratingMatch[1]) : 4.1;
      const revMatch = text.match(/\(([\d,]+)\)/);
      const reviews = revMatch ? Number(revMatch[1].replace(/,/g, "")) : 50;
      const isFAssured = /\bf[\s-]*assured|flipkart assured/i.test(text);
      const isMTrusted = /\bm[\s-]*trusted|meesho\s*mall/i.test(text);
      const isFba = /prime|fulfilled|fba/i.test(text) || isFAssured;
      const badge = isFAssured ? "F-Assured" : isMTrusted ? "M-Trusted" : isFba ? "FBA/Prime" : "Standard";

      const boughtMatch = text.match(/(\d+(?:\.\d+)?)(K)?\+?\s+bought in past month/i);
      const badgeUnits = boughtMatch
        ? Math.round(Number(boughtMatch[1]) * (boughtMatch[2] ? 1000 : 1))
        : Math.max(25, Math.min(2400, Math.round(reviews * 1.4 + (isFba ? 120 : 40))));
      const estRev = Math.round(badgeUnits * price);
      const oppScore = Math.min(96, Math.round(45 + (price >= 499 ? 16 : 8) + (reviews < 350 ? 22 : 10) + (isFba ? 8 : 2)));

      rows.push({ asin, title: title.slice(0, 75), price, rating, reviews, estMonthlyUnits: badgeUnits, estRevenue: estRev, oppScore, isFba, badge });
      if (rows.length >= 24) break;
    }

    const validPrices = rows.filter((r) => r.price > 0);
    const avgPrice = validPrices.length ? Math.round(validPrices.reduce((s, r) => s + r.price, 0) / validPrices.length) : 0;
    const totalSales = rows.reduce((s, r) => s + r.estMonthlyUnits, 0);
    const totalRev = rows.reduce((s, r) => s + r.estRevenue, 0);

    return { ok: true, host, count: rows.length, avgPrice, totalSales, totalRev, rows };
  }

  function extractProductDetails() {
    const title =
      document.querySelector("#productTitle, h1 span.VU-ZEz, h1")?.textContent?.trim() || document.title;
    const bodyText = document.body.innerText || document.body.textContent || "";
    const offscreenPrice =
      document.querySelector("#corePriceDisplay_desktop_feature_div .a-price .a-offscreen, .a-price .a-offscreen, .Nx9bqj, [data-testid='product-price'], [itemprop='price']")?.textContent?.trim() || "";
    const wholePrice =
      document.querySelector("#corePriceDisplay_desktop_feature_div .a-price-whole, .a-price-whole")?.textContent?.trim() || "";
    const domPriceMatch = (offscreenPrice || wholePrice).match(/([\d,]+(?:\.\d{1,2})?)/);
    const priceMatch = bodyText.match(/(?:₹|Rs\.?|\$|£|AED)\s?([\d,]+(?:\.\d{1,2})?)/i);
    const price = domPriceMatch
      ? Number(domPriceMatch[1].replace(/,/g, ""))
      : priceMatch
        ? Number(priceMatch[1].replace(/,/g, ""))
        : 0;
    const bsrMatch = bodyText.match(/#([\d,]+)\s+in\s+[A-Za-z &]+/i);
    const bsr = bsrMatch ? Number(bsrMatch[1].replace(/,/g, "")) : 0;
    const asinMatch = location.pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i);
    const asin = asinMatch ? asinMatch[1].toUpperCase() : "";
    const images = [...document.querySelectorAll("img")].filter((i) => i.naturalWidth >= 200).length;
    const reviewEls = [
      ...document.querySelectorAll(
        "[data-hook='review-body'] span, .review-text-content span, div.ZmyHeo, div.t-ZTKy, [class*='ReviewCard'] p",
      ),
    ];
    const complaintHit = reviewEls
      .map((el) => (el.textContent || "").trim().replace(/\s+/g, " "))
      .find((t) => t.length >= 20 && /\b(bad|poor|damage|broken|loose|cheap|fake|small|tight|return|issue|problem|worst|not good|defective)\b/i.test(t));
    const topComplaint = complaintHit ? complaintHit.slice(0, 140) : "";
    return { ok: true, asin, title, price, bsr, url: location.href, images, topComplaint };
  }

  // Always register message listener (so dynamic script injection works on custom portals too!)
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === "panelAutofill" && msg.template) {
      const count = autofillFromTemplate(msg.template);
      sendResponse({ ok: true, filled: count });
      return true;
    }
    if (msg?.type === "panelScanMarket") {
      sendResponse(scanSearchResultsOnPage());
      return true;
    }
    if (msg?.type === "panelExtract") {
      sendResponse(extractProductDetails());
      return true;
    }
    return false;
  });

  if (!showFloatingBadge || !document.body) return;

  const btn = document.createElement("button");
  btn.id = "sellerking-ext-fab";
  btn.textContent = "👑 SellerKing";
  btn.title = "Open SellerKing Universal Copilot";
  Object.assign(btn.style, {
    position: "fixed",
    bottom: "18px",
    right: "18px",
    zIndex: "2147483640",
    background: "#0f172a",
    color: "#ffffff",
    border: "2px solid #f0663b",
    borderRadius: "9999px",
    padding: "8px 14px",
    fontSize: "12px",
    fontWeight: "700",
    fontFamily: "system-ui, sans-serif",
    lineHeight: "1.3",
    textTransform: "none",
    letterSpacing: "normal",
    minHeight: "0",
    boxSizing: "border-box",
    cursor: "pointer",
    boxShadow: "0 8px 20px rgba(15,23,42,0.28)",
  });

  function toggleCopilotDrawer(tplList, filledCount) {
    let drawer = document.getElementById("sellerking-ext-drawer");
    if (drawer) {
      drawer.remove();
      return;
    }
    const details = extractProductDetails();
    const scan = scanSearchResultsOnPage();
    drawer = document.createElement("div");
    drawer.id = "sellerking-ext-drawer";
    Object.assign(drawer.style, {
      position: "fixed",
      bottom: "62px",
      right: "18px",
      width: "300px",
      zIndex: "2147483641",
      background: "#ffffff",
      color: "#0f172a",
      border: "1px solid #cbd5e1",
      borderRadius: "16px",
      padding: "12px",
      fontSize: "12px",
      fontFamily: "system-ui, sans-serif",
      lineHeight: "1.4",
      textTransform: "none",
      boxSizing: "border-box",
      boxShadow: "0 16px 36px rgba(15,23,42,0.24)",
    });

    const titleLen = (details.title || "").length;
    const header = document.createElement("div");
    header.style.cssText = "display:flex;justify-content:space-between;align-items:center;font-weight:800;margin-bottom:8px;";
    header.textContent = "SellerKing Copilot";
    const closeBtn = document.createElement("button");
    closeBtn.textContent = "×";
    closeBtn.style.cssText = "background:none;border:none;font-size:16px;cursor:pointer;color:#64748b;";
    closeBtn.onclick = () => drawer.remove();
    header.appendChild(closeBtn);
    drawer.appendChild(header);

    const meta = document.createElement("div");
    meta.style.cssText = "background:#f8fafc;border-radius:10px;padding:8px;margin-bottom:8px;font-size:11px;line-height:1.45;";
    const avgRating = scan.rows.length
      ? (scan.rows.reduce((s, r) => s + (r.rating || 4.1), 0) / scan.rows.length).toFixed(1)
      : "";
    const fbaPct = scan.rows.length
      ? Math.round((scan.rows.filter((r) => r.isFba).length / scan.rows.length) * 100)
      : 0;
    meta.textContent = `${filledCount > 0 ? `✓ Autofilled ${filledCount} fields · ` : ""}Title: ${titleLen}/150 chars${details.price ? ` · ₹${details.price}` : ""}${details.bsr ? ` · BSR #${details.bsr}` : ""}${scan.count ? ` · ${scan.count} cards · Avg ₹${scan.avgPrice} · ${scan.totalSales.toLocaleString()} units/mo · ★${avgRating} · FBA/Assured ${fbaPct}%` : ""}`;
    drawer.appendChild(meta);

    if (details.price > 0) {
      const currencySym =
        host.includes(".co.uk")
          ? "£"
          : host.includes(".de") || host.includes(".fr") || host.includes(".it") || host.includes(".es") || host.includes(".nl")
            ? "€"
            : host.includes(".ae")
              ? "AED "
              : host.includes(".sa")
                ? "SAR "
                : host.endsWith(".com") || host.endsWith(".ca") || host.endsWith(".com.au") || host.endsWith(".sg")
                  ? "$"
                  : "₹";
      const flatShip =
        currencySym === "$"
          ? 4.5
          : currencySym === "£" || currencySym === "€"
            ? 3.8
            : currencySym === "AED " || currencySym === "SAR "
              ? 14
              : 70;
      const estSettlement = Math.max(0, Math.round((details.price * 0.68 - flatShip) * 100) / 100);
      const maxSafeCogs = Math.max(0, Math.round(estSettlement * 0.62 * 100) / 100);
      const pill = document.createElement("div");
      pill.style.cssText = "background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;border-radius:8px;padding:6px 8px;margin-bottom:8px;font-size:11px;font-weight:700;";
      pill.textContent = `Est. Settlement: ~${currencySym}${estSettlement} · Max Safe COGS: ~${currencySym}${maxSafeCogs}`;
      drawer.appendChild(pill);
    }

    if (scan.rows.length > 0) {
      const csvBtn = document.createElement("button");
      csvBtn.textContent = `⬇ Export ${scan.count} Page Items (CSV)`;
      csvBtn.style.cssText = "width:100%;padding:7px;background:#047857;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;margin-bottom:6px;font-size:12px;line-height:1.3;min-height:0;box-sizing:border-box;text-transform:none;";
      csvBtn.onclick = () => {
        const csv = [
          "ASIN,Title,Price,Rating,Reviews,EstMonthlyUnits,EstMonthlyRevenue,OppScore,Badge",
          ...scan.rows.map((r) =>
            [r.asin, `"${r.title.replace(/"/g, '""')}"`, r.price, r.rating, r.reviews, r.estMonthlyUnits, r.estRevenue, r.oppScore, r.badge || (r.isFba ? "FBA" : "FBM")].join(","),
          ),
        ].join("\n");
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `sellerking-${host}-scan.csv`;
        a.click();
        URL.revokeObjectURL(url);
      };
      drawer.appendChild(csvBtn);
    }

    if (tplList.length) {
      const sel = document.createElement("select");
      sel.style.cssText = "width:100%;padding:6px;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:6px;font-size:11px;";
      tplList.forEach((t, i) => {
        const opt = document.createElement("option");
        opt.value = String(i);
        opt.textContent = t.title || t.sku || `Template ${i + 1}`;
        sel.appendChild(opt);
      });
      drawer.appendChild(sel);

      const fillBtn = document.createElement("button");
      fillBtn.textContent = "⚡ Re-Autofill Selected SKU";
      fillBtn.style.cssText = "width:100%;padding:7px;background:#f0663b;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;margin-bottom:6px;font-size:12px;line-height:1.3;min-height:0;box-sizing:border-box;text-transform:none;";
      fillBtn.onclick = () => {
        const c = autofillFromTemplate(tplList[Number(sel.value)] || tplList[0]);
        fillBtn.textContent = `✓ Filled ${c} Fields`;
      };
      drawer.appendChild(fillBtn);
    }

    const decBtn = document.createElement("button");
    decBtn.textContent = "🔍 Analyze in Sales Decoder";
    decBtn.style.cssText = "width:100%;padding:7px;background:#0f172a;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;margin-bottom:6px;font-size:12px;line-height:1.3;min-height:0;box-sizing:border-box;text-transform:none;";
    decBtn.onclick = async () => {
      const st = await chrome.storage.local.get(["sellerkingAppUrl"]).catch(() => ({}));
      const base = (st?.sellerkingAppUrl || "https://sellerking.free.je").replace(/\/$/, "");
      const q = new URLSearchParams();
      if (details.asin) q.set("asin", details.asin);
      if (details.title) q.set("title", details.title.slice(0, 160));
      if (details.price) q.set("price", String(details.price));
      if (details.bsr) q.set("bsr", String(details.bsr));
      if (details.topComplaint) q.set("complaint", details.topComplaint);
      window.open(`${base}/tools/sales-decoder?${q.toString()}`, "_blank", "noopener");
    };
    drawer.appendChild(decBtn);

    const supRow = document.createElement("div");
    supRow.style.cssText = "display:flex;gap:6px;margin-bottom:6px;";
    const indiamartBtn = document.createElement("button");
    indiamartBtn.textContent = "🏭 IndiaMART";
    indiamartBtn.style.cssText = "flex:1;padding:6px;background:#fff5f0;color:#9a3412;border:1px solid #fdba74;border-radius:8px;font-weight:700;cursor:pointer;font-size:11px;line-height:1.3;min-height:0;box-sizing:border-box;text-transform:none;";
    indiamartBtn.onclick = () => {
      const q = encodeURIComponent((details.title || "").split(/\s+/).slice(0, 4).join(" ") || "wholesale manufacturer");
      window.open(`https://dir.indiamart.com/search.mp?ss=${q}`, "_blank", "noopener");
    };
    const alibabaBtn = document.createElement("button");
    alibabaBtn.textContent = "🚢 Alibaba";
    alibabaBtn.style.cssText = "flex:1;padding:6px;background:#fff5f0;color:#9a3412;border:1px solid #fdba74;border-radius:8px;font-weight:700;cursor:pointer;font-size:11px;line-height:1.3;min-height:0;box-sizing:border-box;text-transform:none;";
    alibabaBtn.onclick = () => {
      const q = encodeURIComponent((details.title || "").split(/\s+/).slice(0, 4).join(" ") || "oem supplier");
      window.open(`https://www.alibaba.com/trade/search?SearchText=${q}`, "_blank", "noopener");
    };
    supRow.appendChild(indiamartBtn);
    supRow.appendChild(alibabaBtn);
    drawer.appendChild(supRow);

    const trendBtn = document.createElement("button");
    trendBtn.textContent = "🌍 Country Trending Products";
    trendBtn.style.cssText = "width:100%;padding:7px;background:#f1f5f9;color:#0f172a;border:1px solid #cbd5e1;border-radius:8px;font-weight:700;cursor:pointer;font-size:12px;line-height:1.3;min-height:0;box-sizing:border-box;text-transform:none;";
    trendBtn.onclick = async () => {
      const st = await chrome.storage.local.get(["sellerkingAppUrl"]).catch(() => ({}));
      const base = (st?.sellerkingAppUrl || "https://sellerking.free.je").replace(/\/$/, "");
      window.open(`${base}/tools/country-trending-product-finder`, "_blank", "noopener");
    };
    drawer.appendChild(trendBtn);
    document.body.appendChild(drawer);
  }

  btn.addEventListener("click", async () => {
    const res = await chrome.runtime.sendMessage({ type: "getTemplates" }).catch(() => null);
    const tplList = Array.isArray(res?.templates) ? res.templates : [];
    const tpl = tplList[0];
    let filled = 0;
    if (tpl) {
      filled = autofillFromTemplate(tpl);
      if (filled > 0) {
        btn.textContent = `✓ Filled ${filled} fields`;
        setTimeout(() => (btn.textContent = "👑 SellerKing"), 2600);
      }
    } else {
      const scan = scanSearchResultsOnPage();
      if (scan.count > 0) {
        btn.textContent = `📊 ${scan.count} items · Avg ₹${scan.avgPrice}`;
        setTimeout(() => (btn.textContent = "👑 SellerKing"), 3500);
      }
    }
    toggleCopilotDrawer(tplList, filled);
  });

  document.body.appendChild(btn);
})();
