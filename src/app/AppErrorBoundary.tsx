import { Component, type ReactNode } from "react";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";
import { useLocaleStore } from "@/app/stores/locale-store";
import { resolveTranslation, type Locale } from "@/i18n/translations";
import { copyText } from "@/components/ui/copy-text";

interface AppErrorBoundaryProps {
  children: ReactNode;
  /**
   * When this value changes (e.g. the route pathname), a tripped boundary
   * resets so navigating away from a broken page recovers the shell
   * instead of trapping the user (CMPX-01).
   */
  resetKey?: string;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  /** Name/message of the caught error, surfaced as a copyable reference. */
  reference: string | null;
  copied: boolean;
}

function errorReference(error: Error): string {
  const route = typeof window !== "undefined" ? window.location.pathname : "/";
  const detail = `${error.name}: ${error.message}`.slice(0, 120);
  return `${route} — ${detail}`;
}

/**
 * Top-level error boundary — catches any uncaught render error anywhere
 * in the component tree and shows a recoverable fallback instead of a
 * blank white screen. Offers reload and home actions plus a copyable
 * code+route reference (never a stack trace in production UI).
 */
export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = {
    hasError: false,
    reference: null,
    copied: false,
  };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      reference: errorReference(error),
      copied: false,
    };
  }

  componentDidCatch(error: Error): void {
    // Log for diagnostics — no PII, just the error itself.
    console.error("Uncaught application error:", error);
  }

  componentDidUpdate(prevProps: AppErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, reference: null, copied: false });
    }
  }

  handleReload = (): void => {
    window.location.reload();
  };

  handleHome = (): void => {
    window.location.href = import.meta.env.BASE_URL;
  };

  handleCopyReference = async (): Promise<void> => {
    if (!this.state.reference) return;
    const ok = await copyText(this.state.reference);
    if (ok) this.setState({ copied: true });
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const locale: Locale = useLocaleStore.getState().locale;
    const t = (key: Parameters<typeof resolveTranslation>[1]) =>
      resolveTranslation(locale, key);

    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50 px-2.5 dark:bg-stone-950">
        <div
          role="alert"
          className="flex max-w-md flex-col items-center gap-[12px] rounded-[14px] border border-red-200 bg-red-50/50 p-4 text-center dark:border-red-900/40 dark:bg-red-950/20"
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-[14px] bg-red-100 dark:bg-red-950/50">
            <AlertTriangle
              className="h-7 w-7 text-red-500 dark:text-red-400"
              aria-hidden="true"
            />
          </div>
          <div className="space-y-[3px]">
            <p className="text-base font-semibold text-stone-800 dark:text-stone-200">
              {t("error.appProblem")}
            </p>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              {t("error.unexpected")}
            </p>
          </div>
          {this.state.reference && (
            <div className="flex flex-col items-center gap-0.5">
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                {t("error.reference")}
              </p>
              <code className="max-w-full break-all rounded-[9px] bg-white/70 px-2 py-1.5 text-[12px] text-stone-700 dark:bg-stone-900/60 dark:text-stone-300">
                {this.state.reference}
              </code>
              <button
                type="button"
                onClick={this.handleCopyReference}
                className="inline-flex min-h-[44px] items-center rounded-full border border-stone-300 bg-white/70 px-2.5 py-1 text-[12.5px] font-semibold text-stone-700 transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
              >
                {this.state.copied ? t("copy.copied") : t("copy.label")}
              </button>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-center gap-0.5">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-[9px] bg-orange-700 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
            >
              <RefreshCw size={16} aria-hidden="true" />
              {t("error.reload")}
            </button>
            <button
              type="button"
              onClick={this.handleHome}
              className="inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-[9px] border border-stone-300 bg-white/70 px-3 py-1.5 text-sm font-semibold text-stone-700 transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
            >
              <Home size={16} aria-hidden="true" />
              {t("error.backHome")}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
