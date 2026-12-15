import { useEffect, useRef, useState } from "react";
import { Share2, Check, AlertCircle } from "lucide-react";
import { useTranslation } from "@/i18n";
import { copyText } from "@/components/ui/copy-text";

interface ShareButtonProps {
  title: string;
  text: string;
}

type ShareStatus = "idle" | "copied" | "error";

/**
 * Share button — uses the native Web Share API when available, otherwise
 * copies the URL. Dismissing the share sheet (AbortError) is silent and
 * copies nothing; a genuine share failure surfaces an error state instead
 * of silently falling through to a clipboard copy the user did not ask
 * for (CMPX-17).
 */
export function ShareButton({ title, text }: ShareButtonProps) {
  const [status, setStatus] = useState<ShareStatus>("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { t } = useTranslation();

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function scheduleReset(ms: number) {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setStatus("idle"), ms);
  }

  async function handleShare() {
    const shareData = {
      title,
      text,
      url: window.location.href,
    };

    if (navigator.share && canUseNativeShare()) {
      try {
        await navigator.share(shareData);
        return;
      } catch (error) {
        // User dismissed the share sheet — not an error, copy nothing.
        if (error instanceof Error && error.name === "AbortError") return;
        // Genuine failure: say so, do not silently copy instead.
        setStatus("error");
        scheduleReset(3000);
        return;
      }
    }

    const ok = await copyText(window.location.href);
    if (ok) {
      setStatus("copied");
      scheduleReset(2000);
    } else {
      setStatus("error");
      scheduleReset(3000);
    }
  }

  const config = {
    idle: { Icon: Share2, label: t("share.label"), srLabel: t("share.label") },
    copied: {
      Icon: Check,
      label: t("share.copied"),
      srLabel: t("share.linkCopied"),
    },
    error: {
      Icon: AlertCircle,
      label: t("share.copyFailed"),
      srLabel: t("share.copyLinkFailed"),
    },
  }[status];

  const { Icon } = config;

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label={config.srLabel}
      className="inline-flex min-h-[44px] items-center gap-[3px] rounded-full border border-stone-200 bg-stone-50 px-3.5 py-1.5 text-[12.5px] font-semibold text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white"
    >
      <Icon size={13} aria-hidden="true" />
      <span
        className={
          status === "copied"
            ? "text-emerald-600 dark:text-emerald-400"
            : status === "error"
              ? "text-red-600 dark:text-red-400"
              : undefined
        }
      >
        {config.label}
      </span>
    </button>
  );
}

/**
 * Heuristic: native share is mainly useful on mobile/tablet touch devices.
 * On desktop, clipboard copy is more predictable.
 */
function canUseNativeShare(): boolean {
  if (typeof navigator === "undefined" || !navigator.share) return false;
  return "ontouchstart" in window || navigator.maxTouchPoints > 0;
}
