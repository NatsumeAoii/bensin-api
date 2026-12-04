import { AlertTriangle, RefreshCw } from "lucide-react";
import { useTranslation } from "@/i18n";
import { ApiError } from "@/api/client";
import { getApiErrorMessageKey } from "@/utils/api-error";

interface ErrorStateProps {
  message: string | ApiError;
  onRetry: () => void;
  disabled?: boolean;
}

/**
 * Displays an error message paired with a retry button.
 * Uses aria-live="assertive" to announce errors to screen readers immediately.
 */
export function ErrorState({
  message,
  onRetry,
  disabled = false,
}: ErrorStateProps) {
  const { t } = useTranslation();
  const safeMessage =
    message instanceof ApiError ? t(getApiErrorMessageKey(message)) : message;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="flex flex-col items-center justify-center gap-5 rounded-[14px] border border-red-200 bg-red-50/50 p-10 text-center dark:border-red-900/40 dark:bg-red-950/20"
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-[14px] bg-red-100 dark:bg-red-950/50">
        <AlertTriangle
          className="h-7 w-7 text-red-500 dark:text-red-400"
          aria-hidden="true"
        />
      </div>
      <div className="space-y-1.5">
        <p className="text-base font-semibold text-stone-800 dark:text-stone-200">
          {t("error.title")}
        </p>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          {safeMessage}
        </p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        disabled={disabled}
        className="inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-[9px] bg-orange-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RefreshCw size={16} aria-hidden="true" />
        {disabled ? t("error.retryLater") : t("error.retry")}
      </button>
    </div>
  );
}
