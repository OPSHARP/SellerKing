import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Chrome, ChevronDown, Menu, Search, X, Sparkles, Download, Building2, Languages } from "lucide-react";
import { CATEGORIES, TOOLS, type ToolDef } from "../data/catalog";
import { ToolIcon } from "./ToolIcon";
import { ChromeExtModal } from "./ChromeExtModal";
import { SellerVaultModal } from "./SellerVaultModal";
import { loadSellerProfile, saveSellerProfile } from "../engines/sellerProfile";
import { isStaticOnlyHost } from "../services/runtime";

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const navigate = useNavigate();
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [extOpen, setExtOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [langMode, setLangMode] = useState<"en" | "hinglish">(() => loadSellerProfile().langMode);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [deferredPrompt, setDeferredPrompt] = useState<{ prompt: () => Promise<void> } | null>(null);
  const [pwaNotice, setPwaNotice] = useState("");
  const [chromeStoreUrl, setChromeStoreUrl] = useState<string>(import.meta.env.VITE_CHROME_STORE_URL || "");
  const searchRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isStaticOnlyHost()) {
      fetch("/api/health")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.chromeStoreUrl) setChromeStoreUrl(d.chromeStoreUrl);
        })
        .catch(() => {});
    }

    const onBip = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as unknown as { prompt: () => Promise<void> });
    };
    window.addEventListener("beforeinstallprompt", onBip);

    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
        setSearchOpen(true);
      } else if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes((document.activeElement?.tagName || "").toUpperCase())) {
        e.preventDefault();
        searchRef.current?.focus();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);

    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDocClick);
    };
  }, []);

  const matches = useMemo<ToolDef[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return TOOLS.filter((t) => t.popular).slice(0, 8);
    return TOOLS.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.tagline.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q)),
    ).slice(0, 10);
  }, [query]);

  const handleSelectTool = (slug: string) => {
    setSearchOpen(false);
    setMegaOpen(false);
    setMobileOpen(false);
    setQuery("");
    navigate(`/${slug}/`);
  };

  const handleInstallPwa = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      setDeferredPrompt(null);
      return;
    }
    setPwaNotice("Open browser menu (⋮) → Install SellerKing App / Add to Home Screen.");
    setTimeout(() => setPwaNotice(""), 4000);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc] text-slate-900">
      {/* Top Info Banner */}
      <div className="bg-brand px-3 py-1.5 text-center text-xs font-medium text-white/90">
        <span className="inline-flex flex-wrap items-center justify-center gap-2">
          <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/30">
            100% OPEN ACCESS
          </span>
          <span>All 85 Seller Tools + Research &amp; Launch OS — Free &amp; No Login Required</span>
        </span>
      </div>

      {/* Main Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5">
          <Link to="/" className="flex shrink-0 items-center gap-2 font-black tracking-tight text-brand">
            <img src="/favicon.svg" alt="SellerKing" className="h-8 w-8 rounded-lg" width={32} height={32} />
            <span className="text-lg">
              Seller<span className="text-accent">King</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            <div className="relative">
              <button
                type="button"
                aria-expanded={megaOpen}
                onClick={() => setMegaOpen((o) => !o)}
                className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-bold text-slate-700 hover:bg-soft"
              >
                Browse All Tools <ChevronDown className={`h-4 w-4 transition ${megaOpen ? "rotate-180" : ""}`} />
              </button>
              {megaOpen && (
                <div className="fixed inset-x-4 top-20 z-50 mx-auto max-w-6xl rounded-3xl border border-line bg-white p-6 shadow-2xl">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-muted">
                      All 85 Tools across 11 Categories
                    </p>
                    <button type="button" onClick={() => setMegaOpen(false)} className="rounded-lg p-1 text-muted hover:bg-soft">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid max-h-[70vh] gap-4 overflow-y-auto md:grid-cols-3 lg:grid-cols-5">
                    {CATEGORIES.map((cat) => (
                      <div key={cat.id} className="space-y-1.5">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand">
                          <span className={`h-2 w-2 rounded-full ${cat.accent}`} />
                          {cat.name}
                        </div>
                        <ul className="space-y-1">
                          {TOOLS.filter((t) => t.group === cat.id).map((t) => (
                            <li key={t.slug}>
                              <button
                                type="button"
                                onClick={() => handleSelectTool(t.slug)}
                                className="w-full truncate rounded-lg px-2 py-1 text-left text-xs font-medium text-slate-700 hover:bg-soft hover:text-accent-dark"
                              >
                                {t.short}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Link to="/meesho-seller-tools/" className="rounded-xl px-2.5 py-2 text-xs font-bold text-slate-600 hover:bg-soft">
              Meesho
            </Link>
            <Link to="/flipkart-seller-tools/" className="rounded-xl px-2.5 py-2 text-xs font-bold text-slate-600 hover:bg-soft">
              Flipkart
            </Link>
            <Link to="/amazon-seller-tools/" className="rounded-xl px-2.5 py-2 text-xs font-bold text-slate-600 hover:bg-soft">
              Amazon
            </Link>
          </nav>

          {/* Accessible ARIA Combobox Search */}
          <div ref={wrapRef} className="relative ml-auto flex-1 max-w-md">
            <label htmlFor="header-tool-search" className="sr-only">
              Search seller tools
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="header-tool-search"
                name="toolSearch"
                ref={searchRef}
                type="text"
                role="combobox"
                aria-expanded={searchOpen}
                aria-controls="header-search-listbox"
                aria-autocomplete="list"
                aria-activedescendant={activeIndex >= 0 && matches[activeIndex] ? `opt-${matches[activeIndex].slug}` : undefined}
                value={query}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSearchOpen(true);
                  setActiveIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActiveIndex((i) => Math.min(matches.length - 1, i + 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActiveIndex((i) => Math.max(0, i - 1));
                  } else if (e.key === "Enter" && activeIndex >= 0 && matches[activeIndex]) {
                    e.preventDefault();
                    handleSelectTool(matches[activeIndex].slug);
                  } else if (e.key === "Escape") {
                    setSearchOpen(false);
                  }
                }}
                placeholder="Search 85 tools (Ctrl + K)..."
                className="w-full rounded-xl border border-line bg-soft py-2 pl-9 pr-3 text-sm focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>

            {searchOpen && (
              <ul
                id="header-search-listbox"
                role="listbox"
                aria-label="Matching seller tools"
                className="absolute inset-x-0 top-full z-50 mt-1.5 max-h-80 overflow-y-auto rounded-2xl border border-line bg-white p-1.5 shadow-xl"
              >
                {matches.length === 0 ? (
                  <li role="option" aria-selected="false" className="px-3 py-2 text-xs text-muted">
                    No tool matched &ldquo;{query}&rdquo;.
                  </li>
                ) : (
                  matches.map((t, idx) => (
                    <li
                      key={t.slug}
                      id={`opt-${t.slug}`}
                      role="option"
                      aria-selected={idx === activeIndex}
                      onMouseDown={() => handleSelectTool(t.slug)}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm ${
                        idx === activeIndex ? "bg-cream text-accent-dark" : "hover:bg-soft"
                      }`}
                    >
                      <ToolIcon slug={t.slug} group={t.group} sizeClass="h-8 w-8" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-bold">{t.name}</div>
                        <div className="truncate text-xs text-muted">{t.tagline}</div>
                      </div>
                    </li>
                  ))
                )}
              </ul>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              const next = langMode === "en" ? "hinglish" : "en";
              setLangMode(next);
              saveSellerProfile({ langMode: next });
            }}
            className={`hidden items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-bold sm:inline-flex ${
              langMode === "hinglish" ? "border-accent bg-cream text-accent-dark" : "border-line bg-white text-slate-700 hover:bg-soft"
            }`}
            title="Switch tips between English & Hinglish"
          >
            <Languages className="h-3.5 w-3.5" />
            <span>{langMode === "hinglish" ? "HINGLISH" : "EN"}</span>
          </button>

          <button
            type="button"
            onClick={() => setVaultOpen(true)}
            className="hidden items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-soft md:inline-flex"
            title="Business GSTIN, Logo, Stamp & JSON Backup Vault"
          >
            <Building2 className="h-3.5 w-3.5 text-accent-dark" />
            <span>Business Vault</span>
          </button>

          <button
            type="button"
            onClick={handleInstallPwa}
            className="hidden items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-soft xl:inline-flex"
            title="Install desktop/mobile PWA app"
          >
            <Download className="h-3.5 w-3.5" /> Install App
          </button>

          {/* Prominent Add to Chrome Button */}
          <button
            type="button"
            onClick={() => setExtOpen(true)}
            className="btn btn-accent shrink-0 px-3.5 py-2 text-xs sm:text-sm"
          >
            <Chrome className="h-4 w-4" />
            <span className="hidden sm:inline">Add to Chrome</span>
            <span className="sm:hidden">Extension</span>
          </button>

          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setMobileOpen(true)}
            className="rounded-xl border border-line p-2 text-slate-700 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>

        {pwaNotice && (
          <div className="border-t border-line bg-cream px-4 py-1.5 text-center text-xs font-semibold text-accent-dark">
            {pwaNotice}
          </div>
        )}
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex bg-slate-950/60 lg:hidden" role="dialog" aria-modal="true">
          <div className="flex h-full w-80 max-w-full flex-col bg-white p-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <span className="font-black text-brand">SellerKing Menu</span>
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close menu" className="p-1.5">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-3 flex-1 space-y-3 overflow-y-auto">
              <div className="grid grid-cols-3 gap-1.5">
                <Link to="/meesho-seller-tools/" onClick={() => setMobileOpen(false)} className="rounded-lg bg-soft px-2 py-2 text-center text-xs font-bold">
                  Meesho
                </Link>
                <Link to="/flipkart-seller-tools/" onClick={() => setMobileOpen(false)} className="rounded-lg bg-soft px-2 py-2 text-center text-xs font-bold">
                  Flipkart
                </Link>
                <Link to="/amazon-seller-tools/" onClick={() => setMobileOpen(false)} className="rounded-lg bg-soft px-2 py-2 text-center text-xs font-bold">
                  Amazon
                </Link>
              </div>
              {CATEGORIES.map((cat) => (
                <details key={cat.id} className="rounded-xl border border-line p-2.5">
                  <summary className="cursor-pointer text-sm font-bold">{cat.name}</summary>
                  <div className="mt-2 space-y-1">
                    {TOOLS.filter((t) => t.group === cat.id).map((t) => (
                      <button
                        key={t.slug}
                        type="button"
                        onClick={() => handleSelectTool(t.slug)}
                        className="block w-full rounded-lg px-2 py-1 text-left text-xs font-medium text-slate-700 hover:bg-soft"
                      >
                        {t.name}
                      </button>
                    ))}
                  </div>
                </details>
              ))}
            </div>
          </div>
          <div className="flex-1" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Page Content */}
      <main id="main-content" className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="border-t border-line bg-white py-10">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2 font-black text-brand">
              <img src="/favicon.svg" alt="" className="h-7 w-7 rounded-lg" width={28} height={28} />
              Seller<span className="text-accent">King</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              85 browser-first e-commerce tools + Research &amp; Brand OS + Universal Chrome Extension for Indian sellers on Meesho, Flipkart, Amazon, Myntra &amp; D2C stores.
            </p>
            <p className="mt-3 text-[11px] font-semibold text-accent-dark">
              Need browser autofill &amp; Best Sellers scanner? Click <strong>Add to Chrome</strong> in the top bar.
            </p>
          </div>
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand">Popular Tools</h3>
            <ul className="mt-2.5 space-y-1.5 text-xs text-muted">
              {TOOLS.filter((t) => t.popular).map((t) => (
                <li key={t.slug}>
                  <Link to={`/${t.slug}/`} className="hover:text-accent-dark">
                    {t.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand">Marketplace Hubs</h3>
            <ul className="mt-2.5 space-y-1.5 text-xs text-muted">
              <li><Link to="/meesho-seller-tools/" className="hover:text-accent-dark">Meesho Seller Tools</Link></li>
              <li><Link to="/flipkart-seller-tools/" className="hover:text-accent-dark">Flipkart Seller Tools</Link></li>
              <li><Link to="/amazon-seller-tools/" className="hover:text-accent-dark">Amazon Seller Tools</Link></li>
              <li><Link to="/flipkart-bulk-listing-file-maker/" className="hover:text-accent-dark">Flipkart Bulk Listing Maker</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand">Platform &amp; Privacy</h3>
            <ul className="mt-2.5 space-y-1.5 text-xs text-muted">
              <li><Link to="/about/" className="hover:text-accent-dark">About SellerKing (85 Free Tools)</Link></li>
              <li><Link to="/privacy-policy/" className="hover:text-accent-dark">Privacy &amp; Local Processing</Link></li>
              <li><Link to="/contact/" className="hover:text-accent-dark">Contact &amp; Self-Hosting</Link></li>
            </ul>
          </div>
        </div>
      </footer>

      <ChromeExtModal open={extOpen} onClose={() => setExtOpen(false)} chromeStoreUrl={chromeStoreUrl} />
      <SellerVaultModal open={vaultOpen} onClose={() => setVaultOpen(false)} />
    </div>
  );
};
