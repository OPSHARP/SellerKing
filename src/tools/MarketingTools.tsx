import React, { useEffect, useMemo, useState } from "react";
import { Download, Copy, ExternalLink } from "lucide-react";
import { loadImageElement, renderFestivalPosterCanvas } from "../engines/canvasGraphics";
import { makeQrDataUrl } from "../engines/barcodeQr";
import { normalizeIndianPhone } from "../engines/compliance";
import { downloadBlob } from "../engines/csvXlsx";
import { downloadPdfBytes, drawSimpleStickerSheetPdf, extractPdfPages } from "../engines/pdfEngine";
import { loadSellerProfile } from "../engines/sellerProfile";
import { trackToolCount } from "../components/ToolShell";

/* =========================================================================
 * 24. THANK YOU CARD MAKER
 * ========================================================================= */
export const ThankYouCardMakerTool: React.FC = () => {
  const vault = useMemo(() => loadSellerProfile(), []);
  const [brand, setBrand] = useState(() => vault.companyName.toUpperCase());
  const [amazonSafeMode, setAmazonSafeMode] = useState(true);
  const [message, setMessage] = useState(
    "Thank you for choosing us! Need help with size, fit, or care? Reach us anytime — your honest feedback helps shoppers decide.",
  );
  const [coupon, setCoupon] = useState("THANKU10 (10% OFF Direct Website Order)");
  const [qrTarget, setQrTarget] = useState("https://g.page/r/your-store/review");
  const [names, setNames] = useState<string[]>(["Valued Customer"]);

  const amazonPolicyRisk = /5[\s-]*star|positive\s*review|good\s*rating/i.test(message) && /cashback|free|gift|coupon|discount|voucher/i.test(`${message} ${coupon}`);

  const handleLabelPdf = async (file: File | null) => {
    if (!file) return;
    const pages = await extractPdfPages(new Uint8Array(await file.arrayBuffer()));
    const extracted = pages.map((p) => p.buyerName || "Valued Customer");
    if (extracted.length) setNames(extracted);
    trackToolCount("thank-you-card-maker");
  };

  const exportPdf = async () => {
    const qrUrl = qrTarget.trim() ? await makeQrDataUrl(qrTarget.trim(), 160) : undefined;
    const items = names.map((buyer) => ({
      lines: [
        brand,
        `Dear ${buyer},`,
        message.slice(0, 52),
        message.slice(52, 104),
        ...(amazonSafeMode ? [] : [`Gift Code: ${coupon}`]),
      ].filter(Boolean),
      qrOrBarcodeDataUrl: qrUrl,
    }));
    const bytes = await drawSimpleStickerSheetPdf(items, "a4_4up");
    downloadPdfBytes(bytes, "thank-you-insert-cards.pdf");
    trackToolCount("thank-you-card-maker");
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="card space-y-3 p-5 lg:col-span-6">
          <div><label className="label">Auto-Extract Names from Label PDF (Optional)</label><input type="file" accept="application/pdf" className="input text-xs" onChange={(e) => handleLabelPdf(e.target.files?.[0] || null)} /></div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-soft/70 px-3 py-2 text-xs">
            <label className="inline-flex items-center gap-2 font-bold text-brand">
              <input
                type="checkbox"
                checked={amazonSafeMode}
                onChange={(e) => {
                  const next = e.target.checked;
                  setAmazonSafeMode(next);
                  if (next) {
                    setMessage("Thank you for choosing us! Need help with size, fit, or care? Reach us anytime — your honest feedback helps shoppers decide.");
                  }
                }}
              />
              Amazon Policy-Safe Insert Mode (No 5★ / Coupon Manipulation)
            </label>
          </div>
          {amazonPolicyRisk && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
              Amazon Policy Warning: Offering cashback/coupons alongside "5-star" review asks violates Buyer-Seller Policy and risks account suspension. Use neutral honest-review wording!
            </div>
          )}
          <div><label className="label">Brand Name</label><input className="input" value={brand} onChange={(e) => setBrand(e.target.value)} /></div>
          <div><label className="label">Customer Note</label><textarea rows={2} className="input" value={message} onChange={(e) => setMessage(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">{amazonSafeMode ? "Support / Store Info (Coupon hidden in Safe Mode)" : "Coupon / Cashback"}</label><input className="input" disabled={amazonSafeMode} value={coupon} onChange={(e) => setCoupon(e.target.value)} /></div>
            <div><label className="label">Support / Review QR URL</label><input className="input" value={qrTarget} onChange={(e) => setQrTarget(e.target.value)} /></div>
          </div>
          <div>
            <label className="label">Buyer Names ({names.length} cards)</label>
            <input className="input text-xs" value={names.join(", ")} onChange={(e) => setNames(e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} />
          </div>
          <button type="button" onClick={exportPdf} className="btn btn-accent w-full">
            <Download className="h-4 w-4" /> Download A4 4-up Insert Cards PDF
          </button>
        </div>

        <div className="card flex items-center justify-center bg-cream/40 p-6 lg:col-span-6">
          <div className="w-full max-w-md rounded-2xl border-2 border-accent bg-white p-6 text-center shadow-sm">
            <div className="text-xs font-extrabold tracking-widest text-accent-dark">{brand}</div>
            <h3 className="mt-2 text-2xl font-black text-brand">Thank You, {names[0] || "Friend"}!</h3>
            <p className="mt-2 text-xs text-slate-600">{message}</p>
            {!amazonSafeMode && coupon && (
              <div className="mt-4 inline-block rounded-xl bg-soft px-4 py-2 font-mono text-xs font-black text-brand">{coupon}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * 25. FESTIVAL SALE POSTER MAKER
 * ========================================================================= */
export const FestivalPosterMakerTool: React.FC = () => {
  const vault = useMemo(() => loadSellerProfile(), []);
  const [brandName, setBrandName] = useState(() => vault.companyName.toUpperCase());
  const [theme, setTheme] = useState<"Diwali" | "Holi" | "Mega Sale" | "Republic Day" | "Eid" | "New Launch">("Diwali");
  const [offerTitle, setOfferTitle] = useState("FLAT 50% OFF");
  const [subtitle, setSubtitle] = useState("Ethnic Kurtis, Sarees & Festive Combos Live Now");
  const [codeText, setCodeText] = useState("FESTIVE50");
  const [phoneOrSite, setPhoneOrSite] = useState(() => `Order on WhatsApp: +91 ${vault.phone}`);
  const [ratio, setRatio] = useState<"square" | "story" | "wide">("square");
  const [primaryColor, setPrimaryColor] = useState("#7c2d12");
  const [accentColor, setAccentColor] = useState("#ea580c");
  const [productImg, setProductImg] = useState<HTMLImageElement | null>(null);
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");

  const dims = ratio === "story" ? { w: 1080, h: 1920 } : ratio === "wide" ? { w: 1200, h: 675 } : { w: 1080, h: 1080 };

  useEffect(() => {
    if (vault.logoDataUrl) {
      loadImageElement(vault.logoDataUrl).then(setLogoImg).catch(() => {});
    }
  }, [vault.logoDataUrl]);

  useEffect(() => {
    const out = renderFestivalPosterCanvas({
      brandName,
      theme,
      offerTitle,
      subtitle,
      codeText,
      phoneOrSite,
      width: dims.w,
      height: dims.h,
      primaryColor,
      accentColor,
      productImg,
      logoImg,
    });
    setPreviewUrl(out.dataUrl);
  }, [brandName, theme, offerTitle, subtitle, codeText, phoneOrSite, dims.w, dims.h, primaryColor, accentColor, productImg, logoImg]);

  const downloadPng = async () => {
    const out = renderFestivalPosterCanvas({
      brandName,
      theme,
      offerTitle,
      subtitle,
      codeText,
      phoneOrSite,
      width: dims.w,
      height: dims.h,
      primaryColor,
      accentColor,
      productImg,
      logoImg,
    });
    const blob = await out.blobPromise;
    downloadBlob(blob, `${theme.toLowerCase().replace(/\s+/g, "-")}-sale-poster.png`);
    trackToolCount("festival-poster-maker");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Festival Theme</label>
            <select className="input" value={theme} onChange={(e) => setTheme(e.target.value as typeof theme)}>
              <option value="Diwali">Diwali</option>
              <option value="Holi">Holi</option>
              <option value="Mega Sale">Mega Sale</option>
              <option value="Republic Day">Republic Day</option>
              <option value="Eid">Eid</option>
              <option value="New Launch">New Launch</option>
            </select>
          </div>
          <div>
            <label className="label">Format Size</label>
            <select className="input" value={ratio} onChange={(e) => setRatio(e.target.value as typeof ratio)}>
              <option value="square">Square Post (1080×1080)</option>
              <option value="story">WhatsApp/IG Story (9:16)</option>
              <option value="wide">Website Banner (16:9)</option>
            </select>
          </div>
        </div>
        <div><label className="label">Store / Brand Name</label><input className="input" value={brandName} onChange={(e) => setBrandName(e.target.value)} /></div>
        <div><label className="label">Big Offer Headline</label><input className="input" value={offerTitle} onChange={(e) => setOfferTitle(e.target.value)} /></div>
        <div><label className="label">Subtitle Line</label><input className="input" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Promo Code</label><input className="input font-mono" value={codeText} onChange={(e) => setCodeText(e.target.value)} /></div>
          <div><label className="label">Contact / URL</label><input className="input" value={phoneOrSite} onChange={(e) => setPhoneOrSite(e.target.value)} /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Gradient Start</label><input type="color" className="h-10 w-full cursor-pointer rounded-xl border border-line" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} /></div>
          <div><label className="label">Gradient End</label><input type="color" className="h-10 w-full cursor-pointer rounded-xl border border-line" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} /></div>
        </div>
        <div>
          <label className="label">Overlay Product Cutout Image (Optional PNG/JPG)</label>
          <input
            type="file"
            accept="image/*"
            className="input text-xs"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) loadImageElement(f).then(setProductImg).catch(() => {});
            }}
          />
        </div>
        <button type="button" onClick={downloadPng} className="btn btn-accent w-full">
          <Download className="h-4 w-4" /> Download High-Res Poster PNG
        </button>
      </div>

      <div className="card flex items-center justify-center bg-soft p-5 lg:col-span-7">
        {previewUrl && <img src={previewUrl} alt="Festival Sale Poster preview" className="max-h-[460px] rounded-2xl shadow-md" />}
      </div>
    </div>
  );
};

/* =========================================================================
 * 26. WHATSAPP LINK & ORDER BUTTON GENERATOR
 * ========================================================================= */
export const WhatsappLinkGeneratorTool: React.FC = () => {
  const [phone, setPhone] = useState("9876543210");
  const [text, setText] = useState("Hi! I would like to place an order for Cotton Kurti (Size M).");
  const [btnLabel, setBtnLabel] = useState("Order on WhatsApp");
  const [qrUrl, setQrUrl] = useState("");
  const [copied, setCopied] = useState(false);

  const cleanPhone = normalizeIndianPhone(phone);
  const waLink = `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(text)}`;
  const htmlSnippet = `<a href="${waLink}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#16a34a;color:#fff;padding:12px 20px;border-radius:10px;font-weight:700;text-decoration:none;">${btnLabel}</a>`;

  useEffect(() => {
    makeQrDataUrl(waLink, 240).then(setQrUrl);
  }, [waLink]);

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="card space-y-4 p-5 lg:col-span-6">
        <div><label className="label">10-Digit Indian WhatsApp Number</label><input className="input font-mono" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
        <div><label className="label">Pre-filled Order Message</label><textarea rows={3} className="input" value={text} onChange={(e) => setText(e.target.value)} /></div>
        <div><label className="label">Button Text</label><input className="input" value={btnLabel} onChange={(e) => setBtnLabel(e.target.value)} /></div>
        <div className="rounded-xl bg-soft p-3 text-xs">
          <div className="font-bold text-slate-700">Generated Direct Link</div>
          <div className="mt-1 break-all font-mono text-[11px] text-accent-dark">{waLink}</div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(waLink);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
                trackToolCount("whatsapp-link-generator");
              }}
              className="btn btn-primary py-1.5 text-xs"
            >
              <Copy className="h-3.5 w-3.5" /> {copied ? "Copied!" : "Copy wa.me Link"}
            </button>
            <a href={waLink} target="_blank" rel="noreferrer" className="btn btn-ghost py-1.5 text-xs">
              Test Chat <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
        <div>
          <label className="label">Embeddable HTML Order Button</label>
          <textarea rows={3} readOnly className="input font-mono text-[11px]" value={htmlSnippet} />
        </div>
      </div>

      <div className="card flex flex-col items-center justify-center space-y-4 p-6 lg:col-span-6">
        {qrUrl && <img src={qrUrl} alt="WhatsApp order QR code" className="h-52 w-52 rounded-2xl border border-line p-2" />}
        {qrUrl && (
          <a href={qrUrl} download={`whatsapp-qr-${cleanPhone}.png`} className="btn btn-accent">
            <Download className="h-4 w-4" /> Download WhatsApp QR PNG
          </a>
        )}
      </div>
    </div>
  );
};
