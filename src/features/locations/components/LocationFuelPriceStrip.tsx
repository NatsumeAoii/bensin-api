import { Link } from "react-router";
import { ArrowRight, Info } from "lucide-react";
import type { Product } from "@/types/fuels/api";
import { formatPrice } from "@/utils/format";
import { getDateFormatter } from "@/i18n/formatters";
import { useTranslation } from "@/i18n";

interface LocationFuelPriceStripProps {
  provinceSlug: string;
  provinceName: string;
  products: Product[];
  /** Provincial effective date (pertamina_updated_at); shown as visible text. */
  effectiveAt?: string | null;
}

function formatEffectiveDate(iso: string, locale: string): string | null {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  const date = dateOnly
    ? new Date(
        Number(dateOnly[1]),
        Number(dateOnly[2]) - 1,
        Number(dateOnly[3])
      )
    : new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return getDateFormatter(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

/**
 * Compact price chips shared by the SPBU province and city pages. The strip
 * is a link handoff to the existing fuel-price page; it never computes a new
 * price or a distance.
 */
export function LocationFuelPriceStrip({
  provinceSlug,
  provinceName,
  products,
  effectiveAt,
}: LocationFuelPriceStripProps) {
  const { t, locale } = useTranslation();
  const effectiveIso =
    effectiveAt ??
    products.find((product) => product.pertamina_updated_at)
      ?.pertamina_updated_at ??
    null;
  const effectiveLabel = effectiveIso
    ? formatEffectiveDate(effectiveIso, locale)
    : null;

  return (
    <section>
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-0.5">
        <h2 className="text-[19px] font-bold tracking-tight text-stone-900 dark:text-white">
          {t("location.priceTitle", { province: provinceName })}
        </h2>
        <Link
          to={`/provinsi/${provinceSlug}`}
          className="inline-flex min-h-[44px] items-center gap-[3px] text-[13px] font-semibold text-orange-700 transition-colors hover:text-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-orange-400 dark:hover:text-orange-300"
        >
          {t("location.viewFuelPrices")}
          <ArrowRight size={13} aria-hidden="true" />
        </Link>
      </div>
      {/* CMPX-26: the disclaimer is always-visible text, not a hover-only
          tooltip; the effective date is text with the ISO value as title. */}
      <p className="mb-1.5 flex flex-wrap items-center gap-x-0.5 gap-y-[3px] text-[12.5px] leading-relaxed text-stone-600 dark:text-stone-300">
        <Info
          size={13}
          aria-hidden="true"
          className="shrink-0 text-orange-600 dark:text-orange-400"
        />
        <span>{t("location.priceDisclaimer", { province: provinceName })}</span>
        {effectiveIso && effectiveLabel ? (
          <time dateTime={effectiveIso} title={effectiveIso}>
            {t("location.priceEffective", { date: effectiveLabel })}
          </time>
        ) : (
          <span>{t("location.priceEffectiveUnknown")}</span>
        )}
      </p>
      {/* Scrollable region is intentionally keyboard-focusable (WCAG 2.1.1):
          the strip scrolls horizontally and hides its scrollbar. */}
      {/* eslint-disable jsx-a11y/no-noninteractive-tabindex */}
      <div
        className="flex gap-0.5 overflow-x-auto rounded-[10px] pb-0.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-orange-600 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        tabIndex={0}
        role="group"
        aria-label={t("location.priceTitle", { province: provinceName })}
      >
        {/* eslint-enable jsx-a11y/no-noninteractive-tabindex */}
        {products.map((product) => {
          const available =
            product.availability === "available" &&
            product.price_rupiah !== null;
          return (
            <div
              key={product.product}
              className="min-w-[128px] shrink-0 rounded-[10px] border border-stone-200 bg-stone-50 px-2 py-1.5 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none"
            >
              <p className="truncate text-[10.5px] font-bold uppercase tracking-[0.045em] text-stone-500 dark:text-stone-400">
                {product.product}
              </p>
              <p
                className={`mt-0.5 text-[15px] font-extrabold tabular-nums ${
                  available
                    ? "text-stone-900 dark:text-white"
                    : "text-stone-500 dark:text-stone-400"
                }`}
              >
                {available
                  ? formatPrice(
                      product.price_rupiah,
                      t("price.unavailableLabel"),
                      locale
                    )
                  : t("price.unavailableLabel")}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
