import { createHash } from "node:crypto";
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const root = process.argv[2] ?? "dist";
const requiredFiles = [
  "index.html",
  "404.html",
  "favicon.svg",
  "apple-touch-icon.png",
  "manifest.webmanifest",
  "og-image.png",
  "robots.txt",
  "sitemap.xml",
  "fonts/OFL.txt",
  "v1/index.json",
  "v1/nasional.json",
  "v1/history/index.json",
  "v1/history/feed.json",
];
for (const file of requiredFiles) {
  await stat(join(root, file));
}

const indexHtml = await readFile(join(root, "index.html"));
const notFoundHtml = await readFile(join(root, "404.html"));
if (!indexHtml.equals(notFoundHtml)) {
  throw new Error("Pages artifact 404.html must match index.html");
}

const indexHtmlText = indexHtml.toString("utf8");
if (!indexHtmlText.includes('http-equiv="Content-Security-Policy"')) {
  throw new Error("Pages artifact index.html is missing the CSP meta tag");
}
for (const directive of [
  "default-src 'self'",
  "object-src 'none'",
  "connect-src 'self'",
]) {
  if (!indexHtmlText.includes(directive)) {
    throw new Error(`Pages artifact CSP is missing: ${directive}`);
  }
}
// Every inline script's CSP sha256 must match the hash a browser
// computes: browsers normalize CRLF/CR to LF (HTML input-stream rules)
// before hashing, so a build produced from a CRLF checkout must hash
// the normalized text or the inline boot script is blocked everywhere.
{
  const cspHashes = new Set(
    [...indexHtmlText.matchAll(/'sha256-([A-Za-z0-9+/=]+)'/g)].map(
      (match) => match[1]
    )
  );
  const inlineScripts = [...indexHtmlText.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
    (match) => match[1]
  );
  if (inlineScripts.length === 0) {
    throw new Error("Pages artifact index.html has no inline script to hash");
  }
  for (const script of inlineScripts) {
    const normalized = script.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const digest = createHash("sha256").update(normalized).digest("base64");
    if (!cspHashes.has(digest)) {
      throw new Error(
        `Pages artifact CSP sha256 mismatch for an inline script (expected ${digest} in CSP)`
      );
    }
  }
}

const webManifest = JSON.parse(
  await readFile(join(root, "manifest.webmanifest"), "utf8")
);
for (const icon of webManifest.icons ?? []) {
  const iconPath = icon.src.replace(/^\/+/, "").replaceAll("/", sep);
  await stat(join(root, iconPath));
}
for (const asset of ["og-image.png", "apple-touch-icon.png"]) {
  if (!indexHtml.includes(asset)) {
    throw new Error(`Pages artifact index.html does not reference ${asset}`);
  }
}

const sitemap = await readFile(join(root, "sitemap.xml"), "utf8");
const sitemapUrls = (sitemap.match(/<url>/g) || []).length;
if (sitemapUrls < 100) {
  throw new Error("Pages artifact sitemap is missing generated route URLs");
}
for (const route of [
  "harga",
  "provinsi/aceh",
  "lokasi/spbu/aceh",
  "lokasi/spbu/aceh/aceh-besar-kabupaten",
  "lokasi/bright/surabaya",
]) {
  await stat(join(root, route, "index.html"));
}

