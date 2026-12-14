import { describe, it, expect } from "vitest";
import {
  getProductColor,
  PRODUCT_COLORS,
  SUBSIDISED_PRODUCTS,
  isSubsidisedProduct,
  findProductBySlug,
} from "@/utils/products";
import { productSlug } from "@/utils/slug";

const BRAND_DEFAULT = { from: "#ea580c", to: "#c2410c" };

function relativeLuminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(a: string, b: string): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

describe("getProductColor", () => {
  it("returns a distinct color for known products", () => {
    const pertalite = getProductColor("PERTALITE");
    const pertamax = getProductColor("PERTAMAX");

    expect(pertalite).not.toEqual(BRAND_DEFAULT);
    expect(pertamax).not.toEqual(BRAND_DEFAULT);
    expect(pertalite).not.toEqual(pertamax);
  });

  it("is case-insensitive (API returns uppercase names)", () => {
    expect(getProductColor("PERTALITE")).toEqual(getProductColor("pertalite"));
    expect(getProductColor("Pertamax Turbo")).toEqual(
      getProductColor("PERTAMAX TURBO")
    );
  });

  it("maps the canonical BIOSOLAR name to a defined color", () => {
    expect(getProductColor("BIOSOLAR")).not.toEqual(BRAND_DEFAULT);
  });

  it("maps PERTAMAX GREEN 95 to a defined color", () => {
    expect(getProductColor("PERTAMAX GREEN 95")).not.toEqual(BRAND_DEFAULT);
  });

  it("maps PERTAMAX PERTASHOP to a defined color", () => {
    expect(getProductColor("PERTAMAX PERTASHOP")).not.toEqual(BRAND_DEFAULT);
  });

  it("falls back to the brand color for unknown products", () => {
    expect(getProductColor("UNKNOWN FUEL XYZ")).toEqual(BRAND_DEFAULT);
    expect(getProductColor("")).toEqual(BRAND_DEFAULT);
  });

  it("returns objects with from and to hex strings", () => {
    const color = getProductColor("DEXLITE");
    expect(color.from).toMatch(/^#[0-9a-f]{6}$/i);
    expect(color.to).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("keeps every product mark at 3:1 contrast on light and dark surfaces", () => {
    const surfaces = ["#fafaf9", "#0c0a09"];
    for (const [name, color] of Object.entries(PRODUCT_COLORS)) {
      for (const stop of [color.from, color.to]) {
        for (const surface of surfaces) {
          expect(
            contrastRatio(stop, surface),
            `${name} ${stop} on ${surface}`
          ).toBeGreaterThanOrEqual(3);
        }
      }
    }
    for (const surface of surfaces) {
      expect(contrastRatio(BRAND_DEFAULT.from, surface)).toBeGreaterThanOrEqual(
        3
      );
      expect(contrastRatio(BRAND_DEFAULT.to, surface)).toBeGreaterThanOrEqual(
        3
      );
    }
  });
});

describe("subsidised products", () => {
  it("exports the government-priced set", () => {
    expect([...SUBSIDISED_PRODUCTS].sort()).toEqual(["BIOSOLAR", "PERTALITE"]);
    expect(isSubsidisedProduct("PERTALITE")).toBe(true);
    expect(isSubsidisedProduct("biosolar")).toBe(true);
    expect(isSubsidisedProduct("BIOSOLAR NON SUBSIDI")).toBe(false);
    expect(isSubsidisedProduct("PERTAMAX")).toBe(false);
  });
});

describe("product slugs", () => {
  it("slugifies canonical names and resolves them back", () => {
    expect(productSlug("PERTAMAX GREEN 95")).toBe("pertamax-green-95");
    expect(productSlug("BIOSOLAR NON SUBSIDI")).toBe("biosolar-non-subsidi");
    expect(
      findProductBySlug("pertamax-green-95", ["PERTALITE", "PERTAMAX GREEN 95"])
    ).toBe("PERTAMAX GREEN 95");
    expect(findProductBySlug("tidak-ada", ["PERTALITE"])).toBeNull();
  });
});
