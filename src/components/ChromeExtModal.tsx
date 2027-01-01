import React, { useEffect, useState } from "react";
import { Chrome, Download, CheckCircle2, X, ExternalLink, Sparkles } from "lucide-react";
import { UI_COPY, useLangMode } from "../i18n/translations";

interface ChromeExtModalProps {
  open: boolean;
  onClose: () => void;
  chromeStoreUrl?: string;
}

export const ChromeExtModal: React.FC<ChromeExtModalProps> = ({ open, onClose, chromeStoreUrl }) => {
  const [extConnected, setExtConnected] = useState(false);
  const [langMode] = useLangMode();
  const tCopy = UI_COPY[langMode];

  useEffect(() => {
    if (!open) return;
    const id = Math.random().toString(36).slice(2);
    const onMsg = (e: MessageEvent) => {
      if (e.source === window && e.origin === location.origin && e.data?.sellerking === "answer" && e.data.id === id) {
        if (e.data.data?.ok) setExtConnected(true);
      }
    };
    window.addEventListener("message", onMsg);
    window.postMessage({ sellerking: "ask", id, type: "ping" }, location.origin);
    return () => window.removeEventListener("message", onMsg);
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ext-modal-title"
    >
      <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close extension dialog"
          className="absolute right-4 top-4 rounded-full p-2 text-slate-500 hover:bg-soft hover:text-slate-900"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand text-accent">
            <Chrome className="h-7 w-7" />
          </div>
          <div>
            <h2 id="ext-modal-title" className="text-xl font-extrabold text-brand">
              {tCopy.extModalTitle}
            </h2>
            <p className="text-xs font-medium text-muted">
              {tCopy.extModalSub}
            </p>
            <div className="mt-1.5 inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
              100% Free Forever · Unlimited Scans &amp; Autofill · No License Key
            </div>
          </div>
        </div>

        {extConnected && (
          <div className="mt-4 flex items-center gap-2 rounded-2xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            SellerKing Extension is already active in your browser!
          </div>
        )}

        {chromeStoreUrl ? (
          <div className="mt-5 space-y-3">
            <p className="text-sm text-slate-700">
              Install directly in 1 click from the official Chrome Web Store:
            </p>
            <a
              href={chromeStoreUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-accent w-full py-3 text-base"
            >
              <Chrome className="h-5 w-5" /> Open Chrome Web Store Listing
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl bg-cream p-4 ring-1 ring-orange-200">
              <div className="flex items-center gap-2 text-sm font-bold text-accent-dark">
                <Sparkles className="h-4 w-4" /> Ready-to-Load Universal Extension Package (100% Free)
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-700">
                Chrome allows silent 1-click installs only via Chrome Web Store URLs. Until you publish to Web Store (and set{" "}
                <code className="rounded bg-white px-1 py-0.5 font-mono">VITE_CHROME_STORE_URL</code>), download the self-hosted ZIP below and load it in 20 seconds:
              </p>
              <a
                href={import.meta.env.BASE_URL !== "/" ? `${import.meta.env.BASE_URL}downloads/sellerking-chrome-extension.zip` : "/api/extension/download"}
                download="sellerking-chrome-extension.zip"
                className="btn btn-accent mt-3 w-full py-2.5"
              >
                <Download className="h-4 w-4" /> {tCopy.extDownloadBtn}
              </a>
            </div>

            <ol className="space-y-2 rounded-2xl bg-soft p-4 text-xs text-slate-700">
              <li>
                <strong>1. Download &amp; Extract:</strong> Download <code className="font-mono">sellerking-chrome-extension.zip</code> above and unzip it into a permanent folder (e.g. <code className="font-mono">Documents/sellerking-extension</code>).
              </li>
              <li>
                <strong>2. Enable Developer Mode:</strong> Open <code className="rounded bg-white px-1.5 py-0.5 font-mono font-bold">chrome://extensions</code> (or <code className="font-mono">edge://extensions</code>) and turn ON <strong>Developer mode</strong> in the top-right corner.
              </li>
              <li>
                <strong>3. Load Unpacked Folder:</strong> Click <strong>Load unpacked</strong> (top-left) and select the unzipped folder containing <code className="font-mono">manifest.json</code>.
              </li>
              <li>
                <strong>4. Pin &amp; Connect:</strong> Click the puzzle icon in Chrome toolbar → Pin <strong>SellerKing Copilot</strong> → verify <strong>SellerKing Web App URL</strong> inside the popup matches this website, then refresh your seller tabs!
              </li>
            </ol>
          </div>
        )}
      </div>
    </div>
  );
};
