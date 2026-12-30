import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export const SAMPLE_COD_CSV = `Order,Name,Phone,Amount,Address,Product,Payment
SK-101,Asha Verma,9876543210,599,"Flat 4B MG Road, Near SBI, Pune 411001",Cotton Kurti Blue,COD
SK-102,Rahul Sharma,9123456780,849,"House 19 Sector 14, Gurugram 122001",Linen Casual Shirt,COD
SK-103,Priya Nair,9988776655,449,"MG Street",Printed Dupatta,COD
SK-104,Karan Mehta,9876543210,799,"B-12 Satellite Road, Ahmedabad 380015",Festive Kurta Set,COD
SK-105,Sneha Roy,9811223344,1299,"Park Street, Kolkata 700016",Silk Saree,Prepaid`;

export const SAMPLE_RECON_ROWS: string[][] = [
  ["Order ID", "SKU", "Status", "Sale Amount", "Commission", "Shipping", "Net Settlement"],
  ["ORD-9001", "KURTI-BLU-M", "Delivered", "599", "65", "69", "465"],
  ["ORD-9002", "KURTI-BLU-M", "Customer Return", "599", "0", "135", "-135"],
  ["ORD-9003", "SAREE-RED-01", "Delivered", "1299", "140", "75", "1084"],
  ["ORD-9004", "TEE-BLK-L", "RTO", "449", "0", "65", "-65"],
  ["ORD-9005", "KURTI-PNK-S", "Delivered", "699", "78", "69", "552"],
  ["ORD-9006", "TEE-BLK-L", "Customer Return", "449", "0", "128", "-128"],
];

export const SAMPLE_GSTR1_ROWS: string[][] = [
  ["Order ID", "State", "HSN", "GST Rate", "Taxable Value", "Qty", "Buyer GSTIN"],
  ["INV-01", "Maharashtra", "6204", "5", "950", "2", ""],
  ["INV-02", "Karnataka", "6204", "5", "1200", "2", ""],
  ["INV-03", "Delhi", "8518", "18", "2000", "1", "07ABCDE1234F1Z2"],
  ["INV-04", "Gujarat", "7117", "3", "700", "2", ""],
  ["INV-05", "Maharashtra", "6204", "5", "1800", "3", ""],
];

export const SAMPLE_ADS_ROWS: string[][] = [
  ["Search Term", "Clicks", "Spend", "Orders", "Sales"],
  ["cotton kurti for women", "142", "850", "9", "5391"],
  ["printed designer dress", "98", "620", "0", "0"],
  ["summer daily wear kurti", "74", "410", "4", "2396"],
  ["party wear gown cheap", "115", "790", "1", "699"],
];

export const SAMPLE_RETURNS_ROWS: string[][] = [
  ["Order ID", "SKU", "Return Reason", "Return Fee"],
  ["R-101", "KURTI-BLU-M", "Size runs small", "120"],
  ["R-102", "KURTI-BLU-M", "Size runs small", "120"],
  ["R-103", "TEE-BLK-L", "Fabric quality mismatch", "115"],
  ["R-104", "SAREE-RED-01", "Color slightly different", "130"],
  ["R-105", "KURTI-BLU-M", "Customer changed mind", "120"],
];

export const SAMPLE_WEIGHT_ROWS: string[][] = [
  ["Order ID", "SKU", "Billed Weight", "Shipping Fee"],
  ["W-501", "KURTI-BLU-M", "1000", "95"],
  ["W-502", "TEE-BLK-L", "500", "68"],
  ["W-503", "SAREE-RED-01", "1500", "125"],
];

export const SAMPLE_WAREHOUSE_ROWS: string[][] = [
  ["Order ID", "Pincode", "State"],
  ["WH-1", "110001", "Delhi"],
  ["WH-2", "122002", "Haryana"],
  ["WH-3", "400001", "Maharashtra"],
  ["WH-4", "560001", "Karnataka"],
  ["WH-5", "110045", "Delhi"],
  ["WH-6", "201301", "Uttar Pradesh"],
  ["WH-7", "700001", "West Bengal"],
  ["WH-8", "411001", "Maharashtra"],
];

