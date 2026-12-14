import { useEffect, useRef, useState } from "react";
import { AlertCircle, Check, Copy } from "lucide-react";
import { useTranslation } from "@/i18n";
import { copyText } from "@/components/ui/copy-text";

interface CopyButtonProps {
  text: string;
  /** Visible label; defaults to the localized "Copy". */
  label?: string;
  /** Accessible name; defaults to the visible label. */
  ariaLabel?: string;
  className?: string;
}

type CopyStatus = "idle" | "copied" | "failed";

/**
 * Copy-to-clipboard button (CMP-04): brief "Copied" confirmation, distinct
 * failure state, textarea fallback on non-secure origins (via copyText).
 */
export function CopyButton({
  text,
  label,
  ariaLabel,
  className,
}: CopyButtonProps) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<CopyStatus>("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopy() {
    const ok = await copyText(text);
    setStatus(ok ? "copied" : "failed");
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setStatus("idle"), ok ? 2000 : 3000);
  }

  const visibleLabel =
    status === "copied"
      ? t("copy.copied")
      : status === "failed"
        ? t("copy.failed")
        : (label ?? t("copy.label"));
  const Icon =
    status === "copied" ? Check : status === "failed" ? AlertCircle : Copy;

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={ariaLabel ?? visibleLabel}
      aria-live="polite"
      className={`inline-flex min-h-[44px] items-center gap-[3px] rounded-full border border-stone-200 bg-stone-50 px-3.5 py-1.5 text-[12.5px] font-semibold text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white ${className ?? ""}`}
    >
      <Icon size={13} aria-hidden="true" />
      <span
        className={
          status === "copied"
            ? "text-emerald-600 dark:text-emerald-400"
            : status === "failed"
              ? "text-red-600 dark:text-red-400"
              : undefined
        }
      >
        {visibleLabel}
      </span>
    </button>
  );
}
