import { describe, it, expect } from "vitest";
import {
  buildChangeDigestMarkdown,
  changeEventCsvRows,
} from "@/features/fuels/history-digest";
import type { PriceChangeEvent } from "@/types/fuels/api";

function event(partial: Partial<PriceChangeEvent>): PriceChangeEvent {
  return {
    date: "2026-06-01",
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
  event({}),
  event({
    date: "2026-05-01",
    province: "Bali | Barat",
    province_slug: "bali",
    old_price: 10000,
    new_price: 9750,
    change_absolute: -250,
    change_percent: -2.5,
  }),
];

const options = {
  title: "Ringkasan perubahan harga",
  generatedLabel: "Dibuat pada 1 Juni 2026",
  locale: "id",
  headings: {
    date: "Tanggal",
    province: "Provinsi",
    product: "Produk",
    oldPrice: "Harga lama",
    newPrice: "Harga baru",
    change: "Perubahan",
  },
};

describe("buildChangeDigestMarkdown", () => {
  it("groups by date newest-first with a header table per day", () => {
    const md = buildChangeDigestMarkdown(events, options);
    expect(md).toContain("# Ringkasan perubahan harga");
    expect(md).toContain("Dibuat pada 1 Juni 2026");
    expect(md.indexOf("## 2026-06-01")).toBeLessThan(
      md.indexOf("## 2026-05-01")
    );
    expect(md).toContain(
      "| Provinsi | Produk | Harga lama | Harga baru | Perubahan |"
    );
    expect(md).toContain("+Rp 200 (+1,6%)");
  });

  it("escapes pipes inside cell values", () => {
    const md = buildChangeDigestMarkdown(events, options);
    expect(md).toContain("Bali \\| Barat");
    expect(md).not.toContain("| Bali | Barat |");
  });

  it("returns just the title block for an empty digest", () => {
    const md = buildChangeDigestMarkdown([], options);
    expect(md).toContain("# Ringkasan perubahan harga");
    expect(md).not.toContain("##");
  });
});

describe("changeEventCsvRows", () => {
  it("emits raw prices plus a signed formatted delta", () => {
    const rows = changeEventCsvRows(events, "id");
    expect(rows[0]).toEqual([
      "2026-06-01",
      "Aceh",
      "PERTAMAX",
      12400,
      12600,
      "+Rp 200 (+1,6%)",
    ]);
    expect(rows[1][5]).toContain("−Rp 250");
  });
});
