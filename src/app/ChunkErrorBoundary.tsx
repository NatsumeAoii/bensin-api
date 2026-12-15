import { Component, type ReactNode } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import { useLocaleStore } from "@/app/stores/locale-store";
import { resolveTranslation } from "@/i18n/translations";

interface ChunkErrorBoundaryProps {
  children: ReactNode;
  /** Test/embedding hook; defaults to a full page reload. */
  onReload?: () => void;
  /** Test hook for the clear-cache recovery; defaults to unregister + reload. */
  onClearCache?: () => void;
}

interface ChunkErrorBoundaryState {
  hasError: boolean;
}

function hasServiceWorkerController(): boolean {
  return (
    typeof navigator !== "undefined" &&
    "serviceWorker" in navigator &&
    Boolean(navigator.serviceWorker.controller)
  );
}

async function clearServiceWorkerCaches(): Promise<void> {
  if (typeof caches !== "undefined") {
    const names = await caches.keys();
    await Promise.all(names.map((name) => caches.delete(name)));
  }
  if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((r) => r.unregister()));
  }
}

/**
 * Catches lazy chunk load failures and offers a recovery action (CMPX-02).
 *
 * React.lazy caches a rejected import promise, so resetting this boundary
 * alone rethrows the same error. A reload re-fetches the current HTML and
 * chunk URLs, which is the only reliable recovery. Copy is localized, and
 * when a service worker controls the page the user also gets a
 * clear-cache recovery for the stale-chunk-after-deploy case.
 */
export class ChunkErrorBoundary extends Component<
  ChunkErrorBoundaryProps,
  ChunkErrorBoundaryState
> {
  state: ChunkErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ChunkErrorBoundaryState {
    return { hasError: true };
  }

  handleRetry = () => {
    this.reload();
  };

  handleClearCache = () => {
    if (this.props.onClearCache) {
      this.props.onClearCache();
      return;
    }
    void clearServiceWorkerCaches()
      .catch(() => undefined)
      .finally(() => this.reload());
  };

  reload = () => {
    if (this.props.onReload) {
      this.props.onReload();
      return;
    }
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      const locale = useLocaleStore.getState().locale;
      const t = (key: Parameters<typeof resolveTranslation>[1]) =>
        resolveTranslation(locale, key);
      const message = `${t("error.chunkLoadFailed")}. ${t("error.chunkLoadHint")}`;
      return (
        <ErrorState
          message={message}
          onRetry={this.handleRetry}
          secondaryAction={
            hasServiceWorkerController()
              ? { label: t("error.clearCache"), onClick: this.handleClearCache }
              : undefined
          }
        />
      );
    }
    return this.props.children;
  }
}
