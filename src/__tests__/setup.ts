import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, vi } from "vitest";

/**
 * jsdom gaps filled here (TST-08):
 *
 * - `window.matchMedia`: jsdom has no media-query engine. Defaults to
 *   "no preference matches"; tests that care override `window.matchMedia`
 *   with their own mock (see theme-store tests).
 * - `ResizeObserver` / `IntersectionObserver`: inert stand-ins. The
 *   IntersectionObserver reports intersecting immediately, so lazily
 *   mounted sections render in tests instead of staying hidden.
 * - `scrollTo` / `scrollIntoView`: jsdom throws "not implemented" for
 *   these; replace with spies so router scroll effects run.
 * - `console.error` gate: a React key warning or a swallowed error in a
 *   test is a failing test, not noise. Calls are collected per test and
 *   fail the test in `afterEach`. Tests that intentionally trigger a
 *   handled error must spy on `console.error` themselves; `vi.spyOn`
 *   calls through to the wrapped original, so their assertions still see
 *   the calls but the gate sees them too, which is the point: an expected
 *   error is asserted, not merely logged.
 */

type ConsoleErrorArgs = unknown[];

const originalConsoleError = console.error.bind(console);
let consoleErrors: ConsoleErrorArgs[] = [];

console.error = (...args: ConsoleErrorArgs) => {
  consoleErrors.push(args);
  originalConsoleError(...args);
};

beforeEach(() => {
  consoleErrors = [];
});

afterEach(() => {
  if (consoleErrors.length === 0) return;
  const messages = consoleErrors
    .slice(0, 3)
    .map((args) =>
      args
        .map((arg) => (arg instanceof Error ? arg.message : String(arg)))
        .join(" ")
        .slice(0, 300)
    )
    .join("\n  - ");
  const count = consoleErrors.length;
  consoleErrors = [];
  throw new Error(
    `console.error was called ${count} time(s) during the test:\n  - ${messages}`
  );
});

if (typeof window !== "undefined") {
  if (typeof window.matchMedia !== "function") {
    window.matchMedia = (query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(() => false),
      }) as MediaQueryList;
  }

  if (typeof window.ResizeObserver !== "function") {
    class ResizeObserverMock {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    window.ResizeObserver =
      ResizeObserverMock as unknown as typeof ResizeObserver;
  }

  if (typeof window.IntersectionObserver !== "function") {
    class IntersectionObserverMock {
      root: Element | Document | null = null;
      rootMargin = "";
      thresholds: readonly number[] = [];
      private callback: IntersectionObserverCallback;
      constructor(callback: IntersectionObserverCallback) {
        this.callback = callback;
      }
      observe(target: Element): void {
        this.callback(
          [
            {
              isIntersecting: true,
              intersectionRatio: 1,
              target,
              time: 0,
              rootBounds: null,
              boundingClientRect: null,
              intersectionRect: null,
            } as unknown as IntersectionObserverEntry,
          ],
          this as unknown as IntersectionObserver
        );
      }
      unobserve(): void {}
      disconnect(): void {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    }
    window.IntersectionObserver =
      IntersectionObserverMock as unknown as typeof IntersectionObserver;
  }

  window.scrollTo = vi.fn() as typeof window.scrollTo;
  if (typeof Element !== "undefined") {
    Element.prototype.scrollTo = vi.fn() as typeof Element.prototype.scrollTo;
    Element.prototype.scrollIntoView = vi.fn();
  }
}
