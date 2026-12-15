import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  indexResponseSchema,
  nationalResponseSchema,
  productSchema,
  provinceResponseSchema,
} from "@/types/fuels/schemas";

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(resolve(process.cwd(), path), "utf8"));
}

describe("generated payload schema parity", () => {
  it("keeps every documented national freshness key", () => {
    const payload = readJson("v1/nasional.json") as Record<string, unknown>;
    const parsed = nationalResponseSchema.parse(payload);

    expect(parsed.generated_at).toEqual(payload.generated_at);
    expect(parsed.source_status).toEqual(payload.source_status);
    expect(parsed.source_snapshot_at).toEqual(payload.source_snapshot_at);
    expect(parsed.source_fetched_at).toEqual(payload.source_fetched_at);
    expect(parsed.source_hash).toEqual(payload.source_hash);
  });

  it("keeps product-level pertamina_updated_at when the payload has it", () => {
    const payload = readJson("v1/nasional.json") as {
      provinces: Array<{
        products: Array<{ pertamina_updated_at?: string }>;
      }>;
    };
    const dated = payload.provinces
      .flatMap((province) => province.products)
      .find((product) => product.pertamina_updated_at);
    if (!dated) throw new Error("expected at least one dated product");

    const parsed = productSchema.parse(dated);
    expect(parsed.pertamina_updated_at).toBe(dated.pertamina_updated_at);
  });

  it("parses the committed index and province payloads without dropping keys", () => {
    const indexPayload = readJson("v1/index.json") as {
      provinsi: Record<string, { slug: string }>;
    };
    const index = indexResponseSchema.parse(indexPayload);
    expect(index.generated_at).toBe(
      (indexPayload as { generated_at?: string }).generated_at
    );
    expect(index.source_fetched_at).toBe(
      (indexPayload as { source_fetched_at?: string }).source_fetched_at
    );

    const firstSlug = Object.keys(indexPayload.provinsi)[0];
    const provincePayload = readJson(`v1/provinsi/${firstSlug}.json`);
    const province = provinceResponseSchema.parse(provincePayload);
    expect(province.province_slug).toBe(firstSlug);
  });
});
