import { StatusBanner } from "@/components/ui/StatusBanner";
import { useTranslation } from "@/i18n";
import { formatSyncTime } from "@/utils/date";

interface StaleDataBannerProps {
  visible: boolean;
  /** Optional retry handler — when provided, an inline retry button is shown. */
  onRetry?: () => void;
  /** When the on-screen data was last synced; shown so "stale" is concrete. */
  syncedAt?: string;
}

/**
 * Shown when a refresh failed but stale data is still on screen (CMPX-13).
 * Names the actual sync time, links to the change history, and disappears
 * automatically because callers drive `visible` from the error state —
 * when a refresh succeeds again, `visible` flips false.
 */
export function StaleDataBanner({
  visible,
  onRetry,
  syncedAt,
}: StaleDataBannerProps) {
  const { t, locale } = useTranslation();
  if (!visible) return null;

  const syncedDate = syncedAt ? new Date(syncedAt) : null;
  const hasValidSync =
    syncedDate !== null && !Number.isNaN(syncedDate.getTime());

  return (
    <StatusBanner
      variant="stale"
      message={
        hasValidSync
          ? t("stale.warningWithTime", {
              time: formatSyncTime(syncedAt as string, new Date(), locale),
            })
          : t("stale.warning")
      }
      action={
        onRetry ? { label: t("stale.retry"), onClick: onRetry } : undefined
      }
      linkAction={{
        label: t("stale.viewChanges"),
        href: `${import.meta.env.BASE_URL}perubahan/`,
      }}
    />
  );
}
