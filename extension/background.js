// SellerKing MV3 Background Service Worker
const EXT_VERSION = "1.3.0";

function waitForTabComplete(tabId, timeoutMs = 20000) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      resolve();
    }, timeoutMs);
    function listener(updatedId, info) {
      if (updatedId === tabId && info.status === "complete") {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(listener);
        setTimeout(resolve, 1200);
      }
    }
    chrome.tabs.onUpdated.addListener(listener);
  });
}

function scrapeListingInPage() {
  const host = location.hostname.toLowerCase();
  const market = host.includes("amazon")
    ? "amazon"
    : host.includes("flipkart")
      ? "flipkart"
      : host.includes("meesho")
        ? "meesho"
        : host.includes("myntra")
          ? "myntra"
          : "store";

  const txt = (sel) => document.querySelector(sel)?.textContent?.trim() || "";
  const texts = (sel) =>
    [...document.querySelectorAll(sel)]
      .map((el) => el.textContent?.trim() || "")
      .filter(Boolean);

  let title = "";
  let bullets = [];
  let description = "";
  let imageUrls = [];
  const attrs = {};

  if (market === "amazon") {
    title = txt("#productTitle") || txt("h1");
    bullets = texts("#feature-bullets ul li span.a-list-item").filter((s) => s.length > 4);
    description = txt("#productDescription") || txt("#aplus");
    imageUrls = [...document.querySelectorAll("#altImages img, #landingImage")]
      .map((img) => img.getAttribute("src") || "")
      .filter((u) => u.startsWith("http"));
    document.querySelectorAll("#productDetails_techSpec_section_1 tr, #detailBullets_feature_div li").forEach((row) => {
      const k = row.querySelector("th, span.a-text-bold")?.textContent?.replace(/[:\s]+$/, "").trim();
      const v = row.querySelector("td, span:not(.a-text-bold)")?.textContent?.trim();
      if (k && v && k !== v) attrs[k] = v;
    });
  } else if (market === "flipkart") {
    title = txt("h1 span") || txt("h1");
    bullets = texts("div._2418kt ul li, div.xFVion ul li");
    description = txt("div._1mXcCf, div.yN\\+eNk");
    imageUrls = [...document.querySelectorAll("img._0DkuPH, img.DByuf4")]
      .map((i) => i.src)
      .filter(Boolean);
    document.querySelectorAll("table tr").forEach((tr) => {
      const cells = tr.querySelectorAll("td");
      if (cells.length >= 2) {
        attrs[cells[0].textContent.trim()] = cells[1].textContent.trim();
      }
    });
  } else if (market === "meesho") {
    title = txt("h1") || txt("[data-testid='product-title']");
    description = txt("[data-testid='product-details']") || document.body.innerText.slice(0, 1500);
    imageUrls = [...document.querySelectorAll("img")]
      .map((i) => i.src)
      .filter((s) => s.includes("meesho") && !s.includes("icon"));
  } else {
    title = txt("h1") || document.title;
    description =
      document.querySelector('meta[name="description"]')?.getAttribute("content") ||
      txt("[class*='description'], .product-description, #description");
    imageUrls = [...document.querySelectorAll("img")]
      .map((i) => i.src)
      .filter((s) => s.startsWith("http"))
      .slice(0, 8);
  }

  return {
    market,
    url: location.href,
    title,
    bullets: bullets.slice(0, 10),
    description: description.slice(0, 3000),
    imageUrls: [...new Set(imageUrls)].slice(0, 10),
    images: [...new Set(imageUrls)].length,
    attrs,
  };
}

function scrapeSearchTitlesInPage(market) {
  const selectors = {
    amazon: "div[data-component-type='s-search-result'] h2 span",
    flipkart: "a.wjcEIp, div.KzDlHZ, a.IRpwTa",
    meesho: "p[class*='NewProductCard__ProductTitle'], a p",
  };
  const sel = selectors[market] || "h2, h3";
  return [...document.querySelectorAll(sel)]
    .map((el) => el.textContent?.trim() || "")
    .filter((t) => t.length > 10 && t.length < 220)
    .slice(0, 100);
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    if (msg?.type === "ping") {
      sendResponse({ ok: true, version: EXT_VERSION });
      return;
    }

    if (msg?.type === "saveTemplate") {
      const stored = await chrome.storage.local.get(["sellerkingTemplates"]);
      const list = Array.isArray(stored.sellerkingTemplates) ? stored.sellerkingTemplates : [];
      const next = [msg.template, ...list.filter((t) => t.id !== msg.template.id)].slice(0, 100);
      await chrome.storage.local.set({ sellerkingTemplates: next });
      sendResponse({ ok: true, count: next.length });
      return;
    }

    if (msg?.type === "getTemplates") {
      const stored = await chrome.storage.local.get(["sellerkingTemplates"]);
      sendResponse({ ok: true, templates: stored.sellerkingTemplates || [] });
      return;
    }

    if (msg?.type === "readListing" && msg.url) {
      let tab;
      try {
        tab = await chrome.tabs.create({ url: msg.url, active: false });
        await waitForTabComplete(tab.id);
        const [{ result }] = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: scrapeListingInPage,
        });
        sendResponse({ ok: true, data: result });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || "Could not read listing tab." });
      } finally {
        if (tab?.id) chrome.tabs.remove(tab.id).catch(() => {});
      }
      return;
    }

    if (msg?.type === "readSearch" && msg.query) {
      const q = encodeURIComponent(msg.query);
      const searchUrl =
        msg.market === "flipkart"
          ? `https://www.flipkart.com/search?q=${q}`
          : msg.market === "meesho"
            ? `https://www.meesho.com/search?q=${q}`
            : `https://www.amazon.in/s?k=${q}`;
      let tab;
      try {
        tab = await chrome.tabs.create({ url: searchUrl, active: false });
        await waitForTabComplete(tab.id);
        const [{ result }] = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: scrapeSearchTitlesInPage,
          args: [msg.market || "amazon"],
        });
        sendResponse({ ok: true, data: { titles: result || [] } });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || "Search read failed." });
      } finally {
        if (tab?.id) chrome.tabs.remove(tab.id).catch(() => {});
      }
      return;
    }

    sendResponse({ ok: false, error: "Unknown extension command." });
  })();
  return true;
});
