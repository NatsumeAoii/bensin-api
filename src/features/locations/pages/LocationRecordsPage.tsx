import { useCallback, useEffect, useMemo, useRef } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  MapPin,
  X,
} from "lucide-react";
import { useLocationStore } from "@/features/locations/location-store";
import { useFuelStore } from "@/features/fuels/fuel-store";
import type { LocationRecord } from "@/types/locations/location";
import {
  LOCATION_PAGE_SIZE_OPTIONS,
  filterLocationRecords,
  findRecordByShareKey,
  formatLocationCount,
  getLocationFamilyInfo,
  isLocationFamily,
  normalizeBrightRecords,
  normalizeEvRecords,
  normalizeLpgRecords,
  normalizeSpbuRecords,
  sortLocationRecords,
  type LocationListState,
} from "@/features/locations/location";
import {
  enumField,
  intField,
  stringField,
  useUrlState,
} from "@/hooks/use-url-state";
import { isValidSlug } from "@/utils/slug";
import { useDocumentTitle, useCanonicalUrl } from "@/hooks/use-document-title";
import { useMetaTags } from "@/utils/meta-tags";
import { ErrorState } from "@/components/shared/ErrorState";
import { LocationFuelPriceStrip } from "@/features/locations/components/LocationFuelPriceStrip";
import { LocationPageHeader } from "@/features/locations/components/LocationPageHeader";
import { stationsCrumbs } from "@/utils/breadcrumbs";
import { SkeletonLoader } from "@/components/shared/SkeletonLoader";
import { LocationNotFound } from "@/features/locations/components/LocationNotFound";
import { LocationRecordList } from "@/features/locations/components/LocationRecordList";
import { LocationSheet } from "@/features/locations/components/LocationSheet";
import { useTranslation } from "@/i18n";

/** URL-backed list state (PG-10): q/addr/sort/page/size survive reload. */
const LIST_SPEC = {
  q: stringField(""),
  addr: enumField(["all", "with", "without"] as const, "all"),
  sort: enumField(["name", "city", "address"] as const, "name"),
  page: intField(1, { min: 1 }),
  size: intField(20, { min: 1 }),
};

