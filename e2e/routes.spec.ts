import { expect, test } from "@playwright/test";
import { firstSpbuCityPath, gotoRoute, openFirstRecordSheet } from "./helpers";

/**
 * TST-01 route journeys: deep-link shells on the static host, reload /
 * back / forward URL restoration, ?record= sheet deep links, the ⌘K
 * palette, locale persistence, offline boot, and the 404 route.
 * Runs against both base paths (see playwright.config.ts).
 */

const DEEP_LINK_ROUTES = [
  "/",
  "/harga",
  "/provinsi",
  "/provinsi/aceh",
  "/nasional",
  "/perubahan",
  "/lokasi",
  "/lokasi/spbu",
  "/tentang/data",
  "/status",
  "/api",
  "/data",
  "/aksesibilitas",
];

test.describe("deep-link route shells", () => {
  for (const route of DEEP_LINK_ROUTES) {
    test(`direct visit to ${route} renders its page`, async ({ page }) => {
      const response = await gotoRoute(page, route);
      expect(response?.status()).toBe(200);
      await expect(
        page.getByRole("heading", { level: 1 }).first()
      ).toBeVisible();
    });
  }

  test("unknown route renders the not-found page", async ({ page }) => {
    await gotoRoute(page, "/tidak-ada-jalurnya");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expect(
      page.getByRole("link", { name: /beranda|overview|home/i }).first()
    ).toBeVisible();
  });
});

test.describe("history navigation", () => {
  test("detail -> reload -> back -> forward restores URLs", async ({
    page,
  }) => {
    await gotoRoute(page, "/provinsi");
    const firstLink = page.locator('a[href*="/provinsi/"]').first();
    await firstLink.click();
    await expect(page).toHaveURL(/\/provinsi\/[a-z-]+$/);
    const detailUrl = page.url();

    await page.reload();
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    expect(page.url()).toBe(detailUrl);

    await page.goBack();
    await expect(page).toHaveURL(/\/provinsi$/);

    await page.goForward();
    await expect(page).toHaveURL(/\/provinsi\/[a-z-]+$/);
  });
});

test.describe("location sheet deep link", () => {
  test("?record= opens the sheet on a fresh visit; Back closes it", async ({
    page,
    context,
    request,
  }) => {
    const path = await firstSpbuCityPath(request);
    await gotoRoute(page, path);
    const dialog = await openFirstRecordSheet(page);
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(/[?&]record=/);
    const sheetUrl = page.url();

    const fresh = await context.newPage();
    await gotoRoute(fresh, sheetUrl);
    await expect(fresh.getByRole("dialog")).toBeVisible();

    await page.goBack();
    await expect(page.getByRole("dialog")).toBeHidden();
  });
});

test.describe("command palette", () => {
  test("Ctrl+K opens, typing filters, Enter navigates, Escape closes", async ({
    page,
  }) => {
    await gotoRoute(page, "/");
    await page.keyboard.press("Control+k");
    // Palette input specifically: pages also contain <select> elements,
    // which carry an implicit combobox role earlier in DOM order.
    const combobox = page.locator('input[role="combobox"]');
    await expect(combobox).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => document.activeElement?.getAttribute("role"))
      )
      .toBe("combobox");

    await combobox.fill("aceh");
    await expect(
      page.getByRole("option", { name: /aceh/i }).first()
    ).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/provinsi\/aceh$/);

    await page.keyboard.press("Control+k");
    await expect(page.locator('input[role="combobox"]')).toBeVisible();
    // Escape is handled by the input; wait until it owns focus (the
    // palette focuses asynchronously after opening, slower under
    // mobile emulation) so the keypress lands on the input.
    await expect(page.locator('input[role="combobox"]')).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator('input[role="combobox"]')).toBeHidden();
  });
});

test.describe("locale persistence", () => {
  test("stored English locale survives reload and sets <html lang>", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem("bbm-locale", "en");
    });
    await gotoRoute(page, "/");
    await expect
      .poll(() => page.evaluate(() => document.documentElement.lang))
      .toBe("en");
    await page.reload();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.lang))
      .toBe("en");
  });

  test("?lang= beats detection on first paint", async ({ page }) => {
    await gotoRoute(page, "/?lang=en");
    await expect
      .poll(() => page.evaluate(() => document.documentElement.lang))
      .toBe("en");
  });
});

test.describe("offline boot", () => {
  // The SW precaches only the shell; hashed assets enter the runtime
  // cache on the first SW-controlled load. So the supported contract
  // gated here is the returning visit: load online twice (second load
  // is SW-controlled and populates caches), then go offline.
  test("returning visit renders from cache after the network goes away", async ({
    page,
    context,
  }) => {
    await gotoRoute(page, "/");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    // Wait until the service worker actually controls this page.
    await page.waitForFunction(
      () => Boolean(navigator.serviceWorker?.controller),
      undefined,
      { timeout: 20_000 }
    );
    // SW-controlled reload: subresources now flow through the SW
    // caches (cache-first assets, stale-while-revalidate JSON).
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  });
});
