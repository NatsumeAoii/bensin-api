import { describe, it, expect } from "vitest";
import type { PriceChangeEvent } from "@/types/fuels/api";
import type { WatchEntry } from "@/features/personal/watchlist/watchlist-store";
import {
  countTotalUnread,
  countUnreadForWatch,
  latestWatchEventDate,
  summarizeWatch,
  unreadEventsForWatch,
  watchEventKey,
} from "@/features/personal/watchlist/diff";

function evt(partial: Partial<PriceChangeEvent>): PriceChangeEvent {
  return {
    date: "2026-01-01",
    province: "Aceh",
    province_slug: "aceh",
    product: "PERTAMAX",
    old_price: 12000,
    new_price: 12500,
    change_absolute: 500,
    change_percent: 4.17,
    ...partial,
  };
}

const watch: WatchEntry = {
  id: "aceh:PERTAMAX",
  provinceSlug: "aceh",
  provinceName: "Aceh",
  product: "PERTAMAX",
  lastReadDate: "2026-01-10",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const events: PriceChangeEvent[] = [
  evt({ date: "2026-01-05" }),
  evt({ date: "2026-01-10" }),
  evt({ date: "2026-01-15", new_price: 13000 }),
  evt({ date: "2026-01-20", province_slug: "bali", province: "Bali" }),
  evt({ date: "2026-01-25", product: "PERTALITE" }),
  evt({ date: "2026-02-01", new_price: 13500 }),
];

describe("Watchlist diff engine (NEW-04)", () => {
  it("shows only events newer than last-seen for the watched pair", () => {
    const unread = unreadEventsForWatch(watch, events);
    expect(unread.map((e) => e.date)).toEqual(["2026-02-01", "2026-01-15"]);
  });

  it("counts unread per watch and in total", () => {
    const other: WatchEntry = {
      ...watch,
      id: "bali:PERTAMAX",
      provinceSlug: "bali",
      provinceName: "Bali",
    };
    expect(countUnreadForWatch(watch, events)).toBe(2);
    expect(countTotalUnread([watch, other], events)).toBe(3);
  });

  it("latestWatchEventDate never moves backwards", () => {
    expect(latestWatchEventDate(watch, events)).toBe("2026-02-01");
    expect(
      latestWatchEventDate({ ...watch, lastReadDate: "2026-03-01" }, events)
    ).toBe("2026-03-01");
  });

  it("event keys match the changes-feed item ids", () => {
    expect(watchEventKey(events[5])).toBe("2026-02-01|aceh|PERTAMAX|13500");
  });

  it("summarizes latest change and since-last-visit unread state", () => {
    const summary = summarizeWatch(watch, events);
    expect(summary.unreadCount).toBe(2);
    expect(summary.latestUnread?.date).toBe("2026-02-01");
    expect(summary.latestEvent?.date).toBe("2026-02-01");
    expect(summary.previousEvent?.date).toBe("2026-01-15");

    const readSummary = summarizeWatch(
      { ...watch, lastReadDate: "2026-02-01" },
      events
    );
    expect(readSummary.unreadCount).toBe(0);
    expect(readSummary.latestUnread).toBeNull();
    expect(readSummary.latestEvent?.date).toBe("2026-02-01");
  });
});
