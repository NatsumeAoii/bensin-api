import { SkeletonLoader } from "@/components/shared/SkeletonLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { RefreshButton } from "@/components/shared/RefreshButton";
import { StaleTimeBanner } from "@/components/shared/StaleTimeBanner";
import { SourceStatusBanner } from "@/components/shared/SourceStatusBanner";
import { PageHeader } from "@/components/shared/PageHeader";
import { fuelsCrumbs } from "@/utils/breadcrumbs";
import { formatSyncTime } from "@/utils/date";
import { useDocumentTitle, useCanonicalUrl } from "@/hooks/use-document-title";
import { useMetaTags } from "@/utils/meta-tags";
import { useJsonLd, webPageSchema } from "@/utils/structured-data";
import { useNationalData } from "@/features/fuels/national/useNationalData";
import {
  ProductPills,
  SortGroupControls,
  AvailabilityPills,
  NationalSearch,
} from "@/features/fuels/national/NationalControls";
import { NationalComparison } from "@/features/fuels/national/NationalComparison";
import { NationalRanking } from "@/features/fuels/national/NationalRanking";
import { useTranslation } from "@/i18n";

/**
 * National Page — displays fuel price comparison across all provinces.
 * State and derived lists live in `useNationalData`; this file only
 * composes the header, controls, comparison, and ranking sections.
 * Route: /nasional (?product=&q=&sort=&availability=&group=&provinces=)
 */
export default function NationalPage() {
  const { t } = useTranslation();
  const data = useNationalData();
  const {
    national,
    nationalLoading,
    nationalError,
    retryCount,
    retry,
    announceRef,
    productNames,
    effectiveProduct,
    filteredProvinces,
    sortedProvinces,
  } = data;

  useDocumentTitle(t("national.title"));
  useCanonicalUrl("/nasional");
  useMetaTags({
    title: t("national.title"),
    description: t("national.lede"),
  });
  useJsonLd(webPageSchema(t("national.title")));

  if (nationalLoading && !national) {
    return (
      <div>
        <div className="mb-4 space-y-[7.5px]">
          <div className="h-4 w-52 rounded-md shimmer" />
          <div className="h-9 w-64 rounded-lg shimmer" />
          <div className="h-4 w-80 rounded-md shimmer" />
        </div>
        <SkeletonLoader count={9} />
      </div>
    );
  }

  if (nationalError && !national) {
    return (
      <div>
        <NationalHeader />
        <ErrorState
          message={nationalError}
          onRetry={() => retry("national")}
          disabled={(retryCount["national"] ?? 0) >= 3}
        />
      </div>
    );
  }

  if (!national) return null;

  return (
    <div className="pb-1.5">
      <NationalHeader
        provinceCount={national.provinces.length}
        syncedAt={national.synced_at}
        sourceStatus={national.source_status}
        onRefresh={data.handleRefresh}
        loading={nationalLoading}
      />

      {national.source_status && (
        <div className="mb-3">
          <SourceStatusBanner
            status={national.source_status}
            sourceSnapshotAt={national.source_snapshot_at ?? national.synced_at}
          />
        </div>
      )}

      <div className="mb-3">
        <StaleTimeBanner syncedAt={national.synced_at} />
      </div>

      <ProductPills
        products={productNames}
        effectiveProduct={effectiveProduct}
        onSelect={data.handleProductChange}
      />

      <SortGroupControls
        sort={data.urlSort}
        grouped={data.urlGroupByRegion}
        onToggleSort={data.handleToggleSort}
        onToggleGroup={data.handleToggleGroup}
      />

      <NationalComparison
        comparison={data.comparison}
        selectedSlugs={data.selectedSlugs}
        filteredProvinces={filteredProvinces}
        isComparisonFull={data.isComparisonFull}
        onToggleProvince={data.handleToggleProvince}
        onRemoveProvince={data.handleRemoveProvince}
        onClearComparison={data.handleClearComparison}
      />

      <AvailabilityPills
        value={data.urlAvailabilityFilter}
        counts={data.availabilityCounts}
        onChange={data.handleAvailabilityChange}
      />

      <NationalSearch value={data.urlQuery} onChange={data.handleQueryChange} />

      <div
        ref={announceRef}
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      />

      <NationalRanking
        effectiveProduct={effectiveProduct}
        filteredProvinces={filteredProvinces}
        totalCount={sortedProvinces.length}
        priceMap={data.priceMap}
        lowestPrice={data.lowestPrice}
        highestPrice={data.highestPrice}
        averagePrice={data.averagePrice}
        nationalAverage={data.nationalAverage}
        grouped={data.urlGroupByRegion}
        onClearFilters={data.handleClearFilters}
      />
    </div>
  );
}

interface NationalHeaderProps {
  provinceCount?: number;
  syncedAt?: string;
  sourceStatus?: "fresh" | "fallback";
  onRefresh?: () => void;
  loading?: boolean;
}

function NationalHeader({
  provinceCount,
  syncedAt,
  sourceStatus,
  onRefresh,
  loading = false,
}: NationalHeaderProps) {
  const { t, locale } = useTranslation();
  return (
    <PageHeader
      breadcrumbLabel={t("layout.breadcrumb")}
      crumbs={fuelsCrumbs(t, { label: t("nav.national") })}
      title={t("national.title")}
      lede={t("national.lede")}
      badges={
        provinceCount !== undefined && syncedAt
          ? [
              {
                label: t("national.provinceCount", { count: provinceCount }),
                tone: "brand" as const,
              },
              {
                label: t("national.updated", {
                  time: formatSyncTime(syncedAt, undefined, locale),
                }),
                tone: "neutral" as const,
              },
              ...(sourceStatus
                ? [
                    {
                      label: t("matrix.sourcePill", {
                        status: sourceStatus,
                      }),
                      tone:
                        sourceStatus === "fresh"
                          ? ("success" as const)
                          : ("warn" as const),
                    },
                  ]
                : []),
              {
                label: t("national.matrixLink"),
                tone: "neutral" as const,
                to: "/harga",
              },
              {
                label: t("national.rankingLink"),
                tone: "neutral" as const,
                to: "/peringkat",
              },
            ]
          : undefined
      }
      action={
        onRefresh ? (
          <RefreshButton
            onRefresh={onRefresh}
            loading={loading}
            lastRefreshedAt={syncedAt}
          />
        ) : undefined
      }
    />
  );
}
