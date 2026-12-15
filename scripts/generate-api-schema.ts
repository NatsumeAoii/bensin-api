/**
 * Emits the published API contract (TY-09/NEW-11):
 * - `v1/schema/<Type>.json` — JSON Schema (draft 2020-12) per wire type,
 *   generated from the Zod schemas that the dashboard validates against.
 * - `v1/openapi.json` — OpenAPI 3.1 document referencing those files.
 *
 * Run with `npm run schema:generate`. Drift is caught by the contract test
 * in `src/__tests__/unit/api-contract.test.ts`, which regenerates in memory
 * and compares, resolves every `$ref`, and validates committed payloads.
 *
 * `z.toJSONSchema` cannot express two rules, restored here by hand:
 * - the Product availability/price cross-field rule (as `allOf`), and
 * - the supported-major version check (as a pattern on `version`).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ZodType } from "zod";
import { z } from "../src/types/zod";
import {
  changesFeedResponseSchema,
  changesFeedXmlSchema,
  historyFeedResponseSchema,
  historyIndexResponseSchema,
  historyResponseSchema,
  indexResponseSchema,
  nationalResponseSchema,
  provinceResponseSchema,
  productSchema,
} from "../src/types/fuels/schemas";
import {
  brightCityResponseSchema,
  brightIndexSchema,
  evIndexSchema,
  evProvinceResponseSchema,
  locationCatalogSchema,
  locationSummarySchema,
  lpgIndexSchema,
  lpgProvinceResponseSchema,
  spbuCityResponseSchema,
  spbuIndexSchema,
} from "../src/types/locations/location-schemas";

type JsonObject = Record<string, unknown>;

export const SCHEMAS: Record<string, ZodType> = {
  IndexResponse: indexResponseSchema,
  NationalResponse: nationalResponseSchema,
  ProvinceResponse: provinceResponseSchema,
  Product: productSchema,
  HistoryResponse: historyResponseSchema,
  HistoryIndexResponse: historyIndexResponseSchema,
  HistoryFeedResponse: historyFeedResponseSchema,
  ChangesFeedResponse: changesFeedResponseSchema,
  ChangesFeedXml: changesFeedXmlSchema,
  LocationCatalogResponse: locationCatalogSchema,
  LocationSummaryResponse: locationSummarySchema,
  SpbuIndexResponse: spbuIndexSchema,
  LpgIndexResponse: lpgIndexSchema,
  EvIndexResponse: evIndexSchema,
  BrightIndexResponse: brightIndexSchema,
  SpbuCityResponse: spbuCityResponseSchema,
  LpgProvinceResponse: lpgProvinceResponseSchema,
  EvProvinceResponse: evProvinceResponseSchema,
  BrightCityResponse: brightCityResponseSchema,
};

const VERSIONED = new Set([
  "IndexResponse",
  "NationalResponse",
  "LocationCatalogResponse",
  "HistoryFeedResponse",
]);

function withAvailabilityRule(schema: JsonObject): JsonObject {
  const availabilityRule = (availability: string, price: JsonObject) => ({
    if: {
      properties: { availability: { const: availability } },
      required: ["availability"],
    },
    then: { properties: { price_rupiah: price }, required: ["price_rupiah"] },
  });
  return {
    ...schema,
    allOf: [
      availabilityRule("available", {
        type: "integer",
        minimum: 1,
        maximum: 10_000_000,
      }),
      availabilityRule("unavailable", { type: "null" }),
    ],
  };
}

function withVersionPattern(schema: JsonObject): JsonObject {
  const properties = schema.properties as JsonObject | undefined;
  if (!properties || !("version" in properties)) return schema;
  return {
    ...schema,
    properties: {
      ...properties,
      version: { type: "string", pattern: "^v?1(\\..*)?$" },
    },
  };
}

export function toPublishedSchema(name: string, schema: ZodType): JsonObject {
  const generated = z.toJSONSchema(schema, {
    target: "draft-2020-12",
  }) as JsonObject;
  let published: JsonObject = {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    title: name,
  };
  for (const [key, value] of Object.entries(generated)) {
    if (key !== "$schema") published[key] = value;
  }
  if (name === "Product") published = withAvailabilityRule(published);
  if (VERSIONED.has(name)) published = withVersionPattern(published);
  return published;
}

interface EndpointDoc {
  path: string;
  schema: string;
  summary: string;
  parameters?: { name: string; description: string }[];
  contentType?: string;
}

const SLUG = { name: "slug", description: "Province slug, e.g. `jawa-barat`." };

const ENDPOINTS: EndpointDoc[] = [
  {
    path: "/v1/index.json",
    schema: "IndexResponse",
    summary: "Province index and freshness metadata",
  },
  {
    path: "/v1/nasional.json",
    schema: "NationalResponse",
    summary: "All provinces with current prices",
  },
  {
    path: "/v1/provinsi/{slug}.json",
    schema: "ProvinceResponse",
    summary: "One province with current prices",
    parameters: [SLUG],
  },
  {
    path: "/v1/history/index.json",
    schema: "HistoryIndexResponse",
    summary: "Index of per-province price history files",
  },
  {
    path: "/v1/history/feed.json",
    schema: "HistoryFeedResponse",
    summary: "Aggregate price-change feed, newest first",
  },
  {
    path: "/v1/changes.json",
    schema: "ChangesFeedResponse",
    summary: "Recent price changes as a JSON feed document (latest 50 events)",
  },
  {
    path: "/v1/changes.xml",
    schema: "ChangesFeedXml",
    summary: "Recent price changes as an RSS 2.0 feed document (latest 50 events)",
    contentType: "application/xml",
  },
  {
    path: "/v1/history/provinsi/{slug}.json",
    schema: "HistoryResponse",
    summary: "Change-only price history for one province",
    parameters: [SLUG],
  },
  {
    path: "/lokasi/catalog.json",
    schema: "LocationCatalogResponse",
    summary: "Location directory catalog",
  },
  {
    path: "/lokasi/ringkasan.json",
    schema: "LocationSummaryResponse",
    summary: "Location totals, validation checks, and price summary",
  },
  {
    path: "/lokasi/spbu-index.json",
    schema: "SpbuIndexResponse",
    summary: "SPBU index by province and city",
  },
  {
    path: "/lokasi/lpg-index.json",
    schema: "LpgIndexResponse",
    summary: "LPG index by province",
  },
  {
    path: "/lokasi/ev-index.json",
    schema: "EvIndexResponse",
    summary: "EV charging index by province",
  },
  {
    path: "/lokasi/bright-index.json",
    schema: "BrightIndexResponse",
    summary: "Bright Store/Cafe index by city",
  },
  {
    path: "/lokasi/spbu/{province}/{city}.json",
    schema: "SpbuCityResponse",
    summary: "SPBU outlets in one city",
    parameters: [
      { name: "province", description: "Province slug." },
      { name: "city", description: "City slug." },
    ],
  },
  {
    path: "/lokasi/lpg/{slug}.json",
    schema: "LpgProvinceResponse",
    summary: "LPG agents/outlets in one province",
    parameters: [SLUG],
  },
  {
    path: "/lokasi/ev/{slug}.json",
    schema: "EvProvinceResponse",
    summary: "EV charging outlets in one province",
    parameters: [SLUG],
  },
  {
    path: "/lokasi/bright/{slug}.json",
    schema: "BrightCityResponse",
    summary: "Bright outlets in one city",
    parameters: [{ name: "city", description: "City slug." }],
  },
];

function errorResponses() {
  const simple = (description: string) => ({
    description,
    content: {
      "application/json": {
        schema: { type: "object", additionalProperties: true },
      },
    },
  });
  return {
    "404": simple(
      "Not found (including the SPA HTML fallback written as 404)."
    ),
    "429": simple("Rate limited; honour the Retry-After header."),
    "503": simple("Temporarily unavailable; honour the Retry-After header."),
    default: simple("Unexpected error."),
  };
}

export function buildOpenApi(productionServer: string): JsonObject {
  const paths: JsonObject = {};
  for (const endpoint of ENDPOINTS) {
    paths[endpoint.path] = {
      get: {
        summary: endpoint.summary,
        parameters: (endpoint.parameters ?? []).map((parameter) => ({
          name: parameter.name,
          in: "path",
          required: true,
          description: parameter.description,
          schema: { type: "string", pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" },
        })),
        responses: {
          "200": {
            description: "OK",
            content: {
              [endpoint.contentType ?? "application/json"]: {
                schema: { $ref: `./schema/${endpoint.schema}.json` },
              },
            },
          },
          ...errorResponses(),
        },
      },
    };
  }
  return {
    openapi: "3.1.0",
    info: {
      title: "Pertamindex API",
      version: "1.0.0",
      description:
        "Static JSON API for Indonesian fuel prices (v1) and the energy-outlet location directory. Payloads are regenerated every 6 hours; versions are major-only (`v1`). Errors are HTTP status codes only — the dashboard maps codes to localized copy.",
      license: { name: "MIT", url: "https://opensource.org/license/mit" },
    },
    servers: [{ url: productionServer }, { url: "/" }],
    paths,
  };
}

function main(): void {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const schemaDir = join(root, "v1", "schema");
  mkdirSync(schemaDir, { recursive: true });

  for (const [name, schema] of Object.entries(SCHEMAS)) {
    const published = toPublishedSchema(name, schema);
    writeFileSync(
      join(schemaDir, `${name}.json`),
      `${JSON.stringify(published, null, 2)}\n`,
      "utf8"
    );
  }

  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
    homepage?: string;
  };
  const productionServer = (pkg.homepage ?? "/").replace(/\/+$/, "");
  writeFileSync(
    join(root, "v1", "openapi.json"),
    `${JSON.stringify(buildOpenApi(productionServer), null, 2)}\n`,
    "utf8"
  );
  console.log(
    `Wrote ${Object.keys(SCHEMAS).length} JSON Schemas and v1/openapi.json (${ENDPOINTS.length} endpoints).`
  );
}

const invokedDirectly = process.argv
  .at(-1)
  ?.replaceAll("\\", "/")
  .endsWith("scripts/generate-api-schema.ts");
if (invokedDirectly) {
  main();
}
