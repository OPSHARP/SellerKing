import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";

const extRoot = path.resolve(process.cwd(), "extension");

function loadContentPanel(url: string, html: string) {
  const dom = new JSDOM(html, { url, runScripts: "outside-only" });
  const listeners: Array<(msg: unknown, sender: unknown, sendResponse: (r: unknown) => void) => boolean> = [];
  const win = dom.window as unknown as Record<string, unknown>;

  // Polyfill innerText in JSDOM to match browser textContent for tests
  Object.defineProperty(dom.window.HTMLElement.prototype, "innerText", {
    get() {
      return this.textContent;
    },
    configurable: true,
  });

  const chromeMock = {
    runtime: {
      onMessage: {
        addListener: (fn: (msg: unknown, sender: unknown, sendResponse: (r: unknown) => void) => boolean) => {
          listeners.push(fn);
        },
      },
      sendMessage: async () => ({ ok: true, templates: [] }),
    },
  };

  win.chrome = chromeMock;
  const code = fs.readFileSync(path.join(extRoot, "content-panel.js"), "utf-8");
  const context = dom.getInternalVMContext();
  vm.runInContext(code, context);

  const sendMsg = (msg: unknown) =>
    new Promise<Record<string, unknown>>((resolve) => {
      for (const fn of listeners) {
        fn(msg, {}, (resp) => resolve(resp as Record<string, unknown>));
      }
    });

  return { dom, sendMsg };
}

