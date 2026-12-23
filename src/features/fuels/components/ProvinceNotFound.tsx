import { Link } from "react-router";
import { MapPin, ArrowLeft } from "lucide-react";
import { useTranslation } from "@/i18n";

/**
 * Shared "province not found" panel used for both an invalid slug and a 404
 * response. Kept in one place so both paths stay visually and behaviorally
 * identical.
 */
export function ProvinceNotFound() {
  const { t } = useTranslation();

  return (
    <div>
      <div className="flex flex-col items-center justify-center gap-[12px] rounded-[14px] border border-dashed border-stone-300 bg-stone-50/60 p-4 text-center dark:border-stone-700 dark:bg-stone-900/60">
        <div className="flex h-14 w-14 items-center justify-center rounded-[14px] bg-stone-100 dark:bg-stone-800">
          <MapPin
            className="h-7 w-7 text-stone-500 dark:text-stone-500"
            aria-hidden="true"
          />
        </div>
        <div className="space-y-0.5">
          <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">
            {t("notFound.provinceTitle")}
          </h1>
          <p className="text-[13.5px] text-stone-600 dark:text-stone-400">
            {t("notFound.provinceDesc")}
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[9px] bg-orange-700 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {t("notFound.backToList")}
        </Link>
      </div>
    </div>
  );
}
