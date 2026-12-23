import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useTranslation } from "@/i18n";
import { STORAGE_WRITE_FAILED_EVENT } from "@/utils/storage-notice";

/**
 * Non-blocking notice shown once when localStorage writes are blocked
 * (private mode / quota full) — R-14. Settings still apply in memory;
 * only persistence is lost, and the copy says exactly that.
 */
export function StorageWriteNotice() {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const show = () => setVisible(true);
    window.addEventListener(STORAGE_WRITE_FAILED_EVENT, show);
    return () => window.removeEventListener(STORAGE_WRITE_FAILED_EVENT, show);
  }, []);

  if (!visible) {
    return null;
  }

  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-12 z-[600] mx-auto flex max-w-md items-start gap-[7.5px] rounded-[12px] border border-amber-300 bg-amber-50 px-2.5 py-2 text-sm text-amber-900 shadow-lg sm:bottom-2.5 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
    >
      <p className="flex-1 leading-snug">{t("shell.storageUnavailable")}</p>
      <button
        type="button"
        aria-label={t("shell.dismiss")}
        onClick={() => setVisible(false)}
        className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[9px] transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:hover:bg-amber-900"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
