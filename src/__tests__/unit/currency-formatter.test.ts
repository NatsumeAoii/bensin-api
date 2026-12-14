import { describe, it, expect } from "vitest";
import {
  formatRupiah,
  formatPrice,
  formatRupiahCompact,
  formatDeltaRupiah,
  formatPercent,
} from "@/utils/format";

describe("formatRupiah", () => {
  it("formats zero as 'Rp 0'", () => {
    expect(formatRupiah(0)).toBe("Rp 0");
  });

  it("formats small numbers without separator", () => {
    expect(formatRupiah(500)).toBe("Rp 500");
  });

  it("formats thousands with period separator", () => {
    expect(formatRupiah(12600)).toBe("Rp 12.600");
  });

  it("formats large numbers with multiple separators", () => {
    expect(formatRupiah(1000000)).toBe("Rp 1.000.000");
  });

  it("starts with 'Rp ' prefix", () => {
    const result = formatRupiah(9999);
    expect(result.startsWith("Rp ")).toBe(true);
  });

  it("uses en-US grouping when the English locale is passed (UT-05)", () => {
    expect(formatRupiah(12600, "en")).toContain("12,600");
    expect(formatRupiah(12600, "en-US")).toContain("12,600");
    expect(formatRupiah(12600, "id")).toBe("Rp 12.600");
  });

  it("formats negatives with the sign before the symbol, never 'Rp -300'", () => {
    const result = formatRupiah(-300);
    expect(result).not.toContain("Rp -");
    expect(result).toContain("300");
  });

  it("renders non-finite amounts as a dash instead of NaN", () => {
    expect(formatRupiah(Number.NaN)).toBe("—");
    expect(formatRupiah(Number.POSITIVE_INFINITY)).toBe("—");
  });
});

describe("formatRupiahCompact", () => {
  it("compacts large amounts per locale", () => {
    expect(formatRupiahCompact(12600)).toContain("Rp");
    expect(formatRupiahCompact(12600, "en")).toContain("12.6K");
  });
});

describe("formatDeltaRupiah", () => {
  it("formats positive delta with sign and percent (id)", () => {
    expect(formatDeltaRupiah(150, 1.25)).toBe("+Rp 150 (+1,3%)");
  });

  it("formats negative delta with a minus sign, not 'Rp -300'", () => {
    const result = formatDeltaRupiah(-300, -2.5);
    expect(result.startsWith("−Rp 300")).toBe(true);
    expect(result).toContain("(−2,5%)");
  });

  it("formats zero without any sign (documented zero semantics)", () => {
    expect(formatDeltaRupiah(0, 0)).toBe("Rp 0 (0%)");
  });

  it("uses the en-US decimal separator in English", () => {
    expect(formatDeltaRupiah(150, 1.25, "en")).toContain("(+1.3%)");
    expect(formatPercent(2.5, "en")).toBe("2.5%");
    expect(formatPercent(2.5, "id")).toBe("2,5%");
  });

  it("omits the percent part when no percent is given", () => {
    expect(formatDeltaRupiah(150)).toBe("+Rp 150");
  });
});

describe("formatPrice", () => {
  it("returns 'Tidak Tersedia' for null", () => {
    expect(formatPrice(null)).toBe("Tidak Tersedia");
  });

  it("delegates to formatRupiah for numbers", () => {
    expect(formatPrice(12600)).toBe("Rp 12.600");
  });

  it("handles zero price", () => {
    expect(formatPrice(0)).toBe("Rp 0");
  });
});
