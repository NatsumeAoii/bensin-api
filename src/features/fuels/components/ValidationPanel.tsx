import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { LocationSummaryResponse } from "@/types/locations/location";
import { formatLocationCount } from "@/features/locations/location";
import { useTranslation } from "@/i18n";

/**
 * Cross-check panel for the location directory (extracted from OverviewPage
 * so the page file stays a composition of section components).
 */
export function ValidationPanel({
  summary,
}: {
  summary: LocationSummaryResponse;
}) {
  const { t, locale } = useTranslation();
  const { validation } = summary;

  return (
    <div className="rounded-[14px] border border-stone-200 bg-stone-50 p-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none">
      <div className="flex flex-wrap items-start justify-between gap-[7.5px]">
        <div>
          <h3 className="text-sm font-bold text-stone-900 dark:text-white">
            {validation.all_ok
              ? t("overview.validationAllOk")
              : t("overview.validationMismatch")}
          </h3>
          <p className="mt-0.5 text-[12.5px] text-stone-500 dark:text-stone-400">
            {t("overview.validationSource", { source: validation.source })}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-[3px] rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
            validation.all_ok
              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
              : "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300"
          }`}
        >
          {validation.all_ok ? (
            <CheckCircle2 size={12} aria-hidden="true" />
          ) : (
            <AlertTriangle size={12} aria-hidden="true" />
          )}
          {validation.all_ok
            ? t("location.validationOk")
            : t("location.validationCheck")}
        </span>
      </div>

      <div className="mt-1.5 divide-y divide-stone-200 dark:divide-stone-800">
        {validation.checks.map((check) => (
          <div
            key={check.name}
            className="flex items-center gap-0.5 py-1.5 text-[13px]"
          >
            {check.ok ? (
              <CheckCircle2
                size={14}
                className="shrink-0 text-emerald-500"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle
                size={14}
                className="shrink-0 text-amber-500"
                aria-hidden="true"
              />
            )}
            <span className="min-w-0 flex-1 text-stone-600 dark:text-stone-300">
              {check.name}
              {check.excluded ? (
                <span className="ml-1 rounded-[5px] bg-stone-100 px-1 py-0.5 text-[10px] font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-400">
                  {t("location.excluded", { count: check.excluded })}
                </span>
              ) : null}
            </span>
            <span className="shrink-0 font-mono text-[12.5px] font-semibold tabular-nums text-stone-700 dark:text-stone-200">
              {formatLocationCount(check.actual, locale)} /{" "}
              {formatLocationCount(check.expected, locale)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
