import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import {
  SCHEMAS,
  buildOpenApi,
  toPublishedSchema,
} from "../../../scripts/generate-api-schema";

/**
 * Contract gates for the published API surface (TY-09/NEW-11):
 * 1. `v1/schema/*.json` on disk matches a fresh generation from the Zod
 *    schemas (drift fails here, in the normal CI test job).
 * 2. `v1/openapi.json` matches the generator and every `$ref` resolves to a
 *    real schema file.
 * 3. Committed payloads validate against their published JSON Schemas
 *    (formats enforced, so `date-time`/`date` actually check).
 */

const root = process.cwd();
const readJson = (path: string) =>
  JSON.parse(readFileSync(join(root, path), "utf8")) as Record<string, unknown>;

const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);

function firstFile(dir: string): string {
  const entry = readdirSync(join(root, dir), { withFileTypes: true }).find(
    (candidate) => candidate.isFile() && candidate.name.endsWith(".json")
  );
  if (!entry) throw new Error(`no JSON payload found under ${dir}`);
  return `${dir}/${entry.name}`;
}

const PAYLOAD_CASES: [string, string][] = [
  ["IndexResponse", "v1/index.json"],
  ["NationalResponse", "v1/nasional.json"],
  ["ProvinceResponse", firstFile("v1/provinsi")],
  ["HistoryIndexResponse", "v1/history/index.json"],
  ["HistoryFeedResponse", "v1/history/feed.json"],
  ["ChangesFeedResponse", "v1/changes.json"],
  ["HistoryResponse", firstFile("v1/history/provinsi")],
  ["LocationCatalogResponse", "public/lokasi/catalog.json"],
  ["LocationSummaryResponse", "public/lokasi/ringkasan.json"],
  ["SpbuIndexResponse", "public/lokasi/spbu-index.json"],
  ["LpgIndexResponse", "public/lokasi/lpg-index.json"],
  ["EvIndexResponse", "public/lokasi/ev-index.json"],
  ["BrightIndexResponse", "public/lokasi/bright-index.json"],
  ["SpbuCityResponse", firstFile("public/lokasi/spbu/aceh")],
  ["LpgProvinceResponse", firstFile("public/lokasi/lpg")],
  ["EvProvinceResponse", firstFile("public/lokasi/ev")],
  ["BrightCityResponse", firstFile("public/lokasi/bright")],
];

describe("published JSON Schemas (TY-09)", () => {
  it("match a fresh generation from the Zod schemas", () => {
    for (const [name, schema] of Object.entries(SCHEMAS)) {
      const onDisk = readJson(join("v1", "schema", `${name}.json`));
      expect(onDisk, `${name} is stale; run npm run schema:generate`).toEqual(
        toPublishedSchema(name, schema)
      );
    }
  });

  it("validate the committed payloads", () => {
    for (const [name, file] of PAYLOAD_CASES) {
      const validate = ajv.compile(
        readJson(join("v1", "schema", `${name}.json`))
      );
      const payload = readJson(file);
      expect(
        validate(payload),
        `${file} must satisfy ${name}: ${JSON.stringify(validate.errors)}`
      ).toBe(true);
    }
  });

  it("keeps the Product availability rule in JSON Schema form", () => {
    const product = readJson(join("v1", "schema", "Product.json"));
    expect(product.allOf).toBeDefined();
  });
});

describe("OpenAPI document (NEW-11)", () => {
  it("matches the generator and resolves every $ref", () => {
    const pkg = readJson("package.json") as { homepage?: string };
    const server = (pkg.homepage ?? "/").replace(/\/+$/, "");
    const document = readJson(join("v1", "openapi.json"));
    expect(document).toEqual(buildOpenApi(server));
    expect(document.openapi).toBe("3.1.0");

    const paths = document.paths as Record<string, Record<string, unknown>>;
    const refs: string[] = [];
    const collect = (value: unknown): void => {
      if (Array.isArray(value)) {
        value.forEach(collect);
      } else if (value !== null && typeof value === "object") {
        for (const [key, nested] of Object.entries(value)) {
          if (key === "$ref" && typeof nested === "string") refs.push(nested);
          else collect(nested);
        }
      }
    };
    collect(paths);

    expect(refs.length).toBe(Object.keys(paths).length);
    for (const ref of refs) {
      expect(ref.startsWith("./schema/")).toBe(true);
      const target = readJson(join("v1", ref));
      expect(target.title).toBe(
        ref.replace("./schema/", "").replace(".json", "")
      );
    }
  });
});
