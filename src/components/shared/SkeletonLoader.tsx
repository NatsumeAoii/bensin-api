import { Skeleton } from "@/components/ui/Skeleton";
import { useTranslation } from "@/i18n";

interface SkeletonLoaderProps {
  count: number;
  /** Localized loading label; defaults to "Loading price data" (CMPX-11). */
  label?: string;
}

/**
 * Price-card skeleton grid. Delegates shapes to `ui/Skeleton` (CMP-08) and
 * localizes the region label instead of hardcoding Indonesian (CMPX-11).
 */
export function SkeletonLoader({ count, label }: SkeletonLoaderProps) {
  const { t } = useTranslation();
  return (
    <Skeleton
      variant="card"
      count={count}
      label={label ?? t("loading.prices")}
    />
  );
}
