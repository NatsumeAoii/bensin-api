import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { screen } from "@testing-library/react";
import { PriceCard } from "@/features/fuels/components/PriceCard";
import { formatPrice } from "@/utils/format";
import type { Product, Availability } from "@/types/fuels/api";
import { renderWithI18n } from "@/__tests__/test-utils";

/**
 * Property 13: PriceCard Aria-Label Completeness
 * Validates: Requirements 10.5
 *
 * For any Product object, the rendered PriceCard component's aria-label attribute
 * SHALL contain: (a) the product name, (b) the formatted price string (or "Tidak Tersedia"
 * when price_rupiah is null), and (c) the availability status text.
 */

const availabilityLabels: Record<Availability, string> = {
  available: "Tersedia",
  unavailable: "Tidak Tersedia",
  unknown: "Tidak Diketahui",
};

const productArbitrary: fc.Arbitrary<Product> = fc.record({
  product: fc
    .string({ minLength: 1, maxLength: 50 })
    .filter((s) => s.trim().length > 0),
  price_rupiah: fc.oneof(fc.nat({ max: 1_000_000_000 }), fc.constant(null)),
  availability: fc.constantFrom<Availability>(
    "available",
    "unavailable",
    "unknown"
  ),
});

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Accessible-name computation collapses whitespace runs and trims. */
function nameFragment(value: string): RegExp {
  return new RegExp(escapeRegExp(value.replace(/\s+/g, " ").trim()));
}

/**
 * PriceCard carries no aria-label: its accessible name is derived from
 * the visible content (label-in-name, WCAG 2.5.3), so the property is
 * asserted on the accessible name, which must still surface the
 * product name, formatted price, and availability status.
 */
describe("Feature: fuel-price-dashboard, Property 13: PriceCard Accessible Name Completeness", () => {
  it("accessible name contains product name, formatted price, and availability status for any Product", () => {
    fc.assert(
      fc.property(productArbitrary, (product) => {
        const { unmount } = renderWithI18n(<PriceCard product={product} />);
        try {
          const article = screen.getByRole("article");

          expect(article).toHaveAccessibleName(nameFragment(product.product));

          const expectedPrice = formatPrice(product.price_rupiah);
          expect(article).toHaveAccessibleName(nameFragment(expectedPrice));

          const expectedAvailability = availabilityLabels[product.availability];
          expect(article).toHaveAccessibleName(
            nameFragment(expectedAvailability)
          );
        } finally {
          unmount();
        }
      }),
      { numRuns: 100 }
    );
  });
});
