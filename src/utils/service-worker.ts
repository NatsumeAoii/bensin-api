/**
 * Service-worker registration (R-01/R-02, NEW-09).
 *
 * Production only by default: in dev, Vite serves fresh modules and a
 * caching worker would mask code changes. The worker script itself is a
 * static file in `public/sw.js`, so registration is a plain
 * `navigator.serviceWorker.register()` — no build plugin needed.
 *
 * Updates are never activated silently: `skipWaiting` is only messaged
 * after the user taps "reload" in `SwUpdatePrompt`, which then reloads
 * once on `controllerchange`. Periodic `registration.update()` checks
 * (focus / visibility, throttled) keep the prompt fresh on long tabs.
 */

export interface RegisterServiceWorkerOptions {
  /** Defaults to `import.meta.env.PROD`; tests inject true. */
  enabled?: boolean;
  /** Defaults to `${import.meta.env.BASE_URL}sw.js`. */
  scriptUrl?: string;
  /** Minimum ms between background update checks (default 1 hour). */
  updateCheckIntervalMs?: number;
}

let registrationPromise: Promise<ServiceWorkerRegistration | null> | null =
  null;
let lastUpdateCheckAt = 0;

export function isServiceWorkerSupported(): boolean {
  return typeof navigator !== "undefined" && "serviceWorker" in navigator;
}

/**
 * Register (once) and return the registration. Safe to call from both
 * `main.tsx` (start installing early) and `SwUpdatePrompt` (observe
 * updates); concurrent calls share one promise.
 */
export function registerServiceWorker(
  options: RegisterServiceWorkerOptions = {}
): Promise<ServiceWorkerRegistration | null> {
  const enabled = options.enabled ?? import.meta.env.PROD;
  const scriptUrl = options.scriptUrl ?? `${import.meta.env.BASE_URL}sw.js`;

  if (!enabled || !isServiceWorkerSupported()) {
    return Promise.resolve(null);
  }
  registrationPromise ??= navigator.serviceWorker
    .register(scriptUrl)
    .then((registration) => {
      scheduleUpdateChecks(registration, options);
      return registration;
    })
    .catch((error: unknown) => {
      // A failed registration (unsupported scope, blocked by policy) must
      // never break app boot — the site works fully without a worker.
      console.debug("Service worker registration failed:", error);
      registrationPromise = null;
      return null;
    });
  return registrationPromise;
}

function scheduleUpdateChecks(
  registration: ServiceWorkerRegistration,
  options: RegisterServiceWorkerOptions
): void {
  const intervalMs = options.updateCheckIntervalMs ?? 60 * 60 * 1000;
  const check = () => {
    const now = Date.now();
    if (now - lastUpdateCheckAt < intervalMs) {
      return;
    }
    lastUpdateCheckAt = now;
    // Fire-and-forget: a 404 here (worker removed on the server) is the
    // kill-switch path and must not surface as an app error.
    void registration.update().catch(() => undefined);
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      check();
    }
  });
  window.addEventListener("focus", check);
}

/** Reload-on-controllerchange guard lives in SwUpdatePrompt; this helper
 * is the single place that asks a waiting worker to activate. */
export function activateWaitingWorker(worker: ServiceWorker): void {
  worker.postMessage({ type: "SKIP_WAITING" });
}

/** Test hook: drop the cached registration promise between cases. */
export function resetServiceWorkerRegistrationForTests(): void {
  registrationPromise = null;
  lastUpdateCheckAt = 0;
}
