/* eslint-disable react-refresh/only-export-components */
/**
 * Shared test harness (TST-09): one place that knows how to mount a tree
 * with the app's providers, how to put every store back to its boot state,
 * and how to assert on axe results. New tests should use this instead of
 * hand-rolling provider wrappers so setup never drifts between files.
 */
import { type ReactNode } from "react";
import { render, type RenderOptions } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import axe from "axe-core";
import { expect } from "vitest";
import { I18nProvider } from "@/i18n";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { useLocationStore } from "@/features/locations/location-store";
import { useLocaleStore } from "@/app/stores/locale-store";
import { useThemeStore } from "@/app/stores/theme-store";
import { useBookmarkStore } from "@/features/personal/bookmarks/bookmark-store";

function Wrapper({ children }: { children: ReactNode }) {
  return <I18nProvider>{children}</I18nProvider>;
}

export function renderWithI18n(
  ui: ReactNode,
  options?: Omit<RenderOptions, "wrapper">
) {
  return render(ui, { wrapper: Wrapper, ...options });
}

interface RenderWithProvidersOptions extends Omit<RenderOptions, "wrapper"> {
  /** Starting history entries for the in-memory router. Defaults to ["/"]. */
  initialEntries?: string[];
}

/** Router + i18n providers, the combination nearly every page test needs. */
export function renderWithProviders(
  ui: ReactNode,
  { initialEntries = ["/"], ...options }: RenderWithProvidersOptions = {}
) {
  function ProvidersWrapper({ children }: { children: ReactNode }) {
    return (
      <I18nProvider>
        <MemoryRouter initialEntries={initialEntries}>{children}</MemoryRouter>
      </I18nProvider>
    );
  }
  return render(ui, { wrapper: ProvidersWrapper, ...options });
}

const initialStates = {
  fuel: useFuelStore.getState(),
  location: useLocationStore.getState(),
  locale: useLocaleStore.getState(),
  theme: useThemeStore.getState(),
  bookmarks: useBookmarkStore.getState(),
};

/**
 * Put every store back to its module-load state. Persisted stores keep
 * their localStorage keys untouched; pass `clearStorage: true` when a test
 * also wants a clean storage slate (the common case).
 */
export function resetAllStores(options: { clearStorage?: boolean } = {}) {
  useFuelStore.setState(initialStates.fuel, true);
  useLocationStore.setState(initialStates.location, true);
  useLocaleStore.setState(initialStates.locale, true);
  useThemeStore.setState(initialStates.theme, true);
  useBookmarkStore.setState(initialStates.bookmarks, true);
  if (options.clearStorage) {
    localStorage.clear();
  }
}

declare module "vitest" {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- must match vitest's own declaration exactly
  interface Assertion<T = any> {
    toHaveNoAxeViolations(): Promise<T>;
  }
  interface AsymmetricMatchersContaining {
    toHaveNoAxeViolations(): unknown;
  }
}

/**
 * `await expect(container).toHaveNoAxeViolations()` fails when axe finds a
 * serious or critical violation (the TST-02 gate). Moderate/minor findings
 * are reported in the failure message context only via the E2E axe specs,
 * because jsdom cannot judge contrast and tends to over-report noise.
 */
expect.extend({
  async toHaveNoAxeViolations(received: HTMLElement) {
    const results = await axe.run(received, {
      resultTypes: ["violations"],
    });
    const blocking = results.violations.filter(
      (violation) =>
        violation.impact === "serious" || violation.impact === "critical"
    );
    const pass = blocking.length === 0;
    return {
      pass,
      message: () =>
        pass
          ? "expected no serious/critical axe violations, but none were found"
          : `expected no serious/critical axe violations, but found ${blocking.length}:\n` +
            blocking
              .map(
                (violation) =>
                  `  - [${violation.impact}] ${violation.id}: ${violation.help} (${violation.nodes.length} node(s))`
              )
              .join("\n"),
    };
  },
});
