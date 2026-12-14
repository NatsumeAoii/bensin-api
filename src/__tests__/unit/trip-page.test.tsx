import { describe, it, expect, beforeEach } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import TripPage from "@/features/trip/TripPage";
import { useFuelStore } from "@/stores/fuel-store";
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

    expect(screen.getByText("Rp 125.000")).toBeInTheDocument();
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

    expect(screen.getByText("Rp 62.500")).toBeInTheDocument();
  });
});
