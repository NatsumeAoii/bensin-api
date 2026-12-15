import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/__tests__/test-utils";
import { useLocaleStore } from "@/app/stores/locale-store";
import { LocationBadges } from "@/features/locations/components/LocationBadges";
import { LocationAddressCell } from "@/features/locations/components/LocationAddressCell";
import { LocationFuelPriceStrip } from "@/features/locations/components/LocationFuelPriceStrip";
import { LocationNotFound } from "@/features/locations/components/LocationNotFound";
import { LocationRecordList } from "@/features/locations/components/LocationRecordList";
import { LocationSheet } from "@/features/locations/components/LocationSheet";
import { LocationSubnav } from "@/features/locations/components/LocationSubnav";
import { FuelsSubnav } from "@/features/fuels/components/FuelsSubnav";
import { normalizeSpbuRecords } from "@/features/locations/location";
import type { SpbuCityResponse } from "@/types/locations/location";

const payload: SpbuCityResponse = {
  family: "spbu",
  province: "Aceh",
  province_slug: "aceh",
  city: "Banda Aceh (Kota)",
  city_slug: "banda-aceh-kota",
  count: 2,
  outlets: [
    { id: "14231450", address: "Jl. T. Nyak Arief No. 1, Banda Aceh" },
    { id: "14231484", address: null },
  ],
};

const longAddress = `Jl. ${"Sangat Panjang ".repeat(12)}Banda Aceh`;

beforeEach(() => {
  useLocaleStore.setState({ locale: "id" });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("LocationBadges (CMPX-24)", () => {
  it("carries an icon and the text label for every tone", () => {
    const { container } = renderWithProviders(
      <LocationBadges
        badges={[
          { label: "SPKLU", tone: "good" },
          { label: "Outlet", tone: "warn" },
        ]}
      />
    );
    expect(screen.getByText("SPKLU")).toBeTruthy();
    expect(screen.getByText("Outlet")).toBeTruthy();
    expect(container.querySelectorAll("svg").length).toBeGreaterThanOrEqual(2);
  });
});

describe("LocationAddressCell (CMPX-25)", () => {
  it("expands long addresses, copies with feedback, and tags the source", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const [record] = normalizeSpbuRecords({
      ...payload,
      outlets: [{ id: "1", address: longAddress }],
    });
    renderWithProviders(
      <LocationAddressCell record={record} onOpen={() => {}} />
    );

    const expand = screen.getByRole("button", {
      name: /lihat alamat lengkap/i,
    });
    expect(expand.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(expand);
    expect(expand.getAttribute("aria-expanded")).toBe("true");

    expect(screen.getByText(/Sumber MyPertamina/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /salin alamat/i }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(longAddress));
    // The copied label is visible on the button and mirrored in the
    // sr-only live region, so assert on all matches.
    await waitFor(() =>
      expect(screen.getAllByText(/Alamat disalin/).length).toBeGreaterThan(0)
    );
  });

  it("shows the fallback and no copy action without an address", () => {
    const [, record] = normalizeSpbuRecords(payload);
    renderWithProviders(
      <LocationAddressCell record={record} onOpen={() => {}} />
    );
    expect(screen.getByText(/Tanpa alamat/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /salin alamat/i })).toBeNull();
  });
});

describe("LocationFuelPriceStrip (CMPX-26)", () => {
  it("states the regional-price disclaimer and effective date visibly", () => {
    const { container } = renderWithProviders(
      <LocationFuelPriceStrip
        provinceSlug="aceh"
        provinceName="Aceh"
        effectiveAt="2026-09-02T00:01:00.000Z"
        products={[
          {
            product: "PERTALITE",
            price_rupiah: 10000,
            availability: "available",
          },
        ]}
      />
    );
    expect(container.textContent).toContain("bukan harga stasiun ini");
    const time = container.querySelector("time");
    expect(time?.getAttribute("dateTime")).toBe("2026-09-02T00:01:00.000Z");
    expect(time?.textContent).toContain("Berlaku sejak");
  });
});

describe("LocationSubnav (CMPX-27)", () => {
  it("is plain navigation (no tablist) with a search entry", () => {
    const { container } = renderWithProviders(<LocationSubnav />, {
      initialEntries: ["/lokasi/spbu"],
    });
    expect(container.querySelector("[role='tablist']")).toBeNull();
    const searchLink = screen.getByRole("link", { name: /cari semua lokasi/i });
    expect(searchLink.getAttribute("href")).toBe("/lokasi/cari");
    const active = container.querySelector('[aria-current="page"]');
    expect(active?.textContent).toContain("SPBU");
  });
});

describe("FuelsSubnav", () => {
  it("is plain navigation with the fuels pages and marks the current one", () => {
    const { container } = renderWithProviders(<FuelsSubnav />, {
      initialEntries: ["/perubahan"],
    });
    expect(container.querySelector("[role='tablist']")).toBeNull();
    expect(
      screen.getByRole("link", { name: "Ringkasan" }).getAttribute("href")
    ).toBe("/bahan-bakar");
    expect(
      screen.getByRole("link", { name: "Harga BBM" }).getAttribute("href")
    ).toBe("/harga");
    expect(
      screen.getByRole("link", { name: "Peringkat harga" }).getAttribute("href")
    ).toBe("/peringkat");
    const active = container.querySelector('[aria-current="page"]');
    expect(active?.textContent).toContain("Riwayat harga");
  });

  it("marks Overview active on the fuels landing route", () => {
    const { container } = renderWithProviders(<FuelsSubnav />, {
      initialEntries: ["/bahan-bakar"],
    });
    const active = container.querySelector('[aria-current="page"]');
    expect(active?.getAttribute("href")).toBe("/bahan-bakar");
  });

  it("marks Provinces active on a province detail route", () => {
    const { container } = renderWithProviders(<FuelsSubnav />, {
      initialEntries: ["/provinsi/jawa-barat"],
    });
    const active = container.querySelector('[aria-current="page"]');
    expect(active?.getAttribute("href")).toBe("/provinsi");
  });
});

describe("LocationNotFound (CMPX-29)", () => {
  it("offers recovery actions incl. a prefilled broken-link report", () => {
    renderWithProviders(<LocationNotFound onClearFilters={() => {}} />);
    expect(
      screen.getByRole("link", { name: /lihat semua lokasi/i })
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /cari lokasi lain/i })
    ).toBeTruthy();
    const report = screen.getByRole("link", { name: /laporkan tautan rusak/i });
    expect(report.getAttribute("href")).toContain("mailto:");
    expect(report.getAttribute("href")).toContain("Tautan%20lokasi%20rusak");
    expect(screen.getByRole("button", { name: /hapus filter/i })).toBeTruthy();
  });
});

