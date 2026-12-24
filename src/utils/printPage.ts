import type { LayoutMode, PaperSize } from "../types";

export function getPrintPageCss(paperSize: PaperSize, layoutMode: LayoutMode): string {
  const size = paperSize === "a4" ? "A4" : "letter";
  const orientation = layoutMode === "half-sheet-2up" ? "landscape" : "portrait";
  const margin = layoutMode === "half-sheet-2up" ? "0.35in" : "0.45in";
  return `@page { size: ${size} ${orientation}; margin: ${margin}; }`;
}

export function applyPrintPageStyle(paperSize: PaperSize, layoutMode: LayoutMode): void {
  const styleId = "honey-do-print-page";
  let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = getPrintPageCss(paperSize, layoutMode);
}