export default function LocationRecordsPage() {
  const params = useParams<{
    family?: string;
    province?: string;
    city?: string;
    slug?: string;
  }>();
  const { t, locale } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [urlList, setUrlList] = useUrlState(LIST_SPEC);
  const pushedSheetRef = useRef(false);

  const spbuCities = useLocationStore((state) => state.spbuCities);
  const lpgProvinces = useLocationStore((state) => state.lpgProvinces);
  const evProvinces = useLocationStore((state) => state.evProvinces);
  const brightCities = useLocationStore((state) => state.brightCities);
  const loading = useLocationStore((state) => state.loading);
  const errors = useLocationStore((state) => state.errors);
  const catalog = useLocationStore((state) => state.catalog);
  const fetchSpbuCity = useLocationStore((state) => state.fetchSpbuCity);
  const fetchLpgProvince = useLocationStore((state) => state.fetchLpgProvince);
  const fetchEvProvince = useLocationStore((state) => state.fetchEvProvince);
  const fetchBrightCity = useLocationStore((state) => state.fetchBrightCity);
  const fetchCatalog = useLocationStore((state) => state.fetchCatalog);

  const fuelProvinces = useFuelStore((state) => state.provinces);
  const fetchProvince = useFuelStore((state) => state.fetchProvince);

  const spbuRoute = Boolean(params.province && params.city);
  const familyParam = spbuRoute ? "spbu" : params.family;
  const family = isLocationFamily(familyParam) ? familyParam : null;
  const familyInfo = family ? getLocationFamilyInfo(family) : null;

  const province = params.province;
  const city = params.city;
  const slug = params.slug;
  const provinceValid = isValidSlug(province);
  const cityValid = isValidSlug(city);
  const slugValid = isValidSlug(slug);
  const fuelProvince =
    provinceValid && province ? fuelProvinces[province] : undefined;

  const requestKey =
    family === "spbu"
      ? provinceValid && cityValid
        ? `spbu:${province}/${city}`
        : ""
      : family && slugValid
        ? `${family}:${slug}`
        : "";

  const payload =
    family === "spbu"
      ? spbuCities[requestKey]
      : family === "lpg"
        ? lpgProvinces[requestKey]
        : family === "ev"
          ? evProvinces[requestKey]
          : family === "bright"
            ? brightCities[requestKey]
            : undefined;

  const isLoading = requestKey ? (loading[requestKey] ?? false) : false;
  const error = requestKey ? (errors[requestKey] ?? null) : null;

  const records = useMemo<LocationRecord[]>(() => {
    if (!payload) return [];
    switch (payload.family) {
      case "spbu":
        return normalizeSpbuRecords(payload);
      case "lpg":
        return normalizeLpgRecords(payload);
      case "ev":
        return normalizeEvRecords(payload);
      case "bright":
        return normalizeBrightRecords(payload);
    }
  }, [payload]);

  const listState: LocationListState = useMemo(
    () => ({
      query: urlList.q,
      addressFilter: urlList.addr,
      sort: urlList.sort,
      page: urlList.page,
      pageSize: (LOCATION_PAGE_SIZE_OPTIONS as readonly number[]).includes(
        urlList.size
      )
        ? urlList.size
        : 20,
    }),
    [urlList]
  );

  const handleListChange = useCallback(
    (updates: Partial<LocationListState>) => {
      setUrlList({
        ...(updates.query !== undefined ? { q: updates.query } : {}),
        ...(updates.addressFilter !== undefined
          ? { addr: updates.addressFilter }
          : {}),
        ...(updates.sort !== undefined ? { sort: updates.sort } : {}),
        ...(updates.page !== undefined ? { page: updates.page } : {}),
        ...(updates.pageSize !== undefined ? { size: updates.pageSize } : {}),
      });
    },
    [setUrlList]
  );

  // Prev/next follows the visible (filtered + sorted) order.
  const visibleRecords = useMemo(
    () =>
      sortLocationRecords(
        filterLocationRecords(
          records,
          listState.query,
          listState.addressFilter
        ),
        listState.sort
      ),
    [records, listState.query, listState.addressFilter, listState.sort]
  );

  const recordParam = searchParams.get("record");
  useEffect(() => {
    if (!recordParam) pushedSheetRef.current = false;
  }, [recordParam]);

  const activeRecord = useMemo(
    () => findRecordByShareKey(records, recordParam),
    [records, recordParam]
  );
  const missingRecord =
    Boolean(recordParam) && Boolean(payload) && !activeRecord;

  const navOrder = useMemo(() => {
    if (!activeRecord) return records;
    return visibleRecords.some(
      (record) => record.shareKey === activeRecord.shareKey
    )
      ? visibleRecords
      : records;
  }, [activeRecord, visibleRecords, records]);
  const activeIndex = activeRecord
    ? navOrder.findIndex((record) => record.shareKey === activeRecord.shareKey)
    : -1;
  const prevRecord = activeIndex > 0 ? navOrder[activeIndex - 1] : null;
  const nextRecord =
    activeIndex >= 0 && activeIndex < navOrder.length - 1
      ? navOrder[activeIndex + 1]
      : null;

  const placeName = payload
    ? payload.family === "spbu" || payload.family === "bright"
      ? payload.city
      : payload.province
    : null;

  useDocumentTitle(placeName ?? familyInfo?.label ?? t("location.title"));
  useCanonicalUrl(
    family === "spbu" && provinceValid && cityValid
      ? `/lokasi/spbu/${province}/${city}`
      : family && slugValid
        ? `/lokasi/${family}/${slug}`
        : null
  );
  useMetaTags({
    title: placeName ? `${placeName} · ${familyInfo?.label ?? ""}` : undefined,
    description: placeName
      ? t("location.metaDescription", {
          family: familyInfo?.label ?? t("location.title"),
          place: placeName,
        })
      : undefined,
  });

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  useEffect(() => {
    if (!family) return;
    if (family === "spbu") {
      if (provinceValid && cityValid && province && city) {
        fetchSpbuCity(province, city);
        fetchProvince(province);
      }
      return;
    }
    if (!slugValid || !slug) return;
    if (family === "lpg") fetchLpgProvince(slug);
    else if (family === "ev") fetchEvProvince(slug);
    else fetchBrightCity(slug);
  }, [
    family,
    province,
    city,
    slug,
    provinceValid,
    cityValid,
    slugValid,
    fetchSpbuCity,
    fetchProvince,
    fetchLpgProvince,
    fetchEvProvince,
    fetchBrightCity,
  ]);

  // Opening the sheet PUSHES a history entry so Back closes it (PG-10).
  const handleOpen = useCallback(
    (record: LocationRecord) => {
      pushedSheetRef.current = true;
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("record", record.shareKey);
          return next;
        },
        { replace: false }
      );
    },
    [setSearchParams]
  );

  const handleClose = useCallback(() => {
    if (pushedSheetRef.current) {
      pushedSheetRef.current = false;
      navigate(-1);
      return;
    }
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("record");
        return next;
      },
      { replace: true }
    );
  }, [navigate, setSearchParams]);

  const navigateToRecord = useCallback(
    (record: LocationRecord) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("record", record.shareKey);
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const handleRetry = useCallback(() => {
    if (!family) return;
    if (family === "spbu" && province && city) {
      fetchSpbuCity(province, city, true);
    } else if (family === "lpg" && slug) {
      fetchLpgProvince(slug, true);
    } else if (family === "ev" && slug) {
      fetchEvProvince(slug, true);
    } else if (family === "bright" && slug) {
      fetchBrightCity(slug, true);
    }
  }, [
    family,
    province,
    city,
    slug,
    fetchSpbuCity,
    fetchLpgProvince,
    fetchEvProvince,
    fetchBrightCity,
  ]);

  if (!family || !familyInfo) {
    return <LocationNotFound />;
  }

  if (family === "spbu" && (!provinceValid || !cityValid)) {
    return <LocationNotFound />;
  }

  if (family !== "spbu" && !slugValid) {
    return <LocationNotFound />;
  }

  if (isLoading && !payload) {
    return (
      <div>
        <div className="mb-2.5 h-5 w-52 rounded-md shimmer" />
        <div className="h-28 rounded-[14px] shimmer" />
        <div className="mt-4">
          <SkeletonLoader count={6} />
        </div>
      </div>
    );
  }

  if (error && !payload) {
    if (error.status === 404) {
      return (
        <LocationNotFound
          onClearFilters={() => navigate(`/lokasi/${family}`)}
        />
      );
    }
    return <ErrorState message={error} onRetry={handleRetry} />;
  }

  if (!payload) return null;

  const fmt = (value: number) => formatLocationCount(value, locale);
  const backToFamily = `/lokasi/${family}`;
  const backToProvince =
    family === "spbu" && province ? `/lokasi/spbu/${province}` : null;

  const heroBadges = (() => {
    switch (payload.family) {
      case "spbu":
        return [
          t("location.itemCount", {
            count: fmt(payload.count),
            unit: "SPBU",
          }),
        ];
      case "lpg":
        return [
          t("location.itemCount", {
            count: fmt(payload.count),
            unit: t(
              payload.count === 1
                ? "location.unitLocationOne"
                : "location.unitLocation"
            ),
          }),
          t("location.agentOutlet", {
            agents: fmt(payload.agent_count),
            outlets: fmt(payload.outlet_count),
          }),
        ];
      case "ev":
        return [
          t("location.itemCount", {
            count: fmt(payload.count),
            unit: t(
              payload.count === 1
                ? "location.unitStationOne"
                : "location.unitStation"
            ),
          }),
          t("location.evBreakdown", {
            spklu: fmt(payload.spklu_count),
            spbklu: fmt(payload.spbklu_count),
          }),
        ];
      case "bright":
        return [
          t("location.itemCount", {
            count: fmt(payload.count),
            unit: t(
              payload.count === 1
                ? "location.unitOutletOne"
                : "location.unitOutlet"
            ),
          }),
          t("location.brightBreakdown", {
            stores: fmt(payload.stores),
            cafes: fmt(payload.cafes),
          }),
        ];
    }
  })();

  const lede = (() => {
    switch (payload.family) {
      case "spbu":
        return t("location.spbuCityLede", {
          count: fmt(payload.count),
          city: payload.city,
          province: payload.province,
        });
      case "lpg":
        return t("location.lpgLede", {
          count: fmt(payload.count),
          province: payload.province,
        });
      case "ev":
        return t("location.evLede", {
          count: fmt(payload.count),
          province: payload.province,
        });
      case "bright":
        return t("location.brightLede", {
          count: fmt(payload.count),
          city: payload.city,
        });
    }
  })();

  return (
    <div>
      <LocationPageHeader
        crumbs={stationsCrumbs(
          t,
          { label: familyInfo.label, to: backToFamily },
          ...(backToProvince
            ? [
                {
                  label:
                    payload.family === "spbu"
                      ? payload.province
                      : familyInfo.label,
                  to: backToProvince,
                },
              ]
            : []),
          { label: placeName ?? familyInfo.label }
        )}
        title={placeName ?? familyInfo.label}
        lede={lede}
        badges={heroBadges.map((badge, index) => ({
          label: badge,
          tone: index === 0 ? ("brand" as const) : ("neutral" as const),
        }))}
        action={
          <Link
            to={backToFamily}
            className="hidden min-h-[44px] shrink-0 items-center gap-[3px] rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[12.5px] font-semibold text-stone-600 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-colors hover:border-stone-300 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-700 dark:hover:text-white sm:inline-flex"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            {t("location.back")}
          </Link>
        }
      />

      {missingRecord && (
        <div
          role="status"
          className="mb-4 flex flex-wrap items-center gap-[7.5px] rounded-[10px] border border-amber-300 bg-amber-50 px-2.5 py-2 text-[13px] text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200"
        >
          <AlertTriangle size={15} aria-hidden="true" className="shrink-0" />
          <span className="min-w-0 flex-1">{t("location.missingRecord")}</span>
          <Link
            to="/lokasi/cari"
            className="font-semibold underline underline-offset-2 hover:text-amber-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:hover:text-amber-100"
          >
            {t("location.searchOtherLocations")}
          </Link>
          <button
            type="button"
            onClick={handleClose}
            className="inline-flex min-h-[44px] items-center gap-[3px] rounded-[8px] border border-amber-300 bg-white/70 px-2 py-1 text-xs font-semibold transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-amber-700 dark:bg-stone-900/60 dark:hover:bg-stone-900"
          >
            <X size={13} aria-hidden="true" />
            {t("location.dismiss")}
          </button>
        </div>
      )}

      {payload.family === "spbu" && fuelProvince && (
        <div className="mb-4">
          <LocationFuelPriceStrip
            provinceSlug={payload.province_slug}
            provinceName={payload.province}
            products={fuelProvince.products}
            effectiveAt={fuelProvince.pertamina_updated_at}
          />
        </div>
      )}

      <section>
        <LocationRecordList
          key={requestKey}
          records={records}
          onOpen={handleOpen}
          emptyMessage={t("location.noResults")}
          state={listState}
          onStateChange={handleListChange}
        />
      </section>

      <p className="mt-4 flex items-start gap-0.5 text-[12.5px] leading-relaxed text-stone-500 dark:text-stone-400">
        <MapPin size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
        {t("location.recordsNote")}
      </p>

      <div className="mt-2.5 flex flex-wrap gap-0.5 text-xs">
        <Link
          to={backToFamily}
          className="inline-flex min-h-[44px] items-center gap-[3px] font-semibold text-stone-600 transition-colors hover:text-orange-700 dark:text-stone-300 dark:hover:text-orange-400"
        >
          <ChevronRight size={13} className="rotate-180" aria-hidden="true" />
          {t("location.backToFamily", { family: familyInfo.label })}
        </Link>
        {backToProvince && (
          <Link
            to={backToProvince}
            className="inline-flex min-h-[44px] items-center gap-[3px] font-semibold text-stone-600 transition-colors hover:text-orange-700 dark:text-stone-300 dark:hover:text-orange-400"
          >
            <ChevronRight size={13} className="rotate-180" aria-hidden="true" />
            {t("location.backToProvince", {
              province:
                payload.family === "spbu" ? payload.province : familyInfo.label,
            })}
          </Link>
        )}
      </div>

      <LocationSheet
        key={activeRecord?.shareKey ?? "closed"}
        record={activeRecord}
        onClose={handleClose}
        onPrevious={prevRecord ? () => navigateToRecord(prevRecord) : undefined}
        onNext={nextRecord ? () => navigateToRecord(nextRecord) : undefined}
        positionLabel={
          activeIndex >= 0
            ? t("location.recordPosition", {
                current: activeIndex + 1,
                total: navOrder.length,
              })
            : undefined
        }
        refreshedAt={catalog?.generated_at ?? payload.generated_at ?? null}
        fuelContext={
          fuelProvince
            ? {
                provinceSlug: fuelProvince.province_slug,
                provinceName: fuelProvince.province,
                products: fuelProvince.products,
                effectiveAt: fuelProvince.pertamina_updated_at,
              }
            : null
        }
      />
    </div>
  );
}
