import { screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { StaleTimeBanner } from "@/components/shared/StaleTimeBanner";
import {
  isSyncStale,
  STALE_THRESHOLD_HOURS,
  SYNC_INTERVAL_HOURS,
} from "@/utils/stale-threshold";
import { renderWithI18n } from "@/__tests__/test-utils";

describe("StaleTimeBanner", () => {
  const now = new Date("2026-06-05T12:00:00Z");

  // Pipeline syncs every 6h; banner warns only after >13h (two cycles + buffer).

  it("renders nothing when the sync is recent (under the threshold)", () => {
    const sixHoursAgo = new Date("2026-06-05T06:00:00Z").toISOString();
    const { container } = renderWithI18n(
      <StaleTimeBanner syncedAt={sixHoursAgo} now={now} />
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing when a single sync is missed (12h old)", () => {
    const twelveHoursAgo = new Date("2026-06-05T00:00:00Z").toISOString();
    const { container } = renderWithI18n(
      <StaleTimeBanner syncedAt={twelveHoursAgo} now={now} />
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("renders a warning when the sync is overdue (older than 13h)", () => {
    const fourteenHoursAgo = new Date("2026-06-04T22:00:00Z").toISOString();
    renderWithI18n(<StaleTimeBanner syncedAt={fourteenHoursAgo} now={now} />);

    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByText(/Data terakhir diperbarui/)).toBeInTheDocument();
  });

  it("renders the warning exactly at the 13-hour boundary", () => {
    const exactlyThirteenHoursAgo = new Date(
      "2026-06-04T23:00:00Z"
    ).toISOString();
    renderWithI18n(
      <StaleTimeBanner syncedAt={exactlyThirteenHoursAgo} now={now} />
    );

    // Boundary is inclusive: at exactly 13h the data is considered stale
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders nothing for an unparseable timestamp", () => {
    const { container } = renderWithI18n(
      <StaleTimeBanner syncedAt="not-a-date" now={now} />
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("uses aria-live='polite' for non-intrusive announcement", () => {
    const twoDaysAgo = new Date("2026-06-03T12:00:00Z").toISOString();
    renderWithI18n(<StaleTimeBanner syncedAt={twoDaysAgo} now={now} />);

    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
  });

  it("explains the threshold in its copy (CMPX-14)", () => {
    const twoDaysAgo = new Date("2026-06-03T12:00:00Z").toISOString();
    renderWithI18n(<StaleTimeBanner syncedAt={twoDaysAgo} now={now} />);

    expect(screen.getByText(/13 jam/)).toBeInTheDocument();
    expect(screen.getByText(/tiap 6 jam/)).toBeInTheDocument();
  });

  it("exports the tested threshold constants and predicate", () => {
    expect(SYNC_INTERVAL_HOURS).toBe(6);
    expect(STALE_THRESHOLD_HOURS).toBe(13);
    const justFresh = new Date(now.getTime() - 12 * 3600 * 1000).toISOString();
    const justStale = new Date(now.getTime() - 13 * 3600 * 1000).toISOString();
    expect(isSyncStale(justFresh, now)).toBe(false);
    expect(isSyncStale(justStale, now)).toBe(true);
    expect(isSyncStale("not-a-date", now)).toBe(false);
  });
});
