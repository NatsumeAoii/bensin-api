import type { Product } from "@/types/fuels/api";
import { PriceCard } from "@/features/fuels/components/PriceCard";
import { productRank } from "@/utils/products";

interface PriceGridProps {
  products: Product[];
  /** Previous-event prices keyed by canonical product name. */
  previousPrices?: ReadonlyMap<string, number | null>;
  /** National average prices keyed by canonical product name. */
  nationalAverages?: ReadonlyMap<string, number | null>;
  /** When set, each card links to this in-page chart anchor. */
  chartHref?: string;
  /** Render skeleton cards instead of real prices (no layout jump). */
  loading?: boolean;
  /** Empty-state copy; the dashed box only renders when provided. */
  emptyLabel?: string;
}

/**
 * Responsive product grid — auto-fills prototype-style cards at a 196px
 * minimum (never wider than the viewport) and keeps the canonical product
 * order regardless of API order. Loading and empty variants reserve the
 * same card space so prices landing never reflows the page.
 */
export function PriceGrid({
  products,
  previousPrices,
  nationalAverages,
  chartHref,
  loading = false,
  emptyLabel,
}: PriceGridProps) {
  const ordered = [...products].sort(
    (a, b) => productRank(a.product) - productRank(b.product)
  );

  if (loading) {
    return (
      <ul
        className="grid gap-[7.5px] [grid-template-columns:repeat(auto-fill,minmax(min(196px,100%),1fr))]"
        aria-busy="true"
      >
        {Array.from({ length: 6 }, (_, index) => (
          <li
            key={index}
            className="h-[118px] rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-2.5 dark:border-stone-800 dark:bg-stone-900"
          >
            <div className="h-3 w-24 rounded shimmer" />
            <div className="mt-2 h-6 w-32 rounded shimmer" />
            <div className="mt-2 h-4 w-20 rounded-full shimmer" />
          </li>
        ))}
      </ul>
    );
  }

  if (ordered.length === 0) {
    if (!emptyLabel) return null;
    return (
      <p className="rounded-[14px] border border-dashed border-stone-300 p-3 text-center text-sm text-stone-500 dark:border-stone-700 dark:text-stone-400">
        {emptyLabel}
      </p>
    );
  }

  return (
    <ul className="grid gap-[7.5px] [grid-template-columns:repeat(auto-fill,minmax(min(196px,100%),1fr))]">
      {ordered.map((product) => (
        <li key={product.product} className="h-full">
          <PriceCard
            product={product}
            previousPrice={previousPrices?.get(product.product) ?? null}
            nationalAverage={nationalAverages?.get(product.product) ?? null}
            chartHref={chartHref}
          />
        </li>
      ))}
    </ul>
  );
}
