import { useId, useMemo, useState } from "react";
import { Link } from "react-router";
import { ChevronDown } from "lucide-react";
import type { ProvinceResponse } from "@/types/fuels/api";
import { formatPrice } from "@/utils/format";
import { useTranslation } from "@/i18n";

interface RegionGroupProps {
  name: string;
  provinces: ProvinceResponse[];
  product: string;
  lowestPrice: number | null;
  highestPrice: number | null;
}

/**
 * One island region inside the grouped national ranking. The header is a
 * real toggle button (aria-expanded/aria-controls): expanded by default on
 * wider viewports, collapsed on small ones so long lists stay scannable.
 * The header always shows the province count and how many of them actually
 * sell the selected product.
 */
export function RegionGroup({
  name,
  provinces,
  product,
  lowestPrice,
  highestPrice,
}: RegionGroupProps) {
  const { t, locale } = useTranslation();
  const bodyId = useId();
  const [expanded, setExpanded] = useState(() => {
    if (typeof window === "undefined" || !window.matchMedia) return true;
    return window.matchMedia("(min-width: 640px)").matches;
  });

  const { avg, availableCount } = useMemo(() => {
    let sum = 0;
    let count = 0;
    for (const p of provinces) {
      const found = p.products.find((pr) => pr.product === product);
      if (found?.availability === "available" && found.price_rupiah != null) {
        sum += found.price_rupiah;
        count++;
      }
    }
    return {
      avg: count > 0 ? Math.round(sum / count) : null,
      availableCount: count,
    };
  }, [provinces, product]);

  return (
    <section>
      <h3>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={bodyId}
          onClick={() => setExpanded((value) => !value)}
          className="flex w-full cursor-pointer items-center gap-[6px] px-2.5 py-1.5 text-left text-[13.5px] font-semibold text-stone-800 transition-colors hover:bg-stone-100/70 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-orange-600 dark:text-stone-200 dark:hover:bg-stone-800/50"
        >
          <ChevronDown
            size={15}
            aria-hidden="true"
            className={`shrink-0 text-stone-500 transition-transform dark:text-stone-500 ${expanded ? "rotate-180" : ""}`}
          />
          <span className="flex-1">{name}</span>
          <span className="rounded-full bg-stone-100 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-stone-500 dark:bg-stone-800 dark:text-stone-400">
            {t("region.countLine", {
              count: provinces.length,
              available: availableCount,
            })}
          </span>
          {avg !== null && (
            <span className="hidden text-[11.5px] font-medium tabular-nums text-stone-500 dark:text-stone-400 sm:inline">
              {t("national.averagePrice", {
                price: formatPrice(avg, t("price.unavailableLabel"), locale),
              })}
            </span>
          )}
        </button>
      </h3>
      <div id={bodyId} hidden={!expanded}>
        <ul className="ml-2 divide-y divide-stone-200 border-l border-stone-200 dark:divide-stone-800 dark:border-stone-700">
          {provinces.map((province) => {
            const found = province.products.find(
              (pr) => pr.product === product
            );
            const price = found?.price_rupiah ?? null;
            const isLowest = price === lowestPrice && price !== null;
            const isHighest = price === highestPrice && price !== null;

            return (
              <li key={province.province_slug}>
                <Link
                  to={`/provinsi/${province.province_slug}`}
                  className="flex items-center justify-between gap-[7.5px] px-2.5 py-1.5 transition-colors hover:bg-orange-50/60 dark:hover:bg-orange-950/20"
                >
                  <span className="text-[13px] font-medium text-stone-700 dark:text-stone-300">
                    {province.province}
                  </span>
                  <span className="flex items-center gap-0.5">
                    {isLowest && (
                      <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                        {t("national.cheapest")}
                      </span>
                    )}
                    {isHighest && (
                      <span className="rounded-full bg-red-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-700 dark:bg-red-950/50 dark:text-red-300">
                        {t("national.mostExpensive")}
                      </span>
                    )}
                    <span
                      className={`text-[13px] font-bold tabular-nums ${
                        price === null
                          ? "text-stone-500 dark:text-stone-400"
                          : isLowest
                            ? "text-emerald-600 dark:text-emerald-400"
                            : isHighest
                              ? "text-red-600 dark:text-red-400"
                              : "text-stone-900 dark:text-stone-100"
                      }`}
                    >
                      {formatPrice(price, t("price.unavailableLabel"), locale)}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
