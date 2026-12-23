import { Link } from "react-router";
import { ArrowDown, ArrowUp, ArrowUpDown, Info } from "lucide-react";
import type { ProvinceResponse } from "@/types/fuels/api";
import { formatRupiah } from "@/utils/format";
import { productSlug } from "@/utils/slug";
import { Tooltip } from "@/components/ui";
import { matrixCell, type MatrixCell } from "@/features/fuels/matrix";
import { useTranslation } from "@/i18n";

export interface CoverageRow {
  product: string;
  priced: number;
  total: number;
  percent: number;
}

function coverageTone(percent: number): string {
  if (percent >= 80) return "from-emerald-500 to-emerald-400";
  if (percent >= 20) return "from-amber-500 to-amber-400";
  return "from-red-500 to-red-400";
}

/**
 * Per-product coverage bars: how many provinces actually sell each product.
 * The section carries an info tooltip defining "cakupan" so low coverage is
 * not misread as missing data (the note underneath repeats it in text).
 */
export function CoveragePanel({ coverage }: { coverage: CoverageRow[] }) {
  const { t } = useTranslation();

  return (
    <div className="rounded-[14px] border border-stone-200 bg-stone-50 px-2.5 py-2 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none">
      <div className="flex items-center justify-end">
        <Tooltip label={t("matrix.coverageNote")}>
          <button
            type="button"
            aria-label={t("matrix.coverageInfoLabel")}
            className="relative inline-flex h-8 w-8 items-center justify-center rounded-full after:absolute after:-inset-1.5 after:content-[''] text-stone-500 transition-colors hover:text-orange-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-orange-600 dark:text-stone-500 dark:hover:text-orange-400"
          >
            <Info size={15} aria-hidden="true" />
          </button>
        </Tooltip>
      </div>
      {coverage.map((row, index) => (
        <div
          key={row.product}
          className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-[6px] gap-y-[3px] py-1.5 sm:grid-cols-[minmax(120px,168px)_1fr_92px] sm:gap-[7.5px] ${
            index > 0 ? "border-t border-stone-200 dark:border-stone-800" : ""
          }`}
        >
          <Link
            to={`/produk/${productSlug(row.product)}`}
            aria-label={t("matrix.productPage", { product: row.product })}
            className="truncate text-[12.5px] font-semibold text-stone-700 transition-colors hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-200 dark:hover:text-orange-400"
          >
            {row.product}
          </Link>
          <div className="col-span-2 h-1.5 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800 sm:col-span-1 sm:h-2">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${coverageTone(row.percent)}`}
              style={{ width: `${Math.max(row.percent, 1)}%` }}
            />
          </div>
          <div className="col-start-2 row-start-1 text-right text-[12.5px] font-semibold tabular-nums text-stone-600 dark:text-stone-300 sm:col-start-auto sm:row-start-auto">
            {row.priced}/{row.total}{" "}
            <span className="text-[11.5px] font-normal text-stone-500 dark:text-stone-400">
              {row.percent.toFixed(1)}%
            </span>
          </div>
        </div>
      ))}
      <p className="mt-1.5 border-t border-stone-200 pt-1.5 text-xs text-stone-500 dark:border-stone-800 dark:text-stone-400">
        {t("matrix.coverageNote")}
      </p>
    </div>
  );
}

interface MatrixTableProps {
  provinces: ProvinceResponse[];
  products: string[];
  sort: "province" | "price-asc" | "price-desc";
  sortProduct: string | null;
  onProvinceSort: () => void;
  onProductSort: (product: string) => void;
}

/**
 * Desktop matrix table: sticky header row and first column inside its own
 * scroll region, `aria-sort` on exactly the active column header, and a
 * visually-hidden caption describing the visible slice.
 */
