interface SkeletonProps {
  variant?: "card" | "table-row" | "list" | "stat";
  count?: number;
  /** Accessible loading label announced by the region (CMPX-11). */
  label: string;
  className?: string;
}

function CardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="relative overflow-hidden rounded-[9px] border border-t-[3px] border-stone-200 border-t-orange-500 bg-stone-50 p-2.5 dark:border-stone-800 dark:border-t-orange-500 dark:bg-stone-900"
    >
      <div className="absolute inset-x-0 top-0 h-[3px] shimmer" />
      <div className="flex items-center gap-[6px]">
        <div className="h-8 w-8 rounded-[9px] shimmer" />
        <div className="h-3 w-24 rounded-md shimmer" />
      </div>
      <div className="mt-2 h-6 w-28 rounded-md shimmer" />
      <div className="mt-1.5 h-5 w-20 rounded-full shimmer" />
    </div>
  );
}

function TableRowSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex h-[44px] items-center gap-[7.5px] rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 dark:border-stone-800 dark:bg-stone-900"
    >
      <div className="h-4 w-32 rounded-md shimmer" />
      <div className="ml-auto h-4 w-20 rounded-md shimmer" />
      <div className="h-4 w-16 rounded-md shimmer" />
    </div>
  );
}

function ListSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex h-[62px] items-center gap-[7.5px] rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 dark:border-stone-800 dark:bg-stone-900"
    >
      <div className="h-9 w-9 rounded-[9px] shimmer" />
      <div className="h-4 w-40 rounded-md shimmer" />
    </div>
  );
}

function StatSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="rounded-[14px] border border-stone-200 bg-stone-50 px-2.5 py-2.5 dark:border-stone-800 dark:bg-stone-900"
    >
      <div className="h-3 w-20 rounded-md shimmer" />
      <div className="mt-2 h-7 w-24 rounded-md shimmer" />
      <div className="mt-1.5 h-3 w-28 rounded-md shimmer" />
    </div>
  );
}

/**
 * Skeleton shapes (CMP-08). Contract: the wrapper is the live region —
 * `role="status"`, `aria-busy="true"`, and a localized `aria-label` —
 * while every decorative shape inside is `aria-hidden`. Shapes reserve the
 * real layout box so content landing does not shift the page.
 */
export function Skeleton({
  variant = "card",
  count = 1,
  label,
  className,
}: SkeletonProps) {
  const shape =
    variant === "table-row"
      ? TableRowSkeleton
      : variant === "list"
        ? ListSkeleton
        : variant === "stat"
          ? StatSkeleton
          : CardSkeleton;

  const Shape = shape;
  const wrapperClass =
    variant === "card"
      ? "grid gap-[7.5px] [grid-template-columns:repeat(auto-fill,minmax(196px,1fr))]"
      : variant === "stat"
        ? "grid gap-[7.5px] [grid-template-columns:repeat(auto-fill,minmax(160px,1fr))]"
        : "grid gap-[6px]";

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className={`${wrapperClass} ${className ?? ""}`}
    >
      {Array.from({ length: count }, (_, index) => (
        <Shape key={index} />
      ))}
    </div>
  );
}
