import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CHART_HEIGHT,
  CHART_WIDTH,
  ChartCanvas,
} from "@/features/fuels/components/PriceHistoryChart.canvas";
import type { HistoryPoint } from "@/types/fuels/api";

/**
 * TST-14 chart rendering contract. The chart is SVG (no raster canvas),
 * so devicePixelRatio scaling and resize redraws are structural
 * properties: geometry lives in a fixed viewBox, the browser scales it
 * crisply at any DPR, and a data change after a resize must redraw the
 * step path exactly. These tests lock that behavior with a jsdom
 * ResizeObserver-capable environment (setup.ts) instead of a canvas
 * 2D mock the component never uses.
 */

const points: HistoryPoint[] = [
  { date: "2026-01-01", price_rupiah: 12000 },
  { date: "2026-02-01", price_rupiah: 12600 },
];

const series = [
  {
    name: "Pertamax",
    color: { from: "#f97316", to: "#fb923c" },
    points,
  },
];

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Interactive hit-area rects (markers are separate decorative shapes). */
const POINT_RECTS = 'rect[fill="transparent"]';

describe("ChartCanvas geometry", () => {
  it("renders a step path per series inside the fixed viewBox", () => {
    const { container } = render(
      <ChartCanvas series={series} productName="Pertamax" />
    );
    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute(
      "viewBox",
      `0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`
    );
    const paths = container.querySelectorAll("path");
    expect(paths).toHaveLength(1);
    // Step-after geometry: horizontal then vertical segments.
    expect(paths[0].getAttribute("d")).toContain(" H ");
    expect(paths[0].getAttribute("d")).toContain(" V ");
  });

  it("creates one point per unique date across series, with a single roving tab stop", () => {
    const twoSeries = [
      ...series,
      {
        name: "Pertamax Turbo",
        color: { from: "#2563eb", to: "#60a5fa" },
        points: [{ date: "2026-02-01", price_rupiah: 13500 }],
      },
    ];
    const { container } = render(
      <ChartCanvas series={twoSeries} productName="Pertamax" />
    );
    const rects = container.querySelectorAll(POINT_RECTS);
    // Two unique dates, even though series overlap on 2026-02-01.
    expect(rects).toHaveLength(2);
    // Roving tabindex (S18): exactly one point is in the tab order.
    expect(container.querySelectorAll('rect[tabindex="0"]')).toHaveLength(1);
  });

  it("arrow keys move the roving point and reveal value text", () => {
    const { container } = render(
      <ChartCanvas series={series} productName="Pertamax" />
    );
    const first = container.querySelector(
      'rect[tabindex="0"]'
    ) as unknown as SVGRectElement;
    fireEvent.focus(first);
    fireEvent.keyDown(first, { key: "ArrowRight" });
    const rects = container.querySelectorAll(POINT_RECTS);
    expect(document.activeElement).toBe(rects[1]);
    expect(container.textContent).toContain("Pertamax:");
    expect(container.textContent).toContain("Rp 12.600");
  });

  it("is DPR- and resize-independent: same viewBox, redraw only on data change", () => {
    Object.defineProperty(window, "devicePixelRatio", {
      value: 2,
      configurable: true,
    });
    const { container, rerender } = render(
      <ChartCanvas series={series} productName="Pertamax" />
    );
    const before = container.querySelector("path")?.getAttribute("d");

    // Simulate a viewport resize at 2x DPR: vector geometry must not
    // change, because the browser rescales the viewBox crisply.
    fireEvent(window, new Event("resize"));
    rerender(<ChartCanvas series={series} productName="Pertamax" />);
    expect(container.querySelector("svg")).toHaveAttribute(
      "viewBox",
      `0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`
    );
    expect(container.querySelector("path")?.getAttribute("d")).toBe(before);

    // A data change after the resize redraws with the new point.
    const extended = [
      {
        ...series[0],
        points: [
          ...points,
          { date: "2026-03-01", price_rupiah: 13000 },
        ] as HistoryPoint[],
      },
    ];
    rerender(<ChartCanvas series={extended} productName="Pertamax" />);
    expect(container.querySelector("path")?.getAttribute("d")).not.toBe(before);
    expect(container.querySelectorAll(POINT_RECTS)).toHaveLength(3);
  });
});
