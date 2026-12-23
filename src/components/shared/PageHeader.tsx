import type { ReactNode } from "react";
import { Link } from "react-router";
import { Tooltip } from "@/components/ui/Tooltip";

export interface PageCrumb {
  label: string;
  to?: string;
}

export interface PageBadge {
  label: string;
  tone?: "brand" | "neutral" | "success" | "warn";
  to?: string;
  /** Optional explanation shown via ui/Tooltip on hover/focus (CMP-05). */
  tooltip?: string;
}

interface PageHeaderProps {
  crumbs?: PageCrumb[];
  breadcrumbLabel?: string;
  eyebrow?: string;
  title: string;
  lede?: string;
  badges?: PageBadge[];
  action?: ReactNode;
  /** Updated/stale meta row under the lede (CMPX-18). */
  meta?: ReactNode;
}

const badgeToneClass: Record<NonNullable<PageBadge["tone"]>, string> = {
  brand:
    "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-900/60 dark:bg-orange-950/30 dark:text-orange-300",
  neutral:
    "border-stone-200 bg-stone-100 text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300",
  success:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300",
  warn: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300",
};

const badgeBaseClass =
  "inline-flex items-center rounded-full border px-1.5 py-0.5 text-xs font-semibold";

/**
 * Shared editorial header (CMPX-18): one h1 per page, breadcrumb slot with
 * aria-current on the current crumb, lede, updated/stale meta row, badges,
 * and an action slot. SectionHead provides the h2 level below it.
 */
export function PageHeader({
  crumbs,
  breadcrumbLabel = "Breadcrumb",
  eyebrow,
  title,
  lede,
  badges,
  action,
  meta,
}: PageHeaderProps) {
  return (
    <div className="pb-3">
      {crumbs && crumbs.length > 0 && (
        <nav
          aria-label={breadcrumbLabel}
          className="mb-3 flex flex-wrap items-center gap-[3px] text-[13px] text-stone-500 dark:text-stone-400"
        >
          {crumbs.map((crumb, index) => (
            <span key={`${crumb.label}-${index}`} className="contents">
              {index > 0 && (
                <span
                  aria-hidden="true"
                  className="text-stone-300 dark:text-stone-600"
                >
                  /
                </span>
              )}
              {crumb.to ? (
                <Link
                  to={crumb.to}
                  className="font-medium text-stone-600 transition-colors hover:text-orange-700 dark:text-stone-400 dark:hover:text-orange-400"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span
                  aria-current={
                    index === crumbs.length - 1 ? "page" : undefined
                  }
                  className="font-semibold text-stone-700 dark:text-stone-200"
                >
                  {crumb.label}
                </span>
              )}
            </span>
          ))}
        </nav>
      )}

      <div className="flex flex-col gap-[9px] sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-orange-800 dark:text-orange-400">
              {eyebrow}
            </p>
          )}
          <h1 className="text-3xl font-extrabold tracking-tight text-stone-900 dark:text-white sm:text-4xl">
            {title}
          </h1>
          {lede && (
            <p className="mt-1.5 max-w-[66ch] text-[15px] leading-7 text-stone-600 dark:text-stone-400">
              {lede}
            </p>
          )}
          {meta && (
            <div className="mt-2 text-[13px] text-stone-500 dark:text-stone-400">
              {meta}
            </div>
          )}
          {badges && badges.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-0.5">
              {badges.map((badge) => {
                const badgeEl = badge.to ? (
                  <Link
                    key={badge.label}
                    to={badge.to}
                    className={`${badgeBaseClass} transition-colors hover:border-orange-300 hover:text-orange-800 dark:hover:border-orange-700 dark:hover:text-orange-200 ${badgeToneClass[badge.tone ?? "neutral"]}`}
                  >
                    {badge.label}
                  </Link>
                ) : (
                  <span
                    key={badge.label}
                    className={`${badgeBaseClass} ${badgeToneClass[badge.tone ?? "neutral"]}`}
                  >
                    {badge.label}
                  </span>
                );
                return badge.tooltip ? (
                  <Tooltip key={badge.label} label={badge.tooltip}>
                    {badgeEl}
                  </Tooltip>
                ) : (
                  badgeEl
                );
              })}
            </div>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </div>
  );
}
