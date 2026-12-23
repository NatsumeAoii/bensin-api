import { useId, useMemo, useState } from "react";
import {
  Table2,
  ChevronDown,
  ChevronUp,
  ArrowDown,
  ArrowUp,
} from "lucide-react";
import type { HistoryPoint } from "@/types/fuels/api";
import { formatDeltaRupiah, formatRupiah } from "@/utils/format";
import { formatDateOnly } from "@/utils/date";
import { dedupePointsByDate } from "@/features/fuels/history-feed";
import { useTranslation } from "@/i18n";

export interface HistoryTableSeries {
  name: string;
  points: HistoryPoint[];
}

/** Legacy single-series shape (`series` + `productName`) stays accepted. */
export type HistoryTableSeriesInput = HistoryPoint[] | HistoryTableSeries;

interface HistoryDataTableProps {
  series: HistoryTableSeriesInput[] | HistoryPoint[];
  productName?: string;
  provinceName: string;
  /** Date (`YYYY-MM-DD`) currently highlighted in the chart, if any. */
  activeDate?: string | null;
  /** Notified when a row is hovered/focused/tapped so the chart can follow. */
  onActiveDateChange?: (date: string | null) => void;
  id?: string;
}

type SortKey = "date" | "price";
type SortDirection = "asc" | "desc";

interface TableRow {
  date: string;
  product: string;
  price: number;
  deltaAbsolute: number | null;
  deltaPercent: number | null;
}

function normalizeSeries(
  series: HistoryTableSeriesInput[] | HistoryPoint[],
  productName: string | undefined
): HistoryTableSeries[] {
  // Legacy callers passed the points array itself as `series`.
  const first = series[0] as HistoryPoint | HistoryTableSeriesInput | undefined;
  if (
    first &&
    !Array.isArray(first) &&
    typeof first === "object" &&
    "price_rupiah" in first
  ) {
    return [{ name: productName ?? "", points: series as HistoryPoint[] }];
  }
  return (series as HistoryTableSeriesInput[]).map((entry) =>
    Array.isArray(entry) ? { name: productName ?? "", points: entry } : entry
  );
}

