import { ExternalLink } from "lucide-react";
import type { LocationRecord } from "@/types/location";
import { buildMapsSearchUrl, isUsableAddress } from "@/utils/location";
import { useTranslation } from "@/i18n";

interface LocationAddressCellProps {
  record: LocationRecord;
  onOpen: (record: LocationRecord) => void;
  fallback?: string;
}

/**
 * The address is the action: the address text and the visible "Cari di Maps"
 * chip share one anchor. A separate Detail button opens the location sheet.
 */
export function LocationAddressCell({
  record,
  onOpen,
  fallback,
}: LocationAddressCellProps) {
  const { t } = useTranslation();
  const mapsUrl = buildMapsSearchUrl(record);
  const usable = isUsableAddress(record.address);
  const fallbackLabel = fallback ?? t("location.noAddress");

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5">
      {usable && mapsUrl ? (
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={t("location.mapsTitle")}
          className="group inline-flex max-w-full flex-wrap items-baseline gap-x-2 gap-y-1 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
        >
          <span className="text-[13px] leading-6 text-stone-600 underline decoration-stone-300 underline-offset-[3px] transition-colors group-hover:text-stone-900 group-hover:decoration-orange-500 dark:text-stone-400 dark:decoration-stone-600 dark:group-hover:text-stone-200">
            {record.address}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 text-[10.5px] font-semibold text-orange-700 transition-colors group-hover:bg-orange-100 dark:bg-orange-950/40 dark:text-orange-300 dark:group-hover:bg-orange-900/40">
            {t("location.mapsAction")}
            <ExternalLink size={10} aria-hidden="true" />
          </span>
        </a>
      ) : (
        <span
          className="text-[13px] italic leading-6 text-stone-500 dark:text-stone-400"
          title={t("location.addressUnavailable")}
        >
          {fallbackLabel}
        </span>
      )}

      <button
        type="button"
        onClick={() => onOpen(record)}
        aria-label={t("location.detailAria", { name: record.title })}
        className="inline-flex min-h-[32px] items-center rounded-md border border-stone-200 bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold text-stone-600 transition-colors hover:border-stone-300 hover:bg-stone-200 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:bg-stone-700 dark:hover:text-white"
      >
        {t("location.openDetail")}
      </button>
    </div>
  );
}
