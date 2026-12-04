import type { Product } from "@/types/api";
import { formatPrice } from "@/utils/format";
import { useTranslation } from "@/i18n";

interface PriceCardProps {
  product: Product;
}

/**
 * Prototype-style product card: flat stone surface, orange top accent,
 * uppercase product label, large tabular price, and a small availability tag.
 */
export function PriceCard({ product }: PriceCardProps) {
  const { t } = useTranslation();
  const { product: productName, price_rupiah, availability } = product;

  const available = availability === "available" && price_rupiah !== null;
  const priceDisplay = available
    ? formatPrice(price_rupiah, t("price.unavailableLabel"))
    : availability === "unavailable"
      ? t("price.notSoldHere")
      : t("price.unknown");

  const availabilityLabel =
    availability === "available"
      ? t("price.available")
      : availability === "unavailable"
        ? t("price.unavailable")
        : t("price.unknown");

  const ariaPrice = formatPrice(price_rupiah, t("price.unavailableLabel"));
  const ariaLabel = `${productName}, ${ariaPrice}, ${availabilityLabel}`;

  return (
    <article
      className="relative overflow-hidden rounded-[9px] border border-t-[3px] border-stone-200 border-t-orange-500 bg-stone-50 px-4 py-3.5 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:border-t-orange-500 dark:bg-stone-900 dark:shadow-none"
      aria-label={ariaLabel}
    >
      <h2 className="truncate text-[10.5px] font-bold uppercase tracking-[0.045em] text-stone-500 dark:text-stone-400">
        {productName}
      </h2>
      <p
        className={`mt-1 text-xl font-extrabold tracking-tight tabular-nums ${
          available
            ? "text-stone-900 dark:text-white"
            : "text-[13px] font-semibold text-stone-500 dark:text-stone-400"
        }`}
      >
        {priceDisplay}
      </p>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
          {availabilityLabel}
        </span>
      </div>
    </article>
  );
}
