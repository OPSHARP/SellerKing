import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HelpCircle, X } from "lucide-react";
import type { ToolDef } from "../data/catalog";
import { HINGLISH_HINTS } from "../engines/sellerProfile";
import { UI_COPY, useLangMode } from "../i18n/translations";

interface ToolInfoTipProps {
  tool: Pick<ToolDef, "slug" | "name" | "short" | "tagline" | "description" | "usesServerApi" | "markets"> & {
    group?: ToolDef["group"];
  };
  size?: "xs" | "sm";
  tone?: "light" | "dark";
}

interface PopoverCoords {
  left: number;
  top?: number;
  bottom?: number;
  width: number;
}

/**
 * Shared accessible `?` info trigger for every SellerKing tool option.
 * Opens a short explanation of what the tool does on both hover/focus and click/tap,
 * rendered in a viewport-clamped portal so scroll containers never clip it.
 */
export const ToolInfoTip: React.FC<ToolInfoTipProps> = ({ tool, size = "sm", tone = "light" }) => {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);
  const [langMode] = useLangMode();
  const tCopy = UI_COPY[langMode];
  const hinglishHint = tool.group ? HINGLISH_HINTS[tool.group] : "";
  const btnRef = useRef<HTMLButtonElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const tooltipId = useId();

  const open = hovered || pinned;
  const summaryText = tool.description || tool.tagline;

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleHoverClose = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setHovered(false);
    }, 110);
  };

  const updateCoords = () => {
    const el = btnRef.current;
    if (!el || typeof window === "undefined") return;
    const rect = el.getBoundingClientRect();
    const width = Math.min(288, window.innerWidth - 24);
    const centeredLeft = rect.left + rect.width / 2 - width / 2;
    const left = Math.max(12, Math.min(centeredLeft, window.innerWidth - width - 12));
    const spaceBelow = window.innerHeight - rect.bottom;
    const tipHeight = Math.max(160, tipRef.current?.offsetHeight || 195);
    if (spaceBelow < tipHeight + 16 && rect.top > tipHeight + 16) {
      setCoords({ left, bottom: Math.max(12, window.innerHeight - rect.top + 8), width });
    } else {
      setCoords({ left, top: Math.min(window.innerHeight - tipHeight - 12, rect.bottom + 8), width });
    }
  };

  useLayoutEffect(() => {
    if (!open) return;
    updateCoords();
    const onReflow = () => updateCoords();
    window.addEventListener("scroll", onReflow, true);
    window.addEventListener("resize", onReflow);
    return () => {
      window.removeEventListener("scroll", onReflow, true);
      window.removeEventListener("resize", onReflow);
    };
  }, [open]);

  useEffect(() => {
    const onOtherOpen = (ev: Event) => {
      const otherId = (ev as CustomEvent<string>).detail;
      if (otherId !== tooltipId) {
        setPinned(false);
        setHovered(false);
      }
    };
    window.addEventListener("sellerking-tooltip-open", onOtherOpen);
    return () => window.removeEventListener("sellerking-tooltip-open", onOtherOpen);
  }, [tooltipId]);

  useEffect(() => {
    if (!pinned) return;
    const onPointerDown = (ev: PointerEvent) => {
      const target = ev.target as Node;
      if (btnRef.current?.contains(target) || tipRef.current?.contains(target)) return;
      setPinned(false);
      setHovered(false);
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        setPinned(false);
        setHovered(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [pinned]);

  useEffect(() => () => clearCloseTimer(), []);

  const stopBubble = (ev: React.SyntheticEvent) => {
    ev.stopPropagation();
  };

  const sizeCls = size === "xs" ? "h-4 w-4" : "h-5 w-5";
  const iconCls = size === "xs" ? "h-3 w-3" : "h-3.5 w-3.5";
  const toneCls =
    tone === "dark"
      ? pinned
        ? "border-amber-300 bg-amber-300/25 text-amber-200"
        : "border-white/25 bg-white/10 text-slate-200 hover:border-amber-300 hover:bg-white/20 hover:text-white"
      : pinned
        ? "border-accent bg-cream text-accent-dark"
        : "border-slate-300 bg-white text-slate-500 hover:border-accent hover:bg-cream hover:text-accent-dark";

  const portal =
    open && coords && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={tipRef}
            id={tooltipId}
            role="tooltip"
            onMouseEnter={clearCloseTimer}
            onMouseLeave={scheduleHoverClose}
            onPointerDown={stopBubble}
            onMouseDown={stopBubble}
            onClick={stopBubble}
            style={{
              position: "fixed",
              left: `${coords.left}px`,
              top: coords.top !== undefined ? `${coords.top}px` : undefined,
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
              width: `${coords.width}px`,
            }}
            className="z-[90] rounded-2xl border border-slate-200 bg-white p-3.5 text-left text-slate-800 shadow-2xl ring-1 ring-slate-900/5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-accent-dark">
                  {tCopy.tooltipEyebrow}
                </div>
                <div className="mt-0.5 text-xs font-extrabold text-brand">{tool.name}</div>
              </div>
              {pinned && (
                <button
                  type="button"
                  aria-label="Close tool summary"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setPinned(false);
                    setHovered(false);
                  }}
                  className="rounded-md p-0.5 text-slate-400 hover:bg-soft hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{summaryText}</p>
            {langMode === "hinglish" && hinglishHint && (
              <p className="mt-1.5 rounded-lg bg-cream px-2 py-1 text-[11px] font-medium leading-snug text-accent-dark">
                {hinglishHint}
              </p>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-slate-500">
              <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-emerald-700">
                {tool.usesServerApi ? tCopy.tooltipHybrid : tCopy.tooltipBrowserOnly}
              </span>
              {tool.markets && tool.markets.length > 0 && (
                <span className="rounded-md bg-soft px-1.5 py-0.5 capitalize text-slate-600">
                  {tool.markets.slice(0, 3).join(" · ")}
                </span>
              )}
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        data-tool-tip={tool.slug}
        aria-label={`What ${tool.short || tool.name} does`}
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        title={summaryText}
        onMouseEnter={() => {
          clearCloseTimer();
          setHovered(true);
        }}
        onMouseLeave={scheduleHoverClose}
        onFocus={() => setHovered(true)}
        onBlur={() => {
          if (!pinned) setHovered(false);
        }}
        onPointerDown={stopBubble}
        onMouseDown={stopBubble}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          clearCloseTimer();
          setPinned((prev) => {
            const next = !prev;
            if (next) {
              window.dispatchEvent(new CustomEvent("sellerking-tooltip-open", { detail: tooltipId }));
            } else {
              setHovered(false);
            }
            return next;
          });
        }}
        className={`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full border transition focus:outline-none focus:ring-2 focus:ring-accent/40 ${sizeCls} ${toneCls}`}
      >
        <HelpCircle className={iconCls} aria-hidden="true" />
      </button>
      {portal}
    </>
  );
};