describe("LocationRecordList pagination (CMPX-30)", () => {
  it("supports page-size selection, range text, and jump-to-page", async () => {
    const records = normalizeSpbuRecords({
      ...payload,
      count: 45,
      outlets: Array.from({ length: 45 }, (_, i) => ({
        id: String(1000 + i),
        address: `Jl. Nomor ${i + 1}`,
      })),
    });
    const { container } = renderWithProviders(
      <LocationRecordList records={records} onOpen={() => {}} />
    );
    expect(container.textContent).toContain("1–20 dari 45");

    fireEvent.click(screen.getByRole("button", { name: /berikutnya/i }));
    expect(container.textContent).toContain("21–40 dari 45");

    const jump = screen.getByPlaceholderText(/ke halaman/i);
    fireEvent.change(jump, { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: /^pindah$/i }));
    expect(container.textContent).toContain("41–45 dari 45");

    const pageSizeSelect = container.querySelectorAll("select")[2];
    fireEvent.change(pageSizeSelect, { target: { value: "50" } });
    expect(container.textContent).toContain("1–45 dari 45");
  });
});

describe("LocationSheet (CMPX-31)", () => {
  it("supports prev/next, shows position and refresh date, and reports errata", () => {
    const [record] = normalizeSpbuRecords(payload);
    const onPrevious = vi.fn();
    const onNext = vi.fn();
    renderWithProviders(
      <LocationSheet
        record={record}
        onClose={() => {}}
        onPrevious={onPrevious}
        onNext={onNext}
        positionLabel="1 dari 2"
        refreshedAt="2026-12-05T09:34:14.000Z"
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /lokasi berikutnya/i }));
    expect(onNext).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: /lokasi sebelumnya/i }));
    expect(onPrevious).toHaveBeenCalledTimes(1);
    expect(screen.getByText("1 dari 2")).toBeTruthy();
    expect(screen.getByText(/Terakhir diperbarui/)).toBeTruthy();
    const errata = screen.getByRole("link", {
      name: /laporkan kesalahan data/i,
    });
    expect(errata.getAttribute("href")).toContain("mailto:");
    expect(errata.getAttribute("href")).toContain("14231450");
  });

  it("closes on a downward swipe from the header", () => {
    const [record] = normalizeSpbuRecords(payload);
    const onClose = vi.fn();
    renderWithProviders(<LocationSheet record={record} onClose={onClose} />);
    const dialog = screen.getByRole("dialog");
    const header = dialog.firstElementChild as HTMLElement;
    fireEvent.touchStart(header, {
      touches: [{ clientY: 100 }],
    });
    fireEvent.touchMove(header, {
      touches: [{ clientY: 260 }],
    });
    fireEvent.touchEnd(header);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("does not close on a short swipe", () => {
    const [record] = normalizeSpbuRecords(payload);
    const onClose = vi.fn();
    renderWithProviders(<LocationSheet record={record} onClose={onClose} />);
    const dialog = screen.getByRole("dialog");
    const header = dialog.firstElementChild as HTMLElement;
    fireEvent.touchStart(header, { touches: [{ clientY: 100 }] });
    fireEvent.touchMove(header, { touches: [{ clientY: 130 }] });
    fireEvent.touchEnd(header);
    expect(onClose).not.toHaveBeenCalled();
  });
});
