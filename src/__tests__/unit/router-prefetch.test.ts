import { describe, it, expect } from "vitest";
import { resolvePrefetchKey } from "@/app/router";

describe("resolvePrefetchKey (R-05)", () => {
  it("maps top-level routes to their page loaders", () => {
    expect(resolvePrefetchKey("/")).toBe("overview");
    expect(resolvePrefetchKey("/bahan-bakar")).toBe("fuelsOverview");
    expect(resolvePrefetchKey("/harga")).toBe("priceMatrix");
    expect(resolvePrefetchKey("/provinsi")).toBe("provinceList");
    expect(resolvePrefetchKey("/nasional")).toBe("national");
    expect(resolvePrefetchKey("/perubahan")).toBe("priceChanges");
    expect(resolvePrefetchKey("/lokasi")).toBe("locationOverview");
  });

  it("maps province detail (list -> detail is the high-value pair)", () => {
    expect(resolvePrefetchKey("/provinsi/dki-jakarta")).toBe("provinceDetail");
  });

  it("maps location sub-routes", () => {
    expect(resolvePrefetchKey("/lokasi/spbu")).toBe("locationFamily");
    expect(resolvePrefetchKey("/lokasi/spbu/aceh")).toBe(
      "locationSpbuProvince"
    );
    expect(resolvePrefetchKey("/lokasi/spbu/aceh/aceh-besar-kabupaten")).toBe(
      "locationRecords"
    );
    expect(resolvePrefetchKey("/lokasi/lpg/aceh")).toBe("locationRecords");
  });

  it("ignores trailing slashes and unknown paths", () => {
    expect(resolvePrefetchKey("/harga/")).toBe("priceMatrix");
    expect(resolvePrefetchKey("/tidak-ada")).toBeNull();
    expect(resolvePrefetchKey("/api/docs")).toBeNull();
  });
});
