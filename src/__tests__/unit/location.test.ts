import { describe, expect, it } from "vitest";
import type {
  EvProvinceResponse,
  LocationRecord,
  SpbuCityResponse,
} from "@/types/locations/location";
import {
  addressPercent,
  buildErrataMailto,
  buildLocationIndexItems,
  buildLocationShareUrl,
  buildMapsMultiStopRouteUrl,
  buildMapsQuery,
  buildMapsRouteUrl,
  buildMapsSearchUrl,
  dedupeByShareKey,
  filterLocationRecords,
  findRecordByShareKey,
  formatLocationCount,
  indexRecordsByShareKey,
  isUsableAddress,
  normalizeEvRecords,
  normalizeSpbuRecords,
  sortLocationRecords,
} from "@/features/locations/location";

const spbuPayload: SpbuCityResponse = {
  family: "spbu",
  province: "Aceh",
  province_slug: "aceh",
  city: "Banda Aceh (Kota)",
  city_slug: "banda-aceh-kota",
  count: 2,
  outlets: [
    { id: "14231450", address: "Jl. T. Nyak Arief" },
    { id: "14231484", address: null },
  ],
};

const evPayload: EvProvinceResponse = {
  family: "ev",
  province: "DKI Jakarta",
  province_slug: "dki-jakarta",
  count: 1,
  spklu_count: 1,
  spbklu_count: 1,
  outlets: [
    {
      id: "3110202",
      city: "Kota Jakarta Pusat",
      address: "Jl. Abdul Muis Nomor 68",
      spklu: true,
      spbklu: true,
      spklu_brand: "Ultra Fast Charging",
      spbklu_brand: "SGB & Electrum",
    },
  ],
};

describe("location address helpers", () => {
  it("rejects empty, dash, and null-like addresses", () => {
    expect(isUsableAddress(null)).toBe(false);
    expect(isUsableAddress("")).toBe(false);
    expect(isUsableAddress("  ")).toBe(false);
    expect(isUsableAddress("-")).toBe(false);
    expect(isUsableAddress("null")).toBe(false);
    expect(isUsableAddress("Jl. Sudirman")).toBe(true);
  });

  it("builds a text Maps query with the record context", () => {
    const [record] = normalizeSpbuRecords(spbuPayload);
    expect(buildMapsQuery(record)).toBe(
      "SPBU 14231450, Banda Aceh (Kota), Aceh, Jl. T. Nyak Arief"
    );
    expect(buildMapsSearchUrl(record)).toContain(
      "https://www.google.com/maps/search/?api=1&query="
    );
    expect(decodeURIComponent(buildMapsSearchUrl(record))).toContain(
      "Jl. T. Nyak Arief"
    );
    expect(buildMapsRouteUrl(record)).toContain(
      "https://www.google.com/maps/dir/?api=1&destination="
    );
  });

  it("does not build a Maps URL for a record without an address", () => {
    const [, record] = normalizeSpbuRecords(spbuPayload);
    expect(buildMapsQuery(record)).toBe("");
    expect(buildMapsSearchUrl(record)).toBe("");
    expect(buildMapsRouteUrl(record)).toBe("");
  });
});

