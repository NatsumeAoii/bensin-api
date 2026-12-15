import { describe, it, expect, vi } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { HistoryDataTable } from "@/features/fuels/components/HistoryDataTable";
import { renderWithI18n } from "@/__tests__/test-utils";
import type { HistoryPoint } from "@/types/fuels/api";

function pt(date: string, price: number): HistoryPoint {
  return { date, price_rupiah: price };
}

const series = [
  {
    name: "PERTAMAX",
    points: [pt("2026-01-01", 12400), pt("2026-02-01", 12600)],
  },
  {
    name: "PERTALITE",
    points: [pt("2026-01-01", 10000), pt("2026-02-01", 9750)],
  },
];

function openTable() {
  fireEvent.click(
    screen.getByRole("button", { name: /Tampilkan data dalam tabel/ })
  );
}

describe("HistoryDataTable (CMPX-32)", () => {
  it("has no serious/critical axe violations with the table open", async () => {
    const { container } = renderWithI18n(
      <HistoryDataTable series={series} provinceName="Aceh" />
    );
    openTable();
    await expect(container).toHaveNoAxeViolations();
  });

  it("covers every selected series with a caption naming them all", () => {
    const { container } = renderWithI18n(
      <HistoryDataTable series={series} provinceName="Aceh" />
    );
    openTable();
    const caption = container.querySelector("caption");
    expect(caption?.textContent).toContain("PERTAMAX");
    expect(caption?.textContent).toContain("PERTALITE");
    expect(caption?.textContent).toContain("Aceh");
    // One row per point per series (2 series x 2 points).
    expect(container.querySelectorAll("tbody tr")).toHaveLength(4);
    expect(screen.getAllByText("PERTALITE")).toHaveLength(2);
  });

  it("wires aria-controls from the toggle to the table container (S23)", () => {
    const { container } = renderWithI18n(
      <HistoryDataTable series={series} provinceName="Aceh" />
    );
    const toggle = screen.getByRole("button", {
      name: /Tampilkan data dalam tabel/,
    });
    const controlsId = toggle.getAttribute("aria-controls");
    expect(controlsId).toBeTruthy();
    openTable();
    expect(container.querySelector(`[id="${controlsId}"]`)).not.toBeNull();
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
  });

  it("puts aria-sort on the sorted column only and toggles it", () => {
    const { container } = renderWithI18n(
      <HistoryDataTable series={series} provinceName="Aceh" />
    );
    openTable();
    const headers = container.querySelectorAll("thead th");
    const dateHeader = headers[0];
    const priceHeader = headers[2];
    expect(dateHeader.getAttribute("aria-sort")).toBe("ascending");
    expect(priceHeader.getAttribute("aria-sort")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", {
        name: /Urutkan berdasarkan harga/,
      })
    );
    expect(priceHeader.getAttribute("aria-sort")).toBe("descending");
    expect(dateHeader.getAttribute("aria-sort")).toBeNull();
    // Highest price first after descending price sort.
    const firstRow = container.querySelector("tbody tr");
    expect(firstRow?.textContent).toContain("12.600");
  });

  it("formats negative deltas as −Rp, never Rp -300 (S42)", () => {
    const { container } = renderWithI18n(
      <HistoryDataTable series={series} provinceName="Aceh" />
    );
    openTable();
    expect(container.textContent).toContain("−Rp 250");
    expect(container.textContent).not.toContain("Rp -");
    expect(container.textContent).toContain("+Rp 200");
  });

  it("syncs row hover to the chart via onActiveDateChange", () => {
    const onActiveDateChange = vi.fn();
    const { container } = renderWithI18n(
      <HistoryDataTable
        series={series}
        provinceName="Aceh"
        onActiveDateChange={onActiveDateChange}
      />
    );
    openTable();
    const row = container.querySelector('tr[data-date="2026-02-01"]');
    expect(row).not.toBeNull();
    fireEvent.mouseEnter(row!);
    expect(onActiveDateChange).toHaveBeenCalledWith("2026-02-01");
    fireEvent.mouseLeave(row!);
    expect(onActiveDateChange).toHaveBeenLastCalledWith(null);
  });

  it("highlights the row for the chart's active date", () => {
    const { container } = renderWithI18n(
      <HistoryDataTable
        series={series}
        provinceName="Aceh"
        activeDate="2026-02-01"
      />
    );
    openTable();
    const activeRows = container.querySelectorAll("tr[data-active]");
    expect(activeRows.length).toBeGreaterThan(0);
    expect(activeRows[0].getAttribute("data-date")).toBe("2026-02-01");
  });

  it("still accepts the legacy single-series shape", () => {
    const { container } = renderWithI18n(
      <HistoryDataTable
        series={[pt("2026-01-01", 10000), pt("2026-02-01", 11000)]}
        productName="PERTAMAX"
        provinceName="Aceh"
      />
    );
    openTable();
    expect(container.querySelectorAll("tbody tr")).toHaveLength(2);
    expect(container.querySelector("caption")?.textContent).toContain(
      "PERTAMAX"
    );
  });
});
