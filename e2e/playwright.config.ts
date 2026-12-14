import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright E2E config (NEW-12, TST-01, TST-15).
 *
 * Base-path matrix: production builds use base `/bensin-api/`, the
 * root matrix (`npm run test:e2e:root`) rebuilds with `--base=/`.
 * E2E_BASE_PATH selects which tree the static server exposes.
 *
 * Flake policy: retries are 0 everywhere (no blanket retries).
 * Quarantined tests live in quarantine.json with owner + expiry;
 * an expired entry fails config load so CI goes red instead of
 * silently skipping forever.
 */

const here = dirname(fileURLToPath(import.meta.url));
const basePath = (process.env.E2E_BASE_PATH ?? "/bensin-api/").replace(
  /\/?$/,
  "/"
);
const port = process.env.E2E_PORT ?? "4173";

interface QuarantineEntry {
  pattern: string;
  owner: string;
  reason: string;
  expires: string;
}

const quarantine: QuarantineEntry[] = JSON.parse(
  readFileSync(join(here, "quarantine.json"), "utf8")
) as QuarantineEntry[];

const today = new Date();
today.setHours(0, 0, 0, 0);
for (const entry of quarantine) {
  if (new Date(entry.expires) < today) {
    throw new Error(
      `Quarantined test "${entry.pattern}" expired on ${entry.expires} (owner: ${entry.owner}). Fix the flake or extend the quarantine with a reason.`
    );
  }
}

export default defineConfig({
  testDir: ".",
  testMatch: "**/*.spec.ts",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // TST-15: no blanket retries. A flaky test is quarantined explicitly.
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${port}${basePath}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    // Playwright runs webServer with cwd set to this config directory.
    command: "node serve-dist.mjs",
    url: `http://127.0.0.1:${port}${basePath}`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
    env: { E2E_BASE_PATH: basePath, E2E_PORT: port },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: quarantine.map((e) => e.pattern),
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"] },
      testIgnore: ["**/visual.spec.ts", ...quarantine.map((e) => e.pattern)],
    },
  ],
});
