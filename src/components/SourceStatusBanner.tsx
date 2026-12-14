import { StatusBanner } from "@/components/ui/StatusBanner";
import { useTranslation } from "@/i18n";
import { formatSyncTime } from "@/utils/date";

interface SourceStatusBannerProps {
  status?: "fresh" | "fallback";
  sourceSnapshotAt?: string | null;
}

/**
 * Renders the upstream source state (CMPX-12): a success banner when the
 * snapshot is fresh from source, a warning naming the snapshot time when
 * the pipeline fell back to a previous snapshot. Wired into the province
 * detail and national surfaces, which carry `source_status`.
 */
export function SourceStatusBanner({
  status,
  sourceSnapshotAt,
}: SourceStatusBannerProps) {
  const { t, locale } = useTranslation();

  const snapshotDate = sourceSnapshotAt ? new Date(sourceSnapshotAt) : null;
  const hasValidSnapshotDate =
    snapshotDate !== null && !Number.isNaN(snapshotDate.getTime());
  const readableSnapshotTime = hasValidSnapshotDate
    ? formatSyncTime(sourceSnapshotAt as string, new Date(), locale)
    : null;

  if (status === "fallback") {
    return (
      <StatusBanner
        variant="warning"
        message={t("freshness.fallback", {
          time: readableSnapshotTime ?? t("freshness.unknownTime"),
        })}
      />
    );
  }
  if (status === "fresh") {
    return (
      <StatusBanner
        variant="success"
        message={
          readableSnapshotTime
            ? t("freshness.freshAt", { time: readableSnapshotTime })
            : t("freshness.fresh")
        }
      />
    );
  }
  return null;
}
