import { Link } from "react-router";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import type { PriceChangeEvent } from "@/types/fuels/api";
import { formatDateOnly } from "@/utils/date";
import { formatDeltaRupiah, formatRupiah } from "@/utils/format";
import { useTranslation } from "@/i18n";

interface TimelineEntryProps {
  event: PriceChangeEvent;
}

/**
 * One change row: date, product (link to the filtered change feed) and
 * province (link to the province detail), old → new prices, and a delta
 * encoded as text + icon + colour so it never depends on colour alone
 * (CMPX-35). Product and province are separate links — nested anchors
 * would be invalid HTML, so the row itself is not a link.
 */
export function TimelineEntry({ event }: TimelineEntryProps) {
  const { t, locale } = useTranslation();
  const isDecrease = event.change_absolute < 0;
  const isIncrease = event.change_absolute > 0;
  const direction = isDecrease
    ? t("changes.decreased")
    : isIncrease
      ? t("changes.increased")
      : t("changes.unchanged");
  const deltaText = formatDeltaRupiah(
    event.change_absolute,
    event.change_percent,
    locale
  );

  return (
    <div className="flex flex-wrap items-center gap-x-[6px] gap-y-[3px] px-3.5 py-2.5 sm:grid sm:grid-cols-[104px_minmax(0,1fr)_auto] sm:gap-[7.5px]">
      <span className="order-1 font-mono text-[11.5px] tabular-nums text-stone-500 dark:text-stone-400 sm:order-none">
        {formatDateOnly(event.date, locale, "short")}
      </span>
      <span className="order-3 w-full min-w-0 sm:order-none sm:w-auto">
        <span className="block truncate text-[13.5px] leading-tight">
          <Link
            to={`/perubahan?product=${encodeURIComponent(event.product)}`}
            title={t("changes.timelineAria", {
              product: event.product,
              province: event.province,
              old: formatRupiah(event.old_price, locale),
              new: formatRupiah(event.new_price, locale),
              direction,
              delta: deltaText,
            })}
            className="rounded font-semibold text-stone-800 underline-offset-2 transition-colors hover:text-orange-700 hover:underline focus-visible:outline-2 focus-visible:outline-orange-600 dark:text-stone-100 dark:hover:text-orange-400"
          >
            {event.product}
          </Link>{" "}
          <Link
            to={`/provinsi/${event.province_slug}`}
            className="rounded text-stone-500 underline-offset-2 transition-colors hover:text-orange-700 hover:underline focus-visible:outline-2 focus-visible:outline-orange-600 dark:text-stone-400 dark:hover:text-orange-400"
          >
            {event.province}
          </Link>
        </span>
        <span className="mt-0.5 block text-[12px] tabular-nums text-stone-500 dark:text-stone-400">
          {formatRupiah(event.old_price, locale)} →{" "}
          {formatRupiah(event.new_price, locale)}
        </span>
      </span>
      <span
        className={`order-2 ml-auto inline-flex shrink-0 items-center gap-[3px] text-right text-[12.5px] font-bold tabular-nums sm:order-none sm:ml-0 ${
          isDecrease
            ? "text-emerald-700 dark:text-emerald-400"
            : isIncrease
              ? "text-red-700 dark:text-red-400"
              : "text-stone-500 dark:text-stone-400"
        }`}
      >
        {isDecrease ? (
          <TrendingDown size={13} aria-hidden="true" />
        ) : isIncrease ? (
          <TrendingUp size={13} aria-hidden="true" />
        ) : (
          <Minus size={13} aria-hidden="true" />
        )}
        <span>
          <span className="sr-only">{direction}: </span>
          {deltaText}
        </span>
      </span>
    </div>
  );
}
