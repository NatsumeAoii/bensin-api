import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * Dist-side API contract (TST-05 second half, S61): after `vite build`,
 * the published tree must match the OpenAPI document path-for-path,
 * every sitemap URL must have a route shell (and vice versa), and every
 * JSON payload gets a SHA-256 entry in dist/api-checksums.json. When a
 * manifest from a previous run exists it is verified first, so payload
 * drift between builds is caught instead of silently re-baselined.
 */

const ROOT = join(import.meta.dirname, "..");
const DIST = join(ROOT, "dist");

const failures = [];
const fail = (message) => failures.push(message);

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function distPathFor(openApiPath) {
  return openApiPath.startsWith("/lokasi/")
    ? join(DIST, "lokasi", openApiPath.slice("/lokasi/".length))
    : join(DIST, openApiPath.slice(1));
}

function checkOpenApiPaths() {
  const openapiPath = join(ROOT, "v1", "openapi.json");
  if (!existsSync(openapiPath)) {
    fail("v1/openapi.json missing from the source tree");
    return;
  }
  const openapi = readJson(openapiPath);
  const paths = Object.keys(openapi.paths ?? {});
  if (paths.length === 0) fail("v1/openapi.json declares no paths");

  for (const path of paths.filter((p) => !p.includes("{"))) {
    if (!existsSync(distPathFor(path))) {
      fail(`OpenAPI path ${path} missing from dist`);
    }
  }

  // Templated price paths: one payload per index entry.
  const distIndex = join(DIST, "v1", "index.json");
  if (existsSync(distIndex)) {
    const { provinsi } = readJson(distIndex);
    for (const slug of Object.keys(provinsi ?? {})) {
      if (paths.includes("/v1/provinsi/{slug}.json")) {
        const file = join(DIST, "v1", "provinsi", `${slug}.json`);
        if (!existsSync(file)) fail(`dist missing v1/provinsi/${slug}.json`);
      }
    }
  }

  const distHistoryIndex = join(DIST, "v1", "history", "index.json");
  if (existsSync(distHistoryIndex)) {
    const { provinsi } = readJson(distHistoryIndex);
    for (const entry of provinsi ?? []) {
      const file = join(DIST, entry.path.replace(/^\//, ""));
      if (!existsSync(file)) fail(`dist missing ${entry.path}`);
    }
  }

  // Templated location paths.
  const spbuIndex = join(DIST, "lokasi", "spbu-index.json");
  if (existsSync(spbuIndex)) {
    const { provinces } = readJson(spbuIndex);
    for (const [province, entry] of Object.entries(provinces ?? {})) {
      for (const city of Object.keys(entry.cities ?? {})) {
        const file = join(DIST, "lokasi", "spbu", province, `${city}.json`);
        if (!existsSync(file)) {
          fail(`dist missing lokasi/spbu/${province}/${city}.json`);
        }
      }
    }
  }
  for (const family of ["lpg", "ev"]) {
    const familyIndex = join(DIST, "lokasi", `${family}-index.json`);
    if (!existsSync(familyIndex)) continue;
    const { provinces } = readJson(familyIndex);
    for (const slug of Object.keys(provinces ?? {})) {
      const file = join(DIST, "lokasi", family, `${slug}.json`);
      if (!existsSync(file)) fail(`dist missing lokasi/${family}/${slug}.json`);
    }
  }
  const brightIndex = join(DIST, "lokasi", "bright-index.json");
  if (existsSync(brightIndex)) {
    const { cities } = readJson(brightIndex);
    for (const slug of Object.keys(cities ?? {})) {
      const file = join(DIST, "lokasi", "bright", `${slug}.json`);
      if (!existsSync(file)) fail(`dist missing lokasi/bright/${slug}.json`);
    }
  }
}

function checkSitemapShells() {
  const sitemapPath = join(DIST, "sitemap.xml");
  if (!existsSync(sitemapPath)) {
    fail("dist/sitemap.xml missing (did the build run?)");
    return;
  }
  const sitemap = readFileSync(sitemapPath, "utf8");
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (locs.length === 0) fail("sitemap.xml contains no <loc> entries");

  const BASE = "https://portfolio.whub.my.id/bensin-api/";
  const sitemapRoutes = new Set();
  for (const loc of locs) {
    if (!loc.startsWith(BASE)) {
      fail(`sitemap URL outside the canonical base: ${loc}`);
      continue;
    }
    const route = loc.slice(BASE.length).replace(/\/$/, "");
    sitemapRoutes.add(route);
    const shell = route
      ? join(DIST, route, "index.html")
      : join(DIST, "index.html");
    if (!existsSync(shell)) fail(`sitemap URL ${loc} has no route shell`);
  }

  // Reverse: every shell directory on disk must be in the sitemap.
  const shellRoutes = new Set([""]);
  function walk(dir, prefix) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const route = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (existsSync(join(dir, entry.name, "index.html"))) {
        shellRoutes.add(route);
      }
      walk(join(dir, entry.name), route);
    }
  }
  walk(DIST, "");
  for (const route of shellRoutes) {
    if (!sitemapRoutes.has(route)) {
      fail(`route shell /${route} is not in the sitemap`);
    }
  }
  console.log(
    `Sitemap: ${locs.length} URLs, ${shellRoutes.size} shells checked.`
  );
}

function collectJsonFiles(dir, base, out) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) collectJsonFiles(path, base, out);
    else if (entry.name.endsWith(".json")) {
      out.push(relative(base, path).split("\\").join("/"));
    }
  }
}

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function checkChecksums() {
  const manifestPath = join(DIST, "api-checksums.json");
  const files = [];
  for (const dir of ["v1", "lokasi"]) {
    const absolute = join(DIST, dir);
    if (existsSync(absolute)) collectJsonFiles(absolute, DIST, files);
  }
  files.sort();

  const current = {};
  for (const file of files) current[file] = sha256(join(DIST, file));

  if (existsSync(manifestPath)) {
    const previous = readJson(manifestPath).files ?? {};
    for (const file of files) {
      if (previous[file] !== current[file]) {
        fail(`checksum drift for ${file} since previous build`);
      }
    }
    for (const file of Object.keys(previous)) {
      if (!(file in current)) fail(`checksum manifest stale entry ${file}`);
    }
  }

  writeFileSync(
    manifestPath,
    JSON.stringify({ algorithm: "sha256", files: current }, null, 2) + "\n"
  );
  console.log(`SHA-256 manifest written for ${files.length} JSON payloads.`);
}

if (!existsSync(DIST)) {
  console.error("dist/ not found. Run the build first.");
  process.exit(1);
}

checkOpenApiPaths();
checkSitemapShells();
checkChecksums();

if (failures.length > 0) {
  console.error(`\nAPI contract check failed (${failures.length}):`);
  for (const message of failures.slice(0, 30)) console.error(`  - ${message}`);
  if (failures.length > 30) {
    console.error(`  ... and ${failures.length - 30} more`);
  }
  process.exit(1);
}
console.log(
  "Dist API contract holds: OpenAPI paths, sitemap shells, checksums."
);
