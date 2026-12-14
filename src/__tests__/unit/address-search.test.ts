import { describe, it, expect, vi } from "vitest";
import {
  fetchDrivingRoute,
  parseNominatimResults,
  parseOsrmRoute,
  searchAddresses,
} from "@/features/trip/address-search";

const nominatimPayload = [
  {
    place_id: 123,
    display_name: "Jl. Asia Afrika, Bandung, Jawa Barat, Indonesia",
    lat: "-6.9216",
    lon: "107.6086",
  },
  {
    place_id: 124,
    display_name: "Jl. Asia Afrika, Bandung (duplikat)",
    lat: "-6.9216",
    lon: "107.6086",
  },
  { display_name: "Broken row", lat: "nope", lon: "107.6" },
  { display_name: "", lat: "-6.9", lon: "107.6" },
];

describe("address search parsers", () => {
  it("parses Nominatim rows, dedupes, and drops garbage", () => {
    const rows = parseNominatimResults(nominatimPayload);
    expect(rows).toHaveLength(1);
    expect(rows[0].lat).toBeCloseTo(-6.9216, 4);
    expect(rows[0].shortLabel).toContain("Jl. Asia Afrika");
    expect(parseNominatimResults({ nope: true })).toEqual([]);
    expect(parseNominatimResults(nominatimPayload, 0)).toEqual([]);
  });

  it("parses an OSRM route into km/seconds and rejects non-Ok payloads", () => {
    const parsed = parseOsrmRoute({
      code: "Ok",
      routes: [{ distance: 150_400, duration: 10_800 }],
    });
    expect(parsed?.distanceKm).toBeCloseTo(150.4, 5);
    expect(parsed?.durationSeconds).toBe(10_800);
    expect(parseOsrmRoute({ code: "NoRoute", routes: [] })).toBeNull();
    expect(parseOsrmRoute(null)).toBeNull();
    expect(
      parseOsrmRoute({ code: "Ok", routes: [{ distance: -1 }] })
    ).toBeNull();
  });
});

describe("address search client (injected fetch)", () => {
  it("short queries never hit the network", async () => {
    const fetchFn = vi.fn(async () => {
      throw new Error("must not be called");
    });
    await expect(
      searchAddresses("ab", { fetchFn: fetchFn as never })
    ).resolves.toEqual([]);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("returns parsed suggestions and tolerates failures", async () => {
    const okFetch = async () => ({
      ok: true,
      json: async () => nominatimPayload,
    });
    const rows = await searchAddresses("Asia Afrika Bandung", {
      fetchFn: okFetch as never,
    });
    expect(rows).toHaveLength(1);

    const failingFetch = async () => {
      throw new Error("offline");
    };
    await expect(
      searchAddresses("Asia Afrika Bandung", {
        fetchFn: failingFetch as never,
      })
    ).resolves.toEqual([]);

    const http500 = async () => ({ ok: false, json: async () => [] });
    await expect(
      searchAddresses("Asia Afrika Bandung", { fetchFn: http500 as never })
    ).resolves.toEqual([]);
  });

  it("fetchDrivingRoute converts metres and tolerates failures", async () => {
    const okFetch = async (url: string) => {
      expect(url).toContain("driving/106.845,-6.208;107.619,-6.917");
      return {
        ok: true,
        json: async () => ({
          code: "Ok",
          routes: [{ distance: 145_000, duration: 11_000 }],
        }),
      };
    };
    const routed = await fetchDrivingRoute(
      { lat: -6.208, lng: 106.845 },
      { lat: -6.917, lng: 107.619 },
      { fetchFn: okFetch as never }
    );
    expect(routed?.distanceKm).toBeCloseTo(145, 5);

    const failingFetch = async () => {
      throw new Error("offline");
    };
    await expect(
      fetchDrivingRoute(
        { lat: -6.208, lng: 106.845 },
        { lat: -6.917, lng: 107.619 },
        { fetchFn: failingFetch as never }
      )
    ).resolves.toBeNull();

    await expect(
      fetchDrivingRoute({ lat: 999, lng: 0 }, { lat: 0, lng: 0 })
    ).resolves.toBeNull();
  });
});
