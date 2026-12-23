import { describe, it, expect, beforeEach, vi } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import TripPage from "@/features/trip/TripPage";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { renderWithI18n } from "@/__tests__/test-utils";

function seedFuelData() {
  useFuelStore.setState({
    index: {
      api_name: "test",
      version: "v1",
      author: "test",
      github_repository: "test",
      synced_at: "2026-01-01T00:00:00.000Z",
      pertamina_updated_at: null,
      provinsi_count: 1,
      provinsi: {
        aceh: {
          name: "Aceh",
          slug: "aceh",
          path: "v1/provinsi/aceh.json",
          pertamina_updated_at: null,
          synced_at: "2026-01-01T00:00:00.000Z",
          products_count: 1,
          file_size_bytes: 10,
        },
      },
      endpoints: {},
    },
    national: {
      version: "v1",
      synced_at: "2026-01-01T00:00:00.000Z",
      pertamina_updated_at: null,
      provinces: [
        {
          province: "Aceh",
          province_slug: "aceh",
          pertamina_updated_at: null,
          synced_at: "2026-01-01T00:00:00.000Z",
          products: [
            {
              product: "PERTAMAX",
              price_rupiah: 12500,
              availability: "available",
            },
          ],
        },
      ],
    },
    nationalError: null,
    nationalLoading: false,
  });
}

function renderTrip() {
  return renderWithI18n(
    <MemoryRouter initialEntries={["/perjalanan"]}>
      <TripPage />
    </MemoryRouter>
  );
}

