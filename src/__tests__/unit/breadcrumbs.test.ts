import { describe, expect, it } from "vitest";
import {
  exploreCrumbs,
  fuelsCrumbs,
  siteCrumbs,
  stationsCrumbs,
  tripsCrumbs,
} from "@/utils/breadcrumbs";
import { FUELS_SECTION_PATHS, isPathInSection } from "@/utils/sections";
import type { TranslationKey } from "@/i18n";

const t = (key: TranslationKey) => key;

describe("section breadcrumb roots", () => {
  it("starts fuels pages at the fuels landing page", () => {
    expect(fuelsCrumbs(t, { label: "Peringkat harga" })).toEqual([
      { label: "nav.prices", to: "/bahan-bakar" },
      { label: "Peringkat harga" },
    ]);
  });

  it("starts station pages at the stations directory", () => {
    expect(stationsCrumbs(t, { label: "SPBU" })).toEqual([
      { label: "nav.locations", to: "/lokasi" },
      { label: "SPBU" },
    ]);
  });

  it("labels explore, trips, and site roots", () => {
    expect(exploreCrumbs(t, { label: "Pantauan" })[0]).toEqual({
      label: "nav.more",
    });
    expect(tripsCrumbs(t, { label: "Perjalanan" })[0]).toEqual({
      label: "nav.trip",
      to: "/perjalanan",
    });
    expect(siteCrumbs({ label: "Status" })[0]).toEqual({
      label: "Pertamindex",
      to: "/",
    });
  });
});

describe("isPathInSection", () => {
  it("matches every fuels route and its children", () => {
    for (const path of [
      "/bahan-bakar",
      "/harga",
      "/peringkat",
      "/perubahan",
      "/provinsi",
      "/provinsi/aceh",
      "/produk/pertalite",
      "/nasional",
    ]) {
      expect(isPathInSection(path, FUELS_SECTION_PATHS)).toBe(true);
    }
  });

  it("ignores routes outside the section", () => {
    expect(isPathInSection("/", FUELS_SECTION_PATHS)).toBe(false);
    expect(isPathInSection("/lokasi", FUELS_SECTION_PATHS)).toBe(false);
    expect(isPathInSection("/harga-lama", FUELS_SECTION_PATHS)).toBe(false);
  });
});