const index = JSON.parse(await readFile(join(root, "v1/index.json"), "utf8"));
if (index.provinsi_count !== Object.keys(index.provinsi).length) {
  throw new Error("Pages artifact index province count is inconsistent");
}
for (const entry of Object.values(index.provinsi)) {
  const path = entry.path.replace(/^\//, "");
  const file = join(root, path.replaceAll("/", sep));
  const contents = await readFile(file);
  const canonicalSize = Buffer.byteLength(
    contents.toString("utf8").replaceAll("\r\n", "\n")
  );
  if (canonicalSize !== entry.file_size_bytes) {
    throw new Error(`Pages artifact file size mismatch: ${path}`);
  }
  JSON.parse(contents);
}

const historyIndex = JSON.parse(
  await readFile(join(root, "v1/history/index.json"), "utf8")
);
if (historyIndex.count !== historyIndex.provinsi.length) {
  throw new Error("Pages artifact history count is inconsistent");
}
const historyFeed = JSON.parse(
  await readFile(join(root, "v1/history/feed.json"), "utf8")
);
if (historyFeed.count !== historyFeed.events.length) {
  throw new Error("Pages artifact history feed count is inconsistent");
}
const historyFiles = new Set(
  (await readdir(join(root, "v1/history/provinsi")))
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.slice(0, -".json".length))
);
const indexedHistory = new Set(
  historyIndex.provinsi.map((entry) => entry.slug)
);
if (
  historyFiles.size !== indexedHistory.size ||
  [...historyFiles].some((slug) => !indexedHistory.has(slug))
) {
  throw new Error("Pages artifact history files do not match the index");
}
for (const entry of historyIndex.provinsi) {
  if (entry.path !== `/v1/history/provinsi/${entry.slug}.json`) {
    throw new Error(`Pages artifact invalid history path: ${entry.slug}`);
  }
  const history = JSON.parse(
    await readFile(
      join(root, "v1/history/provinsi", `${entry.slug}.json`),
      "utf8"
    )
  );
  const pointCount = Object.values(history.products ?? {}).reduce(
    (sum, points) => sum + points.length,
    0
  );
  if (
    history.province_slug !== entry.slug ||
    pointCount !== entry.point_count
  ) {
    throw new Error(`Pages artifact history mismatch: ${entry.slug}`);
  }
}

const locationRoot = join(root, "lokasi");
const locationIndexFiles = {
  spbu: "spbu-index.json",
  lpg: "lpg-index.json",
  ev: "ev-index.json",
  bright: "bright-index.json",
};
for (const file of [
  "catalog.json",
  "ringkasan.json",
  ...Object.values(locationIndexFiles),
]) {
  await stat(join(locationRoot, file));
}

const locationCatalog = JSON.parse(
  await readFile(join(locationRoot, "catalog.json"), "utf8")
);
const locationSummary = JSON.parse(
  await readFile(join(locationRoot, "ringkasan.json"), "utf8")
);
const familyTotals = Object.fromEntries(
  locationCatalog.families.map((family) => [family.id, family.total])
);
for (const family of Object.keys(locationIndexFiles)) {
  if (familyTotals[family] !== locationSummary.totals[family]) {
    throw new Error(`Location total mismatch for ${family}`);
  }
}
const locationTotal = Object.values(familyTotals).reduce(
  (sum, count) => sum + count,
  0
);
if (locationTotal !== locationSummary.totals.outlets) {
  throw new Error("Location summary outlet total is inconsistent");
}

const locationIndexes = {};
for (const [family, file] of Object.entries(locationIndexFiles)) {
  const index = JSON.parse(await readFile(join(locationRoot, file), "utf8"));
  if (index.family !== family || index.total !== familyTotals[family]) {
    throw new Error(`Location index header mismatch for ${family}`);
  }
  locationIndexes[family] = index;
}
if (
  locationIndexes.spbu.province_count !==
  Object.keys(locationIndexes.spbu.provinces).length
) {
  throw new Error("Location SPBU province count is inconsistent");
}
if (
  locationIndexes.lpg.province_count !==
  Object.keys(locationIndexes.lpg.provinces).length
) {
  throw new Error("Location LPG province count is inconsistent");
}
if (
  locationIndexes.ev.province_count !==
  Object.keys(locationIndexes.ev.provinces).length
) {
  throw new Error("Location EV province count is inconsistent");
}
if (
  locationIndexes.bright.city_count !==
  Object.keys(locationIndexes.bright.cities).length
) {
  throw new Error("Location Bright city count is inconsistent");
}

const sumCounts = (entries) =>
  Object.values(entries).reduce((sum, entry) => sum + entry.count, 0);
