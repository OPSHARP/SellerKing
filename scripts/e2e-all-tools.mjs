import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";

function makeCsvUpload(name, csvText) {
  return { name, mimeType: "text/csv", buffer: Buffer.from(csvText, "utf-8") };
}

function makeTinyPngUpload(name = "product-photo.png") {
  // Valid 1x1 white PNG
  const b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  return { name, mimeType: "image/png", buffer: Buffer.from(b64, "base64") };
}

async function makeTestLabelPdfUpload(name = "marketplace-labels.pdf") {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const p1 = doc.addPage([595, 842]);
  p1.drawText("Meesho Tax Invoice & Shipping Label\nAWB: MEESHO12345\nOrder ID: ORD-M1\nBuyer: Ananya Sharma\nSKU: KURTI-M | Qty: 1", { x: 40, y: 740, size: 12, font });
  const p2 = doc.addPage([595, 842]);
  p2.drawText("Flipkart E-Kart Logistics Label\nTracking: FMPP998877\nOrder ID: OD-F2\nBuyer: Vikram Singh\nSKU: SAREE-RED | Qty: 1", { x: 40, y: 740, size: 12, font });
  const bytes = await doc.save();
  return { name, mimeType: "application/pdf", buffer: Buffer.from(bytes) };
}

const BASE = process.env.BASE_URL || "http://localhost:3000";
const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

const catalogSrc = fs.readFileSync(path.join(process.cwd(), "src", "data", "catalog.ts"), "utf-8");
const slugMatches = [...catalogSrc.matchAll(/\bslug:\s*"([^"]+)"/g)].map((m) => m[1]);
const ALL_SLUGS = [...new Set(slugMatches)];

const ALIAS_SLUGS = [
  "flipkart-bulk-listing-file-maker",
  "meesho-shipping-label-cropper",
  "flipkart-shipping-label-cropper",
  "amazon-shipping-label-cropper",
  "meesho-payment-reconciliation",
  "amazon-gstr-1-filing",
  "marketbaaz-sales-decoder",
  "marketbaaz-brand-machine",
  "google-trends-product-finder",
];

async function expectDownload(page, triggerLocator, minBytes = 100) {
  const [dl] = await Promise.all([
    page.waitForEvent("download", { timeout: 15000 }),
    triggerLocator.click(),
  ]);
  const p = await dl.path();
  const stat = fs.statSync(p);
  if (stat.size < minBytes) {
    throw new Error(`Download ${dl.suggestedFilename()} too small: ${stat.size} bytes`);
  }
  return { filename: dl.suggestedFilename(), size: stat.size };
}

