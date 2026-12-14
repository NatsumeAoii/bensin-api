import { expect, test } from "@playwright/test";
import { firstSpbuCityPath, gotoRoute, openFirstRecordSheet } from "./helpers";

/**
 * TST-04 visual regression: mobile price matrix, the history chart,
 * the location sheet, and print layout. Determinism rules: fixed
 * clock, animations disabled, reduced motion emulated, network idle
 * before capture, screenshot threshold 1% differing pixels.
 * Baselines live next to this file (*.spec.ts-snapshots). Regenerate
 * after an intentional visual change with:
 *   npx playwright test --config e2e/playwright.config.ts e2e/visual.spec.ts --update-snapshots
 * Tag: @visual (CI runs this suite separately; see e2e/README.md for
 * the cross-OS baseline policy).
 */

const FREEZE_CSS = `
  *, *::before, *::after {
    animation-duration: 0s !important;
    animation-delay: 0s !important;
    transition-duration: 0s !important;
    transition-delay: 0s !important;
    scroll-behavior: auto !important;
  }
`;

async function stabilize(page: import("@playwright/test").Page) {
  await page.clock.install({ time: new Date("2026-06-15T12:00:00Z") });
  await page.addStyleTag({ content: FREEZE_CSS });
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}

test.describe("@visual regression", () => {
  test("mobile price matrix", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoRoute(page, "/harga");
    await stabilize(page);
    await expect(page).toHaveScreenshot("matrix-mobile.png", {
      maxDiffPixelRatio: 0.01,
      animations: "disabled",
    });
  });

  test("province history chart", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await gotoRoute(page, "/provinsi/aceh");
    const chart = page.locator("svg[viewBox^='0 0 600']").first();
    await chart.scrollIntoViewIfNeeded();
    await stabilize(page);
    await expect(chart).toHaveScreenshot("chart-desktop.png", {
      maxDiffPixelRatio: 0.01,
      animations: "disabled",
    });
  });

  test("location sheet", async ({ page, request }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const path = await firstSpbuCityPath(request);
    await gotoRoute(page, path);
    const dialog = await openFirstRecordSheet(page);
    await dialog.waitFor();
    await stabilize(page);
    await expect(page).toHaveScreenshot("sheet-desktop.png", {
      maxDiffPixelRatio: 0.01,
      animations: "disabled",
    });
  });

  test("print layout of the price matrix", async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 1600 });
    await gotoRoute(page, "/harga");
    await stabilize(page);
    await page.emulateMedia({ media: "print" });
    await expect(page).toHaveScreenshot("matrix-print.png", {
      maxDiffPixelRatio: 0.01,
      animations: "disabled",
    });
  });
});
