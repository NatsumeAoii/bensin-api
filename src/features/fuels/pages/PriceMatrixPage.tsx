import { useEffect, useMemo } from "react";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { extractDistinctProducts, sortProductNames } from "@/utils/products";
import { sortByPrice } from "@/utils/sort";
import { exportToCsv } from "@/utils/csv-export";
import { useUrlState, stringField, enumField } from "@/hooks/use-url-state";
import { useMetaTags } from "@/utils/meta-tags";
import { ErrorState } from "@/components/shared/ErrorState";
import { StaleTimeBanner } from "@/components/shared/StaleTimeBanner";
import { SourceStatusBanner } from "@/components/shared/SourceStatusBanner";
import { NotePanel } from "@/components/shared/NotePanel";
import { PageHeader } from "@/components/shared/PageHeader";
import { fuelsCrumbs } from "@/utils/breadcrumbs";
import { SectionHead } from "@/components/shared/SectionHead";
import { SkeletonLoader } from "@/components/shared/SkeletonLoader";
import { CopyButton } from "@/components/ui";
import {
  CoveragePanel,
  MatrixMobileCards,
  MatrixTable,
  type CoverageRow,
} from "@/features/fuels/components/PriceMatrixSections";
import { matrixCell } from "@/features/fuels/matrix";
import { useTranslation, type TranslationKey } from "@/i18n";

const AVAILABILITY_FILTERS = [
  "all",
  "available",
  "unavailable",
  "missing",
] as const;
type AvailabilityFilter = (typeof AVAILABILITY_FILTERS)[number];

const MATRIX_SORTS = ["province", "price-asc", "price-desc"] as const;
type MatrixSort = (typeof MATRIX_SORTS)[number];

const availabilityLabelKey: Record<AvailabilityFilter, TranslationKey> = {
  all: "matrix.bucketAll",
  available: "matrix.bucketAvailable",
  unavailable: "matrix.bucketUnavailable",
  missing: "matrix.bucketMissing",
};

const matrixSpec = {
  product: stringField(""),
  availability: enumField(AVAILABILITY_FILTERS, "all"),
  sort: enumField(MATRIX_SORTS, "province"),
};

const selectClass =
  "min-h-[44px] rounded-[9px] border border-stone-200 bg-stone-50 px-1.5 py-1.5 text-[12.5px] font-semibold text-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200";

/**
 * Price matrix: every province × product price in one table, with product,
 * availability (including the "missing" bucket for provinces whose payload
 * has no entry for a product), and sorting all carried in the URL.
 * Below 980px the table swaps for per-province cards.
 */
