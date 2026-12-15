import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/__tests__/test-utils";
import { useLocaleStore } from "@/app/stores/locale-store";
import LocationSearchPage from "@/features/locations/pages/LocationSearchPage";

const committed = JSON.parse(
  readFileSync(
    resolve(process.cwd(), "public/lokasi/search-index.json"),
    "utf8"
  )
) as { records: unknown[]; total: number; version: string };

// Small fixture so the test stays about behaviour, not data volume.
const fixture = {
  version: "v1",
  total: 2,
  records: [
    {
      f: "spbu",
      id: "14231450",
      t: "SPBU 14231450",
      k: "SPBU",
      c: "Banda Aceh (Kota)",
      p: "Aceh",
      a: "Jl. T. Nyak Arief",
      path: "/lokasi/spbu/aceh/banda-aceh-kota",
      s: '["spbu","14231450"]',
    },
    {
      f: "ev",
      id: "3110202",
      t: "SPKLU 3110202",
      k: "EV Charging",
      c: "Kota Jakarta Pusat",
      p: "DKI Jakarta",
      a: "Jl. Abdul Muis Nomor 68",
      path: "/lokasi/ev/dki-jakarta",
      s: '["ev","3110202"]',
    },
  ],
};

beforeEach(() => {
  useLocaleStore.setState({ locale: "id" });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      ok: true,
      json: async () => fixture,
    }))
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
void committed;

describe("LocationSearchPage (/lokasi/cari)", () => {
  it("renders the combobox and ranked, highlighted results", async () => {
    renderWithProviders(<LocationSearchPage />, {
      initialEntries: ["/lokasi/cari?q=jakarta"],
    });
    const input = await screen.findByLabelText(/cari lokasi/i);
    await waitFor(() => expect(screen.getByText("SPKLU 3110202")).toBeTruthy());
    expect(input.getAttribute("aria-controls")).toBe("global-search-listbox");
    const option = screen.getByRole("option", { name: /SPKLU 3110202/i });
    expect(option.getAttribute("aria-selected")).toBe("true");
    const link = option.querySelector("a");
    expect(link?.getAttribute("href")).toContain("/lokasi/ev/dki-jakarta");
    expect(link?.getAttribute("href")).toContain("record=");
  });

  it("filters as the user types (debounced) and supports arrow keys", async () => {
    renderWithProviders(<LocationSearchPage />, {
      initialEntries: ["/lokasi/cari"],
    });
    const input = await screen.findByLabelText(/cari lokasi/i);
    fireEvent.change(input, { target: { value: "aceh" } });
    await waitFor(() => expect(screen.getByText("SPBU 14231450")).toBeTruthy());
    expect(screen.queryByText("SPKLU 3110202")).toBeNull();

    fireEvent.keyDown(input, { key: "ArrowDown" });
    const option = screen.getByRole("option", {
      name: /SPBU 14231450/i,
    });
    expect(option.getAttribute("aria-selected")).toBe("true");
  });

  it("restores query and family from the URL", async () => {
    renderWithProviders(<LocationSearchPage />, {
      initialEntries: ["/lokasi/cari?q=spkLu&family=ev"],
    });
    await screen.findByLabelText(/cari lokasi/i);
    await waitFor(() =>
      expect(
        screen.getByRole("option", { name: /SPKLU 3110202/i })
      ).toBeTruthy()
    );
    expect(screen.queryByRole("option", { name: /SPBU 14231450/i })).toBeNull();
  });
});
