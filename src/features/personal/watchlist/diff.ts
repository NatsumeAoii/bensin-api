import type { PriceChangeEvent } from "@/types/fuels/api";
import type { WatchEntry } from "@/features/personal/watchlist/watchlist-store";

/**
 * Watchlist diff engine (NEW-04). Pure functions over the same
 * `PriceChangeEvent` shape the static changes feed is generated from, so
 * the in-app inbox and `v1/changes.xml` can never disagree about which
 * events exist; the watchlist only filters them by province+product and
 * by each entry's last-read date.
 */

export function eventMatchesWatch(
  event: PriceChangeEvent,
  watch: WatchEntry
): boolean {
  return (
    event.province_slug === watch.provinceSlug &&
    event.product === watch.product
  );
}

/** Formats a feed `YYYY-MM-DD` date in the active locale (local calendar day). */
export function formatEventDate(dateText: string, locale: string): string {
  const parts = dateText.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateText;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString(locale === "en" ? "en-US" : "id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Stable identity shared with the generated changes feed items. */
export function watchEventKey(event: PriceChangeEvent): string {
  return `${event.date}|${event.province_slug}|${event.product}|${event.new_price}`;
}

/** Events for one watch newer than its last-read date, newest first. */
export function unreadEventsForWatch(
  watch: WatchEntry,
  events: readonly PriceChangeEvent[]
): PriceChangeEvent[] {
  return events
    .filter((e) => eventMatchesWatch(e, watch) && e.date > watch.lastReadDate)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function countUnreadForWatch(
  watch: WatchEntry,
  events: readonly PriceChangeEvent[]
): number {
  return unreadEventsForWatch(watch, events).length;
}

export function countTotalUnread(
  watches: readonly WatchEntry[],
  events: readonly PriceChangeEvent[]
): number {
  return watches.reduce(
    (sum, watch) => sum + countUnreadForWatch(watch, events),
    0
  );
}

/**
 * Date through which a watch should be marked read after viewing the
 * current feed: the newest matching event date, never moving backwards.
 */
export function latestWatchEventDate(
  watch: WatchEntry,
  events: readonly PriceChangeEvent[]
): string {
  let latest = watch.lastReadDate;
  for (const event of events) {
    if (eventMatchesWatch(event, watch) && event.date > latest) {
      latest = event.date;
    }
  }
  return latest;
}

export interface WatchSummary {
  unreadCount: number;
  /** Newest unread event (after lastReadDate), or null. */
  latestUnread: PriceChangeEvent | null;
  /** Newest matching event overall (read or unread), or null. */
  latestEvent: PriceChangeEvent | null;
  /** Matching event immediately before `latestEvent` (for the delta). */
  previousEvent: PriceChangeEvent | null;
}

/**
 * Per-watch summary for the inbox UI: how many changes landed since the
 * last-visit baseline and which change is the newest. "Latest overall" lets
 * the row stay informative even when there are no unread changes.
 */
export function summarizeWatch(
  watch: WatchEntry,
  events: readonly PriceChangeEvent[]
): WatchSummary {
  let unreadCount = 0;
  let latestUnread: PriceChangeEvent | null = null;
  let latestEvent: PriceChangeEvent | null = null;
  let previousEvent: PriceChangeEvent | null = null;
  for (const event of events) {
    if (!eventMatchesWatch(event, watch)) continue;
    if (!latestEvent || event.date > latestEvent.date) {
      previousEvent = latestEvent;
      latestEvent = event;
    } else if (!previousEvent || event.date > previousEvent.date) {
      previousEvent = event;
    }
    if (event.date > watch.lastReadDate) {
      unreadCount += 1;
      if (!latestUnread || event.date > latestUnread.date) {
        latestUnread = event;
      }
    }
  }
  return { unreadCount, latestUnread, latestEvent, previousEvent };
}
