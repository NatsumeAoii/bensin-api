import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { firstSpbuCityPath, gotoRoute, openFirstRecordSheet } from "./helpers";

/**
 * TST-02 axe gate in a real browser: price matrix, province detail,
 * change log, the location sheet, and the trust pages must have zero
 * serious or critical violations. A deliberately broken label is
 * caught by the unit gate's matcher test (a11y-pages.test.tsx) and by
 * eslint-plugin-jsx-a11y (TST-03); this spec is the layout-accurate
 * half (contrast, landmarks, focus visibility) jsdom cannot judge.
 */

async function expectNoSeriousViolations(page: Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const blocking = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical"
  );
  expect(
    blocking.map(
      (v) =>
        `[${v.impact}] ${v.id}: ${v.help} :: ${v.nodes
          .slice(0, 3)
          .map((n) => n.target.join(" "))
          .join(" | ")}`
    ),
    `${label} axe violations`
  ).toEqual([]);
}

const SURFACES = [
  { path: "/", label: "overview" },
  { path: "/harga", label: "price matrix" },
  { path: "/provinsi/aceh", label: "province detail" },
  { path: "/perubahan", label: "price changes" },
  { path: "/nasional", label: "national comparison" },
  { path: "/lokasi", label: "location overview" },
  { path: "/tentang/data", label: "about the data" },
  { path: "/status", label: "status" },
  { path: "/api", label: "api reference" },
  { path: "/data", label: "data downloads" },
  { path: "/aksesibilitas", label: "accessibility statement" },
];

test.describe("axe gate: main surfaces", () => {
  for (const { path, label } of SURFACES) {
    test(`${label} (${path}) has no serious/critical violations`, async ({
      page,
    }) => {
      await gotoRoute(page, path);
      await expect(
        page.getByRole("heading", { level: 1 }).first()
      ).toBeVisible();
      await page.waitForLoadState("networkidle");
      await expectNoSeriousViolations(page, label);
    });
  }
});

test.describe("axe gate: location sheet", () => {
  test("open sheet has no serious/critical violations", async ({
    page,
    request,
  }) => {
    const path = await firstSpbuCityPath(request);
    await gotoRoute(page, path);
    const dialog = await openFirstRecordSheet(page);
    await expect(dialog).toBeVisible();
    await expectNoSeriousViolations(page, "location sheet");
  });
});