export function HistoryDataTable({
  series,
  productName,
  provinceName,
  activeDate = null,
  onActiveDateChange,
  id,
}: HistoryDataTableProps) {
  const { t, locale } = useTranslation();
  const [open, setOpen] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const generatedId = useId();
  const tableId = id ?? generatedId;

  const normalized = useMemo(
    () => normalizeSeries(series, productName),
    [series, productName]
  );

  const rows = useMemo<TableRow[]>(() => {
    const built: TableRow[] = [];
    for (const entry of normalized) {
      // Deltas are always against the previous chronological point of the
      // same series, regardless of the display sort order.
      const chronological = dedupePointsByDate(entry.points);
      chronological.forEach((point, index) => {
        const prev = index > 0 ? chronological[index - 1] : null;
        const deltaAbsolute = prev
          ? point.price_rupiah - prev.price_rupiah
          : null;
        built.push({
          date: point.date,
          product: entry.name,
          price: point.price_rupiah,
          deltaAbsolute,
          deltaPercent:
            prev && prev.price_rupiah !== 0 && deltaAbsolute !== null
              ? (deltaAbsolute / prev.price_rupiah) * 100
              : deltaAbsolute === null
                ? null
                : 0,
        });
      });
    }
    const factor = sortDirection === "asc" ? 1 : -1;
    return built.sort((a, b) => {
      if (sortKey === "date") {
        const byDate = a.date.localeCompare(b.date);
        if (byDate !== 0) return byDate * factor;
        const byProduct = a.product.localeCompare(b.product);
        return byProduct !== 0 ? byProduct : a.price - b.price;
      }
      const byPrice = a.price - b.price;
      if (byPrice !== 0) return byPrice * factor;
      return a.date.localeCompare(b.date);
    });
  }, [normalized, sortKey, sortDirection]);

  const showProductColumn = normalized.filter((s) => s.name).length > 1;

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDirection(key === "date" ? "asc" : "desc");
    }
  }

  function sortHeader(
    key: SortKey,
    label: string,
    sortLabelKey: "history.sortByDate" | "history.sortByPrice"
  ) {
    const isSorted = sortKey === key;
    const nextDirection = isSorted && sortDirection === "asc" ? "desc" : "asc";
    return (
      <th
        scope="col"
        aria-sort={
          isSorted
            ? sortDirection === "asc"
              ? "ascending"
              : "descending"
            : undefined
        }
        className="sticky top-0 z-10 bg-stone-50 px-1.5 py-1.5 dark:bg-stone-900"
      >
        <button
          type="button"
          onClick={() => toggleSort(key)}
          aria-label={`${t(sortLabelKey)}: ${t(
            nextDirection === "asc"
              ? "history.sortAscending"
              : "history.sortDescending"
          )}`}
          className="inline-flex min-h-[44px] items-center gap-[3px] rounded px-0.5 font-semibold text-stone-700 transition-colors hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-300 dark:hover:text-stone-100"
        >
          {label}
          {isSorted &&
            (sortDirection === "asc" ? (
              <ArrowUp size={12} aria-hidden="true" />
            ) : (
              <ArrowDown size={12} aria-hidden="true" />
            ))}
        </button>
      </th>
    );
  }

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={tableId}
        className="inline-flex min-h-[44px] items-center gap-[3px] rounded-lg px-2 py-1 text-xs font-semibold text-stone-600 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-400 dark:hover:bg-stone-800"
      >
        <Table2 size={14} aria-hidden="true" />
        {open ? t("history.hideTable") : t("history.showTable")}
        {open ? (
          <ChevronUp size={14} aria-hidden="true" />
        ) : (
          <ChevronDown size={14} aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          id={tableId}
          className="mt-1.5 max-h-[340px] overflow-auto rounded-[9px] border border-stone-200 dark:border-stone-700"
        >
          <table className="w-full text-left text-xs">
            <caption className="sr-only">
              {t("history.tableCaption", {
                products: normalized
                  .map((s) => s.name)
                  .filter(Boolean)
                  .join(", "),
                province: provinceName,
              })}
            </caption>
            <thead>
              <tr className="border-b border-stone-200 dark:border-stone-700">
                {sortHeader("date", t("history.date"), "history.sortByDate")}
                {showProductColumn && (
                  <th
                    scope="col"
                    className="sticky top-0 z-10 bg-stone-50 px-1.5 py-1.5 font-semibold text-stone-700 dark:bg-stone-900 dark:text-stone-300"
                  >
                    {t("history.product")}
                  </th>
                )}
                {sortHeader("price", t("history.price"), "history.sortByPrice")}
                <th
                  scope="col"
                  className="sticky top-0 z-10 bg-stone-50 px-1.5 py-1.5 font-semibold text-stone-700 dark:bg-stone-900 dark:text-stone-300"
                >
                  {t("history.change")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const isActive = activeDate !== null && row.date === activeDate;
                return (
                  <tr
                    key={`${row.product}-${row.date}`}
                    data-date={row.date}
                    data-active={isActive || undefined}
                    onMouseEnter={() => onActiveDateChange?.(row.date)}
                    onMouseLeave={() => onActiveDateChange?.(null)}
                    onClick={() => onActiveDateChange?.(row.date)}
                    className={
                      "border-b border-stone-100 dark:border-stone-800 " +
                      (isActive ? "bg-orange-50 dark:bg-orange-950/30" : "")
                    }
                  >
                    <td
                      aria-current={isActive ? "true" : undefined}
                      className="px-1.5 py-1.5 text-stone-600 dark:text-stone-400"
                    >
                      {formatDateOnly(row.date, locale)}
                    </td>
                    {showProductColumn && (
                      <td className="px-1.5 py-1.5 font-medium text-stone-800 dark:text-stone-200">
                        {row.product}
                      </td>
                    )}
                    <td className="px-1.5 py-1.5 font-medium text-stone-900 dark:text-stone-100">
                      {formatRupiah(row.price, locale)}
                    </td>
                    <td
                      className={
                        "px-1.5 py-1.5 font-medium tabular-nums " +
                        (row.deltaAbsolute === null || row.deltaAbsolute === 0
                          ? "text-stone-500 dark:text-stone-400"
                          : row.deltaAbsolute > 0
                            ? "text-red-600 dark:text-red-400"
                            : "text-emerald-600 dark:text-emerald-400")
                      }
                    >
                      {row.deltaAbsolute === null
                        ? "—"
                        : formatDeltaRupiah(
                            row.deltaAbsolute,
                            row.deltaPercent ?? undefined,
                            locale
                          )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
