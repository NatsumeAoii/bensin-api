import { useEffect, useMemo } from "react";
import { Link, useParams } from "react-router";
import { useFuelStore } from "@/stores/fuel-store";
import {
  extractDistinctProducts,
  sortProductNames,
  findProductBySlug,
  isSubsidisedProduct,
} from "@/utils/products";
import { sortByPrice } from "@/utils/sort";
import { formatRupiah } from "@/utils/format";
import { formatSyncTime } from "@/utils/date";
import { productSlug } from "@/utils/slug";
import { useMetaTags } from "@/utils/meta-tags";
import { ErrorState } from "@/components/ErrorState";
import { PageHeader } from "@/components/PageHeader";
import { SectionHead } from "@/components/SectionHead";
import { SkeletonLoader } from "@/components/SkeletonLoader";
import { StatCard } from "@/components/StatCard";
import {
  RankedPriceTable,
  type RankedPriceRow,
} from "@/components/RankedPriceTable";
import { CopyButton } from "@/components/ui";
import { availabilityBucket } from "@/pages/national/useNationalData";
import { useTranslation } from "@/i18n";

/**
 * One product across the whole country: national range, cheapest and
 * priciest provinces, availability counts, a change-feed history summary,
 * and the full ranked province table. Unknown slugs render a real
 * not-found state listing the products that do exist.
 * Route: /produk/:slug
 */
