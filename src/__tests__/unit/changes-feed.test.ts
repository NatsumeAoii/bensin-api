import { describe, it, expect } from "vitest";
import { buildChangesFeed } from "../../../scripts/changes-feed.mjs";
import { watchEventKey } from "@/features/personal/watchlist/diff";

const events = [
  {
    date: "2026-02-01",
    province: "Aceh & <Utara>",
    province_slug: "aceh",
    product: "PERTAMAX",
    old_price: 12000,
    new_price: 12500,
    change_absolute: 500,
    change_percent: 4.17,
  },
  {
    date: "2026-01-15",
    province: "Bali",
    province_slug: "bali",
    product: "PERTALITE",
    old_price: 10000,
    new_price: 9700,
    change_absolute: -300,
    change_percent: -3,
  },
];

describe("Changes feed generator (NEW-10)", () => {
  it("produces valid RSS xml with escaped text and GMT pubDates", () => {
    const { xml, items } = buildChangesFeed(events, {
      syncedAt: "2026-02-02T00:00:00.000Z",
    });
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<rss version="2.0">');
    expect(xml).toContain("<title>Pertamindex: perubahan harga BBM</title>");
    expect(xml).toContain("Aceh &amp; &lt;Utara&gt;");
    expect(xml).not.toContain("Aceh & <Utara>");
    expect(xml).toContain("<pubDate>Sun, 01 Feb 2026 00:00:00 GMT</pubDate>");
    expect(items).toHaveLength(2);
    expect(xml.match(/<item>/g)).toHaveLength(2);
  });

  it("json mirrors the xml and uses the watchlist event keys", () => {
    const { json, items } = buildChangesFeed(events);
    expect(json.count).toBe(2);
    expect(json.feed_url).toContain("v1/changes.xml");
    expect(json.source_url).toContain("v1/history/feed.json");
    expect(items[0].id).toBe(watchEventKey(events[0] as never));
    expect(items[0].url).toBe(
      "https://portfolio.whub.my.id/bensin-api/provinsi/aceh/"
    );
    expect(JSON.parse(JSON.stringify(json)).items[0].product).toBe("PERTAMAX");
  });

  it("respects the limit and tolerates empty/invalid input", () => {
    expect(buildChangesFeed(events, { limit: 1 }).items).toHaveLength(1);
    expect(buildChangesFeed([]).items).toEqual([]);
    expect(buildChangesFeed(null as never).items).toEqual([]);
  });

  it("titles carry old/new prices and the signed delta", () => {
    const { items } = buildChangesFeed(events);
    expect(items[0].title).toContain("Rp 12.000");
    expect(items[0].title).toContain("Rp 12.500");
    expect(items[0].title).toContain("+Rp 500");
    expect(items[1].title).toContain("-Rp 300");
  });
});
