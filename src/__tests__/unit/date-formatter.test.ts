import { describe, it, expect } from "vitest";
import {
  formatSyncTime,
  formatDateOnly,
  parseDateOnly,
  addDaysToDateString,
  jakartaDateString,
} from "@/utils/date";

describe("formatSyncTime", () => {
  const now = new Date("2026-06-15T12:00:00Z");

  describe("relative time (< 7 days)", () => {
    it("formats seconds ago", () => {
      const timestamp = new Date("2026-06-15T11:59:30Z").toISOString();
      const result = formatSyncTime(timestamp, now);
      expect(result).toMatch(/30 detik/);
    });

    it("formats minutes ago", () => {
      const timestamp = new Date("2026-06-15T11:45:00Z").toISOString();
      const result = formatSyncTime(timestamp, now);
      expect(result).toMatch(/15 menit/);
    });

    it("formats hours ago", () => {
      const timestamp = new Date("2026-06-15T10:00:00Z").toISOString();
      const result = formatSyncTime(timestamp, now);
      expect(result).toMatch(/2 jam/);
    });

    it("formats days ago", () => {
      const timestamp = new Date("2026-06-13T12:00:00Z").toISOString();
      const result = formatSyncTime(timestamp, now);
      expect(result).toMatch(/2 hari/);
    });

    it("formats 6 days ago as relative time", () => {
      const timestamp = new Date("2026-06-09T12:00:01Z").toISOString();
      const result = formatSyncTime(timestamp, now);
      expect(result).toMatch(/hari/);
    });

    it("formats 0 seconds difference", () => {
      const result = formatSyncTime(now.toISOString(), now);
      expect(result).toMatch(/detik/);
    });
  });

  describe("absolute date (>= 7 days)", () => {
    it("formats exactly 7 days old as absolute", () => {
      const timestamp = new Date("2026-06-08T12:00:00Z").toISOString();
      const result = formatSyncTime(timestamp, now);
      expect(result).not.toMatch(/hari|jam|menit|detik/);
      expect(result).toMatch(/\d+/);
      expect(result).toMatch(/2026/);
    });

    it("formats old timestamps as absolute date", () => {
      const timestamp = new Date("2026-01-15T10:00:00Z").toISOString();
      const result = formatSyncTime(timestamp, now);
      expect(result).toMatch(/15/);
      expect(result).toMatch(/Jan/);
      expect(result).toMatch(/2026/);
    });

    it("formats timestamps from a different year", () => {
      const timestamp = new Date("2025-03-20T08:00:00Z").toISOString();
      const result = formatSyncTime(timestamp, now);
      expect(result).toMatch(/20/);
      expect(result).toMatch(/Mar/);
      expect(result).toMatch(/2025/);
    });
  });

  describe("edge cases", () => {
    it("uses the now parameter for testability", () => {
      const customNow = new Date("2030-01-01T00:00:00Z");
      const timestamp = new Date("2029-12-31T23:00:00Z").toISOString();
      const result = formatSyncTime(timestamp, customNow);
      expect(result).toMatch(/1 jam/);
    });

    it("renders a safe localized fallback for invalid ISO input (UT-04)", () => {
      expect(formatSyncTime("not-a-date", now)).toBe("Tanggal tidak diketahui");
      expect(formatSyncTime("not-a-date", now, "en")).toBe("Unknown date");
      expect(formatSyncTime("", now, "id", "LabelX")).toBe("LabelX");
      expect(formatSyncTime("2026-13-40T99:99:99Z", now)).not.toMatch(
        /Invalid/
      );
    });

    it("clamps future timestamps to now instead of rendering 'now' by fallthrough luck", () => {
      const future = new Date(now.getTime() + 60 * 60 * 1000).toISOString();
      const result = formatSyncTime(future, now);
      expect(result).toMatch(/detik/);
    });

    it("converts absolute dates explicitly in Asia/Jakarta", () => {
      // 2026-01-15T20:00Z is already 2026-01-16 in Jakarta.
      const timestamp = new Date("2026-01-15T20:00:00Z").toISOString();
      // Older than 7 days relative to `now`, so it renders absolutely.
      expect(
        formatSyncTime(timestamp, new Date("2026-02-01T00:00:00Z"))
      ).toContain("16");
    });

    it("passes the locale through to relative formatting", () => {
      const timestamp = new Date("2026-06-15T10:00:00Z").toISOString();
      expect(formatSyncTime(timestamp, now, "en")).toMatch(/hours? ago/);
    });

    it("handles boundary at exactly 7 days minus 1ms as relative", () => {
      // 6 days, 23 hours, 59 minutes, 59 seconds, 999ms before now
      const sevenDaysMinusOneMs = 7 * 24 * 60 * 60 * 1000 - 1;
      const timestamp = new Date(
        now.getTime() - sevenDaysMinusOneMs
      ).toISOString();
      const result = formatSyncTime(timestamp, now);
      // Should still be relative since it's under 7 days
      expect(result).toMatch(/hari/);
    });
  });
});

describe("parseDateOnly / formatDateOnly", () => {
  it("parses YYYY-MM-DD as a UTC calendar date", () => {
    const date = parseDateOnly("2026-06-01");
    expect(date?.toISOString()).toBe("2026-06-01T00:00:00.000Z");
  });

  it("rejects impossible dates instead of rolling over", () => {
    expect(parseDateOnly("2026-02-31")).toBeNull();
    expect(parseDateOnly("2026-13-01")).toBeNull();
    expect(parseDateOnly("01-06-2026")).toBeNull();
    expect(parseDateOnly("")).toBeNull();
  });

  it("formats date-only values without timezone day-shift (S05)", () => {
    // In a UTC-negative timezone, new Date("2026-06-01") formatted locally
    // would read 31 May; the UTC interpretation must always read 1 June.
    expect(formatDateOnly("2026-06-01", "id")).toContain("1 Juni 2026");
    expect(formatDateOnly("2026-06-01", "en")).toContain("June 1, 2026");
    expect(formatDateOnly("2026-06-01", "id", "short")).toContain("Jun");
  });

  it("renders a localized fallback for invalid date-only input", () => {
    expect(formatDateOnly("garbage", "id")).toBe("Tanggal tidak diketahui");
    expect(formatDateOnly("garbage", "en")).toBe("Unknown date");
  });
});

describe("jakartaDateString / addDaysToDateString", () => {
  it("derives the Jakarta calendar date near UTC midnight", () => {
    // 2026-06-01T20:00Z is 2026-06-02 03:00 in Jakarta.
    expect(jakartaDateString(new Date("2026-06-01T20:00:00Z"))).toBe(
      "2026-06-02"
    );
    expect(jakartaDateString(new Date("2026-06-01T10:00:00Z"))).toBe(
      "2026-06-01"
    );
  });

  it("adds days with UTC calendar arithmetic across month ends", () => {
    expect(addDaysToDateString("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDaysToDateString("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDaysToDateString("garbage", 1)).toBe("garbage");
  });
});
