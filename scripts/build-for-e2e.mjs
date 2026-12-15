import { spawnSync } from "node:child_process";

/**
 * Root-base E2E matrix half (NEW-12): builds with `--base=/` (the dev
 * server shape) and runs the same Playwright suite against it, so both
 * the production `/bensin-api/` base and the root base are gated.
 * Extra CLI args are forwarded to `playwright test`.
 */

const npm = process.platform === "win32" ? "npx.cmd" : "npx";

const build = spawnSync(npm, ["vite", "build", "--base=/"], {
  stdio: "inherit",
  shell: process.platform === "win32",
});
if (build.status !== 0) process.exit(build.status ?? 1);

const test = spawnSync(
  npm,
  [
    "playwright",
    "test",
    "--config",
    "e2e/playwright.config.ts",
    ...process.argv.slice(2),
  ],
  {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: { ...process.env, E2E_BASE_PATH: "/" },
  }
);
process.exit(test.status ?? 1);