export default function PriceMatrixPage() {
  const { t, locale } = useTranslation();
  const national = useFuelStore((state) => state.national);
  const nationalLoading = useFuelStore((state) => state.nationalLoading);
  const nationalError = useFuelStore((state) => state.nationalError);
  const fetchNational = useFuelStore((state) => state.fetchNational);
  const retry = useFuelStore((state) => state.retry);
  const retryCount = useFuelStore((state) => state.retryCount);
  const [{ product: productParam, availability, sort }, setUrlState] =
    useUrlState(matrixSpec);

  useMetaTags({
    title: t("matrix.title"),
    description: t("matrix.lede"),
    path: "/harga",
  });

  useEffect(() => {
    fetchNational();
  }, [fetchNational]);

  const products = useMemo(
    () =>
      national
        ? sortProductNames(extractDistinctProducts(national.provinces))
        : [],
    [national]
  );

  const coverage = useMemo<CoverageRow[]>(() => {
    if (!national) return [];
    const total = national.provinces.length;
    return products
      .map((product) => {
        let priced = 0;
        for (const province of national.provinces) {
          if (matrixCell(province, product).bucket === "available") priced++;
        }
        return {
          product,
          priced,
          total,
          percent: total > 0 ? (priced / total) * 100 : 0,
        };
      })
      .sort(
        (a, b) =>
          b.percent - a.percent || a.product.localeCompare(b.product, locale)
      );
  }, [national, products, locale]);

  // A product param that no longer exists in the snapshot falls back to all.
  const visibleProducts =
    productParam && products.includes(productParam) ? [productParam] : products;
  const sortProduct = visibleProducts[0] ?? null;

  const visibleProvinces = useMemo(() => {
    if (!national) return [];
    let rows = [...national.provinces];
    if (sort === "price-asc" && sortProduct) {
      rows = sortByPrice(rows, sortProduct, "asc", locale);
    } else if (sort === "price-desc" && sortProduct) {
      rows = sortByPrice(rows, sortProduct, "desc", locale);
    } else {
      rows.sort((a, b) => a.province.localeCompare(b.province, locale));
    }
    if (availability !== "all") {
      rows = rows.filter((province) =>
        visibleProducts.some((product) => {
          const bucket = matrixCell(province, product).bucket;
          return availability === "unavailable"
            ? bucket === "unavailable" || bucket === "unknown"
            : bucket === availability;
        })
      );
    }
    return rows;
    // visibleProducts derives from productParam/products; both are stable
    // memos, so depending on them directly is sufficient.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [national, sort, sortProduct, availability, locale]);

  const apiUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${import.meta.env.BASE_URL}v1/nasional.json`
      : "/v1/nasional.json";

  function handleExportCsv() {
    exportToCsv(
      "bensin-matrix.csv",
      [t("national.csvProvince"), ...visibleProducts.map((p) => p)],
      visibleProvinces.map((province) => [
        province.province,
        ...visibleProducts.map((product) => {
          const cell = matrixCell(province, product);
          if (cell.bucket === "available" && cell.price != null) {
            return cell.price;
          }
          if (cell.bucket === "unavailable") return t("matrix.notSold");
          if (cell.bucket === "missing") return t("matrix.bucketMissing");
          return t("matrix.unknown");
        }),
      ])
    );
  }

  function handleProductHeaderClick(product: string) {
    const nextSort: MatrixSort =
      productParam === product && sort === "price-asc"
        ? "price-desc"
        : "price-asc";
    setUrlState({ product, sort: nextSort });
  }

  if (nationalLoading && !national) {
    return (
      <div>
        <div className="mb-4 h-10 w-64 rounded-lg shimmer" />
        <SkeletonLoader count={8} />
      </div>
    );
  }

  if (nationalError && !national) {
    return (
      <div>
        <PageHeader
          breadcrumbLabel={t("layout.breadcrumb")}
          crumbs={fuelsCrumbs(t, { label: t("nav.fuelPrices") })}
          title={t("matrix.title")}
          lede={t("matrix.lede")}
        />
        <ErrorState
          message={nationalError}
          onRetry={() => retry("national")}
          disabled={(retryCount["national"] ?? 0) >= 3}
        />
      </div>
    );
  }

  if (!national) return null;

  const status = national.source_status;
  const sourceLabel = status ?? t("matrix.unknown");
  const pertaminaDate = national.pertamina_updated_at
    ? national.pertamina_updated_at.slice(0, 10)
    : "—";
  const syncedDate = national.synced_at.slice(0, 10);
  const checkedDate = (national.source_fetched_at ?? national.synced_at).slice(
    0,
    10
  );

  return (
    <div className="pb-1.5">
      <PageHeader
        breadcrumbLabel={t("layout.breadcrumb")}
        crumbs={fuelsCrumbs(t, { label: t("nav.fuelPrices") })}
        title={t("matrix.title")}
        lede={t("matrix.lede", { count: products.length })}
        badges={[
          {
            label: t("matrix.provincesPill", {
              count: national.provinces.length,
            }),
            tone: "brand",
          },
          {
            label: t("matrix.productsPill", { count: products.length }),
            tone: "neutral",
          },
          ...(status
            ? [
                {
                  label: t("matrix.sourcePill", { status }),
                  tone:
                    status === "fresh"
                      ? ("success" as const)
                      : ("warn" as const),
                },
              ]
            : []),
          {
            label: t("matrix.pertaminaPill", { date: pertaminaDate }),
            tone: "neutral",
          },
          {
            label: t("matrix.checkedPill", { date: checkedDate }),
            tone: "neutral",
          },
          {
            label: t("matrix.compareLink"),
            tone: "neutral",
            to: "/nasional",
          },
          {
            label: t("matrix.rankingLink"),
            tone: "neutral",
            to: "/peringkat",
          },
          {
            label: t("matrix.provinceIndexLink"),
            tone: "neutral",
            to: "/provinsi",
          },
        ]}
      />

      {products.length === 0 ? (
        <p className="rounded-[14px] border border-dashed border-stone-300 p-4 text-center text-sm text-stone-500 dark:border-stone-700 dark:text-stone-400">
          {t("matrix.empty")}
        </p>
      ) : (
        <>
          <div className="mb-3 space-y-2">
            <SourceStatusBanner status={status} sourceSnapshotAt={national.source_fetched_at ?? national.synced_at} />
            <StaleTimeBanner syncedAt={national.synced_at} />
          </div>
          <section>
            <SectionHead
              title={t("matrix.coverageTitle")}
              hint={t("matrix.coverageHint")}
            />
            <CoveragePanel coverage={coverage} />
          </section>

          <section className="mt-4">
            <SectionHead
              title={t("matrix.matrixTitle")}
              hint={t("matrix.matrixHint")}
            />

            <div className="mb-2 flex flex-wrap items-end gap-0.5">
              <label className="flex flex-col gap-[3px] text-[11px] font-bold uppercase tracking-[0.04em] text-stone-500 dark:text-stone-400">
                {t("matrix.filterProduct")}
                <select
                  value={visibleProducts.length === 1 ? visibleProducts[0] : ""}
                  onChange={(e) => setUrlState({ product: e.target.value })}
                  className={selectClass}
                >
                  <option value="">{t("matrix.bucketAll")}</option>
                  {products.map((product) => (
                    <option key={product} value={product}>
                      {product}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-[3px] text-[11px] font-bold uppercase tracking-[0.04em] text-stone-500 dark:text-stone-400">
                {t("matrix.filterAvailability")}
                <select
                  value={availability}
                  onChange={(e) =>
                    setUrlState({
                      availability: e.target.value as AvailabilityFilter,
                    })
                  }
                  className={selectClass}
                >
                  {AVAILABILITY_FILTERS.map((value) => (
                    <option key={value} value={value}>
                      {t(availabilityLabelKey[value])}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-[3px] text-[11px] font-bold uppercase tracking-[0.04em] text-stone-500 dark:text-stone-400">
                {t("matrix.sortLabel")}
                <select
                  value={sort}
                  onChange={(e) =>
                    setUrlState({ sort: e.target.value as MatrixSort })
                  }
                  className={selectClass}
                >
                  <option value="province">
                    {t("matrix.sortProvinceAsc")}
                  </option>
                  <option value="price-asc">{t("matrix.sortPriceAsc")}</option>
                  <option value="price-desc">
                    {t("matrix.sortPriceDesc")}
                  </option>
                </select>
              </label>
              <div className="ml-auto flex flex-wrap items-center gap-0.5">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[12.5px] font-semibold text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white"
                >
                  {t("matrix.exportVisibleCsv")}
                </button>
                <CopyButton text={apiUrl} label={t("common.copyApiUrl")} />
              </div>
            </div>

            <p
              aria-live="polite"
              className="mb-2 text-[12.5px] text-stone-500 dark:text-stone-400"
            >
              {t("matrix.showingRows", {
                shown: visibleProvinces.length,
                total: national.provinces.length,
              })}
            </p>

            {/* Desktop table (hidden below 980px in favour of cards) */}
            <div className="max-h-[70vh] overflow-auto rounded-[14px] border border-stone-200 bg-stone-50 shadow-[0_1px_2px_rgba(28,25,23,0.06)] max-[979px]:hidden dark:border-stone-800 dark:bg-stone-900 dark:shadow-none">
              <MatrixTable
                provinces={visibleProvinces}
                products={visibleProducts}
                sort={sort}
                sortProduct={sortProduct}
                onProvinceSort={() => setUrlState({ sort: "province" })}
                onProductSort={handleProductHeaderClick}
              />
            </div>

            {/* Mobile cards below 980px */}
            <div className="hidden max-[979px]:block">
              <MatrixMobileCards
                provinces={visibleProvinces}
                products={visibleProducts}
              />
            </div>
          </section>

          <NotePanel
            title={t("matrix.sourceNoteTitle", { status: sourceLabel })}
            collapsible
            variant={status === "fresh" ? "info" : "warning"}
          >
            <p>
              {t("matrix.sourceNote", {
                status: sourceLabel,
                pertamina: pertaminaDate,
                synced: syncedDate,
              })}
            </p>
          </NotePanel>
        </>
      )}
    </div>
  );
}