export default function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const { t, locale } = useTranslation();
  const national = useFuelStore((state) => state.national);
  const nationalLoading = useFuelStore((state) => state.nationalLoading);
  const nationalError = useFuelStore((state) => state.nationalError);
  const retryCount = useFuelStore((state) => state.retryCount);
  const fetchNational = useFuelStore((state) => state.fetchNational);
  const fetchHistoryFeed = useFuelStore((state) => state.fetchHistoryFeed);
  const historyFeed = useFuelStore((state) => state.historyFeed);
  const retry = useFuelStore((state) => state.retry);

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

  const resolved = national && slug ? findProductBySlug(slug, products) : null;

  useMetaTags({
    title: resolved
      ? t("product.title", { product: resolved })
      : t("product.unknownTitle"),
    description: resolved
      ? t("product.lede", { product: resolved })
      : t("product.unknownBody", { slug: slug ?? "" }),
    path: slug ? `/produk/${slug}` : "/produk",
  });

  const ranked = useMemo<RankedPriceRow[]>(() => {
    if (!national || !resolved) return [];
    return sortByPrice(national.provinces, resolved, "asc", locale).map(
      (province) => {
        const item = province.products.find((p) => p.product === resolved);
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
  }, [national, resolved, locale]);

  const stats = useMemo(() => {
    const priced = ranked.filter(
      (row): row is RankedPriceRow & { price: number } => row.price !== null
    );
    const average = priced.length
      ? Math.round(priced.reduce((sum, r) => sum + r.price, 0) / priced.length)
      : null;
    const counts = { available: 0, unavailable: 0, missing: 0 };
    if (national && resolved) {
      for (const province of national.provinces) {
        counts[availabilityBucket(province, resolved)]++;
      }
    }
    return {
      cheapest: priced[0] ?? null,
      priciest: priced[priced.length - 1] ?? null,
      average,
      spread:
        priced.length > 0
          ? priced[priced.length - 1].price - priced[0].price
          : null,
      counts,
    };
  }, [ranked, national, resolved]);

  const historySummary = useMemo(() => {
    if (!historyFeed || !resolved) return null;
    const events = historyFeed.filter((e) => e.product === resolved);
    if (events.length === 0) return null;
    const date = events.reduce(
      (max, e) => (e.date > max ? e.date : max),
      events[0].date
    );
    const onDate = events.filter((e) => e.date === date);
    return {
      count: events.length,
      date,
      up: onDate.filter((e) => e.change_absolute > 0).length,
      down: onDate.filter((e) => e.change_absolute < 0).length,
    };
  }, [historyFeed, resolved]);

  const apiUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${import.meta.env.BASE_URL}v1/nasional.json`
      : "/v1/nasional.json";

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
        <PageHeader title={t("product.unknownTitle")} />
        <ErrorState
          message={nationalError}
          onRetry={() => retry("national")}
          disabled={(retryCount["national"] ?? 0) >= 3}
        />
      </div>
    );
  }

  if (!national) return null;

  // Unknown slug: a real state with a way forward, never a blank page.
  if (!resolved) {
    return (
      <div className="pb-2">
        <PageHeader
          breadcrumbLabel={t("layout.breadcrumb")}
          crumbs={[
            { label: t("nav.overview"), to: "/" },
            { label: t("nav.prices"), to: "/harga" },
            { label: t("product.unknownTitle") },
          ]}
          title={t("product.unknownTitle")}
          lede={t("product.unknownBody", { slug: slug ?? "" })}
        />
        <section>
          <SectionHead title={t("product.allProducts")} />
          <ul className="flex flex-wrap gap-1.5">
            {products.map((product) => (
              <li key={product}>
                <Link
                  to={`/produk/${productSlug(product)}`}
                  className="inline-flex min-h-[36px] items-center rounded-full border border-stone-200 bg-stone-50 px-3.5 py-1.5 text-[12.5px] font-semibold text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white"
                >
                  {product}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    );
  }

  const unavailable = t("price.unavailableLabel");

  return (
    <div className="pb-2">
      <PageHeader
        breadcrumbLabel={t("layout.breadcrumb")}
        crumbs={[
          { label: t("nav.overview"), to: "/" },
          { label: t("nav.prices"), to: "/harga" },
          { label: resolved },
        ]}
        title={t("product.title", { product: resolved })}
        lede={t("product.lede", { product: resolved })}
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
          ...(isSubsidisedProduct(resolved)
            ? [
                {
                  label: t("price.subsidised"),
                  tone: "success" as const,
                },
              ]
            : []),
          {
            label: t("product.backToRanking", { product: resolved }),
            tone: "neutral",
            to: `/peringkat?product=${encodeURIComponent(resolved)}`,
          },
        ]}
      />

      <nav aria-label={t("product.allProducts")} className="mb-6">
        <ul className="flex flex-wrap gap-1.5">
          {products.map((product) => {
            const active = product === resolved;
            return (
              <li key={product}>
                <Link
                  to={`/produk/${productSlug(product)}`}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-[36px] items-center rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                    active
                      ? "bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900"
                      : "border border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300 hover:text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white"
                  }`}
                >
                  {product}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <section>
        <SectionHead title={t("product.rangeTitle")} />
        <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(196px,1fr))]">
          <StatCard
            label={t("national.minimum")}
            value={
              stats.cheapest?.price != null
                ? formatRupiah(stats.cheapest.price, locale)
                : unavailable
            }
            foot={stats.cheapest?.province ?? ""}
          />
          <StatCard
            label={t("national.maximum")}
            value={
              stats.priciest?.price != null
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
            foot={t("national.provinceCount", {
              count: stats.counts.available,
            })}
          />
          <StatCard
            label={t("national.spread")}
            value={
              stats.spread !== null
                ? formatRupiah(stats.spread, locale)
                : unavailable
            }
            foot={resolved}
          />
        </div>
        <p className="mt-3 text-[12.5px] text-stone-500 dark:text-stone-400">
          {t("product.availabilityLine", {
            available: stats.counts.available,
            unavailable: stats.counts.unavailable,
            missing: stats.counts.missing,
          })}
        </p>
      </section>

      <section
        aria-labelledby="product-history-title"
        className="mt-9 rounded-[14px] border border-stone-200 bg-stone-50 p-4 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none"
      >
        <h2
          id="product-history-title"
          className="text-[13px] font-bold text-stone-900 dark:text-white"
        >
          {t("product.historyTitle")}
        </h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-stone-600 dark:text-stone-300">
          {historySummary
            ? t("product.historyBody", {
                count: historySummary.count,
                date: historySummary.date,
                up: historySummary.up,
                down: historySummary.down,
              })
            : t("product.historyNone")}
        </p>
      </section>

      <section className="mt-9">
        <SectionHead
          title={t("national.pricePerProvince", { product: resolved })}
          action={<CopyButton text={apiUrl} label={t("common.copyApiUrl")} />}
        />
        <RankedPriceTable
          rows={ranked}
          nationalAverage={stats.average}
          cheapestSlug={stats.cheapest?.slug ?? null}
          priciestSlug={stats.priciest?.slug ?? null}
          caption={t("national.pricePerProvince", { product: resolved })}
        />
      </section>
    </div>
  );
}
