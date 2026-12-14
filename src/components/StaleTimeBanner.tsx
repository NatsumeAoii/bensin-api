import { StatusBanner } from "@/components/ui/StatusBanner";
import { formatSyncTime } from "@/utils/date";
import {
  isSyncStale,
  STALE_THRESHOLD_HOURS,
  SYNC_INTERVAL_HOURS,
} from "@/utils/stale-threshold";
import { useTranslation } from "@/i18n";

interface StaleTimeBannerProps {
  /** Pipeline sync timestamp (ISO 8601) — when our data was last fetched. */
  syncedAt: string;
  /** Current time, injectable for testing. Defaults to now. */
  now?: Date;
}

/**
 * The sync pipeline runs every 6 hours. We only warn once the data is clearly
 * behind schedule — older than two full sync cycles plus a one-hour buffer —
 * so a single missed run does not trigger a false alarm (CMPX-14). The
 * threshold itself lives in `@/utils/stale-threshold`.
 */

/**
 * Displays a warning banner when the pipeline sync is overdue.
 *
 * Tracks `synced_at` (when our pipeline last fetched upstream), NOT
 * `pertamina_updated_at` (when Pertamina last changed prices). Prices change
 * infrequently, so keying off the price-change date would warn constantly even
 * when the data is freshly synced. The copy names the threshold so the
 * warning explains itself.
 *
 * Distinct from StaleDataBanner, which shows on error-with-stale-data.
 */
export function StaleTimeBanner({
  syncedAt,
  now = new Date(),
}: StaleTimeBannerProps) {
  const { t, locale } = useTranslation();

  if (!isSyncStale(syncedAt, now)) return null;

  return (
    <StatusBanner
      variant="stale"
      message={t("stale.lastUpdatedWithThreshold", {
        time: formatSyncTime(syncedAt, now, locale),
        interval: SYNC_INTERVAL_HOURS,
        threshold: STALE_THRESHOLD_HOURS,
      })}
    />
  );
}
