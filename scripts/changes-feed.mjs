/**
 * Generates the public price-change feed (NEW-10): `v1/changes.json` and
 * `v1/changes.xml` (RSS 2.0), derived from `v1/history/feed.json` so the
 * feed, the `/perubahan` page, and the watchlist inbox all describe the
 * same events.
 *
 * Run directly (`node scripts/changes-feed.mjs`) to refresh the committed
 * copies under `v1/`; the Vite build also regenerates both files into
 * `dist/v1/` from the current feed at build time.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const BASE_URL = "https://portfolio.whub.my.id/bensin-api/";
const FEED_TITLE = "Pertamindex: perubahan harga BBM";
const FEED_DESCRIPTION =
  "Perubahan harga BBM per provinsi dari data Pertamina yang diterbitkan Pertamindex.";

function escapeXml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function formatRupiah(value) {
  return `Rp ${Number(value).toLocaleString("id-ID")}`;
}

function signedRupiah(value) {
  if (value > 0) return `+${formatRupiah(value)}`;
  if (value < 0) return `-${formatRupiah(Math.abs(value))}`;
  return formatRupiah(0);
}

function pubDateFor(dateText) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateText));
  if (!match) return new Date(0).toUTCString();
  return new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  ).toUTCString();
}

/**
 * @param {Array<object>} events PriceChangeEvent rows from the history feed.
 * @param {{ syncedAt?: string, baseUrl?: string, limit?: number }} [options]
 * @returns {{ json: object, xml: string, items: Array<object> }}
 */
export function buildChangesFeed(events, options = {}) {
  const baseUrl = options.baseUrl ?? BASE_URL;
  const limit = options.limit ?? 50;
  const syncedAt = options.syncedAt ?? new Date(0).toISOString();
  const source = Array.isArray(events) ? events : [];

  const items = source.slice(0, limit).map((event) => {
    const provincePath = `${baseUrl}provinsi/${event.province_slug}/`;
    const delta = signedRupiah(event.change_absolute);
    return {
      id: `${event.date}|${event.province_slug}|${event.product}|${event.new_price}`,
      date: event.date,
      province: event.province,
      province_slug: event.province_slug,
      product: event.product,
      old_price: event.old_price,
      new_price: event.new_price,
      change_absolute: event.change_absolute,
      change_percent: event.change_percent,
      title: `${event.product} ${event.province}: ${formatRupiah(event.old_price)} menjadi ${formatRupiah(event.new_price)} (${delta})`,
      description: `${event.product} di ${event.province} berubah dari ${formatRupiah(event.old_price)} menjadi ${formatRupiah(event.new_price)} (${delta}) pada ${event.date}.`,
      url: provincePath,
      pubDate: pubDateFor(event.date),
    };
  });

  const json = {
    version: "1",
    title: FEED_TITLE,
    description: FEED_DESCRIPTION,
    synced_at: syncedAt,
    feed_url: `${baseUrl}v1/changes.xml`,
    json_url: `${baseUrl}v1/changes.json`,
    source_url: `${baseUrl}v1/history/feed.json`,
    count: items.length,
    items,
  };

  const xmlItems = items
    .map(
      (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.url)}</link>
      <guid isPermaLink="false">${escapeXml(item.id)}</guid>
      <pubDate>${escapeXml(item.pubDate)}</pubDate>
      <description>${escapeXml(item.description)}</description>
    </item>`
    )
    .join("\n");

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    "  <channel>",
    `    <title>${escapeXml(FEED_TITLE)}</title>`,
    `    <link>${escapeXml(baseUrl)}</link>`,
    `    <description>${escapeXml(FEED_DESCRIPTION)}</description>`,
    `    <lastBuildDate>${escapeXml(pubDateFor(syncedAt))}</lastBuildDate>`,
    xmlItems,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");

  return { json, xml, items };
}

function main() {
  const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const feed = JSON.parse(
    readFileSync(resolve(rootDir, "v1/history/feed.json"), "utf8")
  );
  const { json, xml } = buildChangesFeed(feed.events ?? [], {
    syncedAt: feed.synced_at ?? new Date(0).toISOString(),
  });
  writeFileSync(
    resolve(rootDir, "v1/changes.json"),
    `${JSON.stringify(json, null, 2)}\n`
  );
  writeFileSync(resolve(rootDir, "v1/changes.xml"), xml);
  console.log(`Wrote v1/changes.json and v1/changes.xml (${json.count} items)`);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main();
}
