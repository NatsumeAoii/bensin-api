import { useEffect, useRef } from "react";

export interface DataChangeAnnouncerOptions {
  /** Live-region politeness. Defaults to `"polite"`; use `"assertive"` sparingly. */
  politeness?: "polite" | "assertive";
  /**
   * Debounce window in milliseconds. Rapid fingerprint changes (e.g. a
   * refresh that lands while another request is still resolving) collapse
   * into a single announcement with the latest message. Defaults to 150 ms;
   * pass 0 to announce synchronously.
   */
  debounceMs?: number;
}

/**
 * Announces data updates to assistive technology via an `aria-live` region
 * without triggering React re-renders.
 *
 * Tracks a stable "fingerprint" of the current data. When the fingerprint
 * changes from a previously seen value (i.e. the data refreshed, not the first
 * load), the provided message is written directly to the supplied live-region
 * element. The first observed fingerprint is recorded silently so the initial
 * load does not announce.
 *
 * Identical messages are never announced twice in a row, and announcements
 * are debounced (see {@link DataChangeAnnouncerOptions}) so refresh storms
 * produce one announcement instead of a stream.
 *
 * @param fingerprint  A string uniquely identifying the current data snapshot,
 *   or `null` when there is no data yet.
 * @param ref          Ref to the visually-hidden `aria-live` region element.
 * @param message      The text to announce when the fingerprint changes.
 * @param options      Politeness and debounce controls.
 */
export function useDataChangeAnnouncer(
  fingerprint: string | null,
  ref: React.RefObject<HTMLElement | null>,
  message: string,
  options?: DataChangeAnnouncerOptions
): void {
  const previousRef = useRef<string | null>(null);
  const lastAnnouncedRef = useRef<string | null>(null);
  const politeness = options?.politeness ?? "polite";
  const debounceMs = options?.debounceMs ?? 150;

  useEffect(() => {
    if (fingerprint === null) return;

    const isFirstFingerprint = previousRef.current === null;
    const changed = !isFirstFingerprint && previousRef.current !== fingerprint;
    previousRef.current = fingerprint;
    if (!changed) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const announce = () => {
      const element = ref.current;
      if (!element) return;
      if (lastAnnouncedRef.current === message && message !== "") return;
      element.setAttribute("aria-live", politeness);
      element.textContent = message;
      lastAnnouncedRef.current = message;
    };

    if (debounceMs > 0) {
      timer = setTimeout(announce, debounceMs);
    } else {
      announce();
    }

    return () => {
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [fingerprint, message, ref, politeness, debounceMs]);
}
