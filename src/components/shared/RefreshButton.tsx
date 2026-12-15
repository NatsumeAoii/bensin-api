import { useId } from "react";
import { RefreshCw } from "lucide-react";
import { useTranslation } from "@/i18n";
import { Tooltip } from "@/components/ui/Tooltip";
import { formatSyncTime } from "@/utils/date";

interface RefreshButtonProps {
  onRefresh: () => void;
  loading: boolean;
  /** ISO timestamp of the last successful sync; shown in the tooltip. */
  lastRefreshedAt?: string;
}

/**
 * Manual refresh button (CMPX-16): tooltip names the last refresh time,
 * a disabled button explains itself (sr-only reason + tooltip), and the
 * spinner respects prefers-reduced-motion via `motion-safe:`.
 */
export function RefreshButton({
  onRefresh,
  loading,
  lastRefreshedAt,
}: RefreshButtonProps) {
  const { t, locale } = useTranslation();
  const reasonId = useId();

  const tooltipLabel = loading
    ? t("refresh.inFlight")
    : lastRefreshedAt && !Number.isNaN(new Date(lastRefreshedAt).getTime())
      ? t("refresh.lastRefreshed", {
          time: formatSyncTime(lastRefreshedAt, new Date(), locale),
        })
      : t("refresh.label");

  return (
    <Tooltip label={tooltipLabel}>
      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        aria-label={t("refresh.label")}
        aria-disabled={loading || undefined}
        aria-describedby={loading ? reasonId : undefined}
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-stone-200 bg-stone-50 text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-400 dark:hover:border-stone-600 dark:hover:text-white"
      >
        <RefreshCw
          size={16}
          aria-hidden="true"
          className={loading ? "motion-safe:animate-spin" : ""}
        />
        {loading && (
          <span id={reasonId} className="sr-only">
            {t("refresh.inFlight")}
          </span>
        )}
      </button>
    </Tooltip>
  );
}
