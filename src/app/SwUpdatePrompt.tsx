import { useEffect, useRef, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { useTranslation } from "@/i18n";
import {
  activateWaitingWorker,
  registerServiceWorker,
} from "@/utils/service-worker";

const RELOADED_KEY = "pertamindex:sw-update-reloaded";

/**
 * "New version available" prompt (R-02). A waiting worker is offered —
 * never auto-activated — so a tab mid-task is not reloaded under the
 * user. Tapping reload sends `SKIP_WAITING`; the subsequent
 * `controllerchange` reloads exactly once (sessionStorage sentinel
 * guards against reload loops when caches disagree).
 */
export function SwUpdatePrompt() {
  const { t } = useTranslation();
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(
    null
  );
  const [dismissed, setDismissed] = useState(false);
  const reloadedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const onControllerChange = () => {
      if (reloadedRef.current) {
        return;
      }
      let alreadyReloaded = false;
      try {
        alreadyReloaded = window.sessionStorage.getItem(RELOADED_KEY) === "1";
        if (!alreadyReloaded) {
          window.sessionStorage.setItem(RELOADED_KEY, "1");
        }
      } catch {
        // Storage blocked: the in-page ref guard above still prevents
        // a reload loop within this tab.
      }
      if (alreadyReloaded) {
        return;
      }
      reloadedRef.current = true;
      window.location.reload();
    };

    void registerServiceWorker().then((reg) => {
      if (cancelled || !reg) {
        return;
      }
      // A worker may already be waiting from a previous tab/session.
      if (reg.waiting && navigator.serviceWorker.controller) {
        setWaitingWorker(reg.waiting);
      }
      reg.addEventListener("updatefound", () => {
        const installing = reg.installing;
        if (!installing) {
          return;
        }
        installing.addEventListener("statechange", () => {
          // `installed` + an existing controller = update, not first
          // install. First installs activate without prompting.
          if (
            installing.state === "installed" &&
            navigator.serviceWorker.controller
          ) {
            setWaitingWorker(installing);
          }
        });
      });
    });

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener(
        "controllerchange",
        onControllerChange
      );
    }
    return () => {
      cancelled = true;
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener(
          "controllerchange",
          onControllerChange
        );
      }
    };
  }, []);

  if (!waitingWorker || dismissed) {
    return null;
  }

  return (
    <div
      role="status"
      className="animate-enter-rise fixed inset-x-4 bottom-12 z-[600] mx-auto flex max-w-md items-center gap-[7.5px] rounded-[12px] border border-stone-200 bg-white px-2.5 py-2 text-sm shadow-lg sm:bottom-2.5 dark:border-stone-700 dark:bg-stone-900"
    >
      <p className="flex-1 font-medium text-stone-800 dark:text-stone-100">
        {t("shell.newVersion")}
      </p>
      <button
        type="button"
        onClick={() => activateWaitingWorker(waitingWorker)}
        className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[9px] bg-orange-700 px-2.5 py-1.5 font-semibold text-white transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
      >
        <RefreshCw size={16} aria-hidden="true" />
        {t("shell.reloadToUpdate")}
      </button>
      <button
        type="button"
        aria-label={t("shell.dismiss")}
        onClick={() => setDismissed(true)}
        className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[9px] transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:hover:bg-stone-800"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
