import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import Ajv2020 from "ajv/dist/2020.js";
import type { IndexResponse } from "@/types/fuels/api";

/**
 * TST-05 contract tests (source-tree side): the README endpoint table,
 * the published OpenAPI document, the JSON Schemas, and the committed
 * payload files must all agree. Removing or renaming a documented
 * endpoint, or letting a payload drift from its schema, fails here.
 * The dist-side half lives in scripts/check-api-contract.mjs.
 */

const root = process.cwd();

function readJson<T>(relativePath: string): T {
  return JSON.parse(readFileSync(resolve(root, relativePath), "utf8")) as T;
}

interface OpenApiDoc {
  openapi: string;
  paths: Record<string, unknown>;
}

const openapi = readJson<OpenApiDoc>("v1/openapi.json");
const openApiPaths = Object.keys(openapi.paths);
const readme = readFileSync(resolve(root, "README.md"), "utf8");
const readmeV1Paths = [
  ...new Set([...readme.matchAll(/`(\/v1\/[^`]+)`/g)].map((m) => m[1])),
];

const index = readJson<IndexResponse>("v1/index.json");
const provinceSlugs = Object.keys(index.provinsi);

function payloadPathFor(openApiPath: string): string {
  // /v1/... lives in v1/, /lokasi/... lives in public/lokasi/.
  return openApiPath.startsWith("/lokasi/")
    ? `public${openApiPath}`
    : openApiPath.slice(1);
}

describe("README, OpenAPI, and files agree", () => {
  it("is OpenAPI 3.1 and every $ref resolves to a schema file", () => {
    expect(openapi.openapi.startsWith("3.1")).toBe(true);
    const refs = [
      ...new Set(
        [...JSON.stringify(openapi).matchAll(/"\$ref":\s*"([^"]+)"/g)].map(
          (m) => m[1]
        )
      ),
    ];
    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) {
      expect(ref.startsWith("./schema/")).toBe(true);
      const file = resolve(root, "v1", ref);
      expect(existsSync(file), ref).toBe(true);
    }
  });

  it("README v1 endpoint table and OpenAPI v1 paths are the same set", () => {
    const openApiV1 = openApiPaths.filter((p) => p.startsWith("/v1/"));
    expect(new Set(readmeV1Paths)).toEqual(new Set(openApiV1));
  });

  it("every static OpenAPI path exists as a payload file", () => {
    const staticPaths = openApiPaths.filter((p) => !p.includes("{"));
    expect(staticPaths.length).toBeGreaterThan(0);
    for (const path of staticPaths) {
      expect(existsSync(resolve(root, payloadPathFor(path)))).toBe(true);
    }
  });

  it("every index province has a price payload and a history payload", () => {
    expect(index.provinsi_count).toBe(provinceSlugs.length);
    for (const slug of provinceSlugs) {
      expect(existsSync(resolve(root, `v1/provinsi/${slug}.json`)), slug).toBe(
        true
      );
    }

    const historyIndex = readJson<{
      provinsi: Array<{ slug: string; path: string }>;
    }>("v1/history/index.json");
    for (const entry of historyIndex.provinsi) {
      expect(
        existsSync(resolve(root, entry.path.replace(/^\//, ""))),
        entry.slug
      ).toBe(true);
    }
  });

  it("every location index entry has its record payload file", () => {
    const spbu = readJson<{
      provinces: Record<string, { cities: Record<string, unknown> }>;
    }>("public/lokasi/spbu-index.json");
    for (const [province, entry] of Object.entries(spbu.provinces)) {
      for (const city of Object.keys(entry.cities)) {
        expect(
          existsSync(
            resolve(root, `public/lokasi/spbu/${province}/${city}.json`)
          ),
          `${province}/${city}`
        ).toBe(true);
      }
    }

    for (const family of ["lpg", "ev"] as const) {
      const familyIndex = readJson<{
        provinces: Record<string, unknown>;
      }>(`public/lokasi/${family}-index.json`);
      for (const slug of Object.keys(familyIndex.provinces)) {
        expect(
          existsSync(resolve(root, `public/lokasi/${family}/${slug}.json`)),
          `${family}/${slug}`
        ).toBe(true);
      }
    }

    const bright = readJson<{ cities: Record<string, unknown> }>(
      "public/lokasi/bright-index.json"
    );
    for (const slug of Object.keys(bright.cities)) {
      expect(
        existsSync(resolve(root, `public/lokasi/bright/${slug}.json`)),
        `bright/${slug}`
      ).toBe(true);
    }
  });
});

describe("payloads validate against their published JSON Schemas", () => {
  const ajv = new Ajv2020({ strict: false });

  function validate(
    schemaName: string,
    payloadPath: string
  ): { valid: boolean; errors: string } {
    const schema = readJson<Record<string, unknown>>(
      `v1/schema/${schemaName}.json`
    );
    const validateFn = ajv.compile(schema);
    const data = readJson<unknown>(payloadPath);
    const valid = validateFn(data) === true;
    return {
      valid,
      errors: valid ? "" : JSON.stringify(validateFn.errors?.slice(0, 3)),
    };
  }

  it("compiles every published schema", () => {
    const files = readdirSync(resolve(root, "v1/schema")).filter((f) =>
      f.endsWith(".json")
    );
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const schema = readJson<Record<string, unknown>>(`v1/schema/${file}`);
      expect(() => ajv.compile(schema), file).not.toThrow();
    }
  });

  it("price payloads match their schemas", () => {
    const firstSlug = [...provinceSlugs].sort()[0];
    const pairs: Array<[string, string]> = [
      ["IndexResponse", "v1/index.json"],
      ["NationalResponse", "v1/nasional.json"],
      ["ProvinceResponse", `v1/provinsi/${firstSlug}.json`],
      ["HistoryIndexResponse", "v1/history/index.json"],
      ["HistoryFeedResponse", "v1/history/feed.json"],
      ["HistoryResponse", `v1/history/provinsi/${firstSlug}.json`],
    ];
    for (const [schema, payload] of pairs) {
      const { valid, errors } = validate(schema, payload);
      expect(valid, `${schema} vs ${payload}: ${errors}`).toBe(true);
    }
  });

  it("location payloads match their schemas", () => {
    const spbu = readJson<{
      provinces: Record<string, { cities: Record<string, unknown> }>;
    }>("public/lokasi/spbu-index.json");
    const [province] = Object.keys(spbu.provinces).sort();
    const [city] = Object.keys(spbu.provinces[province].cities).sort();

    const lpgIndex = readJson<{ provinces: Record<string, unknown> }>(
      "public/lokasi/lpg-index.json"
    );
    const [lpgSlug] = Object.keys(lpgIndex.provinces).sort();

    const evIndex = readJson<{ provinces: Record<string, unknown> }>(
      "public/lokasi/ev-index.json"
    );
    const [evSlug] = Object.keys(evIndex.provinces).sort();

    const brightIndex = readJson<{ cities: Record<string, unknown> }>(
      "public/lokasi/bright-index.json"
    );
    const [brightSlug] = Object.keys(brightIndex.cities).sort();

    const pairs: Array<[string, string]> = [
      ["LocationCatalogResponse", "public/lokasi/catalog.json"],
      ["LocationSummaryResponse", "public/lokasi/ringkasan.json"],
      ["SpbuIndexResponse", "public/lokasi/spbu-index.json"],
      ["LpgIndexResponse", "public/lokasi/lpg-index.json"],
      ["EvIndexResponse", "public/lokasi/ev-index.json"],
      ["BrightIndexResponse", "public/lokasi/bright-index.json"],
      ["SpbuCityResponse", `public/lokasi/spbu/${province}/${city}.json`],
      ["LpgProvinceResponse", `public/lokasi/lpg/${lpgSlug}.json`],
      ["EvProvinceResponse", `public/lokasi/ev/${evSlug}.json`],
      ["BrightCityResponse", `public/lokasi/bright/${brightSlug}.json`],
    ];
    for (const [schema, payload] of pairs) {
      const { valid, errors } = validate(schema, payload);
      expect(valid, `${schema} vs ${payload}: ${errors}`).toBe(true);
    }
  });
});