export const SAMPLE_BANK_ROWS: string[][] = [
  ["Date", "Narration", "Debit", "Credit"],
  ["2026-12-01", "NEFT-AMAZON SELLER PAYOUT", "0", "42500"],
  ["2026-12-02", "UPI-DELHIVERY COURIER", "4800", "0"],
  ["2026-12-02", "UPI-DELHIVERY COURIER", "4800", "0"],
  ["2026-12-05", "IMPS-SURAT TEXTILE SUPPLIER", "18500", "0"],
  ["2026-12-08", "FLIPKART SETTLEMENT NEFT", "0", "31200"],
  ["2026-12-10", "GST PMT-06 TAX CHALLAN", "6420", "0"],
  ["2026-12-12", "ACH-BAJAJ BUSINESS LOAN EMI", "17579", "0"],
];

export async function generateSampleLabelPdfFile(): Promise<File> {
  const pdf = await PDFDocument.create();
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const reg = await pdf.embedFont(StandardFonts.Helvetica);

  const labels = [
    { market: "Meesho", courier: "Valmo", awb: "VLM908172635", order: "ORD-88201", sku: "KURTI-BLU-M", qty: 1, buyer: "Asha Verma", city: "Pune 411001" },
    { market: "Meesho", courier: "Delhivery", awb: "DLV445566778", order: "ORD-88202", sku: "SAREE-RED-01", qty: 2, buyer: "Priya Nair", city: "Bengaluru 560001" },
    { market: "Flipkart", courier: "Ekart", awb: "EKT112233445", order: "OD332211009", sku: "TEE-BLK-L", qty: 1, buyer: "Rahul Sharma", city: "Delhi 110001" },
    { market: "Amazon", courier: "ATS", awb: "ATS778899001", order: "402-1122334", sku: "USB-CABLE-02", qty: 1, buyer: "Rohan Mehta", city: "Mumbai 400001" },
  ];

  for (const l of labels) {
    const page = pdf.addPage([595, 842]);
    // Label top half (centered column for Flipkart, standard full-top for Meesho/Amazon)
    const isFlipkart = l.market === "Flipkart";
    const lx = isFlipkart ? 155 : 30;
    const lw = isFlipkart ? 285 : 535;
    const padX = lx + 14;
    page.drawRectangle({ x: lx, y: 440, width: lw, height: 370, borderColor: rgb(0.1, 0.1, 0.15), borderWidth: 1.5 });
    page.drawText(`${l.market.toUpperCase()} LABEL (${l.courier})`, { x: padX, y: 780, size: isFlipkart ? 12 : 15, font: bold });
    page.drawText(`AWB: ${l.awb}`, { x: padX, y: 750, size: isFlipkart ? 11 : 13, font: bold });
    page.drawText(`Deliver To: ${l.buyer}, ${l.city}`, { x: padX, y: 715, size: isFlipkart ? 9.5 : 12, font: reg });
    page.drawText(`Order ID: ${l.order} | SKU: ${l.sku} | Qty: ${l.qty}`, { x: padX, y: 685, size: isFlipkart ? 8.5 : 11, font: reg });
    page.drawText(`COD COLLECTABLE: Rs. 599.00`, { x: padX, y: 650, size: isFlipkart ? 10 : 12, font: bold });
    // Tax invoice bottom half
    page.drawRectangle({ x: 30, y: 40, width: 535, height: 370, borderColor: rgb(0.5, 0.55, 0.65), borderWidth: 1 });
    page.drawText(`TAX INVOICE — ${l.market} Seller`, { x: 48, y: 380, size: 13, font: bold });
    page.drawText(`Buyer: ${l.buyer} | Order ID: ${l.order}`, { x: 48, y: 350, size: 11, font: reg });
    page.drawText(`Item: ${l.sku}  |  Qty: ${l.qty}  |  GST 5%  |  Total: Rs. 599.00`, { x: 48, y: 320, size: 11, font: reg });
  }

  const bytes = await pdf.save();
  return new File([bytes.buffer as ArrayBuffer], "sample-marketplace-labels.pdf", { type: "application/pdf" });
}

export async function generateSampleProductImageFile(): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 900;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#f4f4f6";
  ctx.fillRect(0, 0, 900, 900);
  // Stylized apparel kurti / bottle product graphic
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.roundRect(260, 160, 380, 560, 48);
  ctx.fill();
  ctx.fillStyle = "#f0663b";
  ctx.beginPath();
  ctx.roundRect(300, 220, 300, 160, 24);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 46px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SELLERKING", 450, 315);
  ctx.font = "600 28px sans-serif";
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText("Sample Product Photo", 450, 520);

  const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), "image/png"));
  return new File([blob], "sample-product-photo.png", { type: "image/png" });
}
