/**
 * Flagged web-vitals self-report (R-12): LCP, CLS, and an INP estimate,
 * written to the console in dev and optionally beaconed.
 *
 * No dependency: these three metrics are fully observable through
 * `PerformanceObserver` (`largest-contentful-paint`, `layout-shift`,
 * `event`). INP here is the maximum `event.duration` among trusted
 * interactions — an approximation of the official metric, good enough
 * to spot regressions against the 200 ms budget locally.
 *
 * Privacy: reporting is OFF in production unless explicitly enabled
 * (`?webvitals=1` or localStorage `pertamindex:webvitals=1`). The beacon
 * endpoint comes from `VITE_WEB_VITALS_BEACON_URL` at build time.
 */

export const WEB_VITALS_QUERY_PARAM = "webvitals";
export const WEB_VITALS_STORAGE_KEY = "pertamindex:webvitals";

export interface WebVitalsSnapshot {
  lcpMs: number | null;
  cls: number;
  inpMs: number | null;
  route: string;
}

interface LayoutShiftEntryLike {
  value: number;
  startTime: number;
  hadRecentInput?: boolean;
}

interface TimingEntryLike {
  startTime: number;
  duration?: number;
}

/** Enabled in dev, or by explicit opt-in flag (query or storage). */
export function isWebVitalsEnabled(
  search: string,
  storageValue: string | null,
  isDev: boolean
): boolean {
  if (isDev) {
    return true;
  }
  try {
    if (new URLSearchParams(search).get(WEB_VITALS_QUERY_PARAM) === "1") {
      return true;
    }
  } catch {
    // Malformed query string — fall through to storage/dev checks.
  }
  return storageValue === "1";
}

/**
 * CLS with session windows: shifts join the current window when they
 * occur < 1 s after the previous shift and < 5 s after the window start;
 * the score is the largest window sum. Inputs within 500 ms are ignored
 * via `hadRecentInput`.
 */
export function summarizeLayoutShifts(entries: LayoutShiftEntryLike[]): number {
  let sessionValue = 0;
  let sessionStart = 0;
  let lastShiftAt = 0;
  let maxSessionValue = 0;

  for (const entry of entries) {
    if (entry.hadRecentInput) {
      continue;
    }
    const withinWindow =
      lastShiftAt > 0 &&
      entry.startTime - lastShiftAt < 1000 &&
      entry.startTime - sessionStart < 5000;
    if (!withinWindow) {
      sessionValue = 0;
      sessionStart = entry.startTime;
    }
    sessionValue += entry.value;
    lastShiftAt = entry.startTime;
    maxSessionValue = Math.max(maxSessionValue, sessionValue);
  }
  return maxSessionValue;
}

/** LCP is the start time of the largest-contentful-paint candidate. */
export function resolveLcpMs(entries: TimingEntryLike[]): number | null {
  if (entries.length === 0) {
    return null;
  }
  return entries[entries.length - 1].startTime;
}

/** INP estimate: the longest trusted interaction duration observed. */
export function resolveInpMs(entries: TimingEntryLike[]): number | null {
  let max: number | null = null;
  for (const entry of entries) {
    const duration = entry.duration ?? 0;
    if (duration > 0 && (max === null || duration > max)) {
      max = duration;
    }
  }
  return max;
}

let initialized = false;

/**
 * Start collecting metrics. No-ops when disabled or when
 * `PerformanceObserver` is unavailable (older browsers, jsdom) — the app
 * must never depend on telemetry being present.
 */
export function initWebVitals(): void {
  if (initialized) {
    return;
  }
  initialized = true;

  let storageValue: string | null = null;
  try {
    storageValue = window.localStorage.getItem(WEB_VITALS_STORAGE_KEY);
  } catch {
    // Storage blocked — query/dev checks below still decide.
  }
  if (
    !isWebVitalsEnabled(
      window.location.search,
      storageValue,
      import.meta.env.DEV
    )
  ) {
    return;
  }
  if (typeof PerformanceObserver === "undefined") {
    return;
  }

  const lcpEntries: TimingEntryLike[] = [];
  const shiftEntries: LayoutShiftEntryLike[] = [];
  const eventEntries: TimingEntryLike[] = [];
  const beaconUrl = import.meta.env.VITE_WEB_VITALS_BEACON_URL;

  const snapshot = (): WebVitalsSnapshot => ({
    lcpMs: resolveLcpMs(lcpEntries),
    cls: summarizeLayoutShifts(shiftEntries),
    inpMs: resolveInpMs(eventEntries),
    route: window.location.pathname,
  });

  const flush = () => {
    const data = snapshot();
    console.debug("[web-vitals]", data);
    if (beaconUrl) {
      try {
        const body = JSON.stringify({ ...data, ts: Date.now() });
        if (typeof navigator.sendBeacon === "function") {
          navigator.sendBeacon(beaconUrl, body);
        }
      } catch {
        // Beacon is best-effort diagnostics only.
      }
    }
  };

  const observe = (type: string, onEntry: (entry: never) => void) => {
    try {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as never[]) {
          onEntry(entry);
        }
      });
      observer.observe({ type, buffered: true });
    } catch {
      // Entry type unsupported in this browser — skip that metric.
    }
  };

  observe("largest-contentful-paint", (entry: TimingEntryLike) => {
    lcpEntries.push(entry);
  });
  observe("layout-shift", (entry: LayoutShiftEntryLike) => {
    shiftEntries.push(entry);
  });
  observe("event", (entry: TimingEntryLike & { interactionId?: number }) => {
    // `event` timing includes scrolls; INP counts discrete interactions,
    // approximated by requiring a positive interactionId when present.
    if (entry.interactionId === undefined || entry.interactionId > 0) {
      eventEntries.push(entry);
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      flush();
    }
  });
  window.addEventListener("pagehide", flush);
}

/** Test hook: allow re-initialization between cases. */
export function resetWebVitalsForTests(): void {
  initialized = false;
}