describe("location normalization and share keys", () => {
  it("normalizes SPBU rows and round-trips the share key", () => {
    const records = normalizeSpbuRecords(spbuPayload);
    expect(records).toHaveLength(2);
    expect(records[0]).toMatchObject({
      family: "spbu",
      title: "SPBU 14231450",
      kind: "SPBU",
      city: "Banda Aceh (Kota)",
      province: "Aceh",
    });
    expect(JSON.parse(records[0].shareKey)).toEqual(["spbu", "14231450"]);
    expect(findRecordByShareKey(records, records[0].shareKey)).toBe(records[0]);
    expect(findRecordByShareKey(records, "not-json")).toBeNull();
  });

  it("keeps both EV facility flags as badges", () => {
    const [record] = normalizeEvRecords(evPayload);
    expect(record.badges).toEqual([
      { label: "SPKLU · Ultra Fast Charging", tone: "good" },
      { label: "SPBKLU · SGB & Electrum", tone: "warn" },
    ]);
    expect(record.status).toBe("SPKLU / SPBKLU");
  });

  it("labels EV records by their actual facility flags", () => {
    const [both] = normalizeEvRecords(evPayload);
    expect(both.title).toBe("SPKLU/SPBKLU 3110202");
    expect(buildMapsQuery(both)).toContain("SPKLU/SPBKLU 3110202");

    const spkluOnly = normalizeEvRecords({
      ...evPayload,
      outlets: [
        {
          ...evPayload.outlets[0],
          spbklu: false,
          spbklu_brand: null,
        },
      ],
    })[0];
    expect(spkluOnly.title).toBe("SPKLU 3110202");

    const spbkluOnly = normalizeEvRecords({
      ...evPayload,
      outlets: [
        {
          ...evPayload.outlets[0],
          spklu: false,
          spklu_brand: null,
        },
      ],
    })[0];
    expect(spbkluOnly.title).toBe("SPBKLU 3110202");
  });

  it("builds share URLs with the record key", () => {
    const [record] = normalizeSpbuRecords(spbuPayload);
    const url = buildLocationShareUrl(record);
    expect(url).toContain("record=");
    expect(new URL(url).searchParams.get("record")).toBe(record.shareKey);
  });

  it("dedupes records by shareKey (UT-10)", () => {
    const [record] = normalizeSpbuRecords(spbuPayload);
    expect(dedupeByShareKey([record, record, { ...record }])).toHaveLength(1);
    const duplicated = normalizeSpbuRecords({
      ...spbuPayload,
      outlets: [...spbuPayload.outlets, spbuPayload.outlets[0]],
    });
    expect(duplicated).toHaveLength(2);
  });

  it("indexes share keys for O(1) lookup (UT-10)", () => {
    const records = normalizeSpbuRecords(spbuPayload);
    const index = indexRecordsByShareKey(records);
    expect(index.get(records[1].shareKey)).toBe(records[1]);
    expect(findRecordByShareKey(records, records[1].shareKey)).toBe(records[1]);
    expect(findRecordByShareKey(records, '["spbu","missing"]')).toBeNull();
  });

  it("formats counts with the active locale (UT-10)", () => {
    expect(formatLocationCount(1234)).toBe("1.234");
    expect(formatLocationCount(1234, "id")).toBe("1.234");
    expect(formatLocationCount(1234, "en")).toBe("1,234");
    expect(formatLocationCount(1234, "en-US")).toBe("1,234");
  });

  it("computes address percentages (UT-10)", () => {
    expect(addressPercent(4, 1)).toBe(25);
    expect(addressPercent(3, 2)).toBe(67);
    expect(addressPercent(0, 0)).toBeNull();
    expect(addressPercent(4, undefined)).toBeNull();
    expect(addressPercent(4, 99)).toBe(100);
  });

  it("builds multi-stop route URLs from usable stops only (UT-10)", () => {
    const records = normalizeSpbuRecords({
      ...spbuPayload,
      outlets: [
        { id: "1", address: "Jl. Satu" },
        { id: "2", address: null },
        { id: "3", address: "Jl. Tiga" },
      ],
    });
    const url = buildMapsMultiStopRouteUrl(records);
    expect(url).toContain("google.com/maps/dir/");
    expect(decodeURIComponent(url)).toContain("destination=SPBU 3");
    expect(decodeURIComponent(url)).toContain("waypoints=SPBU 1");
    expect(buildMapsMultiStopRouteUrl(records.slice(0, 1))).toBe("");
    expect(buildMapsMultiStopRouteUrl([])).toBe("");
  });

  it("builds a prefilled errata mailto (CMPX-31)", () => {
    const [record] = normalizeSpbuRecords(spbuPayload);
    const mailto = buildErrataMailto(record);
    expect(mailto.startsWith("mailto:?subject=")).toBe(true);
    expect(decodeURIComponent(mailto)).toContain("14231450");
    expect(decodeURIComponent(mailto)).toContain("Jl. T. Nyak Arief");
  });
});

describe("location filtering and sorting", () => {
  const records: LocationRecord[] = [
    {
      ...normalizeSpbuRecords(spbuPayload)[0],
      title: "SPBU B",
      address: null,
      city: "Banda Aceh",
    },
    {
      ...normalizeSpbuRecords(spbuPayload)[0],
      title: "SPBU A",
      address: "Jl. Sudirman",
      city: "Jakarta",
    },
  ];

  it("filters by usable address", () => {
    expect(filterLocationRecords(records, "", "with")).toHaveLength(1);
    expect(filterLocationRecords(records, "", "without")).toHaveLength(1);
    expect(filterLocationRecords(records, "sudirman", "all")).toHaveLength(1);
  });

  it("matches tokens with AND semantics and aliases (UT-18)", () => {
    const jogjaRecords: LocationRecord[] = [
      {
        ...normalizeSpbuRecords(spbuPayload)[0],
        title: "SPBU 1",
        city: "Yogyakarta",
        province: "DI Yogyakarta",
        address: "Jl. Malioboro",
      },
    ];
    expect(
      filterLocationRecords(jogjaRecords, "jogja malioboro", "all")
    ).toHaveLength(1);
    expect(
      filterLocationRecords(jogjaRecords, "jogja sudirman", "all")
    ).toHaveLength(0);
    expect(filterLocationRecords(jogjaRecords, "   ", "all")).toHaveLength(1);
  });

  it("sorts empty addresses last", () => {
    expect(sortLocationRecords(records, "address")[0].title).toBe("SPBU A");
    expect(sortLocationRecords(records, "name")[0].title).toBe("SPBU A");
  });

  it("builds family index rows with their city counts", () => {
    const items = buildLocationIndexItems({
      family: "spbu",
      total: 2,
      province_count: 1,
      provinces: {
        aceh: {
          name: "Aceh",
          province_slug: "aceh",
          count: 2,
          cities: {
            "banda-aceh-kota": { name: "Banda Aceh (Kota)", count: 2 },
          },
        },
      },
    });
    expect(items).toEqual([
      {
        family: "spbu",
        slug: "aceh",
        name: "Aceh",
        count: 2,
        cityCount: 1,
      },
    ]);
  });
});
