import { useEffect, useMemo } from "react";
import { Link } from "react-router";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { extractDistinctProducts, sortProductNames } from "@/utils/products";
import { sortByPrice } from "@/utils/sort";
import { formatRupiah } from "@/utils/format";
import { formatSyncTime } from "@/utils/date";
import { productSlug } from "@/utils/slug";
import { useUrlState, stringField } from "@/hooks/use-url-state";
import { useMetaTags } from "@/utils/meta-tags";
import { ErrorState } from "@/components/shared/ErrorState";
import { SourceStatusBanner } from "@/components/shared/SourceStatusBanner";
import { StaleTimeBanner } from "@/components/shared/StaleTimeBanner";
import { PageHeader } from "@/components/shared/PageHeader";
import { fuelsCrumbs } from "@/utils/breadcrumbs";
import { SectionHead } from "@/components/shared/SectionHead";
import { SkeletonLoader } from "@/components/shared/SkeletonLoader";
import { StatCard } from "@/components/shared/StatCard";
import {
  RankedPriceTable,
  type RankedPriceRow,
} from "@/features/fuels/components/RankedPriceTable";
import { CopyButton } from "@/components/ui";
import { ProductPills } from "@/features/fuels/national/NationalControls";
import { availabilityBucket } from "@/features/fuels/national/useNationalData";
import { useTranslation } from "@/i18n";
import type { ProvinceResponse } from "@/types/fuels/api";

const rankingSpec = {
  product: stringField(""),
};

/**
 * Price rankings for one product: cheapest to priciest province from the
 * same national snapshot the comparison page reads, so the numbers always
 * reconcile. The selected product lives in the URL (`?product=`).
 * Route: /peringkat
 */
