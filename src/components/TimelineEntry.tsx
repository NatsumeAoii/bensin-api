import { Link } from "react-router";
import { TrendingDown, TrendingUp } from "lucide-react";
import type { PriceChangeEvent } from "@/types/api";
import { formatRupiah } from "@/utils/format";

interface TimelineEntryProps {
  event: PriceChangeEvent;
}

/**
 * Prototype-style change row: date column, product/province line, old → new
 * prices, and a compact up/down delta. Reads as a table row, not a card.
 */
export function TimelineEntry({ event }: TimelineEntryProps) {
  const isDecrease = event.change_absolute < 0;
  const absChange = Math.abs(event.change_absolute);
  const absPercent = Math.abs(event.change_percent);

  return (
    <Link
      to={`/provinsi/${event.province_slug}`}
      className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-3.5 py-2.5 transition-colors hover:bg-orange-50/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-orange-600 dark:hover:bg-orange-950/20 sm:grid sm:grid-cols-[74px_minmax(0,1fr)_auto] sm:gap-3"
      aria-label={`${event.product}, ${event.province}, ${formatRupiah(
        event.old_price
      )} → ${formatRupiah(event.new_price)}, ${isDecrease ? "▼" : "▲"} ${formatRupiah(
        absChange
      )} (${absPercent}%)`}
    >
      <span className="order-1 font-mono text-[11.5px] tabular-nums text-stone-500 dark:text-stone-400 sm:order-none">
        {event.date}
      </span>
      <span className="order-3 w-full min-w-0 sm:order-none sm:w-auto">
        <span className="block truncate text-[13.5px] leading-tight">
          <strong className="font-semibold text-stone-800 dark:text-stone-100">
            {event.product}
          </strong>{" "}
          <span className="text-stone-500 dark:text-stone-400">
            {event.province}
          </span>
        </span>
        <span className="mt-0.5 block text-[12px] tabular-nums text-stone-500 dark:text-stone-400">
          {formatRupiah(event.old_price)} → {formatRupiah(event.new_price)}
        </span>
      </span>
      <span
        className={`order-2 ml-auto inline-flex shrink-0 items-center gap-1 text-right text-[12.5px] font-bold tabular-nums sm:order-none sm:ml-0 ${
          isDecrease
            ? "text-emerald-700 dark:text-emerald-400"
            : "text-red-700 dark:text-red-400"
        }`}
      >
        {isDecrease ? (
          <TrendingDown size={13} aria-hidden="true" />
        ) : (
          <TrendingUp size={13} aria-hidden="true" />
        )}
        <span>
          {formatRupiah(absChange)}
          <span className="ml-1 text-[10.5px] font-semibold">
            {isDecrease ? "−" : "+"}
            {absPercent.toFixed(1)}%
          </span>
        </span>
      </span>
    </Link>
  );
}
