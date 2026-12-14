import { defineConfig } from "vitest/config";
import { resolve } from "path";
import { fileURLToPath } from "url";

const rootDir = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": resolve(rootDir, "src"),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/__tests__/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}", "src/**/*.prop.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "json-summary"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.{test,spec}.{ts,tsx}",
        "src/**/*.prop.test.{ts,tsx}",
        "src/__tests__/**",
        "src/main.tsx",
        "src/vite-env.d.ts",
      ],
      // Global floor (S56: raised from 60/48) plus scoped gates on the
      // modules whose failure modes are silent data corruption (TST-10):
      // transports, persisted stores, and pure transformation utils must
      // stay near-fully tested even if page-chrome coverage drifts.
      // Scoped values are measured-minus-headroom (2026-12-14 full run:
      // api 86.6/86.2/73.7/86.7, stores 88/83.5/81.4/91.2,
      // location.ts branches 70.3); ratchet up as suites grow.
      thresholds: {
        statements: 70,
        branches: 60,
        functions: 60,
        lines: 70,
        "src/api/**": {
          statements: 80,
          branches: 70,
          functions: 70,
          lines: 80,
        },
        "src/stores/**": {
          statements: 80,
          branches: 70,
          functions: 78,
          lines: 80,
        },
        "src/utils/location.ts": {
          statements: 85,
          branches: 65,
          functions: 85,
          lines: 85,
        },
        "src/utils/comparison.ts": {
          statements: 85,
          branches: 70,
          functions: 85,
          lines: 85,
        },
        "src/utils/csv-export.ts": {
          statements: 85,
          branches: 70,
          functions: 85,
          lines: 85,
        },
        "src/hooks/**": {
          statements: 70,
          branches: 60,
          functions: 70,
          lines: 70,
        },
        "src/features/**": {
          statements: 70,
          branches: 60,
          functions: 70,
          lines: 70,
        },
      },
    },
  },
});
