import type { PriceChangeEvent } from "@/types/api";
import { TimelineEntry } from "@/components/TimelineEntry";

interface PriceChangeTimelineProps {
  events: PriceChangeEvent[];
}

/**
 * Flat change feed matching the prototype: one row per recorded change,
 * separated by hairlines instead of date-group cards.
 */
export function PriceChangeTimeline({ events }: PriceChangeTimelineProps) {
  return (
    <div className="overflow-hidden rounded-[14px] border border-stone-200 bg-stone-50 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none">
      <ul
        className="divide-y divide-stone-200 dark:divide-stone-800"
        role="list"
      >
        {events.map((event, index) => (
          <li
            key={`${event.province_slug}-${event.product}-${event.date}-${index}`}
          >
            <TimelineEntry event={event} />
          </li>
        ))}
      </ul>
    </div>
  );
}