describe("TripPage (PG-20)", () => {
  beforeEach(() => {
    localStorage.clear();
    seedFuelData();
  });

  it("calculates total cost from typed distance and selected price", () => {
    renderTrip();

    fireEvent.change(screen.getByLabelText("Provinsi"), {
      target: { value: "aceh" },
    });
    fireEvent.change(screen.getByLabelText("Produk"), {
      target: { value: "PERTAMAX" },
    });
    fireEvent.change(screen.getByLabelText(/Jarak satu kali jalan/), {
      target: { value: "100" },
    });
    fireEvent.change(screen.getByLabelText(/Konsumsi kendaraan/), {
      target: { value: "10" },
    });

    expect(screen.getAllByText("Rp 125.000").length).toBeGreaterThan(0);
  });

  it("shows a field error for an invalid distance", () => {
    renderTrip();

    fireEvent.change(screen.getByLabelText(/Jarak satu kali jalan/), {
      target: { value: "-5" },
    });

    expect(
      screen.getAllByText("Isi jarak lebih dari 0 sampai 20.000 km.").length
    ).toBeGreaterThan(0);
  });

  it("accepts consumption above the old 50 km/litre cap", () => {
    renderTrip();

    fireEvent.change(screen.getByLabelText("Provinsi"), {
      target: { value: "aceh" },
    });
    fireEvent.change(screen.getByLabelText("Produk"), {
      target: { value: "PERTAMAX" },
    });
    fireEvent.change(screen.getByLabelText(/Jarak satu kali jalan/), {
      target: { value: "100" },
    });
    fireEvent.change(screen.getByLabelText(/Konsumsi kendaraan/), {
      target: { value: "80" },
    });

    // 100 km / 80 km/l = 1.25 l × Rp 12.500
    expect(screen.getAllByText("Rp 15.625").length).toBeGreaterThan(0);
  });

  it("applying a motorcycle template fills consumption and tank", () => {
    renderTrip();

    fireEvent.click(screen.getByRole("button", { name: /Pilih kendaraan/i }));
    fireEvent.change(screen.getByLabelText("Cari kendaraan"), { target: { value: "honda beat" } });
    fireEvent.click(screen.getByRole("option", { name: "BeAT (109,5 cc ? 57 km/l)" }));

    const consumption = screen.getByLabelText(
      /Konsumsi kendaraan/
    ) as HTMLInputElement;
    const tank = screen.getByLabelText(/Kapasitas tangki/) as HTMLInputElement;
    expect(consumption.value).toBe("57");
    expect(tank.value).toBe("4.2");
    // Appears in the select option and in the detail line.
    expect(screen.getAllByText(/109,5 cc/).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText("Provinsi"), {
      target: { value: "aceh" },
    });
    fireEvent.change(screen.getByLabelText("Produk"), {
      target: { value: "PERTAMAX" },
    });
    fireEvent.change(screen.getByLabelText(/Jarak satu kali jalan/), {
      target: { value: "100" },
    });

    // 100/57 l × Rp 12.500 ≈ Rp 21.930, full-tank range 4.2×57 = 239,4 km
    expect(screen.getAllByText("Rp 21.930").length).toBeGreaterThan(0);
    expect(screen.getAllByText("239,4 km").length).toBeGreaterThan(0);
  });

  it("a from–to city route estimates and applies the road distance", () => {
    // Keep the OSRM upgrade offline in tests; the offline band must show.
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline in test");
      })
    );
    try {
      renderTrip();

      fireEvent.change(screen.getByLabelText("Dari"), {
        target: { value: "Bandung" },
      });
      fireEvent.change(screen.getByLabelText("Ke"), {
        target: { value: "Jakarta" },
      });

      expect(screen.getByText(/Jalan ≈/)).toBeInTheDocument();
      const distance = screen.getByLabelText(
        /Jarak satu kali jalan/
      ) as HTMLInputElement;
      const km = Number(distance.value);
      // Straight line ~120 km × ~1.25 road factor, give or take rounding.
      expect(km).toBeGreaterThan(130);
      expect(km).toBeLessThan(175);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("shows each product's price and disables ones not sold there", () => {
    const state = useFuelStore.getState();
    useFuelStore.setState({
      national: {
        ...state.national!,
        provinces: [
          {
            ...state.national!.provinces[0],
            products: [
              {
                product: "PERTAMAX",
                price_rupiah: 12500,
                availability: "available",
              },
              {
                product: "BIOSOLAR",
                price_rupiah: null,
                availability: "unavailable",
              },
            ],
          },
        ],
      },
    });
    renderTrip();

    fireEvent.change(screen.getByLabelText("Provinsi"), {
      target: { value: "aceh" },
    });

    const pertamax = screen.getByRole("option", { name: /PERTAMAX/ });
    expect(pertamax.textContent).toContain("Rp 12.500");
    expect(screen.getByRole("option", { name: /BIOSOLAR/ })).toHaveProperty(
      "disabled",
      true
    );
  });

  it("accepts Indonesian thousand separators in the distance", () => {
    renderTrip();

    fireEvent.change(screen.getByLabelText("Provinsi"), {
      target: { value: "aceh" },
    });
    fireEvent.change(screen.getByLabelText("Produk"), {
      target: { value: "PERTAMAX" },
    });
    fireEvent.change(screen.getByLabelText(/Jarak satu kali jalan/), {
      target: { value: "1.000" },
    });
    fireEvent.change(screen.getByLabelText(/Konsumsi kendaraan/), {
      target: { value: "10" },
    });

    // 1.000 km at 10 km/l = 100 l × Rp 12.500
    expect(screen.getAllByText("Rp 1.250.000").length).toBeGreaterThan(0);
  });

  it("applies an example preset and resets back to blank", () => {
    renderTrip();

    fireEvent.click(screen.getByRole("button", { name: "Jakarta → Bandung" }));

    const distance = screen.getByLabelText(
      /Jarak satu kali jalan/
    ) as HTMLInputElement;
    const consumption = screen.getByLabelText(
      /Konsumsi kendaraan/
    ) as HTMLInputElement;
    expect(Number(distance.value)).toBeGreaterThan(100);
    expect(consumption.value).toBe("44");
    expect((screen.getByLabelText("Dari") as HTMLInputElement).value).toBe(
      "Jakarta"
    );

    fireEvent.click(screen.getByRole("button", { name: /Atur ulang/ }));
    expect(distance.value).toBe("");
    expect(consumption.value).toBe("");
  });

  it("refreshes a route-applied distance when the destination changes", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline in test");
      })
    );
    try {
      renderTrip();

      fireEvent.change(screen.getByLabelText("Dari"), {
        target: { value: "Bandung" },
      });
      fireEvent.change(screen.getByLabelText("Ke"), {
        target: { value: "Jakarta" },
      });
      const distance = screen.getByLabelText(
        /Jarak satu kali jalan/
      ) as HTMLInputElement;
      const jakartaKm = Number(distance.value);
      expect(jakartaKm).toBeGreaterThan(100);

      fireEvent.change(screen.getByLabelText("Ke"), {
        target: { value: "Bogor" },
      });
      const bogorKm = Number(distance.value);
      expect(bogorKm).toBeGreaterThan(0);
      expect(bogorKm).toBeLessThan(jakartaKm);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("filters vehicles by category, including cars", () => {
    renderTrip();

    fireEvent.change(screen.getByLabelText("Jenis kendaraan"), {
      target: { value: "car" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Pilih kendaraan/i }));
    expect(screen.getAllByRole("option", { name: /Avanza/ }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("option", { name: /BeAT/ })).toBeNull();
  });

  it("converts consumption when switching to litres per 100 km", () => {
    renderTrip();

    const consumption = screen.getByLabelText(
      /Konsumsi kendaraan/
    ) as HTMLInputElement;
    fireEvent.change(consumption, { target: { value: "20" } });
    fireEvent.click(screen.getByRole("button", { name: "l/100 km" }));

    // 20 km/l ⇄ 5 l/100 km
    expect(consumption.value).toBe("5");
  });

  it("swaps the from and to endpoints", () => {
    renderTrip();

    fireEvent.change(screen.getByLabelText("Dari"), {
      target: { value: "Bandung" },
    });
    fireEvent.change(screen.getByLabelText("Ke"), {
      target: { value: "Jakarta" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Tukar arah" }));

    expect((screen.getByLabelText("Dari") as HTMLInputElement).value).toBe(
      "Jakarta"
    );
    expect((screen.getByLabelText("Ke") as HTMLInputElement).value).toBe(
      "Bandung"
    );
  });

  it("doubles the cost for a round trip", () => {
    renderTrip();

    fireEvent.change(screen.getByLabelText("Provinsi"), {
      target: { value: "aceh" },
    });
    fireEvent.change(screen.getByLabelText("Produk"), {
      target: { value: "PERTAMAX" },
    });
    fireEvent.change(screen.getByLabelText(/Jarak satu kali jalan/), {
      target: { value: "100" },
    });
    fireEvent.change(screen.getByLabelText(/Konsumsi kendaraan/), {
      target: { value: "10" },
    });
    fireEvent.click(screen.getByLabelText(/Pulang pergi/));

    expect(screen.getAllByText("Rp 250.000").length).toBeGreaterThan(0);
  });

  it("upgrades the estimate when the online router answers", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          code: "Ok",
          routes: [{ distance: 150_000, duration: 10_800 }],
        }),
      }))
    );
    try {
      renderTrip();

      fireEvent.change(screen.getByLabelText("Dari"), {
        target: { value: "Bandung" },
      });
      fireEvent.change(screen.getByLabelText("Ke"), {
        target: { value: "Jakarta" },
      });

      expect(
        await screen.findByText(/rute online \(OSRM\)/, undefined, {
          timeout: 3000,
        })
      ).toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("restores inputs from the URL query string", () => {
    renderWithI18n(
      <MemoryRouter
        initialEntries={[
          "/perjalanan?province=aceh&product=PERTAMAX&distance=50&consumption=10",
        ]}
      >
        <TripPage />
      </MemoryRouter>
    );

    expect(screen.getAllByText("Rp 62.500").length).toBeGreaterThan(0);
  });
});
