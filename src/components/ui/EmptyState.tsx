import type { ReactNode } from "react";
import { SearchX } from "lucide-react";

export interface EmptyStateAction {
  label: string;
  onClick: () => void;
}

interface EmptyStateProps {
  message: string;
  /** Optional heading above the message (renders as h2). */
  title?: string;
  /** Icon slot; defaults to the search-miss glyph. Pass any node for custom art. */
  icon?: ReactNode;
  action?: EmptyStateAction;
  /** Secondary recovery action (e.g. "view all" next to "clear filters"). */
  secondaryAction?: EmptyStateAction;
}

const buttonClass =
  "min-h-[44px] min-w-[44px] rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[13px] font-semibold text-stone-700 transition-colors hover:border-orange-300 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-orange-700 dark:hover:text-orange-300";

/**
 * Empty state with recovery actions (CMP-06). Every use should offer at
 * least one next step: pass `action` (primary) and, for filter misses,
 * a `secondaryAction` such as "view all".
 */
export function EmptyState({
  message,
  title,
  icon,
  action,
  secondaryAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-[9px] rounded-[14px] border border-dashed border-stone-300 bg-stone-50/60 p-4 text-center dark:border-stone-700 dark:bg-stone-900/60">
      <div className="flex h-14 w-14 items-center justify-center rounded-[14px] bg-stone-100 dark:bg-stone-800">
        {icon ?? (
          <SearchX
            className="h-7 w-7 text-stone-500 dark:text-stone-500"
            aria-hidden="true"
          />
        )}
      </div>
      {title && (
        <h2 className="text-[15px] font-semibold text-stone-800 dark:text-stone-100">
          {title}
        </h2>
      )}
      <p className="max-w-sm text-[13.5px] font-medium text-stone-600 dark:text-stone-400">
        {message}
      </p>
      {(action || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-0.5">
          {action && (
            <button
              type="button"
              onClick={action.onClick}
              className={buttonClass}
            >
              {action.label}
            </button>
          )}
          {secondaryAction && (
            <button
              type="button"
              onClick={secondaryAction.onClick}
              className="min-h-[44px] min-w-[44px] rounded-[9px] px-2.5 py-1.5 text-[13px] font-semibold text-stone-600 transition-colors hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-400 dark:hover:text-orange-300"
            >
              {secondaryAction.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
