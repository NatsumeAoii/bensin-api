import { Link } from "react-router";
import { ArrowLeft, Flag, MapPin, Search, X } from "lucide-react";
import { useTranslation } from "@/i18n";
import { buildBrokenLinkMailto } from "@/features/locations/location";

interface LocationNotFoundProps {
  /** When the caller owns list filters, offer a one-click reset (CMPX-29). */
  onClearFilters?: () => void;
}

export function LocationNotFound({ onClearFilters }: LocationNotFoundProps) {
  const { t } = useTranslation();
  const currentUrl = typeof window === "undefined" ? "" : window.location.href;

  return (
    <div className="flex flex-col items-center justify-center gap-[12px] rounded-[14px] border border-dashed border-stone-300 bg-stone-50 p-4 text-center dark:border-stone-700 dark:bg-stone-900/60">
      <div className="flex h-14 w-14 items-center justify-center rounded-[10px] bg-stone-100 dark:bg-stone-800">
        <MapPin
          className="h-7 w-7 text-stone-500 dark:text-stone-500"
          aria-hidden="true"
        />
      </div>
      <div className="space-y-0.5">
        <h1 className="text-xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
          {t("location.notFoundTitle")}
        </h1>
        <p className="max-w-sm text-[13px] leading-relaxed text-stone-600 dark:text-stone-400">
          {t("location.notFoundDesc")}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-0.5">
        <Link
          to="/lokasi"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[9px] bg-orange-700 px-3 py-1.5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(28,25,23,0.12)] transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {t("location.viewAllLocations")}
        </Link>
        <Link
          to="/lokasi/cari"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[9px] border border-stone-300 bg-white px-3 py-1.5 text-sm font-semibold text-stone-700 transition-colors hover:border-stone-400 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:border-stone-600 dark:hover:text-white"
        >
          <Search size={16} aria-hidden="true" />
          {t("location.searchOtherLocations")}
        </Link>
        {onClearFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[9px] border border-stone-300 bg-white px-3 py-1.5 text-sm font-semibold text-stone-700 transition-colors hover:border-stone-400 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:border-stone-600 dark:hover:text-white"
          >
            <X size={16} aria-hidden="true" />
            {t("location.clearFilters")}
          </button>
        )}
        <a
          href={buildBrokenLinkMailto(currentUrl)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-sm font-semibold text-stone-600 transition-colors hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-300 dark:hover:text-white"
        >
          <Flag size={15} aria-hidden="true" />
          {t("location.reportBrokenLink")}
        </a>
      </div>
    </div>
  );
}