export function MatrixTable({
  provinces,
  products,
  sort,
  sortProduct,
  onProvinceSort,
  onProductSort,
}: MatrixTableProps) {
  const { t, locale } = useTranslation();

  const provinceAriaSort =
    sort === "province" ? ("ascending" as const) : undefined;
  const priceAriaSort =
    sort === "price-asc"
      ? ("ascending" as const)
      : sort === "price-desc"
        ? ("descending" as const)
        : undefined;

  const headerButtonClass =
    "inline-flex min-h-[44px] items-center gap-[3px] rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600";

  return (
    <table
      className={`w-full border-collapse text-[13px] ${
        products.length > 1 ? "min-w-[980px]" : "min-w-[560px]"
      }`}
    >
      <caption className="sr-only">
        {t("matrix.caption", {
          products: products.length,
          provinces: provinces.length,
        })}
      </caption>
      <thead>
        <tr>
          <th
            scope="col"
            aria-sort={provinceAriaSort}
            className="sticky left-0 top-0 z-30 border-b border-stone-300 bg-stone-100 px-2 py-1.5 text-left text-[10.5px] font-bold uppercase tracking-[0.04em] text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
          >
            <button
              type="button"
              onClick={onProvinceSort}
              className={headerButtonClass}
            >
              {t("provinceList.crumb")}
              {sort === "province" ? (
                <ArrowUp size={12} aria-hidden="true" />
              ) : (
                <ArrowUpDown size={12} aria-hidden="true" />
              )}
            </button>
          </th>
          {products.map((product) => {
            const isSortColumn =
              product === sortProduct && priceAriaSort !== undefined;
            return (
              <th
                key={product}
                scope="col"
                aria-sort={isSortColumn ? priceAriaSort : undefined}
                className="sticky top-0 z-20 border-b border-stone-300 bg-stone-100 px-1.5 py-1.5 text-right text-[10.5px] font-bold uppercase tracking-[0.04em] text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
              >
                <span className="inline-flex items-center justify-end gap-[3px]">
                  <Link
                    to={`/produk/${productSlug(product)}`}
                    aria-label={t("matrix.productPage", { product })}
                    className="rounded-[6px] transition-colors hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:hover:text-orange-400"
                  >
                    {product}
                  </Link>
                  <button
                    type="button"
                    onClick={() => onProductSort(product)}
                    aria-label={t("matrix.sortPriceAsc")}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-orange-600 dark:hover:text-orange-400"
                  >
                    {isSortColumn && sort === "price-desc" ? (
                      <ArrowDown size={12} aria-hidden="true" />
                    ) : (
                      <ArrowUpDown size={12} aria-hidden="true" />
                    )}
                  </button>
                </span>
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {provinces.map((province) => (
          <tr
            key={province.province_slug}
            className="transition-colors hover:bg-orange-50/60 dark:hover:bg-orange-950/20"
          >
            <th
              scope="row"
              className="sticky left-0 z-10 border-b border-stone-200 bg-stone-50 px-2 py-1.5 text-left font-semibold dark:border-stone-800 dark:bg-stone-900"
            >
              <Link
                to={`/provinsi/${province.province_slug}`}
                className="whitespace-nowrap text-stone-700 transition-colors hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-200 dark:hover:text-orange-400"
              >
                {province.province}
              </Link>
            </th>
            {products.map((product) => {
              const cell = matrixCell(province, product);
              const label =
                cell.bucket === "available" && cell.price != null
                  ? formatRupiah(cell.price, locale)
                  : cell.bucket === "unavailable"
                    ? t("matrix.notSold")
                    : cell.bucket === "missing"
                      ? t("matrix.bucketMissing")
                      : t("matrix.unknown");
              return (
                <td
                  key={product}
                  title={label}
                  className={`whitespace-nowrap border-b border-stone-200 px-1.5 py-1.5 text-right tabular-nums dark:border-stone-800 ${
                    cell.bucket === "available"
                      ? "font-semibold text-stone-800 dark:text-stone-100"
                      : "text-[11.5px] text-stone-600 dark:text-stone-400"
                  }`}
                >
                  {cell.bucket === "available" ? (
                    label
                  ) : (
                    <span aria-label={label}>—</span>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * Card layout for narrow viewports (rendered only below 980px by the page):
 * one card per province with a row per visible product, so narrow screens
 * never need horizontal scrolling to read a price.
 */
export function MatrixMobileCards({
  provinces,
  products,
}: {
  provinces: ProvinceResponse[];
  products: string[];
}) {
  const { t, locale } = useTranslation();

  function cellLabel(cell: MatrixCell): string {
    if (cell.bucket === "available" && cell.price != null) {
      return formatRupiah(cell.price, locale);
    }
    if (cell.bucket === "unavailable") return t("matrix.notSold");
    if (cell.bucket === "missing") return t("matrix.bucketMissing");
    return t("matrix.unknown");
  }

  return (
    <ul className="grid gap-[7.5px]">
      {provinces.map((province) => (
        <li
          key={province.province_slug}
          className="rounded-[14px] border border-stone-200 bg-stone-50 px-2.5 py-2 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none"
        >
          <Link
            to={`/provinsi/${province.province_slug}`}
            className="text-[14px] font-bold text-stone-900 transition-colors hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-white dark:hover:text-orange-400"
          >
            {province.province}
          </Link>
          <ul className="mt-1.5 divide-y divide-stone-200 dark:divide-stone-800">
            {products.map((product) => {
              const cell = matrixCell(province, product);
              return (
                <li
                  key={product}
                  className="flex items-center justify-between gap-[7.5px] py-1.5 text-[13px]"
                >
                  <Link
                    to={`/produk/${productSlug(product)}`}
                    aria-label={t("matrix.productPage", { product })}
                    className="truncate font-medium text-stone-600 transition-colors hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-300 dark:hover:text-orange-400"
                  >
                    {product}
                  </Link>
                  <span
                    className={`shrink-0 tabular-nums ${
                      cell.bucket === "available"
                        ? "font-bold text-stone-900 dark:text-white"
                        : "text-[12px] text-stone-600 dark:text-stone-400"
                    }`}
                  >
                    {cellLabel(cell)}
                  </span>
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ul>
  );
}
