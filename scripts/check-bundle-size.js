import { readdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join, relative } from "node:path";

/**
 * Performance budgets (TST-11, S28): per-chunk gzip sizes, total JS/CSS
 * payload, and per-family JSON bytes, each gated against a committed
 * baseline (scripts/bundle-baseline.json) with a 10% tolerance. A route
 * chunk growing more than 10% over baseline fails the build; deliberate
 * growth is adopted by running `npm run budget:update` and reviewing the
 * baseline diff like a lockfile change.
 *
 * Vite content hashes change every build, so assets are keyed by logical
 * name (file name without the `-<hash>` segment).
 */

const ROOT = join(import.meta.dirname, "..");
const DIST = join(ROOT, "dist");
const ASSETS_DIR = join(DIST, "assets");
const BASELINE_PATH = join(import.meta.dirname, "bundle-baseline.json");

const MAX_SINGLE_JS_GZIP_KB = 200;
const MAX_SINGLE_CSS_GZIP_KB = 75;
const TOLERANCE = 1.1;
const NEW_CHUNK_MAX_GZIP_KB = 25;

function logicalName(file) {
  return file.replace(/-[A-Za-z0-9_-]{8}(\.[^.]+)$/, "$1");
}

async function gzipKb(filePath) {
  const content = await readFile(filePath);
  return gzipSync(content).length / 1024;
}

async function measureAssets() {
  const files = await readdir(ASSETS_DIR);
  const assets = {};
  for (const file of files) {
    if (!file.endsWith(".js") && !file.endsWith(".css")) continue;
    const key = logicalName(file);
    assets[key] = {
      gzipKb: Number((await gzipKb(join(ASSETS_DIR, file))).toFixed(2)),
      kind: file.endsWith(".css") ? "css" : "js",
    };
  }
  return assets;
}

async function measureJsonFamily(dir) {
  const absolute = join(DIST, dir);
  if (!existsSync(absolute)) return null;
  let totalBytes = 0;
  let fileCount = 0;
  async function walk(current) {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (entry.name.endsWith(".json")) {
        const content = await readFile(path);
        totalBytes += content.length;
        fileCount += 1;
      }
    }
  }
  await walk(absolute);
  return { fileCount, totalBytes };
}

async function measure() {
  if (!existsSync(ASSETS_DIR)) {
    console.error("dist/assets directory not found. Did the build succeed?");
    process.exit(1);
  }
  const assets = await measureAssets();
  const jsonFamilies = {};
  for (const dir of ["v1", "lokasi"]) {
    const measured = await measureJsonFamily(dir);
    if (measured) jsonFamilies[dir] = measured;
  }
  return { tolerance: TOLERANCE, assets, jsonFamilies };
}

async function updateBaseline() {
  const measured = await measure();
  const sorted = {
    tolerance: measured.tolerance,
    assets: Object.fromEntries(
      Object.entries(measured.assets).sort(([a], [b]) => a.localeCompare(b))
    ),
    jsonFamilies: measured.jsonFamilies,
  };
  await writeFile(BASELINE_PATH, JSON.stringify(sorted, null, 2) + "\n");
  console.log(
    `Wrote ${relative(ROOT, BASELINE_PATH)} with ${Object.keys(measured.assets).length} assets.`
  );
  console.log("Review the diff before committing: it is the budget change.");
}

async function check() {
  if (!existsSync(BASELINE_PATH)) {
    console.error(
      "scripts/bundle-baseline.json missing. Run `npm run budget:update` after a build."
    );
    process.exit(1);
  }
  const baseline = JSON.parse(await readFile(BASELINE_PATH, "utf8"));
  const tolerance = baseline.tolerance ?? TOLERANCE;
  const measured = await measure();

  let failures = 0;
  const fail = (message) => {
    failures += 1;
    console.error(`FAIL  ${message}`);
  };

  // Absolute caps (unchanged from the original per-file gate).
  for (const [name, asset] of Object.entries(measured.assets)) {
    const cap =
      asset.kind === "css" ? MAX_SINGLE_CSS_GZIP_KB : MAX_SINGLE_JS_GZIP_KB;
    if (asset.gzipKb > cap) {
      fail(
        `${name}: ${asset.gzipKb} KB gzipped exceeds absolute cap ${cap} KB`
      );
    }
  }

  // Per-chunk regression against baseline.
  for (const [name, base] of Object.entries(baseline.assets)) {
    const now = measured.assets[name];
    if (!now) {
      fail(`${name}: baseline chunk missing from build (renamed or removed)`);
      continue;
    }
    if (now.gzipKb > base.gzipKb * tolerance) {
      fail(
        `${name}: ${now.gzipKb} KB gzipped is over +10% budget (baseline ${base.gzipKb} KB)`
      );
    }
  }

  // New chunks must be small until explicitly baselined.
  for (const [name, asset] of Object.entries(measured.assets)) {
    if (!(name in baseline.assets) && asset.gzipKb > NEW_CHUNK_MAX_GZIP_KB) {
      fail(
        `${name}: new chunk at ${asset.gzipKb} KB gzipped exceeds ${NEW_CHUNK_MAX_GZIP_KB} KB unbaselined limit; run budget:update if intended`
      );
    }
  }

  // Totals.
  const total = (assets, kind) =>
    Object.values(assets)
      .filter((a) => a.kind === kind)
      .reduce((sum, a) => sum + a.gzipKb, 0);
  for (const kind of ["js", "css"]) {
    const baseTotal = total(baseline.assets, kind);
    const nowTotal = total(measured.assets, kind);
    console.log(
      `Total ${kind.toUpperCase()} payload: ${nowTotal.toFixed(2)} KB gzipped (baseline ${baseTotal.toFixed(2)} KB)`
    );
    if (baseTotal > 0 && nowTotal > baseTotal * tolerance) {
      fail(
        `total ${kind} payload ${nowTotal.toFixed(2)} KB exceeds +10% budget (${baseTotal.toFixed(2)} KB)`
      );
    }
  }

  // Per-family JSON bytes.
  for (const [dir, base] of Object.entries(baseline.jsonFamilies)) {
    const now = measured.jsonFamilies[dir];
    if (!now) {
      fail(`${dir}/: family missing from dist`);
      continue;
    }
    console.log(
      `${dir}/ JSON: ${now.fileCount} files, ${(now.totalBytes / 1024).toFixed(1)} KB (baseline ${base.fileCount} files, ${(base.totalBytes / 1024).toFixed(1)} KB)`
    );
    if (now.totalBytes > base.totalBytes * tolerance) {
      fail(
        `${dir}/ JSON grew to ${now.totalBytes} bytes, over +10% budget (${base.totalBytes})`
      );
    }
  }

  if (failures > 0) {
    console.error(
      `\nBundle budget check failed with ${failures} violation(s). If the growth is intentional, run \`npm run budget:update\` and review the baseline diff.`
    );
    process.exit(1);
  }
  console.log("\nAll assets are within the size budget.");
}

if (process.argv.includes("--update-baseline")) {
  await updateBaseline();
} else {
  await check();
}