// Interactive functional verification for ALL 84 tools (every single slug in catalog.ts)
const INTERACTIVE_PROBES = {
  // === 1. SHIPPING & LOGISTICS (13) ===
  "label-cropper": async (page) => {
    await page.locator('input[type="file"]').first().setInputFiles(await makeTestLabelPdfUpload());
    await page.getByRole("button", { name: /Crop & Build Ready PDF/i }).click();
    await page.getByText(/Total Labels/i).waitFor({ timeout: 10000 });
    await expectDownload(page, page.getByRole("button", { name: /Download Cropped Labels PDF/i }), 500);
    await expectDownload(page, page.getByRole("button", { name: /Complete Dispatch Pack/i }), 500);
    return true;
  },
  "shipment-report": async (page) => {
    await page.locator('input[type="file"]').first().setInputFiles(await makeTestLabelPdfUpload());
    await page.getByText(/Signed Handover PDF/i).waitFor({ timeout: 10000 });
    await expectDownload(page, page.getByRole("button", { name: /Signed Handover PDF/i }), 400);
    return true;
  },
  "dispatch-scan-checker": async (page) => {
    await page.getByRole("button", { name: /^Scan$/i }).click();
    const emptyAlert = await page.getByText(/Type or scan an AWB barcode/i).isVisible();
    await page.getByRole("button", { name: /Simulate Scan:/i }).first().click();
    const matched = await page.getByText("MATCHED").first().isVisible();
    await page.getByRole("button", { name: /Save Daily Log/i }).click();
    const logSaved = await page.getByText(/Saved Dispatch Handover Logs/i).isVisible();
    await expectDownload(page, page.getByRole("button", { name: /^Signed PDF$/i }), 400);
    return emptyAlert && matched && logSaved;
  },
  "packing-video-recorder": async (page) => {
    await page.getByRole("button", { name: /Detect Cameras/i }).click();
    await page.getByRole("button", { name: /Enable & Preview Camera/i }).click();
    await page.getByText(/Camera ready:/i).waitFor({ timeout: 5000 }).catch(() => {});
    await page.getByRole("button", { name: /Snap Photo \(\.png\)/i }).click();
    await page.getByText(/Captured Stamped Proof Photos \(1\)/i).waitFor({ timeout: 3000 });
    await page.getByRole("button", { name: /Start Packing Record/i }).click();
    await page.waitForTimeout(750);
    await page.getByRole("button", { name: /Stop & Save Clip/i }).click();
    await page.getByText(/Download \.(webm|mp4)/i).waitFor({ timeout: 8000 });
    await expectDownload(page, page.getByRole("button", { name: /Evidence \.zip/i }).first(), 500);
    return true;
  },
  "return-unpacking-video-recorder": async (page) => {
    await page.getByRole("button", { name: /Detect Cameras/i }).click();
    await page.getByRole("button", { name: /Start Unboxing Record/i }).click();
    await page.waitForTimeout(650);
    await page.getByRole("button", { name: /Stop & Save Clip/i }).click();
    await page.getByText(/Download \.(webm|mp4)/i).waitFor({ timeout: 8000 });
    await expectDownload(page, page.getByRole("link", { name: /Download \.(webm|mp4)/i }), 500);
    const ticketLink = await page.getByRole("link", { name: /Draft Formal Claim Ticket/i }).isVisible();
    await expectDownload(page, page.getByRole("button", { name: /Download SAFE-T \/ SPF Claim Doc/i }), 150);
    return ticketLink;
  },
  "ecommerce-warehouse-location-optimisation": async (page) => {
    await page.locator('input[type="file"]').first().setInputFiles(
      makeCsvUpload("warehouse-orders.csv", "Order ID,City,Pincode,State\nO1,Mumbai,400001,Maharashtra\nO2,Delhi,110001,Delhi\nO3,Bengaluru,560001,Karnataka\nO4,Kolkata,700001,West Bengal"),
    );
    await page.locator("select").first().selectOption("3");
    const txt = await page.locator("body").innerText();
    return /Recommended Hub #1/i.test(txt) && /Recommended Hub #3/i.test(txt);
  },
  "courier-slip-maker": async (page) => {
    await page.locator("textarea").first().fill("SellerKing Dispatch Hub, Surat 395003");
    await expectDownload(page, page.getByRole("button", { name: /Generate & Download Parcel Slips PDF/i }), 500);
    return true;
  },
  "shipping-rate-calculator": async (page) => {
    const before = await page.locator("body").innerText();
    await page.locator('input[type="number"]').first().fill("1500");
    await page.waitForTimeout(100);
    const after = await page.locator("body").innerText();
    return after.includes("Resolved Shipping Zone") && before !== after;
  },
  "courier-aggregator-comparison": async (page) => {
    await page.getByRole("button", { name: /aggregators \(25\)/i }).click();
    const countAll = await page.locator("tbody tr").count();
    await page.getByPlaceholder(/Filter courier or feature/i).fill("Delhivery");
    const countFiltered = await page.locator("tbody tr").count();
    return countAll === 25 && countFiltered >= 1 && countFiltered < 25;
  },
  "volumetric-weight-calculator": async (page) => {
    const before = await page.locator("body").innerText();
    await page.locator('input[type="number"]').first().fill("50");
    const after = await page.locator("body").innerText();
    return after.includes("Courier Billed Slab") && before !== after;
  },
  "address-pincode-checker": async (page) => {
    const main = page.locator("main");
    await main.locator("textarea").first().fill("Order ID,Customer,Phone,Address,Payment,Item,Amount\nORD99,Riya,9876543210,12 MG Road Indore 452001,COD,Kurti,599\nORD100,FakeUser,12345,No Pin Road,COD,Bag,499");
    const after = await main.innerText();
    return after.includes("Dispatch Safe") && after.includes("Missing 6-digit pincode");
  },
  "cod-confirmation-tool": async (page) => {
    const main = page.locator("main");
    await main.locator('input[type="file"]').first().setInputFiles(
      makeCsvUpload("cod-orders.csv", "Order,Name,Phone,Amount,Address,Product,Payment\n#101,Riya,9876543210,599,12 MG Road 452001,Kurti,COD\n#102,Amit,9876543211,499,Delhi 110001,Top,Prepaid"),
    );
    await main.locator("select").first().selectOption("hindi");
    const txt = await main.innerText();
    return txt.includes("Prepaid rows skipped: 1") && txt.includes("नमस्ते") && txt.includes("कन्फर्म");
  },
  "export-cost-calculator": async (page) => {
    const main = page.locator("main");
    const before = await main.innerText();
    await main.locator("select").first().selectOption("DE");
    const after = await main.innerText();
    return before !== after && after.includes("EUR");
  },

  // === 2. PACKAGING & PROTECTION (4) ===
  "fragile-sticker-maker": async (page) => {
    await page.getByRole("button", { name: /Master Carton Label/i }).click();
    await expectDownload(page, page.getByRole("button", { name: /Download Printable PDF/i }), 500);
    return true;
  },
  "polybag-size-calculator": async (page) => {
    const main = page.locator("main");
    const before = await main.innerText();
    await main.locator("select").first().selectOption("box");
    const after = await main.innerText();
    return before !== after && /polybag|courier bag|inch/i.test(after);
  },
  "box-size-calculator": async (page) => {
    const main = page.locator("main");
    const before = await main.innerText();
    await main.locator('input[type="number"]').first().fill("8");
    const after = await main.innerText();
    return before !== after && /ply|box/i.test(after);
  },
  "ecommerce-packaging-material-finder": async (page) => {
    const btns = page.locator("button");
    await btns.nth(1).click();
    const after = await page.locator("body").innerText();
    return /micron|BOPP|kraft|corrugated|bubble/i.test(after);
  },

  // === 3. LABELS, TAGS & BARCODES (6) ===
  "mrp-tag-generator": async (page) => {
    await page.locator("input").first().fill("SellerKing Cotton Top");
    await expectDownload(page, page.getByRole("button", { name: /Download Legal Metrology MRP PDF/i }), 500);
    return true;
  },
  "sku-barcode-labels": async (page) => {
    await page.locator("select").first().selectOption("qr");
    await expectDownload(page, page.getByRole("button", { name: /Download Barcode Sticker PDF/i }), 500);
    return true;
  },
  "serial-number-sticker-maker": async (page) => {
    await page.locator('input[type="number"]').nth(1).fill("20");
    await expectDownload(page, page.getByRole("button", { name: /Download 20 Serial Stickers/i }), 500);
    return true;
  },
  "food-label-maker": async (page) => {
    await page.locator("select").first().selectOption("nonveg");
    await expectDownload(page, page.getByRole("button", { name: /Download FSSAI Label PDF/i }), 500);
    return true;
  },
  "sku-id-generator": async (page) => {
    await expectDownload(page, page.getByRole("button", { name: /Download CSV/i }), 30);
    await expectDownload(page, page.getByRole("button", { name: /Excel \(\.xlsx\)/i }), 500);
    return true;
  },
  "wash-care-label-maker": async (page) => {
    await page.locator("button").filter({ hasText: /Do Not Bleach|Tumble Dry|Cold Wash|Iron Low/i }).first().click();
    await expectDownload(page, page.getByRole("button", { name: /Download Wash Care Tag Sheet PDF/i }), 500);
    return true;
  },

  // === 4. MARKETING & RETENTION (3) ===
  "thank-you-card-maker": async (page) => {
    await page.locator('input[type="file"]').first().setInputFiles(await makeTestLabelPdfUpload());
    await page.waitForTimeout(300);
    await expectDownload(page, page.getByRole("button", { name: /Download A4 4-up Insert Cards PDF/i }), 500);
    return true;
  },
  "festival-poster-maker": async (page) => {
    await page.locator("select").first().selectOption({ index: 1 });
    await expectDownload(page, page.getByRole("button", { name: /Download High-Res Poster PNG/i }), 1000);
    return true;
  },
  "whatsapp-link-generator": async (page) => {
    const main = page.locator("main");
    await main.locator("input").first().fill("9898123456");
    const txt = await main.innerText();
    return txt.includes("wa.me/919898123456");
  },

  // === 5. CUSTOMER SUPPORT (2) ===
  "ticket-writer": async (page) => {
    const main = page.locator("main");
    await main.getByRole("button", { name: /Generate Support Ticket/i }).click();
    await main.getByRole("button", { name: /Copy Full Ticket/i }).waitFor({ timeout: 8000 });
    const descVal = await main.locator("textarea").last().inputValue();
    return descVal.includes("ORD-99201441") && descVal.length > 30;
  },
  "fake-email-checker": async (page) => {
    const main = page.locator("main");
    await main.locator("input").first().fill("support@flipkart-claims-refund.xyz");
    const fakeTxt = await main.innerText();
    await main.locator("input").first().fill("seller-support@amazon.in");
    const realTxt = await main.innerText();
    return /FAKE/i.test(fakeTxt) && /OFFICIAL|GENUINE/i.test(realTxt);
  },

  // === 6. START A BUSINESS (3) ===
  "ecommerce-setup-equipment": async (page) => {
    await page.getByRole("button", { name: /Growth \(15–60/i }).click();
    await expectDownload(page, page.getByRole("button", { name: /Export CapEx Sheet/i }), 500);
    return true;
  },
  "important-websites-for-business-owners": async (page) => {
    await page.getByPlaceholder(/Search GST, Udyam, FSSAI/i).fill("FSSAI");
    const txt = await page.locator("body").innerText();
    return txt.includes("FoSCoS") || txt.includes("FSSAI");
  },
  "business-registration-documents": async (page) => {
    await page.locator("select").nth(1).selectOption({ index: 2 });
    await expectDownload(page, page.getByRole("button", { name: /Download Word Checklist/i }), 100);
    return true;
  },

  // === 7. MARKETPLACE FEES & PROFIT (10) ===
  "payment-reconciliation": async (page) => {
    await page.locator('input[type="file"]').first().setInputFiles(
      makeCsvUpload("recon.csv", "Order ID,SKU,Gross Amount,Net Settlement,Status\nORD1,KURTI-BLU-M,599,430,Delivered\nORD2,SAREE-RED-01,999,-120,RTO"),
    );
    await page.getByRole("button", { name: /Generate AI Profit Summary/i }).click();
    await page.getByText(/Net Bank Settlement/i).first().waitFor({ timeout: 8000 });
    await expectDownload(page, page.getByRole("button", { name: /Export.*xlsx|Download.*xlsx/i }).first(), 500);
    return true;
  },
  "ecommerce-price-profit-calculator-india": async (page) => {
    const before = await page.locator("body").innerText();
    await page.locator('input[type="number"]').first().fill("999");
    const after = await page.locator("body").innerText();
    return after.includes("Amazon.in") && after.includes("Flipkart") && after.includes("Meesho") && before !== after;
  },
  "return-loss-calculator": async (page) => {
    const before = await page.locator("body").innerText();
    await page.locator('input[type="number"]').first().fill("25");
    const after = await page.locator("body").innerText();
    return before !== after && /RTO|Break-even|Margin/i.test(after);
  },
  "ads-report-analyzer": async (page) => {
    await page.locator('input[type="file"]').first().setInputFiles(
      makeCsvUpload("ads.csv", "Keyword,Spend,Sales,Orders\ncotton kurti,450,0,0\nprinted kurta,300,2400,4"),
    );
    const negBtn = page.getByRole("button", { name: /Copy \d+ Negative Exact Keywords/i });
    await negBtn.waitFor({ timeout: 5000 });
    await expectDownload(page, page.getByRole("button", { name: /Export Action Sheet/i }), 500);
    return (await page.locator("body").innerText()).includes("Break-Even ACOS");
  },
  "return-report-analyzer": async (page) => {
    await page.locator('input[type="file"]').first().setInputFiles(
      makeCsvUpload("returns.csv", "SKU,Reason,Fee Loss\nKURTI-BLU-M,Size issue,65\nKURTI-BLU-M,Quality,65"),
    );
    await expectDownload(page, page.getByRole("button", { name: /Export|Excel/i }).first(), 500);
    return (await page.locator("body").innerText()).includes("KURTI-BLU-M");
  },
  "weight-dispute-checker": async (page) => {
    await page.locator('input[type="file"]').first().setInputFiles(
      makeCsvUpload("weight.csv", "Order ID,SKU,Billed Weight (g),Shipping Fee\nORD1,KURTI-BLU-M,1000,120"),
    );
    const claimBtn = page.getByRole("button", { name: /Download Dispute Claim Sheet/i });
    await claimBtn.waitFor({ timeout: 5000 });
    await expectDownload(page, claimBtn, 500);
    return (await page.locator("body").innerText()).includes("Estimated Claimable Overcharge");
  },
  "roas-calculator": async (page) => {
    const before = await page.locator("body").innerText();
    await page.locator('input[type="number"]').first().fill("6");
    const after = await page.locator("body").innerText();
    return before !== after && /ROAS|ACOS|Profit/i.test(after);
  },
  "garment-costing-calculator": async (page) => {
    await page.locator("input").first().fill("Anarkali Gown");
    await expectDownload(page, page.getByRole("button", { name: /Export Excel Cost Sheet/i }), 500);
    return true;
  },
  "fabric-calculator": async (page) => {
    const before = await page.locator("body").innerText();
    await page.locator('input[type="number"]').first().fill("25");
    const after = await page.locator("body").innerText();
    return before !== after && /Metre|Pieces/i.test(after);
  },
  "china-import-duty-calculator": async (page) => {
    const main = page.locator("main");
    const before = await main.innerText();
    await main.locator("select").first().selectOption("0");
    const after = await main.innerText();
    return before !== after && /BCD|SWS|IGST|Landed/i.test(after);
  },

  // === 8. BILLING, ACCOUNTING & FINANCE (20) ===
  "gst-invoice-generator": async (page) => {
    await page.getByRole("button", { name: /Add Row/i }).click();
    await expectDownload(page, page.getByRole("button", { name: /Download A4 GST Invoice PDF/i }), 500);
    return true;
  },
  "hsn-code-finder": async (page) => {
    await page.getByPlaceholder(/Search product or HSN code/i).fill("kurti");
    const txt = await page.locator("body").innerText();
    return txt.includes("6204") || txt.includes("5%");
  },
  "gst-calculator": async (page) => {
    await page.getByRole("button", { name: "18%" }).click();
    await page.locator("select").nth(1).selectOption("inter");
    const txt = await page.locator("body").innerText();
    return txt.includes("IGST") && txt.includes("18%");
  },
  "upi-qr-code-generator": async (page) => {
    await page.locator('input[type="number"]').first().fill("499");
    await expectDownload(page, page.getByRole("button", { name: /Download Printable Counter Standee PDF/i }), 500);
    return true;
  },
  "google-review-qr-code-generator": async (page) => {
    const main = page.locator("main");
    await main.locator("input").nth(1).fill("");
    const badShown = await main.getByText(/Invalid Place ID|Enter a full https/i).first().isVisible();
    await main.locator("input").nth(1).fill("https://g.page/r/sellerking-test/review");
    const txt = await main.innerText();
    await expectDownload(page, main.getByRole("link", { name: /Download QR Poster PNG/i }), 500);
    return badShown && txt.includes("Copy EN") && txt.includes("Copy HINGLISH") && txt.includes("Copy HI");
  },
  "pdf-editor": async (page) => {
    await page.locator('input[type="file"]').first().setInputFiles(await makeTestLabelPdfUpload());
    await page.getByRole("button", { name: /\+Text/i }).waitFor({ timeout: 10000 });
    await page.getByRole("button", { name: /\+Text/i }).click();
    return (await page.locator("body").innerText()).includes("(1 edits)");
  },
  "image-to-pdf": async (page) => {
    await page.locator('input[type="file"]').first().setInputFiles(makeTinyPngUpload());
    const btn = page.getByRole("button", { name: /Convert 1 Image\(s\) to PDF/i });
    await btn.waitFor({ timeout: 8000 });
    await expectDownload(page, btn, 500);
    return true;
  },
  "pdf-to-excel-converter": async (page) => {
    await page.locator('input[type="file"]').first().setInputFiles(await makeTestLabelPdfUpload());
    const btn = page.getByRole("button", { name: /Download Extracted \.xlsx/i });
    await btn.waitFor({ timeout: 10000 });
    await expectDownload(page, btn, 500);
    return true;
  },
  "tds-tcs-calculator": async (page) => {
    const before = await page.locator("body").innerText();
    await page.locator('input[type="number"]').first().fill("850000");
    const after = await page.locator("body").innerText();
    return before !== after && /TCS|TDS|194O|Sec 52/i.test(after);
  },
  "letterpad-maker": async (page) => {
    await expectDownload(page, page.getByRole("button", { name: /A4 PDF/i }), 500);
    return true;
  },
  "business-stamp-maker": async (page) => {
    await page.getByRole("button", { name: /Render Digital Rubber Stamp/i }).click();
    const pngBtn = page.getByRole("button", { name: /Transparent PNG/i });
    await pngBtn.waitFor({ timeout: 8000 });
    await expectDownload(page, pngBtn, 400);
    return true;
  },
  "ifsc-code-finder": async (page) => {
    const main = page.locator("main");
    await main.locator("input").first().fill("SBIN0000691");
    await main.getByRole("button", { name: /Verify IFSC Branch/i }).click();
    await page.waitForTimeout(1500);
    const txt = await page.locator("body").innerText();
    return txt.includes("STATE BANK OF INDIA") || txt.includes("Bank Name");
  },
  "current-account-minimum-balance-calculator": async (page) => {
    const before = await page.locator("body").innerText();
    await page.locator('input[type="number"]').nth(2).fill("20");
    const after = await page.locator("body").innerText();
    return before !== after && /Required|Shortfall|MAB/i.test(after);
  },
  "business-loan-emi-calculator": async (page) => {
    await page.locator("select").first().selectOption("flat");
    await expectDownload(page, page.getByRole("button", { name: /Download Full Schedule/i }), 500);
    return true;
  },
  "bank-statement-analyser": async (page) => {
    await page.locator('input[type="file"]').first().setInputFiles(
      makeCsvUpload("bank.csv", "Date,Narration,Debit,Credit\n2026-04-01,AMAZON PAYOUT,0,15400\n2026-04-02,DELHIVERY COURIER,1200,0"),
    );
    await expectDownload(page, page.getByRole("button", { name: /Export Cashflow \.xlsx/i }), 500);
    return true;
  },
  "excel-viewer-editor": async (page) => {
    await page.getByRole("button", { name: /Add Row/i }).click();
    await expectDownload(page, page.getByRole("button", { name: /Export \.xlsx/i }), 500);
    return true;
  },
  "bank-statement-merger": async (page) => {
    await page.locator('input[type="file"]').first().setInputFiles(
      makeCsvUpload("bank.csv", "Date,Narration,Debit,Credit\n2026-04-01,AMAZON PAYOUT,0,15400\n2026-04-02,DELHIVERY COURIER,1200,0"),
    );
    await expectDownload(page, page.getByRole("button", { name: /Export Merged \.xlsx/i }), 500);
    return true;
  },
  "duplicate-payment-detector": async (page) => {
    const main = page.locator("main");
    await main.locator('input[type="file"]').first().setInputFiles(
      makeCsvUpload("dups.csv", "Date,Narration,Debit,Credit\n2026-04-01,UPI DELHIVERY FREIGHT,4800,0\n2026-04-02,UPI DELHIVERY FREIGHT,4800,0"),
    );
    await main.getByText(/4,800/).waitFor({ timeout: 5000 });
    const before = await main.innerText();
    await main.locator('input[type="number"]').nth(1).fill("5000");
    await main.getByText(/No duplicate vendor payments detected/i).waitFor({ timeout: 3000 });
    const after = await main.innerText();
    return before.includes("4,800") && after.includes("No duplicate vendor payments detected");
  },
  "job-work-challan-maker": async (page) => {
    await expectDownload(page, page.getByRole("button", { name: /3-Copy PDF/i }), 500);
    await expectDownload(page, page.getByRole("button", { name: /Excel/i }), 500);
    return true;
  },
  "gstr1-vs-gstr3b-mismatch-checker": async (page) => {
    const main = page.locator("main");
    const before = await main.innerText();
    await main.locator('input[type="number"]').first().fill("50000");
    const after = await main.innerText();
    await expectDownload(page, main.getByRole("button", { name: /Export DRC-01B Reply Draft/i }), 150);
    return before !== after && /Interest/i.test(after);
  },

  // === 9. TAX, GST & COMPLIANCE (7) ===
  "gst-verification": async (page) => {
    await page.getByRole("button", { name: /Verify Live Portal Record/i }).click();
    await page.getByText(/AAPFU0939F/i).first().waitFor({ timeout: 8000 });
    return (await page.locator("body").innerText()).includes("Valid Mod-36 GSTIN Checksum");
  },
  "e-way-bill-checker": async (page) => {
    const before = await page.locator("body").innerText();
    await page.locator('input[type="number"]').last().fill("450");
    const after = await page.locator("body").innerText();
    return before !== after && /day|Validity|E-Way/i.test(after);
  },
  "e-way-bill-json-generator": async (page) => {
    await page.getByRole("button", { name: /5\. Transport & JSON/i }).click();
    await expectDownload(page, page.getByRole("button", { name: /Download NIC Bulk E-Way \.json/i }), 100);
    return true;
  },
  "brand-authorization-letter-maker": async (page) => {
    await expectDownload(page, page.getByRole("button", { name: /Download PDF/i }), 500);
    return true;
  },
  "trademark-class-finder": async (page) => {
    await page.getByPlaceholder(/Search English or Hinglish/i).fill("kurti");
    const txt = await page.locator("body").innerText();
    return txt.includes("Class 25");
  },
  "documents-to-sell-online": async (page) => {
    await page.getByPlaceholder(/Search product/i).fill("ghee");
    const txt = await page.locator("body").innerText();
    return txt.includes("FSSAI");
  },
  "gstr1-report-maker": async (page) => {
    const main = page.locator("main");
    await main.locator('input[type="file"]').first().setInputFiles([
      makeCsvUpload("amazon-mtr.csv", "Invoice Number,Transaction Type,Ship To State,HSN,Qty,Taxable Value,CGST Rate,SGST Rate,IGST Rate\nAMZ-1,Shipment,DL,6204,2,1000,2.5,2.5,0"),
      makeCsvUpload("flipkart-gstr.csv", "State,Tax Rate,Taxable Value,HSN Code\nMaharashtra,12,2000,6204"),
    ]);
    await expectDownload(page, main.getByRole("button", { name: /GSTR-1 JSON/i }), 100);
    const txt = await main.innerText();
    return txt.includes("Loaded 2 file(s)") && txt.includes("Table 7") && txt.includes("Table 12") && txt.includes("Table 14");
  },

  // === 10. LISTING, CATALOG & AI (9) ===
  "amazon-meesho-flipkart-listing-ai-autofill": async (page) => {
    const main = page.locator("main");
    await main.getByRole("button", { name: /Save Template & Sync to Chrome Extension/i }).click();
    return (await main.innerText()).includes("Saved Listing Templates");
  },
  "meesho-bulk-listing-file-maker": async (page) => {
    await page.getByRole("button", { name: /amazon Bulk Sheet/i }).click();
    await page.locator("tbody input").first().fill("AMZ-SKU-01");
    await page.locator("tbody input").nth(8).fill("http://example.com/bad-image.jpg");
    await page.getByRole("button", { name: /Apply to All SKUs/i }).click();
    const hasWarn = /Non-HTTPS image URL/i.test(await page.locator("main").innerText());
    await page.getByRole("button", { name: /flipkart Bulk Sheet/i }).click();
    await expectDownload(page, page.getByRole("button", { name: /Export FLIPKART \.xlsx/i }), 500);
    return hasWarn;
  },
  "listing-analyzer": async (page) => {
    await page.getByRole("button", { name: /AI Rewrite & Keywords/i }).click();
    await page.getByText(/Suggested SEO Title/i).waitFor({ timeout: 8000 });
    return true;
  },
  "meesho-shipping-charge-reducer": async (page) => {
    await page.locator('input[type="file"]').first().setInputFiles(makeTinyPngUpload());
    await page.getByText(/Clean White Frame/i).waitFor({ timeout: 10000 });
    await expectDownload(page, page.getByRole("button", { name: /Download All 4 Variants/i }), 500);
    return true;
  },
  "meesho-quality-score-calculator": async (page) => {
    const before = await page.locator("body").innerText();
    await page.locator('input[type="number"]').nth(1).fill("40");
    const after = await page.locator("body").innerText();
    return before !== after && /5-star|Bad|Quality/i.test(after);
  },
  "size-chart-maker": async (page) => {
    await page.getByRole("button", { name: /Refresh 1500px Preview/i }).click();
    await expectDownload(page, page.getByRole("button", { name: /Download JPG/i }), 1000);
    return true;
  },
  "product-infographic-maker": async (page) => {
    await page.locator('input[type="file"]').first().setInputFiles(makeTinyPngUpload());
    await page.waitForTimeout(400);
    await expectDownload(page, page.getByRole("button", { name: /Download JPG/i }), 1000);
    return true;
  },
  "ecommerce-product-photo-resizer": async (page) => {
    await page.locator('input[type="file"]').first().setInputFiles(makeTinyPngUpload());
    await page.getByRole("button", { name: /Resize & Clean 1 Photo\(s\)/i }).click();
    await page.getByText(/product-photo-amazon\.jpg/i).waitFor({ timeout: 10000 });
    await expectDownload(page, page.getByRole("button", { name: /Download/i }).first(), 500);
    return true;
  },
  "ecommerce-product-weight-size-recorder": async (page) => {
    await expectDownload(page, page.getByRole("button", { name: /Export Multi-Marketplace Specs/i }), 500);
    return true;
  },

  // === 11. MARKETBAAZ PRODUCT RESEARCH & BRAND LAUNCH (7) ===
  "sales-decoder": async (page) => {
    const main = page.locator("main");
    await main.locator('input[type="number"]').nth(0).fill("310");
    await main.locator('input[type="number"]').nth(1).fill("599");
    await main.locator('input[type="number"]').nth(2).fill("195");
    const txt = await page.locator("body").innerText();
    await expectDownload(page, page.getByRole("button", { name: /Download Report|Export.*PDF/i }).first(), 500);
    return txt.includes("STRONG OPPORTUNITY") && txt.includes("Profit Decoder") && txt.includes("Report #10");
  },
  "bsr-sales-revenue-estimator": async (page) => {
    const main = page.locator("main");
    const before = await main.innerText();
    await main.locator("select").first().selectOption("amazon.com");
    const after = await main.innerText();
    return /Est\. Monthly Sales/i.test(after) && /Private-Label Opportunity Score/i.test(after) && before !== after;
  },
  "keyword-research-reverse-asin": async (page) => {
    const main = page.locator("main");
    await main.getByRole("button", { name: /Product Keywords \(Reverse ASIN\)/i }).click();
    const rowCount = await main.locator("tbody tr").count();
    await main.locator("select").nth(1).selectOption("Easy");
    const easyRows = await main.locator("tbody tr").count();
    const hasPacker = /249-Byte Amazon Backend Search Terms/i.test(await main.innerText());
    return rowCount === 10 && easyRows >= 1 && easyRows <= 10 && hasPacker;
  },
  "category-brand-insights": async (page) => {
    const main = page.locator("main");
    const before = await main.innerText();
    await main.getByRole("button", { name: /Fashion|Beauty|Electronics/i }).first().click();
    const after = await main.innerText();
    await expectDownload(page, main.getByRole("button", { name: /Export Excel/i }), 500);
    return before !== after;
  },
  "supplier-finder-outreach": async (page) => {
    const main = page.locator("main");
    await main.getByRole("button", { name: /Save/i }).click();
    return (await main.innerText()).includes("Shree Laxmi Textile Mills");
  },
  "brand-machine-kit": async (page) => {
    const img = page.locator('img[alt*="brand logo"]');
    await img.waitFor({ timeout: 5000 });
    const box = await img.boundingBox();
    await expectDownload(page, page.getByRole("button", { name: /Download Complete Brand Kit/i }), 500);
    return Boolean(box && box.width >= 80 && box.height >= 80);
  },
  "launch-plan-90-day": async (page) => {
    const main = page.locator("main");
    await main.getByRole("button", { name: "10", exact: true }).click();
    await main.getByRole("button", { name: /Mark Day 10 Done/i }).click();
    await expectDownload(page, main.getByRole("button", { name: /Export 90-Day Excel/i }), 500);
    await expectDownload(page, main.getByRole("button", { name: /\.ics Calendar/i }), 300);
    return (await main.innerText()).includes("1 / 90 days");
  },
  "country-trending-product-finder": async (page) => {
    const main = page.locator("main");
    await main.locator("select").first().selectOption("US");
    await page.getByText(/Today's Daily Rising Spikes in United States/i).waitFor({ timeout: 8000 });
    const txt = await main.innerText();
    return txt.includes("amazon.com") && /#1\s+/.test(txt);
  },
};

async function testChromeExtensionAcrossSites(browser) {
  const panelSrc = fs.readFileSync(path.join(process.cwd(), "extension", "content-panel.js"), "utf-8");
  const bridgeSrc = fs.readFileSync(path.join(process.cwd(), "extension", "content-bridge.js"), "utf-8");

  const ctx = await browser.newContext();
  const siteCases = [
    {
      name: "Amazon India Product Page",
      url: "https://www.amazon.in/dp/B09XS7JWHH",
      html: `<html><head><title>Amazon.in</title></head><body>
        <span id="productTitle">SellerKing Stainless Steel Masala Box 7 Containers</span>
        <span class="a-price-whole">799</span>
        <div id="detailBulletsWrapper_feature_div">Best Sellers Rank: #412 in Home & Kitchen</div>
        <form><input name="title" /><input name="brand" /><input name="mrp" /><input name="price" /><input name="weight" /><input name="keywords" /><select name="gst"><option value="5">5%</option><option value="12">12%</option><option value="18">18%</option></select><textarea name="description"></textarea></form>
      </body></html>`,
      expectFab: true,
      check: async (page) => {
        const ext = await page.evaluate(() => {
          let extracted;
          chrome._listeners[0]({ type: "panelExtract" }, {}, (r) => { extracted = r; });
          return extracted;
        });
        if (!ext?.ok || ext.asin !== "B09XS7JWHH" || ext.price !== 799 || ext.bsr !== 412) {
          throw new Error(`Amazon panelExtract failed: ${JSON.stringify(ext)}`);
        }
        await page.locator("#sellerking-ext-fab").click();
        await page.waitForTimeout(150);
        const fabText = await page.locator("#sellerking-ext-fab").innerText();
        const drawerText = await page.locator("#sellerking-ext-drawer").innerText();
        const vals = await page.evaluate(() => ({
          title: document.querySelector('input[name="title"]').value,
          weight: document.querySelector('input[name="weight"]').value,
          gst: document.querySelector('select[name="gst"]').value,
        }));
        if (!fabText.includes("Filled") || !drawerText.includes("SellerKing Copilot") || !drawerText.includes("Country Trending Products") || !vals.title || !vals.weight || vals.gst !== "12") {
          throw new Error(`Amazon autofill/drawer failed (${fabText}): ${JSON.stringify(vals)}`);
        }
      },
    },
    {
      name: "Amazon US Best Sellers Page",
      url: "https://www.amazon.com/gp/bestsellers",
      html: `<html><body>
        <div id="gridItemRoot" class="zg-grid-general-faceout"><a href="/Mini-Printer/dp/B0USA12345">Portable Pocket Thermal Label Printer</a><span>$34.99</span><span>4.6</span><span>(820)</span></div>
        <div id="gridItemRoot" class="zg-grid-general-faceout"><a href="/Air-Fryer-Liners/dp/B0USA67890">Silicone Air Fryer Liner Basket 2 Pack</a><span>$16.50</span><span>4.4</span><span>(310)</span></div>
      </body></html>`,
      expectFab: true,
      check: async (page) => {
        const scanned = await page.evaluate(() => {
          let resp;
          chrome._listeners[0]({ type: "panelScanMarket" }, {}, (r) => { resp = r; });
          return resp;
        });
        if (!scanned || scanned.count !== 2 || scanned.rows[0].asin !== "B0USA12345") {
          throw new Error(`Amazon Best Sellers scan failed: ${JSON.stringify(scanned)}`);
        }
      },
    },
    {
      name: "Flipkart Search Results",
      url: "https://www.flipkart.com/search?q=kurti",
      html: `<html><body>
        <div data-id="KURTI001"><a class="wjcEIp" href="/kurti-1/p/itm1">Anarkali Cotton Kurti</a><div>₹499</div><span>4.3</span><span>(214)</span></div>
        <div data-id="KURTI001"><a class="wjcEIp" href="/kurti-1/p/itm1">Anarkali Cotton Kurti</a><div>₹499</div></div>
        <div data-id="KURTI002"><a class="wjcEIp" href="/kurti-2/p/itm2">Festive Silk Kurti</a><div>₹899</div><span>(400)</span></div>
      </body></html>`,
      expectFab: true,
      check: async (page) => {
        const scanned = await page.evaluate(() => {
          let resp;
          chrome._listeners[0]({ type: "panelScanMarket" }, {}, (r) => { resp = r; });
          return resp;
        });
        if (!scanned || scanned.count !== 2 || scanned.avgPrice !== 699) {
          throw new Error(`Flipkart search dedup failed: ${JSON.stringify(scanned)}`);
        }
      },
    },
    {
      name: "Meesho Supplier Panel",
      url: "https://supplier.meesho.com/panel/catalog/upload",
      html: `<html><body><input placeholder="Product Name" /><input placeholder="MRP Price" /><input placeholder="Selling Price" /><input placeholder="HSN Code" /><input placeholder="Weight (g)" /></body></html>`,
      expectFab: true,
      check: async (page) => {
        await page.locator("#sellerking-ext-fab").click();
        await page.waitForTimeout(150);
        const filled = await page.locator('input[placeholder="Product Name"]').inputValue();
        if (!filled) throw new Error("Meesho autofill failed");
      },
    },
    {
      name: "Shopify Admin",
      url: "https://admin.shopify.com/store/demo/products/new",
      html: `<html><body><input name="title" /><input name="price" /><textarea name="description"></textarea></body></html>`,
      expectFab: true,
      check: async (page) => {
        await page.locator("#sellerking-ext-fab").click();
        await page.waitForTimeout(150);
        const filled = await page.locator('input[name="title"]').inputValue();
        if (!filled) throw new Error("Shopify autofill failed");
      },
    },
    {
      name: "WooCommerce Product Admin",
      url: "https://shop.mybrand.in/wp-admin/post-new.php?post_type=product",
      html: `<html><body><input name="post_title" /><input name="_regular_price" /><input name="_sale_price" /></body></html>`,
      expectFab: true,
      check: async (page) => {
        await page.locator("#sellerking-ext-fab").click();
        await page.waitForTimeout(150);
        const t = await page.locator('input[name="post_title"]').inputValue();
        const mrp = await page.locator('input[name="_regular_price"]').inputValue();
        if (!t || !mrp) throw new Error(`WooCommerce autofill failed: ${t} / ${mrp}`);
      },
    },
    {
      name: "Custom Unlisted Seller ERP",
      url: "https://intranet.mybrand.in/erp/add",
      html: `<html><body><input name="product_name" /><input name="selling_price" /></body></html>`,
      expectFab: false,
      check: async (page) => {
        const res = await page.evaluate(() => {
          let r;
          const t = window.__skTpl;
          chrome._listeners[0]({ type: "panelAutofill", template: t }, {}, (out) => { r = out; });
          return { out: r, nameVal: document.querySelector('input[name="product_name"]').value };
        });
        if (!res.out?.ok || !res.nameVal) {
          throw new Error(`Custom ERP onMessage autofill failed: ${JSON.stringify(res)}`);
        }
      },
    },
  ];

  for (const sc of siteCases) {
    const page = await ctx.newPage();
    await page.route("**/*", (route) => {
      if (route.request().url() === sc.url) {
        route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: sc.html });
      } else {
        route.abort();
      }
    });
    await page.goto(sc.url, { waitUntil: "domcontentloaded" });
    await page.evaluate(() => {
      const listeners = [];
      const tpl = {
        title: "Cotton Anarkali Kurti",
        brand: "SellerKing",
        mrp: 1299,
        price: 599,
        hsn: "6204",
        gst: 12,
        weight: 280,
        keywords: "cotton kurti ethnic",
        description: "Breathable cotton kurti for daily & festive wear.",
      };
      window.__skTpl = tpl;
      window.chrome = {
        _listeners: listeners,
        storage: { local: { get: (_k, cb) => cb({ sellerkingTemplates: [tpl] }), set: (_, cb) => cb && cb() } },
        runtime: {
          sendMessage: (msg) => {
            if (msg?.type === "getTemplates") return Promise.resolve({ ok: true, templates: [tpl] });
            return Promise.resolve({ ok: true });
          },
          onMessage: { addListener: (fn) => listeners.push(fn) },
        },
      };
    });
    await page.addScriptTag({ content: panelSrc });
    const fabVisible = await page.locator("#sellerking-ext-fab").isVisible();
    if (fabVisible !== sc.expectFab) {
      throw new Error(`${sc.name}: expected FAB=${sc.expectFab}, got ${fabVisible}`);
    }
    await sc.check(page);
    await page.close();
  }

  // Also test content-bridge.js on SellerKing origin
  const appPage = await ctx.newPage();
  await appPage.goto(BASE, { waitUntil: "domcontentloaded" });
  await appPage.evaluate(() => {
    window.__sentMessages = [];
    window.chrome = {
      storage: { local: { get: (_, cb) => cb({}), set: (_, cb) => cb && cb() } },
      runtime: {
        lastError: null,
        getManifest: () => ({ version: "1.3.0" }),
        sendMessage: (msg, cb) => {
          window.__sentMessages.push(msg);
          cb && cb({ ok: true, version: "1.3.0" });
        },
      },
    };
  });
  await appPage.addScriptTag({ content: bridgeSrc });
  const synced = await appPage.evaluate(async () => {
    const extVersion = document.documentElement.dataset.sellerkingExt;
    const reply = await new Promise((resolve) => {
      window.addEventListener("message", (ev) => {
        if (ev.data?.sellerking === "answer" && ev.data?.id === "e2e-ping") resolve(ev.data);
      });
      window.postMessage({ sellerking: "ask", id: "e2e-ping", type: "ping" }, window.location.origin);
    });
    await new Promise((resolve) => {
      window.addEventListener("message", (ev) => {
        if (ev.data?.sellerking === "answer" && ev.data?.id === "e2e-save") resolve(ev.data);
      });
      window.postMessage({ sellerking: "ask", id: "e2e-save", type: "saveTemplate", template: { id: "t1", title: "Test" } }, window.location.origin);
    });
    return {
      extVersion,
      reply,
      sent: window.__sentMessages,
    };
  });
  await ctx.close();
  if (synced.extVersion !== "1.3.0" || !synced.reply?.data?.ok || !synced.sent.some((m) => m.type === "saveTemplate")) {
    throw new Error(`Extension bridge check failed: ${JSON.stringify(synced)}`);
  }
  return siteCases.length + 1;
}

