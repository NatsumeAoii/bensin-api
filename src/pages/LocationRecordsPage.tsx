import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { ArrowLeft, ChevronRight, MapPin } from "lucide-react";
import { useLocationStore } from "@/stores/location-store";
import { useFuelStore } from "@/stores/fuel-store";
import type { LocationRecord } from "@/types/location";
import {
  findRecordByShareKey,
  formatLocationCount,
  getLocationFamilyInfo,
  isLocationFamily,
  normalizeBrightRecords,
  normalizeEvRecords,
  normalizeLpgRecords,
  normalizeSpbuRecords,
} from "@/utils/location";
import { isValidSlug } from "@/utils/slug";
import { useDocumentTitle, useCanonicalUrl } from "@/utils/use-document-title";
import { useMetaTags } from "@/utils/meta-tags";
import { ErrorState } from "@/components/ErrorState";
import { LocationFuelPriceStrip } from "@/components/LocationFuelPriceStrip";
import { LocationPageHeader } from "@/components/LocationPageHeader";
import { SkeletonLoader } from "@/components/SkeletonLoader";
import { LocationNotFound } from "@/components/LocationNotFound";
import { LocationRecordList } from "@/components/LocationRecordList";
import { LocationSheet } from "@/components/LocationSheet";
import { useTranslation } from "@/i18n";

export default function LocationRecordsPage() {
  const params = useParams<{
    family?: string;
    province?: string;
    city?: string;
    slug?: string;
  }>();
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const spbuCities = useLocationStore((state) => state.spbuCities);
  const lpgProvinces = useLocationStore((state) => state.lpgProvinces);
  const evProvinces = useLocationStore((state) => state.evProvinces);
  const brightCities = useLocationStore((state) => state.brightCities);
  const loading = useLocationStore((state) => state.loading);
  const errors = useLocationStore((state) => state.errors);
  const fetchSpbuCity = useLocationStore((state) => state.fetchSpbuCity);
  const fetchLpgProvince = useLocationStore((state) => state.fetchLpgProvince);
  const fetchEvProvince = useLocationStore((state) => state.fetchEvProvince);
  const fetchBrightCity = useLocationStore((state) => state.fetchBrightCity);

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

  const sharedKey = searchParams.get("record");
  const sharedRecord = useMemo(
    () => findRecordByShareKey(records, sharedKey),
    [records, sharedKey]
  );
  const selectedRecord = useMemo(
    () =>
      selectedKey
        ? (records.find((record) => record.shareKey === selectedKey) ?? null)
        : null,
    [records, selectedKey]
  );
  const activeRecord = selectedRecord ?? sharedRecord;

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

  const handleOpen = useCallback((record: LocationRecord) => {
    setSelectedKey(record.shareKey);
  }, []);

  const handleClose = useCallback(() => {
    setSelectedKey(null);
    if (searchParams.has("record")) {
      const next = new URLSearchParams(searchParams);
      next.delete("record");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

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
        <div className="mb-4 h-5 w-52 rounded-md shimmer" />
        <div className="h-28 rounded-[14px] shimmer" />
        <div className="mt-6">
          <SkeletonLoader count={6} />
        </div>
      </div>
    );
  }

  if (error && !payload) {
    if (error.status === 404) {
      return <LocationNotFound />;
    }
    return <ErrorState message={error} onRetry={handleRetry} />;
  }

  if (!payload) return null;

  const backToFamily = `/lokasi/${family}`;
  const backToProvince =
    family === "spbu" && province ? `/lokasi/spbu/${province}` : null;

  const heroBadges = (() => {
    switch (payload.family) {
      case "spbu":
        return [
          t("location.itemCount", {
            count: formatLocationCount(payload.count),
            unit: "SPBU",
          }),
        ];
      case "lpg":
        return [
          t("location.itemCount", {
            count: formatLocationCount(payload.count),
            unit: t(
              payload.count === 1
                ? "location.unitLocationOne"
                : "location.unitLocation"
            ),
          }),
          t("location.agentOutlet", {
            agents: formatLocationCount(payload.agent_count),
            outlets: formatLocationCount(payload.outlet_count),
          }),
        ];
      case "ev":
        return [
          t("location.itemCount", {
            count: formatLocationCount(payload.count),
            unit: t(
              payload.count === 1
                ? "location.unitStationOne"
                : "location.unitStation"
            ),
          }),
          t("location.evBreakdown", {
            spklu: formatLocationCount(payload.spklu_count),
            spbklu: formatLocationCount(payload.spbklu_count),
          }),
        ];
      case "bright":
        return [
          t("location.itemCount", {
            count: formatLocationCount(payload.count),
            unit: t(
              payload.count === 1
                ? "location.unitOutletOne"
                : "location.unitOutlet"
            ),
          }),
          t("location.brightBreakdown", {
            stores: formatLocationCount(payload.stores),
            cafes: formatLocationCount(payload.cafes),
          }),
        ];
    }
  })();

  const lede = (() => {
    switch (payload.family) {
      case "spbu":
        return t("location.spbuCityLede", {
          count: formatLocationCount(payload.count),
          city: payload.city,
          province: payload.province,
        });
      case "lpg":
        return t("location.lpgLede", {
          count: formatLocationCount(payload.count),
          province: payload.province,
        });
      case "ev":
        return t("location.evLede", {
          count: formatLocationCount(payload.count),
          province: payload.province,
        });
      case "bright":
        return t("location.brightLede", {
          count: formatLocationCount(payload.count),
          city: payload.city,
        });
    }
  })();

  return (
    <div>
      <LocationPageHeader
        crumbs={[
          { label: t("location.title"), to: "/lokasi" },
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
          { label: placeName ?? familyInfo.label },
        ]}
        title={placeName ?? familyInfo.label}
        lede={lede}
        badges={heroBadges.map((badge, index) => ({
          label: badge,
          tone: index === 0 ? ("brand" as const) : ("neutral" as const),
        }))}
        action={
          <Link
            to={backToFamily}
            className="hidden min-h-[38px] shrink-0 items-center gap-1.5 rounded-[9px] border border-stone-200 bg-stone-50 px-3.5 py-2 text-[12.5px] font-semibold text-stone-600 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-colors hover:border-stone-300 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-700 dark:hover:text-white sm:inline-flex"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            {t("location.back")}
          </Link>
        }
      />

      {payload.family === "spbu" && fuelProvince && (
        <div className="mb-6">
          <LocationFuelPriceStrip
            provinceSlug={payload.province_slug}
            provinceName={payload.province}
            products={fuelProvince.products}
          />
        </div>
      )}

      <section>
        <LocationRecordList
          key={requestKey}
          records={records}
          onOpen={handleOpen}
          emptyMessage={t("location.noResults")}
        />
      </section>

      <p className="mt-6 flex items-start gap-2 text-[12.5px] leading-relaxed text-stone-500 dark:text-stone-400">
        <MapPin size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
        {t("location.recordsNote")}
      </p>

      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        <Link
          to={backToFamily}
          className="inline-flex items-center gap-1 font-semibold text-stone-600 transition-colors hover:text-orange-700 dark:text-stone-300 dark:hover:text-orange-400"
        >
          <ChevronRight size={13} className="rotate-180" aria-hidden="true" />
          {t("location.backToFamily", { family: familyInfo.label })}
        </Link>
        {backToProvince && (
          <Link
            to={backToProvince}
            className="inline-flex items-center gap-1 font-semibold text-stone-600 transition-colors hover:text-orange-700 dark:text-stone-300 dark:hover:text-orange-400"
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
      />
    </div>
  );
}
