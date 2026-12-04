import { RefreshCw } from "lucide-react";
import { useTranslation } from "@/i18n";

interface RefreshButtonProps {
  onRefresh: () => void;
  loading: boolean;
}

/**
 * Manual refresh button — allows users to force a data re-fetch.
 * Shows a spinning animation while loading.
 */
export function RefreshButton({ onRefresh, loading }: RefreshButtonProps) {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      onClick={onRefresh}
      disabled={loading}
      aria-label={t("refresh.label")}
      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-stone-200 bg-stone-50 text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-400 dark:hover:border-stone-600 dark:hover:text-white"
    >
      <RefreshCw
        size={16}
        aria-hidden="true"
        className={loading ? "animate-spin" : ""}
      />
    </button>
  );
}
