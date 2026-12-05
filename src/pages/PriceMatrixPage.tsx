import { useEffect, useMemo } from "react";
import { Link } from "react-router";
import { useFuelStore } from "@/stores/fuel-store";
import { extractDistinctProducts, sortProductNames } from "@/utils/products";
import { formatRupiah } from "@/utils/format";
import { useDocumentTitle, useCanonicalUrl } from "@/utils/use-document-title";
import { useMetaTags } from "@/utils/meta-tags";
import { ErrorState } from "@/components/ErrorState";
import { NotePanel } from "@/components/NotePanel";
import { PageHeader } from "@/components/PageHeader";
import { SectionHead } from "@/components/SectionHead";
import { SkeletonLoader } from "@/components/SkeletonLoader";
import { useTranslation } from "@/i18n";

interface CoverageRow {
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

export default function PriceMatrixPage() {
  const { t } = useTranslation();
  const national = useFuelStore((state) => state.national);
  const nationalLoading = useFuelStore((state) => state.nationalLoading);
  const nationalError = useFuelStore((state) => state.nationalError);
  const fetchNational = useFuelStore((state) => state.fetchNational);
  const retry = useFuelStore((state) => state.retry);
  const retryCount = useFuelStore((state) => state.retryCount);

  useDocumentTitle(t("matrix.title"));
  useCanonicalUrl("/harga");
  useMetaTags({ title: t("matrix.title"), description: t("matrix.lede") });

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
          const item = province.products.find((p) => p.product === product);
          if (item?.availability === "available" && item.price_rupiah != null) {
            priced++;
          }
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
          b.percent - a.percent || a.product.localeCompare(b.product, "id")
      );
  }, [national, products]);

  const provinces = useMemo(
    () =>
      national
        ? [...national.provinces].sort((a, b) =>
            a.province.localeCompare(b.province, "id")
          )
        : [],
    [national]
  );

  if (nationalLoading && !national) {
    return (
      <div>
        <div className="mb-6 h-10 w-64 rounded-lg shimmer" />
        <SkeletonLoader count={8} />
      </div>
    );
  }

  if (nationalError && !national) {
    return (
      <div>
        <PageHeader title={t("matrix.title")} lede={t("matrix.lede")} />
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
    <div className="pb-2">
      <PageHeader
        breadcrumbLabel={t("layout.breadcrumb")}
        crumbs={[
          { label: t("nav.overview"), to: "/" },
          { label: t("nav.prices") },
        ]}
        title={t("matrix.title")}
        lede={t("matrix.lede", { count: products.length })}
        badges={[
          {
            label: t("matrix.provincesPill", { count: provinces.length }),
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
            label: t("matrix.provinceIndexLink"),
            tone: "neutral",
            to: "/provinsi",
          },
        ]}
      />

      {products.length === 0 ? (
        <p className="rounded-[14px] border border-dashed border-stone-300 p-10 text-center text-sm text-stone-500 dark:border-stone-700 dark:text-stone-400">
          {t("matrix.empty")}
        </p>
      ) : (
        <>
          <section>
            <SectionHead
              title={t("matrix.coverageTitle")}
              hint={t("matrix.coverageHint")}
            />
            <div className="rounded-[14px] border border-stone-200 bg-stone-50 px-4 py-3 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none">
              {coverage.map((row, index) => (
                <div
                  key={row.product}
                  className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1 py-2 sm:grid-cols-[minmax(120px,168px)_1fr_92px] sm:gap-3 ${
                    index > 0
                      ? "border-t border-stone-200 dark:border-stone-800"
                      : ""
                  }`}
                >
                  <div className="truncate text-[12.5px] font-semibold text-stone-700 dark:text-stone-200">
                    {row.product}
                  </div>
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
              <p className="mt-2 border-t border-stone-200 pt-2.5 text-xs text-stone-500 dark:border-stone-800 dark:text-stone-400">
                {t("matrix.coverageNote")}
              </p>
            </div>
          </section>

          <section className="mt-9">
            <SectionHead
              title={t("matrix.matrixTitle")}
              hint={t("matrix.matrixHint")}
            />
            <div className="overflow-x-auto rounded-[14px] border border-stone-200 bg-stone-50 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none">
              <table className="w-full min-w-[980px] border-collapse text-[13px]">
                <thead>
                  <tr>
                    <th
                      scope="col"
                      className="sticky left-0 z-20 border-b border-stone-300 bg-stone-100 px-3 py-2.5 text-left text-[10.5px] font-bold uppercase tracking-[0.04em] text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
                    >
                      {t("provinceList.crumb")}
                    </th>
                    {products.map((product) => (
                      <th
                        key={product}
                        scope="col"
                        className="border-b border-stone-300 bg-stone-100 px-2.5 py-2.5 text-right text-[10.5px] font-bold uppercase tracking-[0.04em] text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
                      >
                        {product}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {provinces.map((province) => (
                    <tr
                      key={province.province_slug}
                      className="group transition-colors hover:bg-orange-50/60 dark:hover:bg-orange-950/20"
                    >
                      <th
                        scope="row"
                        className="sticky left-0 z-10 border-b border-stone-200 bg-stone-50 px-3 py-2 text-left font-semibold dark:border-stone-800 dark:bg-stone-900"
                      >
                        <Link
                          to={`/provinsi/${province.province_slug}`}
                          className="whitespace-nowrap text-stone-700 transition-colors hover:text-orange-700 dark:text-stone-200 dark:hover:text-orange-400"
                        >
                          {province.province}
                        </Link>
                      </th>
                      {products.map((product) => {
                        const item = province.products.find(
                          (p) => p.product === product
                        );
                        const available =
                          item?.availability === "available" &&
                          item.price_rupiah != null;
                        const unavailable =
                          item?.availability === "unavailable" ||
                          item === undefined;
                        const label = available
                          ? formatRupiah(item.price_rupiah as number)
                          : unavailable
                            ? t("matrix.notSold")
                            : t("matrix.unknown");
                        return (
                          <td
                            key={product}
                            title={label}
                            className={`whitespace-nowrap border-b border-stone-200 px-2.5 py-2 text-right tabular-nums dark:border-stone-800 ${
                              available
                                ? "font-semibold text-stone-800 dark:text-stone-100"
                                : "text-[11.5px] text-stone-400 dark:text-stone-500"
                            }`}
                          >
                            {available ? (
                              formatRupiah(item.price_rupiah as number)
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
            </div>
          </section>

          <NotePanel
            title={t("matrix.sourceNoteTitle", { status: sourceLabel })}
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
