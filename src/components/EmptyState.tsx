import { SearchX } from "lucide-react";

interface EmptyStateAction {
  label: string;
  onClick: () => void;
}

interface EmptyStateProps {
  message: string;
  action?: EmptyStateAction;
}

/**
 * Displays an empty state with a branded icon, message, and optional action CTA.
 * Used when data is fetched successfully but contains no results.
 */
export function EmptyState({ message, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-5 rounded-[14px] border border-dashed border-stone-300 bg-stone-50/60 p-10 text-center dark:border-stone-700 dark:bg-stone-900/60">
      <div className="flex h-14 w-14 items-center justify-center rounded-[14px] bg-stone-100 dark:bg-stone-800">
        <SearchX
          className="h-7 w-7 text-stone-400 dark:text-stone-500"
          aria-hidden="true"
        />
      </div>
      <p className="max-w-sm text-[13.5px] font-medium text-stone-600 dark:text-stone-400">
        {message}
      </p>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="min-h-[44px] min-w-[44px] rounded-[9px] border border-stone-200 bg-stone-50 px-4 py-2 text-[13px] font-semibold text-stone-700 transition-colors hover:border-orange-300 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-orange-700 dark:hover:text-orange-300"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
