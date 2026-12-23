import {
  AlertCircle,
  CheckCircle2,
  Info,
  Minus,
  TrendingDown,
  TrendingUp,
  XCircle,
} from "lucide-react";
import type { Product } from "@/types/fuels/api";
import {
  formatDeltaRupiah,
  formatPercent,
  formatPrice,
  formatRupiah,
} from "@/utils/format";
import { isSubsidisedProduct } from "@/utils/products";
import { Tooltip } from "@/components/ui";
import { useTranslation } from "@/i18n";

interface PriceCardProps {
  product: Product;
  /** Price at the previous recorded change event, when known. */
  previousPrice?: number | null;
  /** National average price for this product, when loaded. */
  nationalAverage?: number | null;
  /** Anchor the whole card links to (the history chart on the same page). */
  chartHref?: string;
}

/**
 * Prototype-style product card: flat stone surface, orange top accent,
 * uppercase product label, large tabular price, and availability shown as
 * icon plus text. When a previous event price is known the card states the
 * absolute and percent change in words; a national-average delta and the
 * subsidised badge (with explanation) render alongside it.
 */
export function PriceCard({
  product,
  previousPrice,
  nationalAverage,
  chartHref,
}: PriceCardProps) {
  const { t, locale } = useTranslation();
  const { product: productName, price_rupiah, availability } = product;

  const available = availability === "available" && price_rupiah !== null;
  const priceDisplay = available
    ? formatPrice(price_rupiah, t("price.unavailableLabel"), locale)
    : availability === "unavailable"
      ? t("price.notSoldHere")
      : t("price.unknown");

  const availabilityLabel =
    availability === "available"
      ? t("price.available")
      : availability === "unavailable"
        ? t("price.unavailable")
        : t("price.unknown");
  const AvailabilityIcon =
    availability === "available"
      ? CheckCircle2
      : availability === "unavailable"
        ? XCircle
        : AlertCircle;

  const subsidised = isSubsidisedProduct(productName);

  let deltaText: string | null = null;
  let deltaDirection: "up" | "down" | "flat" = "flat";
  if (available && previousPrice != null) {
    const delta = (price_rupiah as number) - previousPrice;
    if (delta === 0) {
      deltaText = t("price.unchanged");
    } else {
      const percent = previousPrice !== 0 ? (delta / previousPrice) * 100 : 0;
      const amount = formatRupiah(Math.abs(delta), locale);
      const pct = formatPercent(percent, locale);
      deltaDirection = delta > 0 ? "up" : "down";
      deltaText =
        delta > 0
          ? t("price.changeUp", { amount, percent: pct })
          : t("price.changeDown", { amount, percent: pct });
    }
  }
  const DeltaIcon =
    deltaDirection === "up"
      ? TrendingUp
      : deltaDirection === "down"
        ? TrendingDown
        : Minus;

  const vsNationalText =
    available && nationalAverage != null
      ? t("price.vsNationalAverage", {
          amount: formatDeltaRupiah(
            (price_rupiah as number) - nationalAverage,
            undefined,
            locale
          ),
        })
      : null;

  // The link variant carries no aria-label: its accessible name comes
  // from the visible content, keeping label-in-name (WCAG 2.5.3) true
  // by construction. The article variant needs the summary label
  // because <article> does not take its name from content.
  const ariaLabel = [
    productName,
    formatPrice(price_rupiah, t("price.unavailableLabel"), locale),
    availabilityLabel,
    deltaText,
    vsNationalText,
    subsidised ? t("price.subsidised") : null,
  ]
    .filter(Boolean)
    .join(", ");

  const content = (
    <>
      <div className="flex items-start justify-between gap-0.5">
        <h2 className="truncate text-[10.5px] font-bold uppercase tracking-[0.045em] text-stone-500 dark:text-stone-400">
          {productName}
        </h2>
        {subsidised && (
          <span className="inline-flex shrink-0 items-center gap-[3px]">
            <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
              {t("price.subsidised")}
            </span>
            <Tooltip label={t("price.subsidisedHint")}>
              <button
                type="button"
                aria-label={t("price.subsidisedHint")}
                className="relative inline-flex h-7 w-7 items-center justify-center rounded-full after:absolute after:-inset-2 after:content-[''] text-stone-500 transition-colors hover:text-orange-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-orange-600 dark:text-stone-500 dark:hover:text-orange-400"
              >
                <Info size={12} aria-hidden="true" />
              </button>
            </Tooltip>
          </span>
        )}
      </div>
      <p
        className={`mt-0.5 text-xl font-extrabold tracking-tight tabular-nums ${
          available
            ? "text-stone-900 dark:text-white"
            : "text-[13px] font-semibold text-stone-500 dark:text-stone-400"
        }`}
      >
        {priceDisplay}
      </p>
      <div className="mt-1.5 flex flex-wrap items-center gap-0.5">
        <span className="inline-flex items-center gap-[3px] rounded-full bg-stone-100 px-1.5 py-0.5 text-[11px] font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
          <AvailabilityIcon size={12} aria-hidden="true" className="shrink-0" />
          {availabilityLabel}
        </span>
      </div>
      {deltaText && (
        <p
          className={`mt-1 flex items-center gap-[3px] text-[12px] font-semibold ${
            deltaDirection === "up"
              ? "text-red-600 dark:text-red-400"
              : deltaDirection === "down"
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-stone-500 dark:text-stone-400"
          }`}
        >
          <DeltaIcon size={13} aria-hidden="true" className="shrink-0" />
          {deltaText}
        </p>
      )}
      {vsNationalText && (
        <p className="mt-0.5 text-[12px] tabular-nums text-stone-500 dark:text-stone-400">
          {vsNationalText}
        </p>
      )}
      {chartHref && (
        <p className="mt-1.5 inline-flex items-center gap-[3px] text-[12px] font-semibold text-orange-700 dark:text-orange-400">
          <TrendingUp size={13} aria-hidden="true" />
          {t("price.viewHistory")}
        </p>
      )}
    </>
  );

  const cardClass =
    "relative block h-full overflow-hidden rounded-[9px] border border-t-[3px] border-stone-200 border-t-orange-500 bg-stone-50 px-2.5 py-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:border-t-orange-500 dark:bg-stone-900 dark:shadow-none";

  if (chartHref) {
    return (
      <a
        href={chartHref}
        className={`${cardClass} transition-colors hover:border-orange-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:hover:border-orange-800`}
      >
        {content}
      </a>
    );
  }

  return (
    <article className={cardClass} aria-label={ariaLabel}>
      {content}
    </article>
  );
}
