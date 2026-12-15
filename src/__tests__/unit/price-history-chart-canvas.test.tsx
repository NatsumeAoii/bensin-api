import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import {
  ChartCanvas,
  SERIES_LINE_STYLES,
  seriesStyleForIndex,
} from "@/features/fuels/components/PriceHistoryChart.canvas";
import { renderWithI18n } from "@/__tests__/test-utils";

const series = [
  {
    name: "PERTAMAX",
    color: { from: "#3b82f6", to: "#2563eb" },
    points: [
      { date: "2026-05-01", price_rupiah: 12400 },
      { date: "2026-06-01", price_rupiah: 12600 },
    ],
  },
  {
    name: "PERTALITE",
    color: { from: "#16a34a", to: "#15803d" },
    points: [
      { date: "2026-05-01", price_rupiah: 10000 },
      { date: "2026-06-01", price_rupiah: 9750 },
    ],
  },
];

describe("series styles (CMPX-33 greyscale safety)", () => {
  it("gives each of the first three series a distinct dash and marker", () => {
    const styles = [0, 1, 2].map(seriesStyleForIndex);
    expect(new Set(styles.map((s) => s.strokeDasharray)).size).toBe(3);
    expect(new Set(styles.map((s) => s.marker)).size).toBe(3);
    expect(SERIES_LINE_STYLES).toHaveLength(3);
  });

  it("cycles styles beyond the third series", () => {
    expect(seriesStyleForIndex(3)).toEqual(seriesStyleForIndex(0));
  });
});

describe("ChartCanvas (CMPX-34)", () => {
  it("has no serious/critical axe violations", async () => {
    const { container } = renderWithI18n(
      <ChartCanvas series={series} productName="PERTAMAX, PERTALITE" />
    );
    await expect(container).toHaveNoAxeViolations();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders dashed strokes for non-first series and 11px+ labels", () => {
    const { container } = render(
      <ChartCanvas series={series} productName="PERTAMAX, PERTALITE" />
    );
    const dashed = container.querySelectorAll("path[stroke-dasharray]");
    expect(dashed.length).toBeGreaterThan(0);
    expect(dashed[0].getAttribute("stroke-dasharray")).toBe(
      SERIES_LINE_STYLES[1].strokeDasharray
    );
    const labels = container.querySelectorAll("svg text");
    expect(labels.length).toBeGreaterThan(0);
    for (const label of [...labels]) {
      expect(Number(label.getAttribute("font-size"))).toBeGreaterThanOrEqual(
        11
      );
    }
  });

  it("renders direct end labels naming each series and its latest price", () => {
    const { container } = render(
      <ChartCanvas series={series} productName="PERTAMAX, PERTALITE" />
    );
    expect(container.textContent).toContain("PERTAMAX");
    expect(container.textContent).toContain("12.600");
    expect(container.textContent).toContain("PERTALITE");
    expect(container.textContent).toContain("9.750");
  });

  it("anchors an early-ending series' end label to the right so it cannot clip", () => {
    const earlySeries = [
      {
        name: "DEXLITE",
        color: { from: "#6366f1", to: "#4f46e5" },
        points: [
          { date: "2026-05-01", price_rupiah: 24000 },
          { date: "2026-09-01", price_rupiah: 24200 },
        ],
      },
      {
        name: "PERTALITE",
        color: { from: "#16a34a", to: "#15803d" },
        points: [
          { date: "2026-05-01", price_rupiah: 10000 },
          { date: "2026-05-02", price_rupiah: 10000 },
        ],
      },
    ];
    const { container } = render(
      <ChartCanvas series={earlySeries} productName="PERTAMAX, PERTALITE" />
    );
    const endLabel = [...container.querySelectorAll("svg text")].find((t) =>
      t.textContent?.startsWith("PERTALITE")
    );
    expect(endLabel?.getAttribute("text-anchor")).toBe("start");
  });

  it("uses one roving tab stop across data points (S18)", () => {
    render(<ChartCanvas series={series} productName="PERTAMAX" />);
    const points = screen.getAllByRole("img");
    expect(points).toHaveLength(2);
    const tabStops = points.filter((p) => p.getAttribute("tabindex") === "0");
    expect(tabStops).toHaveLength(1);
    expect(points[1].getAttribute("tabindex")).toBe("-1");
  });

  it("moves focus with arrow keys and shows a focus ring (CMPX-34)", () => {
    const { container } = render(
      <ChartCanvas series={series} productName="PERTAMAX" />
    );
    const points = screen.getAllByRole("img");
    fireEvent.focus(points[0]);
    fireEvent.keyDown(points[0], { key: "ArrowRight" });
    expect(document.activeElement).toBe(points[1]);
    // Visible ring on the active point (orange stroke circles).
    const rings = container.querySelectorAll("circle.stroke-orange-700");
    expect(rings.length).toBeGreaterThan(0);
    fireEvent.keyDown(points[1], { key: "Home" });
    expect(document.activeElement).toBe(points[0]);
  });

  it("redraws at measured pixel size via ResizeObserver (CMPX-34)", () => {
    let resizeCallback: ResizeObserverCallback | null = null;
    class CapturingResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        resizeCallback = callback;
      }
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    vi.stubGlobal("ResizeObserver", CapturingResizeObserver);
    try {
      const { container } = render(
        <ChartCanvas series={series} productName="PERTAMAX" />
      );
      expect(resizeCallback).not.toBeNull();
      act(() => {
        resizeCallback?.(
          [{ contentRect: { width: 320 } } as ResizeObserverEntry],
          {} as ResizeObserver
        );
      });
      const svg = container.querySelector("svg");
      expect(svg?.getAttribute("data-chart-width")).toBe("320");
      // Narrow containers bump label size so text stays legible.
      const label = container.querySelector("svg text");
      expect(Number(label?.getAttribute("font-size"))).toBe(13);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("reports the active date upward on hover for table sync", () => {
    const onActiveDateChange = vi.fn();
    render(
      <ChartCanvas
        series={series}
        productName="PERTAMAX"
        onActiveDateChange={onActiveDateChange}
      />
    );
    const points = screen.getAllByRole("img");
    fireEvent.mouseEnter(points[1]);
    expect(onActiveDateChange).toHaveBeenCalledWith("2026-06-01");
  });
});
