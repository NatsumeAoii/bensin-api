import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");

function relativeLuminance(hex: string): number {
  const channels = hex
    .slice(1)
    .match(/../g)!
    .map((part) => parseInt(part, 16) / 255)
    .map((value) =>
      value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    );
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(a: string, b: string): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe("shell CSS tokens (R-08/R-09/R-10/R-11, FNT-02/FNT-03)", () => {
  it("uses a light-mode focus ring meeting WCAG 1.4.11 3:1", () => {
    expect(css).toContain("outline: 2px solid #c2410c");
    expect(contrastRatio("#c2410c", "#ffffff")).toBeGreaterThanOrEqual(3);
    // The old ring provably failed and must not come back.
    expect(contrastRatio("#f97316", "#ffffff")).toBeLessThan(3);
  });

  it("keeps the dark-mode focus ring at >= 3:1 on the dark surface", () => {
    expect(css).toContain("outline-color: #fb923c");
    expect(contrastRatio("#fb923c", "#0c0a09")).toBeGreaterThanOrEqual(3);
  });

  it("defines print rules: A4, hidden chrome, repeating thead, unsplit rows", () => {
    const printBlock = css.slice(css.indexOf("@media print"));
    expect(printBlock).toContain("@page");
    expect(printBlock).toContain("size: A4");
    expect(printBlock).toContain("display: table-header-group");
    expect(printBlock).toContain("break-inside: avoid");
    expect(printBlock).toContain('[data-print="hide"]');
  });

  it("defines forced-colors rules for focus, tables, and cards", () => {
    const forced = css.slice(css.indexOf("@media (forced-colors: active)"));
    expect(forced).toContain("outline: 2px solid Highlight");
    expect(forced).toContain("border: 1px solid CanvasText");
  });

  it("defines selection, scrollbar, and text-size-adjust (R-11)", () => {
    expect(css).toContain("::selection");
    expect(css).toContain("::-webkit-scrollbar-thumb");
    expect(css).toContain("text-size-adjust: 100%");
  });

  it("exposes the content-visibility utility (R-10)", () => {
    expect(css).toContain(".content-visibility-auto");
    expect(css).toContain("content-visibility: auto");
  });

  it("keeps font-display: swap and audits the triangle glyphs (FNT-02/FNT-03)", () => {
    expect(css).toContain("font-display: swap");
    // ↑/↓ (U+2191/U+2193) are inside the latin subset's unicode-range;
    // ▲/▼ (U+25B2/U+25BC) are absent from both subset files, so the UI
    // must not reference them — TimelineEntry uses ↑/↓ instead.
    expect(css).toContain("U+2191");
    expect(css).toContain("U+2193");
    expect(css).not.toContain("U+25B2");
  });
});
