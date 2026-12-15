import type {
  APIRequestContext,
  Locator,
  Page,
  Response,
} from "@playwright/test";

/**
 * Navigate by app route while respecting the configured base path.
 * `page.goto("/harga")` would escape a `/bensin-api/` baseURL (leading
 * slash = origin root), so routes are resolved relative to it.
 */
export async function gotoRoute(
  page: Page,
  path: string
): Promise<Response | null> {
  if (/^https?:\/\//.test(path)) return page.goto(path);
  const relative = path === "/" ? "." : path.replace(/^\//, "");
  return page.goto(relative);
}

/** First real SPBU city records path, derived from the shipped index. */
export async function firstSpbuCityPath(
  request: APIRequestContext
): Promise<string> {
  const response = await request.get("lokasi/spbu-index.json");
  const index = (await response.json()) as {
    provinces: Record<string, { cities: Record<string, unknown> }>;
  };
  const province = Object.keys(index.provinces)[0];
  const city = Object.keys(index.provinces[province].cities)[0];
  return `/lokasi/spbu/${province}/${city}`;
}

/** Open the location detail sheet from the first record's Detail button. */
export async function openFirstRecordSheet(page: Page): Promise<Locator> {
  const detail = page.getByRole("button", { name: /detail/i }).first();
  await detail.scrollIntoViewIfNeeded();
  await detail.click();
  return page.getByRole("dialog");
}
