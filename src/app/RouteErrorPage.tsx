import { Link, isRouteErrorResponse, useRouteError } from "react-router";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";
import { useTranslation } from "@/i18n";

/**
 * Route-level error surface (R-04). Wired as `errorElement` on the root
 * route, so a render/loader error in any page shows this instead of
 * taking down the whole shell via the global AppErrorBoundary (which
 * remains the last resort for non-router crashes). Chunk-load failures
 * still surface through ChunkErrorBoundary's reload flow — the two
 * paths stay distinguishable.
 */
export function RouteErrorPage() {
  const { t } = useTranslation();
  const error = useRouteError();

  const isNotFound = isRouteErrorResponse(error) && error.status === 404;
  const heading = isNotFound ? t("error.notFound") : t("error.appProblem");

  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-50 px-2.5 dark:bg-stone-950">
      <div className="flex max-w-md flex-col items-center gap-[12px] rounded-[14px] border border-red-200 bg-red-50/50 p-4 text-center dark:border-red-900/40 dark:bg-red-950/20">
        <div className="flex h-14 w-14 items-center justify-center rounded-[14px] bg-red-100 dark:bg-red-950/50">
          <AlertTriangle
            className="h-7 w-7 text-red-500 dark:text-red-400"
            aria-hidden="true"
          />
        </div>
        <div className="space-y-[3px]">
          <h1 className="text-base font-semibold text-stone-800 dark:text-stone-200">
            {heading}
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            {t("error.unexpected")}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-[7.5px]">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-[9px] bg-orange-700 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
          >
            <RefreshCw size={16} aria-hidden="true" />
            {t("error.reload")}
          </button>
          <Link
            to="/"
            className="inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-[9px] border border-stone-300 px-3 py-1.5 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <Home size={16} aria-hidden="true" />
            {t("nav.home")}
          </Link>
        </div>
      </div>
    </div>
  );
}
