import { useMemo } from "react";
import type { PriceChangeEvent } from "@/types/fuels/api";
import { TimelineEntry } from "@/features/fuels/components/TimelineEntry";
import { formatDateOnly } from "@/utils/date";
import { useTranslation } from "@/i18n";

interface PriceChangeTimelineProps {
  events: PriceChangeEvent[];
}

/**
 * Change feed grouped by date (newest first) with sticky group headers
 * that carry the day's change count (CMPX-35). Grouping is computed here
 * so any caller passing a filtered/sorted subset still gets correct
 * headers and counts for exactly the events it passed.
 */
export function PriceChangeTimeline({ events }: PriceChangeTimelineProps) {
  const { t, locale } = useTranslation();

  const groups = useMemo(() => {
    const byDate = new Map<string, PriceChangeEvent[]>();
    for (const event of events) {
      const group = byDate.get(event.date);
      if (group) group.push(event);
      else byDate.set(event.date, [event]);
    }
    return [...byDate.entries()].sort(([a], [b]) => b.localeCompare(a));
  }, [events]);

  if (events.length === 0) return null;

  return (
    <div className="overflow-clip rounded-[14px] border border-stone-200 bg-stone-50 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none">
      <ul>
        {groups.map(([date, groupEvents]) => (
          <li key={date}>
            <h3 className="sticky top-[72px] z-10 flex items-center justify-between gap-0.5 border-b border-stone-200 bg-stone-100/95 px-2.5 py-1.5 text-xs font-semibold text-stone-700 backdrop-blur dark:border-stone-800 dark:bg-stone-800/95 dark:text-stone-300">
              <span>{formatDateOnly(date, locale, "long")}</span>
              <span className="rounded-full bg-stone-200/70 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums dark:bg-stone-700/70">
                {t("changes.totalChanges", { count: groupEvents.length })}
              </span>
            </h3>
            <ul className="divide-y divide-stone-200 dark:divide-stone-800">
              {groupEvents.map((event, index) => (
                <li
                  key={`${event.province_slug}-${event.product}-${event.date}-${index}`}
                >
                  <TimelineEntry event={event} />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
