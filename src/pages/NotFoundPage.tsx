import { Link } from "react-router";
import { MapPin, ArrowLeft } from "lucide-react";
import { useDocumentTitle } from "@/utils/use-document-title";
import { useTranslation } from "@/i18n";

/**
 * 404 Not Found page — displayed when no route matches.
 * Offers a clear message and a link back to the home page.
 */
export default function NotFoundPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("notFound.title"));

  return (
    <div className="flex items-center justify-center py-16">
      <div className="flex flex-col items-center gap-6 rounded-[14px] border border-dashed border-stone-300 bg-stone-50/60 p-12 text-center dark:border-stone-700 dark:bg-stone-900/60">
        {/* Icon */}
        <div className="flex h-16 w-16 items-center justify-center rounded-[14px] bg-orange-50 dark:bg-orange-950/40">
          <MapPin
            className="h-8 w-8 text-orange-500 dark:text-orange-400"
            aria-hidden="true"
          />
        </div>

        {/* Message */}
        <div className="space-y-2">
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900 dark:text-white">
            404
          </h1>
          <p className="text-base font-medium text-stone-700 dark:text-stone-300">
            {t("notFound.heading")}
          </p>
          <p className="max-w-xs text-[13.5px] text-stone-500 dark:text-stone-400">
            {t("notFound.description")}
          </p>
        </div>

        {/* CTA */}
        <Link
          to="/"
          className="inline-flex min-h-[40px] items-center gap-2 rounded-[9px] bg-orange-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {t("notFound.backHome")}
        </Link>
      </div>
    </div>
  );
}
