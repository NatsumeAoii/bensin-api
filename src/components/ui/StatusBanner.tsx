import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Clock, Info } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type StatusBannerVariant =
  "warning" | "success" | "info" | "error" | "stale";

export interface StatusBannerAction {
  label: string;
  onClick?: () => void;
  /** When set, renders an anchor instead of a button. */
  href?: string;
}

interface StatusBannerProps {
  variant?: StatusBannerVariant;
  icon?: LucideIcon;
  message: ReactNode;
  action?: StatusBannerAction;
  linkAction?: StatusBannerAction;
}

const variantStyles: Record<
  StatusBannerVariant,
  { box: string; chip: string; iconText: string; text: string }
> = {
  warning: {
    box: "border-amber-200 bg-amber-50 dark:border-amber-800/50 dark:bg-amber-950/30",
    chip: "bg-amber-100 dark:bg-amber-900/50",
    iconText: "text-amber-600 dark:text-amber-400",
    text: "text-amber-800 dark:text-amber-200",
  },
  stale: {
    box: "border-amber-200 bg-amber-50 dark:border-amber-800/50 dark:bg-amber-950/30",
    chip: "bg-amber-100 dark:bg-amber-900/50",
    iconText: "text-amber-600 dark:text-amber-400",
    text: "text-amber-800 dark:text-amber-200",
  },
  success: {
    box: "border-emerald-200 bg-emerald-50 dark:border-emerald-900/50 dark:bg-emerald-950/20",
    chip: "bg-emerald-100 dark:bg-emerald-950/50",
    iconText: "text-emerald-600 dark:text-emerald-400",
    text: "text-emerald-800 dark:text-emerald-200",
  },
  info: {
    box: "border-stone-200 bg-stone-100/70 dark:border-stone-700 dark:bg-stone-900",
    chip: "bg-stone-200 dark:bg-stone-800",
    iconText: "text-stone-600 dark:text-stone-300",
    text: "text-stone-700 dark:text-stone-200",
  },
  error: {
    box: "border-red-200 bg-red-50/70 dark:border-red-900/40 dark:bg-red-950/20",
    chip: "bg-red-100 dark:bg-red-950/50",
    iconText: "text-red-500 dark:text-red-400",
    text: "text-red-800 dark:text-red-200",
  },
};

const defaultIcon: Record<StatusBannerVariant, LucideIcon> = {
  warning: AlertTriangle,
  stale: Clock,
  success: CheckCircle2,
  info: Info,
  error: AlertTriangle,
};

const actionClass =
  "shrink-0 rounded-full border border-current/30 bg-white/60 px-3 py-1.5 text-[12px] font-semibold transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:bg-stone-900/40 dark:hover:bg-stone-900/70";

/**
 * The one banner system (CMP-07 / CMPX-15): source freshness, stale-data,
 * stale-time, and generic warnings all render through here so markup and
 * live-region behavior stay identical. Meaning is never carried by color
 * alone: every variant pairs an icon with text.
 */
export function StatusBanner({
  variant = "warning",
  icon,
  message,
  action,
  linkAction,
}: StatusBannerProps) {
  const styles = variantStyles[variant];
  const Icon = icon ?? defaultIcon[variant];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center gap-[7.5px] rounded-[14px] border px-4 py-3 ${styles.box}`}
    >
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] ${styles.chip}`}
      >
        <Icon size={16} aria-hidden="true" className={styles.iconText} />
      </div>
      <p
        className={`flex-1 text-[13px] font-medium leading-relaxed ${styles.text}`}
      >
        {message}
      </p>
      {linkAction &&
        (linkAction.href ? (
          // Plain anchor (not router Link) so banners render outside a
          // Router context too (isolated tests, error shells). Callers
          // pass a base-aware href; navigation is a full load to the
          // route shell, which the static host serves with a 200.
          <a href={linkAction.href} className={actionClass}>
            {linkAction.label}
          </a>
        ) : (
          <button
            type="button"
            onClick={linkAction.onClick}
            className={actionClass}
          >
            {linkAction.label}
          </button>
        ))}
      {action && (
        <button type="button" onClick={action.onClick} className={actionClass}>
          {action.label}
        </button>
      )}
    </div>
  );
}
