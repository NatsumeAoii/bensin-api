import { Link } from "react-router";
import { ArrowLeft, MapPin } from "lucide-react";
import { useTranslation } from "@/i18n";

export function LocationNotFound() {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-center justify-center gap-5 rounded-[14px] border border-dashed border-stone-300 bg-stone-50 p-12 text-center dark:border-stone-700 dark:bg-stone-900/60">
      <div className="flex h-14 w-14 items-center justify-center rounded-[10px] bg-stone-100 dark:bg-stone-800">
        <MapPin
          className="h-7 w-7 text-stone-400 dark:text-stone-500"
          aria-hidden="true"
        />
      </div>
      <div className="space-y-2">
        <h1 className="text-xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
          {t("location.notFoundTitle")}
        </h1>
        <p className="max-w-sm text-[13px] leading-relaxed text-stone-600 dark:text-stone-400">
          {t("location.notFoundDesc")}
        </p>
      </div>
      <Link
        to="/lokasi"
        className="inline-flex min-h-[44px] items-center gap-2 rounded-[9px] bg-orange-700 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(28,25,23,0.12)] transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        {t("location.backToDirectory")}
      </Link>
    </div>
  );
}
