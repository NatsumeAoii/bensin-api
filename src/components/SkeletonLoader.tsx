interface SkeletonLoaderProps {
  count: number;
}

/**
 * Renders skeleton placeholders matching PriceCard approximate dimensions.
 * Uses a shimmer animation for a polished loading experience.
 */
export function SkeletonLoader({ count }: SkeletonLoaderProps) {
  return (
    <div
      className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(196px,1fr))]"
      role="status"
      aria-label="Memuat data harga"
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="relative overflow-hidden rounded-[9px] border border-t-[3px] border-stone-200 border-t-orange-500 bg-stone-50 p-4 dark:border-stone-800 dark:border-t-orange-500 dark:bg-stone-900"
        >
          {/* Accent bar skeleton */}
          <div className="absolute inset-x-0 top-0 h-[3px] shimmer" />

          {/* Icon + name row */}
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-[9px] shimmer" />
            <div className="h-3 w-24 rounded-md shimmer" />
          </div>

          {/* Price */}
          <div className="mt-3 h-6 w-28 rounded-md shimmer" />

          {/* Badge */}
          <div className="mt-2.5 h-5 w-20 rounded-full shimmer" />
        </div>
      ))}
    </div>
  );
}
