import { describe, it, expect } from "vitest";
import {
  isWebVitalsEnabled,
  summarizeLayoutShifts,
  resolveLcpMs,
  resolveInpMs,
} from "@/utils/web-vitals";

describe("isWebVitalsEnabled (R-12)", () => {
  it("is on in dev, off in prod without a flag", () => {
    expect(isWebVitalsEnabled("", null, true)).toBe(true);
    expect(isWebVitalsEnabled("", null, false)).toBe(false);
  });

  it("accepts ?webvitals=1 and the storage opt-in only", () => {
    expect(isWebVitalsEnabled("?webvitals=1", null, false)).toBe(true);
    expect(isWebVitalsEnabled("?webvitals=0", null, false)).toBe(false);
    expect(isWebVitalsEnabled("", "1", false)).toBe(true);
    expect(isWebVitalsEnabled("", "0", false)).toBe(false);
  });
});

describe("summarizeLayoutShifts", () => {
  it("sums shifts inside one session window", () => {
    const cls = summarizeLayoutShifts([
      { value: 0.05, startTime: 100 },
      { value: 0.1, startTime: 400 },
      { value: 0.02, startTime: 900 },
    ]);
    expect(cls).toBeCloseTo(0.17);
  });

  it("starts a new window after a >1s gap and scores the max window", () => {
    const cls = summarizeLayoutShifts([
      { value: 0.2, startTime: 100 },
      { value: 0.1, startTime: 2500 },
      { value: 0.05, startTime: 2600 },
    ]);
    expect(cls).toBeCloseTo(0.2);
  });

  it("ignores shifts caused by recent input", () => {
    const cls = summarizeLayoutShifts([
      { value: 0.3, startTime: 100, hadRecentInput: true },
      { value: 0.04, startTime: 200 },
    ]);
    expect(cls).toBeCloseTo(0.04);
  });
});

describe("resolveLcpMs / resolveInpMs", () => {
  it("takes the last LCP candidate", () => {
    expect(resolveLcpMs([{ startTime: 800 }, { startTime: 1200 }])).toBe(1200);
    expect(resolveLcpMs([])).toBeNull();
  });

  it("takes the longest positive interaction duration", () => {
    expect(
      resolveInpMs([
        { startTime: 0, duration: 40 },
        { startTime: 10, duration: 180 },
        { startTime: 20, duration: 0 },
      ])
    ).toBe(180);
    expect(resolveInpMs([])).toBeNull();
  });
});