export default function RankingPage() {
  const { t, locale } = useTranslation();
  const national = useFuelStore((state) => state.national);
  const nationalLoading = useFuelStore((state) => state.nationalLoading);
  const nationalError = useFuelStore((state) => state.nationalError);
  const retryCount = useFuelStore((state) => state.retryCount);
  const fetchNational = useFuelStore((state) => state.fetchNational);
  const fetchHistoryFeed = useFuelStore((state) => state.fetchHistoryFeed);
  const historyFeed = useFuelStore((state) => state.historyFeed);
  const retry = useFuelStore((state) => state.retry);
  const [{ product: productParam }, setUrlState] = useUrlState(rankingSpec);

  useMetaTags({
    title: t("ranking.title"),
    description: t("ranking.lede"),
    path: "/peringkat",
  });

  useEffect(() => {
    fetchNational();
    fetchHistoryFeed();
  }, [fetchNational, fetchHistoryFeed]);

  const products = useMemo(
    () =>
      national
        ? sortProductNames(extractDistinctProducts(national.provinces))
        : [],
    [national]
  );

  const effectiveProduct =
    productParam && products.includes(productParam)
      ? productParam
      : products.includes("PERTALITE")
        ? "PERTALITE"
        : (products[0] ?? "");

  const ranked = useMemo<RankedPriceRow[]>(() => {
    if (!national || !effectiveProduct) return [];
    return sortByPrice(national.provinces, effectiveProduct, "asc", locale).map(
      (province) => {
        const item = province.products.find(
          (p) => p.product === effectiveProduct
        );
        return {
          slug: province.province_slug,
          province: province.province,
          price:
            item?.availability === "available"
              ? (item.price_rupiah ?? null)
              : null,
        };
      }
    );
  }, [national, effectiveProduct, locale]);

  const stats = useMemo(() => {
    const priced = ranked.filter(
      (row): row is RankedPriceRow & { price: number } => row.price !== null
    );
    const average = priced.length
      ? Math.round(priced.reduce((sum, r) => sum + r.price, 0) / priced.length)
      : null;
    return {
      priced,
      cheapest: priced[0] ?? null,
      priciest: priced[priced.length - 1] ?? null,
      average,
      spread:
        priced.length > 0 && average !== null
          ? priced[priced.length - 1].price - priced[0].price
          : null,
    };
  }, [ranked]);

  const availability = useMemo(() => {
    const counts = { available: 0, unavailable: 0, missing: 0 };
    if (!national || !effectiveProduct) return counts;
    for (const province of national.provinces as ProvinceResponse[]) {
      counts[availabilityBucket(province, effectiveProduct)]++;
    }
    return counts;
  }, [national, effectiveProduct]);

  const lastEvent = useMemo(() => {
    if (!historyFeed || !effectiveProduct) return null;
    const events = historyFeed.filter((e) => e.product === effectiveProduct);
    if (events.length === 0) return null;
    const date = events.reduce(
      (max, e) => (e.date > max ? e.date : max),
      events[0].date
    );
    const onDate = events.filter((e) => e.date === date);
    return {
      date,
      up: onDate.filter((e) => e.change_absolute > 0).length,
      down: onDate.filter((e) => e.change_absolute < 0).length,
    };
  }, [historyFeed, effectiveProduct]);

  const apiUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${import.meta.env.BASE_URL}v1/nasional.json`
      : "/v1/nasional.json";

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
          crumbs={fuelsCrumbs(t, { label: t("ranking.title") })}
          title={t("ranking.title")}
          lede={t("ranking.lede")}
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

  const unavailable = t("price.unavailableLabel");

  return (
    <div className="pb-1.5">
      <PageHeader
        breadcrumbLabel={t("layout.breadcrumb")}
        crumbs={fuelsCrumbs(t, { label: t("ranking.title") })}
        title={t("ranking.title")}
        lede={t("ranking.lede")}
        badges={[
          {
            label: t("national.provinceCount", {
              count: national.provinces.length,
            }),
            tone: "brand",
          },
          {
            label: t("provinceList.updatedPill", {
              time: formatSyncTime(national.synced_at, undefined, locale),
            }),
            tone: "neutral",
          },
          ...(effectiveProduct
            ? [
                {
                  label: t("ranking.productPage", {
                    product: effectiveProduct,
                  }),
                  tone: "neutral" as const,
                  to: `/produk/${productSlug(effectiveProduct)}`,
                },
              ]
            : []),
        ]}
      />

      <div className="mb-2.5 space-y-2">
        <SourceStatusBanner
          status={national.source_status}
          sourceSnapshotAt={national.source_fetched_at ?? national.synced_at}
        />
        <StaleTimeBanner syncedAt={national.synced_at} />
      </div>

      <ProductPills
        products={products}
        effectiveProduct={effectiveProduct}
        onSelect={(product) => setUrlState({ product })}
      />

      <div className="mb-2.5 grid gap-[7.5px] [grid-template-columns:repeat(auto-fit,minmax(196px,1fr))]">
        <StatCard
          label={t("national.cheapest")}
          value={
            stats.cheapest
              ? formatRupiah(stats.cheapest.price, locale)
              : unavailable
          }
          foot={stats.cheapest?.province ?? ""}
        />
        <StatCard
          label={t("national.mostExpensive")}
          value={
            stats.priciest
              ? formatRupiah(stats.priciest.price, locale)
              : unavailable
          }
          foot={stats.priciest?.province ?? ""}
        />
        <StatCard
          label={t("national.average")}
          value={
            stats.average !== null
              ? formatRupiah(stats.average, locale)
              : unavailable
          }
          foot={effectiveProduct}
        />
        <StatCard
          label={t("national.spread")}
          value={
            stats.spread !== null
              ? formatRupiah(stats.spread, locale)
              : unavailable
          }
          foot={effectiveProduct}
        />
      </div>

      <section
        aria-labelledby="ranking-change-title"
        className="mb-4 rounded-[14px] border border-stone-200 bg-stone-50 p-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none"
      >
        <h2
          id="ranking-change-title"
          className="text-[13px] font-bold text-stone-900 dark:text-white"
        >
          {t("ranking.changeSinceLastEvent")}
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-stone-600 dark:text-stone-300">
          {lastEvent
            ? t("ranking.lastEventBody", {
                date: lastEvent.date,
                up: lastEvent.up,
                down: lastEvent.down,
              })
            : t("ranking.lastEventNone")}
        </p>
        <p className="mt-0.5 text-[12.5px] text-stone-500 dark:text-stone-400">
          {t("ranking.availabilityLine", {
            available: availability.available,
            unavailable: availability.unavailable,
            missing: availability.missing,
          })}
        </p>
      </section>

      <section>
        <SectionHead
          title={t("national.pricePerProvince", { product: effectiveProduct })}
          action={<CopyButton text={apiUrl} label={t("common.copyApiUrl")} />}
        />
        <RankedPriceTable
          rows={ranked}
          nationalAverage={stats.average}
          cheapestSlug={stats.cheapest?.slug ?? null}
          priciestSlug={stats.priciest?.slug ?? null}
          showStationLinks
          caption={t("national.pricePerProvince", {
            product: effectiveProduct,
          })}
        />
        {effectiveProduct && (
          <p className="mt-2 text-[12.5px] text-stone-500 dark:text-stone-400">
            <Link
              to={`/produk/${productSlug(effectiveProduct)}`}
              className="font-semibold text-orange-700 transition-colors hover:text-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-orange-400 dark:hover:text-orange-300"
            >
              {t("ranking.productPage", { product: effectiveProduct })}
            </Link>
          </p>
        )}
      </section>
    </div>
  );
}
