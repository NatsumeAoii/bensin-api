import { expect, test } from "@playwright/test";
import { firstSpbuCityPath, gotoRoute, openFirstRecordSheet } from "./helpers";

/**
 * TST-07 keyboard journeys in a real browser: overflow-menu arrows /
 * Home / End / Escape with focus return, the location sheet focus trap
 * with focus restoration, province pager arrows with the modifier and
 * interactive-target guards, and the palette combobox focus contract.
 */

test.describe("overflow menu keyboard journey", () => {
  test("arrows, Home/End, Escape with focus return", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoRoute(page, "/");
    const trigger = page
      .getByRole("button", { name: /lainnya|more|jelajahi|explore/i })
      .filter({ visible: true })
      .first();
    await trigger.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();

    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("menuitem").first()).toBeFocused();

    await page.keyboard.press("End");
    await expect(page.getByRole("menuitem").last()).toBeFocused();

    await page.keyboard.press("Home");
    await expect(page.getByRole("menuitem").first()).toBeFocused();

    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("menuitem").nth(1)).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
  });
});

test.describe("location sheet focus trap", () => {
  test("Tab stays inside the dialog; Escape closes and restores focus", async ({
    page,
    request,
  }) => {
    const path = await firstSpbuCityPath(request);
    await gotoRoute(page, path);
    const opener = page.getByRole("button", { name: /detail/i }).first();
    await opener.scrollIntoViewIfNeeded();
    const dialog = await openFirstRecordSheet(page);
    await expect(dialog).toBeVisible();

    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press("Tab");
      const inside = await page.evaluate(() =>
        Boolean(document.activeElement?.closest('[role="dialog"]'))
      );
      expect(inside, `Tab #${i + 1} escaped the dialog`).toBe(true);
    }

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });
});

test.describe("province pager arrows", () => {
  test("ArrowRight navigates from body focus; Ctrl+Arrow and link focus do not", async ({
    page,
  }) => {
    await gotoRoute(page, "/provinsi/aceh");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();

    // Body focus (click the heading, a non-interactive target).
    await page.getByRole("heading", { level: 1 }).first().click();
    await page.keyboard.press("Control+ArrowRight");
    await expect(page).toHaveURL(/\/provinsi\/aceh$/);

    await page.keyboard.press("ArrowRight");
    await expect(page).not.toHaveURL(/\/provinsi\/aceh$/);
    const nextUrl = page.url();

    // Interactive target: a focused link keeps its own arrow behavior.
    const link = page.locator('a[href*="/provinsi/"]').first();
    await link.focus();
    await page.keyboard.press("ArrowRight");
    await expect(page).toHaveURL(nextUrl);
  });
});

test.describe("palette focus contract", () => {
  test("focus stays in the combobox input; Escape returns focus", async ({
    page,
  }) => {
    await gotoRoute(page, "/harga");
    const pricesLink = page
      .getByRole("link", { name: /harga|prices/i })
      .first();
    await pricesLink.focus();
    await page.keyboard.press("Control+k");

    // Palette input specifically: /harga filter <select> elements carry
    // an implicit combobox role earlier in DOM order.
    const combobox = page.locator('input[role="combobox"]');
    await expect(combobox).toBeVisible();
    await expect(combobox).toBeFocused();

    await combobox.fill("perubahan");
    await page.keyboard.press("ArrowDown");
    // aria-activedescendant pattern: DOM focus never leaves the input.
    await expect(combobox).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(combobox).toBeHidden();
    await expect(pricesLink).toBeFocused();
  });
});