async function run() {
  if (ALL_SLUGS.length !== 85) {
    throw new Error(`Expected 85 catalog tools, found ${ALL_SLUGS.length}`);
  }
  const missingProbes = ALL_SLUGS.filter((s) => !INTERACTIVE_PROBES[s]);
  if (missingProbes.length) {
    throw new Error(`Missing interactive probes for: ${missingProbes.join(", ")}`);
  }

  const browser = await chromium.launch({
    executablePath: fs.existsSync(CHROME_PATH) ? CHROME_PATH : undefined,
    headless: true,
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
  });
  const context = await browser.newContext({ viewport: { width: 1366, height: 820 }, acceptDownloads: true });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(`${page.url()}: ${msg.text()}`);
  });
  page.on("pageerror", (err) => pageErrors.push(`${page.url()}: ${err.message}`));
  page.on("response", (resp) => {
    if (resp.status() >= 400 && !resp.url().includes("favicon")) {
      failedRequests.push(`${resp.status()} ${resp.url()}`);
    }
  });

  // 1. Homepage, Title, SEO tags & Top-Only Add to Chrome Button
  await page.goto(BASE, { waitUntil: "networkidle" });
  const homeTitle = await page.title();
  if (!homeTitle.includes("SellerKing") || !homeTitle.includes("85 Free")) {
    throw new Error(`Unexpected homepage title: ${homeTitle}`);
  }
  const homeText = await page.locator("body").innerText();
  if (!homeText.includes("85 Free E-Commerce Seller Tools")) {
    throw new Error("Homepage missing 85 tools badge");
  }
  if (/live tasks run|14,820|tasks ab tak complete/i.test(homeText)) {
    throw new Error("Homepage still shows fake task counter");
  }
  const topChromeBtns = await page.locator("header button", { hasText: /Add to Chrome/i }).count();
  const bodyChromeBtns = await page.locator("main button, footer button", { hasText: /Add to Chrome|Install Chrome Copilot/i }).count();
  if (topChromeBtns !== 1 || bodyChromeBtns !== 0) {
    throw new Error(`Expected Add to Chrome ONLY in header (header=${topChromeBtns}, body/footer=${bodyChromeBtns})`);
  }
  const seoOk = await page.evaluate(() => {
    const can = document.head.querySelector('link[rel="canonical"]')?.getAttribute("href") || "";
    const ld = document.getElementById("sellerking-jsonld")?.textContent || "";
    const robots = document.head.querySelector('meta[name="robots"]')?.getAttribute("content") || "";
    return Boolean(can) && ld.includes("FAQPage") && ld.includes("SearchAction") && robots.includes("index, follow");
  });
  if (!seoOk) {
    throw new Error("Homepage SEO canonical/robots/JSON-LD verification failed");
  }

  // 2. Search Combobox ARIA roles
  const searchBox = page.getByRole("combobox", { name: /Search seller tools/i });
  await searchBox.fill("Sales Decoder");
  await page.getByRole("option").first().waitFor({ timeout: 3000 });
  if ((await page.getByRole("option").count()) < 1) {
    throw new Error("ARIA option nodes missing in search listbox");
  }

  // 2.5 Verify Business Vault Modal, Save, JSON Backup, Hinglish Toggle & Workflow Chains
  await page.getByRole("button", { name: /Business Vault/i }).click();
  await page.getByText(/Seller Profile Vault/i).waitFor({ timeout: 3000 });
  await page.getByRole("button", { name: /Save Profile Vault/i }).click();
  await page.getByText(/auto-use this profile/i).waitFor({ timeout: 3000 });
  await page.getByRole("button", { name: /Close Seller Profile Vault/i }).click();
  await page.getByRole("button", { name: /Switch language \(current English\)/i }).click();
  const hiHomeText = await page.locator("body").innerText();
  if (/tasks ab tak complete|live tasks run|14,820/i.test(hiHomeText)) {
    throw new Error("Hinglish homepage still shows fake task counter");
  }
  await page.goto(`${BASE}/tools/sales-decoder`, { waitUntil: "networkidle" });
  const hinglishShown = /Workflow Chain/i.test(await page.locator("body").innerText()) && (await page.locator("body").innerText()).includes("Kam reviews");
  if (!hinglishShown) throw new Error("Hinglish hint / Workflow Chain not rendered in ToolShell");
  await page.getByRole("button", { name: /Switch language \(current Hinglish\)/i }).click();

  // 3. Visit & interactively test ALL 85 tools (collect all issues across all 85 in one sweep)
  const results = [];
  const failures = [];
  for (let i = 0; i < ALL_SLUGS.length; i++) {
    const slug = ALL_SLUGS[i];
    try {
      await page.goto(`${BASE}/tools/${slug}`, { waitUntil: "networkidle" });
      const h1 = (await page.locator("h1").first().innerText().catch(() => "")).trim();
      if (!h1 || h1 === "Tool Not Found") {
        throw new Error(`Route /tools/${slug} failed to render H1 (${h1})`);
      }
      const ok = await INTERACTIVE_PROBES[slug](page);
      if (!ok) throw new Error(`Interactive probe returned false`);
      results.push({ idx: i + 1, slug, h1 });
    } catch (err) {
      failures.push({ idx: i + 1, slug, error: err instanceof Error ? err.message.split("\n")[0] : String(err) });
      console.error(`FAIL [${i + 1}/85] /tools/${slug}: ${err instanceof Error ? err.message.split("\n")[0] : err}`);
    }
    if ((i + 1) % 21 === 0) {
      console.log(`Progress: ${i + 1}/85 tools checked (${results.length} passed, ${failures.length} failed so far)...`);
    }
  }

  // 4. Verify Aliases & Marketplace Hubs
  for (const alias of ALIAS_SLUGS) {
    await page.goto(`${BASE}/${alias}/`, { waitUntil: "networkidle" });
    const h1 = (await page.locator("h1").first().innerText().catch(() => "")).trim();
    if (!h1 || h1 === "Tool Not Found") throw new Error(`Alias /${alias}/ failed`);
  }
  for (const hub of ["meesho-seller-tools", "flipkart-seller-tools", "amazon-seller-tools", "shopify-seller-tools"]) {
    await page.goto(`${BASE}/${hub}/`, { waitUntil: "networkidle" });
    const h1 = (await page.locator("h1").first().innerText().catch(() => "")).trim();
    if (!h1.includes("Toolkit")) throw new Error(`Marketplace hub /${hub}/ failed`);
  }

  // 5. Verify Extension ZIP + Health API
  await page.goto(BASE, { waitUntil: "networkidle" });
  const zipRes = await page.evaluate(async () => {
    const r = await fetch("/api/extension/download");
    const h = await fetch("/api/health");
    return { zipStatus: r.status, zipType: r.headers.get("content-type"), health: await h.json() };
  });
  if (zipRes.zipStatus !== 200 || !zipRes.health?.ok) {
    throw new Error(`Extension/Health API check failed: ${JSON.stringify(zipRes)}`);
  }

  // 6. Verify Extension cross-site across Amazon/Flipkart/Meesho/Shopify/WooCommerce/Custom ERP
  const extSitesTested = await testChromeExtensionAcrossSites(browser);

  await browser.close();

  console.log(`PASSED ${results.length}/85 INTERACTIVE TOOLS (${failures.length} FAILED) + ${ALIAS_SLUGS.length} ALIASES + 4 HUBS + ${extSitesTested} EXTENSION TARGETS`);
  console.log(`Console Errors: ${consoleErrors.length}, Page Errors: ${pageErrors.length}, HTTP>=400: ${failedRequests.length}`);
  if (failures.length || consoleErrors.length || pageErrors.length || failedRequests.length) {
    console.error("FAILURE DETAILS:", { failures, consoleErrors, pageErrors, failedRequests });
    process.exit(1);
  }
}

run().catch((err) => {
  console.error("E2E FAILURE:", err);
  process.exit(1);
});