describe("SellerKing Chrome Extension v1.3.0", () => {
  it("validates manifest MV3 permissions & global marketplace matches", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(extRoot, "manifest.json"), "utf-8"));
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.permissions).toEqual(expect.arrayContaining(["activeTab", "scripting", "storage", "tabs"]));
    expect(manifest.host_permissions).toContain("*://*/*");
    const panelMatches = manifest.content_scripts[1].matches as string[];
    expect(panelMatches).toEqual(
      expect.arrayContaining([
        "*://*.amazon.in/*",
        "*://*.amazon.com/*",
        "*://*.flipkart.com/*",
        "*://*.meesho.com/*",
        "*://partners.myntra.com/*",
        "*://*.jiomart.com/*",
        "*://*.snapdeal.com/*",
        "*://admin.shopify.com/*",
      ]),
    );
  });

  it("autofills templates (including GST select & weight) across Amazon, Shopify, WooCommerce & custom ERPs", async () => {
    const tpl = {
      id: "tpl-1",
      title: "Pure Cotton Block Print Straight Kurti",
      brand: "SellerKing Originals",
      sku: "SK-KRT-101",
      mrp: "1299",
      price: "599",
      hsn: "6204",
      gst: "5",
      weight: "340",
      keywords: "cotton kurti, office wear kurta",
      description: "Breathable 100% combed cotton straight kurti.",
    };

    const portals = [
      "https://sellercentral.amazon.in/abis/listing/create",
      "https://supplier.meesho.com/panel/v3/catalog/upload",
      "https://seller.flipkart.com/index.html#/dashboard/listings",
      "https://admin.shopify.com/store/mystore/products/new",
      "https://mybrand.in/wp-admin/post-new.php?post_type=product",
      "https://custom-seller-erp.example.com/catalog/new",
    ];

    for (const portalUrl of portals) {
      const html = `<!doctype html><html><body>
        <form>
          <input name="title" />
          <input name="brand" />
          <input name="sku" />
          <input name="hsn" />
          <input name="mrp" />
          <input name="price" />
          <input name="weight" />
          <input name="keywords" />
          <textarea name="description"></textarea>
          <select name="gst"><option value="18">18%</option><option value="5">5%</option></select>
        </form>
      </body></html>`;

      const { dom, sendMsg } = loadContentPanel(portalUrl, html);
      const res = await sendMsg({ type: "panelAutofill", template: tpl });
      expect(res.ok).toBe(true);
      expect(Number(res.filled)).toBeGreaterThanOrEqual(9);

      const doc = dom.window.document;
      expect((doc.querySelector('input[name="title"]') as HTMLInputElement).value).toBe(tpl.title);
      expect((doc.querySelector('input[name="weight"]') as HTMLInputElement).value).toBe("340");
      expect((doc.querySelector('select[name="gst"]') as HTMLSelectElement).value).toBe("5");
      expect((doc.querySelector('input[name="price"]') as HTMLInputElement).value).toBe("599");
    }

    // Verify WordPress / WooCommerce underscored field names (_regular_price, _sale_price, _sku, _weight)
    const wooHtml = `<!doctype html><html><body>
      <input name="post_title" />
      <input name="_regular_price" />
      <input name="_sale_price" />
      <input name="_sku" />
      <input name="_weight" />
    </body></html>`;
    const woo = loadContentPanel("https://myshop.in/wp-admin/post-new.php?post_type=product", wooHtml);
    const wooRes = await woo.sendMsg({ type: "panelAutofill", template: tpl });
    expect(wooRes.ok).toBe(true);
    expect(wooRes.filled).toBe(5);
    expect((woo.dom.window.document.querySelector('input[name="_regular_price"]') as HTMLInputElement).value).toBe("1299");
    expect((woo.dom.window.document.querySelector('input[name="_sale_price"]') as HTMLInputElement).value).toBe("599");
  });

  it("scans MarketBaaz-style sales & revenue across Amazon, Flipkart, Meesho & Shopify search pages", async () => {
    const amazonDom = loadContentPanel(
      "https://www.amazon.in/s?k=masala+box",
      `<html><body>
        <div data-component-type="s-search-result" data-asin="B0AMZ11111">
          <h2><span>Stainless Steel Masala Box 7 Cups</span></h2>
          <span>₹749</span> <span>4.4</span> <span>(620)</span> <span>Prime</span> <span>2K+ bought in past month</span>
        </div>
        <div data-component-type="s-search-result" data-asin="B0AMZ22222">
          <h2><span>Wooden Spice Organizer Square</span></h2>
          <span>₹599</span> <span>4.1</span> <span>(140)</span>
        </div>
      </body></html>`,
    );
    const amzScan = await amazonDom.sendMsg({ type: "panelScanMarket" });
    expect(amzScan.count).toBe(2);
    const amzRows = amzScan.rows as Array<{ estMonthlyUnits: number; estRevenue: number; isFba: boolean }>;
    expect(amzRows[0].estMonthlyUnits).toBe(2000);
    expect(amzRows[0].estRevenue).toBe(749 * 2000);
    expect(amzRows[0].isFba).toBe(true);

    const flipkartDom = loadContentPanel(
      "https://www.flipkart.com/search?q=cotton+kurti",
      `<html><body>
        <div data-id="FK123">
          <div data-id="FK123"><a class="wjcEIp">Women Printed Cotton Kurti</a> ₹499 4.2 (180) Flipkart Assured</div>
        </div>
      </body></html>`,
    );
    const fkScan = await flipkartDom.sendMsg({ type: "panelScanMarket" });
    expect(fkScan.count).toBe(1);
    expect(fkScan.avgPrice).toBe(499);

    const meeshoDom = loadContentPanel(
      "https://www.meesho.com/search?q=kurti",
      `<html><body>
        <div class="ProductList__GridCol-sc-1"><p class="ProductTitle">Designer Rayon Anarkali Kurti</p> ₹389 4.0 (95)</div>
      </body></html>`,
    );
    const meeshoScan = await meeshoDom.sendMsg({ type: "panelScanMarket" });
    expect(meeshoScan.count).toBe(1);
    expect(meeshoScan.avgPrice).toBe(389);

    const bestSellerDom = loadContentPanel(
      "https://www.amazon.in/gp/bestsellers",
      `<html><body>
        <div id="gridItemRoot" class="zg-grid-general-faceout">
          <a href="/Stainless-Masala-Box/dp/B0BEST0001">Stainless Steel Masala Organizer Box 7 Cups</a>
          ₹699 4.5 (1,240) Prime
        </div>
      </body></html>`,
    );
    const bestScan = await bestSellerDom.sendMsg({ type: "panelScanMarket" });
    expect(bestScan.count).toBe(1);
    expect((bestScan.rows as Array<{ asin: string; price: number }>)[0].asin).toBe("B0BEST0001");
    expect((bestScan.rows as Array<{ asin: string; price: number }>)[0].price).toBe(699);
  });

  it("extracts ASIN, price, BSR & image count from product detail pages", async () => {
    const prodDom = loadContentPanel(
      "https://www.amazon.in/dp/B0DFX8SMPL",
      `<html><body>
        <div>Free delivery on orders above ₹499</div>
        <h1 id="productTitle">SellerKing Airtight Masala Box</h1>
        <div id="corePriceDisplay_desktop_feature_div"><span class="a-price"><span class="a-offscreen">₹749</span></span></div>
        <div>#412 in Home & Kitchen</div>
      </body></html>`,
    );
    const info = await prodDom.sendMsg({ type: "panelExtract" });
    expect(info.ok).toBe(true);
    expect(info.asin).toBe("B0DFX8SMPL");
    expect(info.price).toBe(749);
    expect(info.bsr).toBe(412);

    const usDom = loadContentPanel(
      "https://www.amazon.com/dp/B0US123456",
      `<html><body>
        <div>Free shipping over $35</div>
        <h1 id="productTitle">Portable Thermal Label Printer</h1>
        <div id="corePriceDisplay_desktop_feature_div"><span class="a-price"><span class="a-offscreen">$29.99</span></span></div>
      </body></html>`,
    );
    const usInfo = await usDom.sendMsg({ type: "panelExtract" });
    expect(usInfo.price).toBe(29.99);

    // Critical 1-3 star review complaint extractor & F-Assured badge detector
    const fkSearchDom = loadContentPanel(
      "https://www.flipkart.com/search?q=kurti",
      `<html><body>
        <div data-id="FKKRT01">
          <a class="wjcEIp">Women Printed Straight Cotton Kurti Blue</a>
          <div class="Nx9bqj">₹549</div> 4.2 (180) Flipkart Assured
        </div>
      </body></html>`,
    );
    const fkScan = await fkSearchDom.sendMsg({ type: "panelScanMarket" });
    expect(fkScan.count).toBe(1);
    expect((fkScan.rows as Array<{ badge?: string }>)[0].badge).toBe("F-Assured");

    const amzRevDom = loadContentPanel(
      "https://www.amazon.in/dp/B0REV99999",
      `<html><body>
        <h1 id="productTitle">Travel Lunch Box</h1>
        <div data-hook="review-body"><span>Poor quality plastic clip is loose and leaks curries during travel.</span></div>
      </body></html>`,
    );
    const revInfo = await amzRevDom.sendMsg({ type: "panelExtract" });
    expect(String(revInfo.topComplaint)).toContain("loose");

    // Verify US Amazon drawer uses $ currency pill (not Rs.0) when FAB opens drawer
    const usBtn = usDom.dom.window.document.getElementById("sellerking-ext-fab") as HTMLButtonElement | null;
    expect(usBtn).not.toBeNull();
    usBtn?.click();
    await new Promise((r) => setTimeout(r, 30));
    const drawerText = usDom.dom.window.document.getElementById("sellerking-ext-drawer")?.textContent || "";
    expect(drawerText).toContain("Est. Settlement: ~$");
  });

  it("runs content-bridge.js and background.js template/ping handshakes cleanly", async () => {
    const bridgeDom = new JSDOM(`<!doctype html><html><head><meta name="sellerking-app" content="1.0.0"/></head><body></body></html>`, {
      url: "https://sellerking.free.je/",
      runScripts: "outside-only",
    });

    const storageState: Record<string, unknown> = {};
    const bgListeners: Array<(msg: unknown, sender: unknown, cb: (r: unknown) => void) => boolean> = [];
    const bgVm = {
      chrome: {
        tabs: { onUpdated: { addListener: () => {}, removeListener: () => {} } },
        storage: {
          local: {
            get: async (keys: string[]) => {
              const out: Record<string, unknown> = {};
              for (const k of keys) out[k] = storageState[k];
              return out;
            },
            set: async (obj: Record<string, unknown>) => Object.assign(storageState, obj),
          },
        },
        runtime: {
          onMessage: { addListener: (fn: (m: unknown, s: unknown, cb: (r: unknown) => void) => boolean) => bgListeners.push(fn) },
        },
      },
      setTimeout,
      clearTimeout,
    };
    vm.runInNewContext(fs.readFileSync(path.join(extRoot, "background.js"), "utf-8"), bgVm);

    const win = bridgeDom.window as unknown as Record<string, unknown>;
    win.chrome = {
      runtime: {
        lastError: null,
        getManifest: () => ({ version: "1.3.0" }),
        sendMessage: (data: unknown, cb: (r: unknown) => void) => {
          bgListeners[0](data, {}, cb);
        },
      },
    };
    vm.runInContext(fs.readFileSync(path.join(extRoot, "content-bridge.js"), "utf-8"), bridgeDom.getInternalVMContext());

    const reply = await new Promise<Record<string, unknown>>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("Bridge message reply timeout")), 2500);
      bridgeDom.window.addEventListener("message", (ev: MessageEvent) => {
        if (ev.data?.sellerking === "answer" && ev.data?.id === "test-1") {
          clearTimeout(t);
          resolve(ev.data);
        }
      });
      bridgeDom.window.dispatchEvent(
        new bridgeDom.window.MessageEvent("message", {
          data: { sellerking: "ask", id: "test-1", type: "ping" },
          origin: "https://sellerking.free.je",
          source: bridgeDom.window as unknown as MessageEventSource,
        }),
      );
    });

    expect((reply.data as Record<string, unknown>).ok).toBe(true);
    expect((reply.data as Record<string, unknown>).version).toBe("1.3.0");
    expect(bridgeDom.window.document.documentElement.dataset.sellerkingExt).toBe("1.3.0");
  });

  it("declares 100% Free branding and scans >24 search cards without artificial truncation", async () => {
    const popupHtml = fs.readFileSync(path.join(extRoot, "popup.html"), "utf-8");
    expect(popupHtml).toContain("100% Free");

    const cards = Array.from({ length: 30 }, (_, idx) => {
      const n = String(idx + 1).padStart(2, "0");
      return `<div data-component-type="s-search-result" data-asin="B0FREE00${n}">
        <h2><a href="/dp/B0FREE00${n}">SellerKing Uncapped Product Item ${n}</a></h2>
        <span class="a-price"><span class="a-offscreen">₹${399 + idx * 10}</span></span>
        <span>4.4 (120) Prime</span>
      </div>`;
    }).join("\n");

    const dom = loadContentPanel("https://www.amazon.in/s?k=kurti", `<html><body>${cards}</body></html>`);
    const scan = await dom.sendMsg({ type: "panelScanMarket" });
    expect(scan.count).toBe(30);
    expect((scan.rows as unknown[]).length).toBe(30);
  });
});
