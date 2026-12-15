import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import { PriceChangeTimeline } from "@/features/fuels/components/PriceChangeTimeline";
import { renderWithProviders } from "@/__tests__/test-utils";
import type { PriceChangeEvent } from "@/types/fuels/api";

function event(
  partial: Partial<PriceChangeEvent> & { date: string }
): PriceChangeEvent {
  return {
    province: "Aceh",
    province_slug: "aceh",
    product: "PERTAMAX",
    old_price: 12400,
    new_price: 12600,
    change_absolute: 200,
    change_percent: 1.61,
    ...partial,
  };
}

const events: PriceChangeEvent[] = [
  event({ date: "2026-06-01" }),
  event({
    date: "2026-06-01",
    province: "Bali",
    province_slug: "bali",
    product: "PERTALITE",
    old_price: 10000,
    new_price: 9750,
    change_absolute: -250,
    change_percent: -2.5,
  }),
  event({
    date: "2026-05-01",
    product: "DEXLITE",
    old_price: 14000,
    new_price: 14250,
    change_absolute: 250,
    change_percent: 1.79,
  }),
];

describe("PriceChangeTimeline (CMPX-35)", () => {
  it("groups events by date newest-first with counts in sticky headers", () => {
    renderWithProviders(<PriceChangeTimeline events={events} />);
    const headings = screen.getAllByRole("heading", { level: 3 });
    expect(headings).toHaveLength(2);
    expect(headings[0].textContent).toContain("1 Juni 2026");
    expect(headings[0].textContent).toContain("2 perubahan");
    expect(headings[1].textContent).toContain("1 Mei 2026");
    expect(headings[1].textContent).toContain("1 perubahan");
    expect(headings[0].className).toContain("sticky");
  });

  it("shows signed absolute+percent deltas as text, not colour alone", () => {
    const { container } = renderWithProviders(
      <PriceChangeTimeline events={events} />
    );
    expect(container.textContent).toContain("+Rp 200 (+1,6%)");
    expect(container.textContent).toContain("−Rp 250 (−2,5%)");
    expect(container.textContent).not.toContain("Rp -250");
  });

  it("links product to the filtered feed and province to its detail page", () => {
    renderWithProviders(<PriceChangeTimeline events={events} />);
    const productLink = screen.getByRole("link", { name: "PERTAMAX" });
    expect(productLink.getAttribute("href")).toBe(
      "/perubahan?product=PERTAMAX"
    );
    const provinceLinks = screen.getAllByRole("link", { name: "Aceh" });
    expect(provinceLinks[0].getAttribute("href")).toBe("/provinsi/aceh");
    const baliLink = screen.getByRole("link", { name: "Bali" });
    expect(baliLink.getAttribute("href")).toBe("/provinsi/bali");
  });
});
