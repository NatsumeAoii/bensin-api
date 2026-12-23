import { useEffect, useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { useTranslation } from "@/i18n";
import { ApiError } from "@/api/client";
import { getApiErrorMessageKey, isTransientError } from "@/utils/api-error";

interface ErrorStateProps {
  message: string | ApiError;
  onRetry: () => void;
  disabled?: boolean;
  /** Optional secondary recovery action (e.g. clear-cache on a stale chunk). */
  secondaryAction?: { label: string; onClick: () => void };
}

function initialCountdownSeconds(
  message: string | ApiError,
  disabled: boolean
): number {
  if (disabled || !(message instanceof ApiError)) return 0;
  if (!isTransientError(message)) return 0;
  const retryAfterMs = message.retryAfterMs ?? 0;
  return retryAfterMs > 0 ? Math.ceil(retryAfterMs / 1000) : 0;
}

/**
 * Error message paired with a retry button. `role="alert"` already implies
 * an assertive live region, so no redundant `aria-live` is set (S25).
 *
 * A cancelled request never shows a retry prompt (the user navigated away
 * on purpose). For transient errors carrying a server `Retry-After` hint,
 * the retry button counts down instead of inviting an immediate retry the
 * server just asked us to defer (UT-01).
 */
export function ErrorState({
  message,
  onRetry,
  disabled = false,
  secondaryAction,
}: ErrorStateProps) {
  const { t } = useTranslation();
  const safeMessage =
    message instanceof ApiError ? t(getApiErrorMessageKey(message)) : message;
  const isCancelled =
    message instanceof ApiError && message.code === "CANCELLED";

  const [countdownSeconds, setCountdownSeconds] = useState(() =>
    initialCountdownSeconds(message, disabled)
  );

  useEffect(() => {
    if (countdownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCountdownSeconds((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdownSeconds]);

  const retryDisabled = disabled || countdownSeconds > 0;
  const retryLabel =
    countdownSeconds > 0
      ? t("error.retryIn", { seconds: countdownSeconds })
      : disabled
        ? t("error.retryLater")
        : t("error.retry");

  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-[12px] rounded-[14px] border border-red-200 bg-red-50/50 p-4 text-center dark:border-red-900/40 dark:bg-red-950/20"
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-[14px] bg-red-100 dark:bg-red-950/50">
        <AlertTriangle
          className="h-7 w-7 text-red-500 dark:text-red-400"
          aria-hidden="true"
        />
      </div>
      <div className="space-y-[3px]">
        <p className="text-base font-semibold text-stone-800 dark:text-stone-200">
          {t("error.title")}
        </p>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          {safeMessage}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-0.5">
        {!isCancelled && (
          <button
            type="button"
            onClick={onRetry}
            disabled={retryDisabled}
            className="inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-[9px] bg-orange-700 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw size={16} aria-hidden="true" />
            {retryLabel}
          </button>
        )}
        {secondaryAction && (
          <button
            type="button"
            onClick={secondaryAction.onClick}
            className="inline-flex min-h-[44px] min-w-[44px] items-center rounded-[9px] border border-red-300 bg-white/70 px-2.5 py-1.5 text-sm font-semibold text-red-700 transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:border-red-800 dark:bg-red-950/30 dark:text-red-300"
          >
            {secondaryAction.label}
          </button>
        )}
      </div>
    </div>
  );
}