if (sumCounts(locationIndexes.spbu.provinces) !== locationIndexes.spbu.total) {
  throw new Error("Location SPBU province totals do not add up");
}
if (sumCounts(locationIndexes.lpg.provinces) !== locationIndexes.lpg.total) {
  throw new Error("Location LPG province totals do not add up");
}
if (sumCounts(locationIndexes.ev.provinces) !== locationIndexes.ev.total) {
  throw new Error("Location EV province totals do not add up");
}
if (sumCounts(locationIndexes.bright.cities) !== locationIndexes.bright.total) {
  throw new Error("Location Bright city totals do not add up");
}

for (const [slug, province] of Object.entries(locationIndexes.spbu.provinces)) {
  if (province.province_slug !== slug) {
    throw new Error(`Location SPBU province slug mismatch: ${slug}`);
  }
  let cityTotal = 0;
  for (const [citySlug, city] of Object.entries(province.cities)) {
    const payload = JSON.parse(
      await readFile(
        join(locationRoot, "spbu", slug, `${citySlug}.json`),
        "utf8"
      )
    );
    if (
      payload.family !== "spbu" ||
      payload.province_slug !== slug ||
      payload.city_slug !== citySlug ||
      payload.count !== city.count ||
      payload.outlets.length !== city.count
    ) {
      throw new Error(`Location SPBU payload mismatch: ${slug}/${citySlug}`);
    }
    cityTotal += city.count;
  }
  if (cityTotal !== province.count) {
    throw new Error(`Location SPBU city totals do not add up: ${slug}`);
  }
}

for (const [slug, province] of Object.entries(locationIndexes.lpg.provinces)) {
  const payload = JSON.parse(
    await readFile(join(locationRoot, "lpg", `${slug}.json`), "utf8")
  );
  if (
    payload.family !== "lpg" ||
    payload.province_slug !== slug ||
    payload.count !== province.count ||
    payload.locations.length !== province.count ||
    payload.agent_count !== province.agent_count ||
    payload.outlet_count !== province.outlet_count
  ) {
    throw new Error(`Location LPG payload mismatch: ${slug}`);
  }
}

for (const [slug, province] of Object.entries(locationIndexes.ev.provinces)) {
  const payload = JSON.parse(
    await readFile(join(locationRoot, "ev", `${slug}.json`), "utf8")
  );
  if (
    payload.family !== "ev" ||
    payload.province_slug !== slug ||
    payload.count !== province.count ||
    payload.outlets.length !== province.count ||
    payload.spklu_count !== province.spklu_count ||
    payload.spbklu_count !== province.spbklu_count
  ) {
    throw new Error(`Location EV payload mismatch: ${slug}`);
  }
}

for (const [slug, city] of Object.entries(locationIndexes.bright.cities)) {
  const payload = JSON.parse(
    await readFile(join(locationRoot, "bright", `${slug}.json`), "utf8")
  );
  if (
    payload.family !== "bright" ||
    payload.city_slug !== slug ||
    payload.count !== city.count ||
    payload.outlets.length !== city.count ||
    payload.stores !== city.stores ||
    payload.cafes !== city.cafes
  ) {
    throw new Error(`Location Bright payload mismatch: ${slug}`);
  }
}

const files = [];
async function collect(directory) {
  for (const name of await readdir(directory)) {
    const file = join(directory, name);
    if (
      relative(root, file).replaceAll(sep, "/") === "artifact-manifest.sha256"
    ) {
      continue;
    }
    if ((await stat(file)).isDirectory()) await collect(file);
    else files.push(file);
  }
}
await collect(root);
files.sort();
const manifest = [];
for (const file of files) {
  const digest = createHash("sha256")
    .update(await readFile(file))
    .digest("hex");
  manifest.push(`${digest}  ${relative(root, file).replaceAll(sep, "/")}`);
}
await writeFile(
  join(root, "artifact-manifest.sha256"),
  `${manifest.join("\n")}\n`
);
console.log(`Validated ${files.length} Pages artifact files`);
