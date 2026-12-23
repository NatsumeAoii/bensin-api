/* eslint-disable react-refresh/only-export-components -- chart geometry constants are co-located with the component */
import { useEffect, useMemo, useRef, useState } from "react";
import type { HistoryPoint } from "@/types/fuels/api";
import { formatRupiah } from "@/utils/format";
import { getNumberFormatter } from "@/i18n/formatters";
import { formatDateOnly, parseDateOnly } from "@/utils/date";

export const CHART_WIDTH = 600;
export const CHART_HEIGHT = 220;
const PADDING = { top: 16, right: 16, bottom: 28, left: 64 };

/**
 * Non-colour encodings per series position (CMPX-33): series are told apart
 * by dash pattern and marker shape, so they stay distinguishable in
 * greyscale and for colour-vision deficiency. Exported for tests/audits.
 */
export interface SeriesLineStyle {
  strokeDasharray: string;
  marker: "circle" | "square" | "triangle";
}

export const SERIES_LINE_STYLES: readonly SeriesLineStyle[] = [
  { strokeDasharray: "", marker: "circle" },
  { strokeDasharray: "7 4", marker: "square" },
  { strokeDasharray: "1.5 3.5", marker: "triangle" },
];

export function seriesStyleForIndex(index: number): SeriesLineStyle {
  return (
    SERIES_LINE_STYLES[index % SERIES_LINE_STYLES.length] ??
    SERIES_LINE_STYLES[0]
  );
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function pointTime(date: string): number {
  const dateOnly = parseDateOnly(date);
  return dateOnly ? dateOnly.getTime() : new Date(date).getTime();
}

function isValidPoint(point: HistoryPoint): boolean {
  return (
    Number.isFinite(point.price_rupiah) && !Number.isNaN(pointTime(point.date))
  );
}

interface SeriesInput {
  name: string;
  color: { from: string; to: string };
  points: HistoryPoint[];
}

interface ChartCanvasProps {
  series: SeriesInput[];
  productName: string;
  locale?: string;
  labels?: {
    noChanges?: string;
    ariaLabel?: string;
    latestPrice?: string;
    /** Template with `{date}` and `{values}`, e.g. "{date} — {values}". */
    pointLabel?: string;
    keyboardHint?: string;
  };
  /** Externally controlled active date (e.g. hovered table row). */
  activeDate?: string | null;
  onActiveDateChange?: (date: string | null) => void;
  /** Id of a long-description element (table/figcaption) for aria-describedby. */
  describedById?: string;
}

export function ChartCanvas({
  series,
  productName,
  locale = "id",
  labels,
  activeDate = null,
  onActiveDateChange,
  describedById,
}: ChartCanvasProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const [rovingIndex, setRovingIndex] = useState(0);
  const [containerWidth, setContainerWidth] = useState<number | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const pointRefs = useRef<Array<SVGRectElement | null>>([]);

  // CMPX-34: this chart renders as SVG, which is resolution-independent and
  // therefore crisp at any devicePixelRatio (no raster scaling to blur).
  // A ResizeObserver still re-renders the chart at its measured pixel size
  // on resize — updating label sizes for narrow containers — instead of
  // letting the browser stretch a fixed-size rendering.
  useEffect(() => {
    const element = wrapRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (width && width > 0) setContainerWidth(width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const geometry = useMemo(() => {
    const cleanSeries = series
      .map((s) => ({ ...s, points: s.points.filter(isValidPoint) }))
      .filter((s) => s.points.length > 0);
    const flatPoints = cleanSeries.flatMap((s) => s.points);
    if (flatPoints.length === 0) return null;

    const innerWidth = CHART_WIDTH - PADDING.left - PADDING.right;
    const innerHeight = CHART_HEIGHT - PADDING.top - PADDING.bottom;

    let minPrice = flatPoints[0].price_rupiah;
    let maxPrice = flatPoints[0].price_rupiah;
    for (const p of flatPoints) {
      if (p.price_rupiah < minPrice) minPrice = p.price_rupiah;
      if (p.price_rupiah > maxPrice) maxPrice = p.price_rupiah;
    }

    const allDates = [...new Set(flatPoints.map((p) => p.date))].sort(
      (a, b) => pointTime(a) - pointTime(b)
    );
    const times = allDates.map(pointTime);

    const priceSpan = maxPrice - minPrice || maxPrice * 0.1 || 1;
    const yMin = minPrice - priceSpan * 0.15;
    const yMax = maxPrice + priceSpan * 0.15;

    const minTime = times[0];
    const maxTime = times[times.length - 1];
    const timeSpan = maxTime - minTime || 1;

    const xFor = (t: number) =>
      PADDING.left +
      (times.length === 1
        ? innerWidth / 2
        : ((t - minTime) / timeSpan) * innerWidth);
    const yFor = (price: number) =>
      PADDING.top +
      innerHeight -
      ((price - yMin) / (yMax - yMin)) * innerHeight;

    const seriesData = cleanSeries.map((s, seriesIndex) => {
      const coords = s.points.map((p) => ({
        x: xFor(pointTime(p.date)),
        y: yFor(p.price_rupiah),
        point: p,
      }));
      let stepPath = coords.length ? `M ${coords[0].x} ${coords[0].y}` : "";
      for (let i = 1; i < coords.length; i++) {
        stepPath += ` H ${coords[i].x} V ${coords[i].y}`;
      }
      return {
        name: s.name,
        color: s.color,
        style: seriesStyleForIndex(seriesIndex),
        coords,
        stepPath,
        points: s.points,
      };
    });

    const dateCoords = allDates.map((d) => ({
      date: d,
      x: xFor(pointTime(d)),
    }));

    return {
      innerHeight,
      minPrice,
      maxPrice,
      yMin,
      yMax,
      yFor,
      seriesData,
      allDates,
      dateCoords,
    };
  }, [series]);

  if (geometry === null) {
    return (
      <p className="py-4 text-center text-sm text-stone-500 dark:text-stone-400">
        {labels?.noChanges ?? "Tidak ada perubahan harga pada rentang ini."}
      </p>
    );
  }

  const {
    innerHeight,
    minPrice,
    maxPrice,
    yMin,
    yMax,
    yFor,
    seriesData,
    allDates,
    dateCoords,
  } = geometry;

  const animate = !prefersReducedMotion();
  const externalIndex = activeDate !== null ? allDates.indexOf(activeDate) : -1;
  const activeDateIdx =
    hoverIndex ?? focusIndex ?? (externalIndex >= 0 ? externalIndex : null);
  // Labels stay at least 11px in viewBox units, and grow on narrow
  // containers so they do not shrink below legibility when scaled down.
  const labelFontSize =
    containerWidth !== null && containerWidth < 480 ? 13 : 11;

  function activate(index: number, moveFocus = false) {
    setHoverIndex(index);
    setFocusIndex(index);
    setRovingIndex(index);
    onActiveDateChange?.(allDates[index] ?? null);
    if (moveFocus) pointRefs.current[index]?.focus();
  }

  function deactivate(keepFocus = false) {
    setHoverIndex(null);
    if (!keepFocus) setFocusIndex(null);
    onActiveDateChange?.(null);
  }

  function handlePointKeyDown(
    event: React.KeyboardEvent<SVGRectElement>,
    index: number
  ) {
    const last = allDates.length - 1;
    let next: number | null = null;
    if (event.key === "ArrowRight") next = Math.min(last, index + 1);
    else if (event.key === "ArrowLeft") next = Math.max(0, index - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    if (next === null) return;
    event.preventDefault();
    activate(next, true);
  }

  function markerShape(
    style: SeriesLineStyle,
    colorFrom: string,
    x: number,
    y: number,
    key: string
  ) {
    const common = {
      fill: colorFrom,
      strokeWidth: 1,
      className: "stroke-white dark:stroke-stone-900",
    } as const;
    if (style.marker === "square") {
      return (
        <rect
          key={key}
          {...common}
          x={x - 3.5}
          y={y - 3.5}
          width={7}
          height={7}
        />
      );
    }
    if (style.marker === "triangle") {
      return (
        <path
          key={key}
          {...common}
          d={`M ${x} ${y - 5} L ${x + 4.5} ${y + 3.5} L ${x - 4.5} ${y + 3.5} Z`}
        />
      );
    }
    return <circle key={key} {...common} cx={x} cy={y} r={3.5} />;
  }

  const svgWidth = containerWidth ?? undefined;
  const svgHeight =
    containerWidth !== null
      ? Math.round((containerWidth * CHART_HEIGHT) / CHART_WIDTH)
      : undefined;

  return (
    <div ref={wrapRef}>
      <svg
        width={svgWidth}
        height={svgHeight}
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        className="h-auto w-full"
        role="group"
        aria-label={
          labels?.ariaLabel ??
          `Grafik riwayat harga ${productName}. ${allDates.length} titik perubahan, dari ${formatRupiah(minPrice, locale)} hingga ${formatRupiah(maxPrice, locale)}.`
        }
        aria-describedby={describedById}
        data-chart-width={containerWidth ?? ""}
        onMouseLeave={() => deactivate()}
      >
        {[yMax, (yMax + yMin) / 2, yMin].map((val, i) => {
          const y = yFor(val);
          return (
            <g key={i}>
              <line
                x1={PADDING.left}
                y1={y}
                x2={CHART_WIDTH - PADDING.right}
                y2={y}
                className="stroke-stone-500 dark:stroke-stone-500"
                strokeOpacity={0.35}
                strokeWidth={1}
              />
              <text
                x={PADDING.left - 8}
                y={y + 4}
                textAnchor="end"
                fontSize={labelFontSize}
                className="fill-stone-600 dark:fill-stone-300"
              >
                {getNumberFormatter(locale === "en" ? "en" : "id").format(
                  Math.round(val)
                )}
              </text>
            </g>
          );
        })}

        {seriesData.map((sd) => (
          <g key={sd.name}>
            <path
              d={sd.stepPath}
              fill="none"
              style={{ stroke: sd.color.from }}
              className={animate ? "animate-fade-in" : undefined}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={sd.style.strokeDasharray || undefined}
            />
            {sd.coords.map((c) =>
              markerShape(
                sd.style,
                sd.color.from,
                c.x,
                c.y,
                `${sd.name}-${c.point.date}`
              )
            )}
          </g>
        ))}

        {seriesData.map((sd, seriesIndex) => {
          const last = sd.coords[sd.coords.length - 1];
          if (!last) return null;
          const dy = (seriesIndex - (seriesData.length - 1) / 2) * 13;
          const labelText = `${sd.name} ${formatRupiah(last.point.price_rupiah, locale)}`;
          // Anchor labels to the left of the last point, unless that would
          // push the text off the left edge (series ending early in the
          // window) — then anchor to the right of the point instead.
          const estimatedWidth = labelText.length * labelFontSize * 0.62;
          const anchorStart = last.x - 8 - estimatedWidth < PADDING.left + 4;
          return (
            <text
              key={`end-${sd.name}`}
              x={anchorStart ? last.x + 8 : last.x - 8}
              y={Math.min(
                CHART_HEIGHT - PADDING.bottom - 2,
                Math.max(PADDING.top + labelFontSize, last.y + dy)
              )}
              textAnchor={anchorStart ? "start" : "end"}
              fontSize={labelFontSize}
              fontWeight={600}
              strokeWidth={3}
              className="fill-stone-800 stroke-stone-50 [paint-order:stroke] dark:fill-stone-100 dark:stroke-stone-900"
            >
              {labelText}
            </text>
          );
        })}

        {dateCoords.map((dc, i) => {
          const isFocused = focusIndex === i;
          const values = seriesData
            .map((sd) => {
              const pt = sd.points.find((p) => p.date === dc.date);
              return pt
                ? `${sd.name}: ${formatRupiah(pt.price_rupiah, locale)}`
                : null;
            })
            .filter(Boolean)
            .join(", ");
          return (
            <g key={dc.date}>
              {isFocused && (
                <line
                  x1={dc.x}
                  y1={PADDING.top}
                  x2={dc.x}
                  y2={PADDING.top + innerHeight}
                  fill="none"
                  className="stroke-orange-600 dark:stroke-orange-400"
                  strokeWidth={2}
                  strokeDasharray="4 2"
                />
              )}
              {activeDateIdx === i &&
                seriesData.map((sd) => {
                  const coord = sd.coords.find((c) => c.point.date === dc.date);
                  if (!coord) return null;
                  return (
                    <circle
                      key={`ring-${sd.name}`}
                      cx={coord.x}
                      cy={coord.y}
                      r={9}
                      fill="none"
                      strokeWidth={2}
                      className="stroke-orange-700 dark:stroke-orange-400"
                      aria-hidden="true"
                    />
                  );
                })}
              <rect
                ref={(el) => {
                  pointRefs.current[i] = el;
                }}
                x={dc.x - 12}
                y={PADDING.top}
                width={24}
                height={innerHeight}
                fill="transparent"
                onMouseEnter={() => activate(i)}
                onFocus={() => activate(i)}
                onBlur={() => setFocusIndex(null)}
                onClick={() => activate(i)}
                onTouchStart={() => activate(i)}
                onKeyDown={(e) => handlePointKeyDown(e, i)}
                tabIndex={i === rovingIndex ? 0 : -1}
                role="img"
                aria-label={
                  labels?.pointLabel
                    ? labels.pointLabel
                        .replace(
                          "{date}",
                          formatDateOnly(dc.date, locale, "long")
                        )
                        .replace("{values}", values)
                    : values
                }
                style={{ cursor: "pointer" }}
              />
            </g>
          );
        })}

        <text
          x={dateCoords[0].x}
          y={CHART_HEIGHT - 8}
          textAnchor="start"
          fontSize={labelFontSize}
          className="fill-stone-600 dark:fill-stone-300"
        >
          {formatDateOnly(allDates[0], locale, "short")}
        </text>
        {allDates.length > 1 && (
          <text
            x={dateCoords[dateCoords.length - 1].x}
            y={CHART_HEIGHT - 8}
            textAnchor="end"
            fontSize={labelFontSize}
            className="fill-stone-600 dark:fill-stone-300"
          >
            {formatDateOnly(allDates[allDates.length - 1], locale, "short")}
          </text>
        )}

        {activeDateIdx !== null && (
          <g aria-hidden="true">
            <line
              x1={dateCoords[activeDateIdx].x}
              y1={PADDING.top}
              x2={dateCoords[activeDateIdx].x}
              y2={PADDING.top + innerHeight}
              className="stroke-stone-400 dark:stroke-stone-500"
              strokeWidth={1}
              strokeDasharray="3 3"
            />
          </g>
        )}
      </svg>

      {labels?.keyboardHint && <p className="sr-only">{labels.keyboardHint}</p>}

      <div
        className="mt-1.5 text-center text-xs text-stone-500 dark:text-stone-400"
        aria-live="polite"
      >
        {activeDateIdx !== null ? (
          <div className="flex flex-wrap items-center justify-center gap-x-[7.5px] gap-y-[1.5px]">
            <span>
              {formatDateOnly(allDates[activeDateIdx], locale, "long")}
            </span>
            {seriesData.map((sd) => {
              const pt = sd.points.find(
                (p) => p.date === allDates[activeDateIdx]
              );
              if (!pt) return null;
              return (
                <span key={sd.name} className="flex items-center gap-[3px]">
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: sd.color.from }}
                  />
                  {sd.name}: {formatRupiah(pt.price_rupiah, locale)}
                </span>
              );
            })}
          </div>
        ) : (
          (labels?.latestPrice ??
          seriesData
            .map(
              (sd) =>
                `${sd.name}: ${formatRupiah(
                  sd.points[sd.points.length - 1]?.price_rupiah ?? 0,
                  locale
                )}`
            )
            .join(" · "))
        )}
      </div>
    </div>
  );
}
