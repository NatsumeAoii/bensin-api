/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useTranslation } from "@/i18n";

export type ToastVariant = "success" | "error" | "info";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastInput {
  message: string;
  variant?: ToastVariant;
  /** Usually an Undo that reverses the action the toast confirms. */
  action?: ToastAction;
  /** Auto-dismiss delay. Pauses on hover/focus. Default 5000 ms. */
  durationMs?: number;
  /** Errors assert by default; success/info are polite. */
  assertive?: boolean;
}

interface ToastRecord extends Required<Omit<ToastInput, "action">> {
  id: number;
  action?: ToastAction;
  remainingMs: number;
}

interface ToastContextValue {
  push: (toast: ToastInput) => number;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const DEFAULT_DURATION_MS = 5000;

const variantIcon: Record<ToastVariant, LucideIcon> = {
  success: CheckCircle2,
  error: AlertTriangle,
  info: Info,
};

const variantClass: Record<ToastVariant, string> = {
  success:
    "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/90 dark:text-emerald-100",
  error:
    "border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/90 dark:text-red-100",
  info: "border-stone-300 bg-white text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100",
};

/**
 * Toast viewport + imperative API (CMP-02). Mount once near the app shell
 * (Layout does). Timers pause while the pointer is over a toast or focus is
 * inside it, so an Undo action stays reachable. Success/info announce
 * politely; errors assert.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const timersRef = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const startedAtRef = useRef(new Map<number, number>());
  const nextIdRef = useRef(1);
  const { t } = useTranslation();

  const clearTimer = useCallback((id: number) => {
    const timer = timersRef.current.get(id);
    if (timer) clearTimeout(timer);
    timersRef.current.delete(id);
    startedAtRef.current.delete(id);
  }, []);

  const dismiss = useCallback(
    (id: number) => {
      clearTimer(id);
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    },
    [clearTimer]
  );

  const schedule = useCallback(
    (id: number, remainingMs: number) => {
      clearTimer(id);
      startedAtRef.current.set(id, Date.now());
      const timer = setTimeout(() => dismiss(id), remainingMs);
      timersRef.current.set(id, timer);
    },
    [clearTimer, dismiss]
  );

  const push = useCallback(
    (input: ToastInput): number => {
      const id = nextIdRef.current++;
      const durationMs = input.durationMs ?? DEFAULT_DURATION_MS;
      const record: ToastRecord = {
        id,
        message: input.message,
        variant: input.variant ?? "info",
        action: input.action,
        durationMs,
        remainingMs: durationMs,
        assertive: input.assertive ?? input.variant === "error",
      };
      setToasts((prev) => [...prev.slice(-2), record]);
      schedule(id, durationMs);
      return id;
    },
    [schedule]
  );

  function pause(id: number) {
    const startedAt = startedAtRef.current.get(id);
    const timer = timersRef.current.get(id);
    if (!timer || startedAt === undefined) return;
    clearTimeout(timer);
    timersRef.current.delete(id);
    // Reading the clock in an event handler (hover/focus pause) is safe;
    // the purity rule conservatively flags component-scope functions.
    // eslint-disable-next-line react-hooks/purity
    const elapsed = Date.now() - startedAt;
    setToasts((prev) =>
      prev.map((toast) =>
        toast.id === id
          ? { ...toast, remainingMs: Math.max(0, toast.remainingMs - elapsed) }
          : toast
      )
    );
  }

  function resume(id: number, remainingMs: number) {
    schedule(id, Math.max(250, remainingMs));
  }

  return (
    <ToastContext.Provider value={{ push, dismiss }}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 bottom-12 z-[400] flex flex-col items-center gap-0.5 sm:bottom-4 sm:items-end sm:inset-x-auto sm:right-6">
        {toasts.map((toast) => {
          const Icon = variantIcon[toast.variant];
          return (
            <div
              key={toast.id}
              role={toast.assertive ? "alert" : "status"}
              aria-live={toast.assertive ? "assertive" : "polite"}
              className={`animate-enter-rise pointer-events-auto flex w-full max-w-sm items-center gap-[7.5px] rounded-[14px] border px-2.5 py-2 shadow-lg ${variantClass[toast.variant]}`}
              onMouseEnter={() => pause(toast.id)}
              onMouseLeave={() => resume(toast.id, toast.remainingMs)}
              onFocus={() => pause(toast.id)}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node))
                  resume(toast.id, toast.remainingMs);
              }}
            >
              <Icon size={18} aria-hidden="true" className="shrink-0" />
              <p className="flex-1 text-[13px] font-medium leading-relaxed">
                {toast.message}
              </p>
              {toast.action && (
                <button
                  type="button"
                  className="inline-flex min-h-[44px] shrink-0 items-center rounded-full border border-current px-2.5 py-0.5 text-[12px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
                  onClick={() => {
                    toast.action?.onClick();
                    dismiss(toast.id);
                  }}
                >
                  {toast.action.label}
                </button>
              )}
              <button
                type="button"
                aria-label={t("toast.dismiss")}
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full opacity-70 transition-opacity hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2"
                onClick={() => dismiss(toast.id)}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

/**
 * Returns a safe no-op pusher outside a provider (e.g. in isolated unit
 * tests of a leaf button) instead of throwing.
 */
export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (ctx) return ctx;
  return {
    push: () => -1,
    dismiss: () => {},
  };
}
