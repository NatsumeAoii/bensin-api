import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Returns `value` delayed by `delayMs`. Rapid changes collapse into one
 * trailing update (10 keystrokes produce 1 filter run). Substrate hook
 * shared by the location search surfaces.
 */
export function useDebouncedValue<T>(value: T, delayMs = 250): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);

  return debounced;
}

/**
 * Debounced callback for input-driven URL writes: schedules the call after
 * `delayMs`, collapsing a typing burst into one update. Returns
 * `[run, cancel]`; cancel drops any pending call (used by clear buttons).
 */
export function useDebouncedCallback<Args extends unknown[]>(
  fn: (...args: Args) => void,
  delayMs = 250
): [run: (...args: Args) => void, cancel: () => void] {
  const timer = useRef<number | undefined>(undefined);
  const cancel = useCallback(() => window.clearTimeout(timer.current), []);
  const run = useCallback(
    (...args: Args) => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => fn(...args), delayMs);
    },
    [fn, delayMs]
  );
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return [run, cancel];
}
