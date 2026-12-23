import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Calculator, Car, Fuel, MapPinned, RotateCcw } from "lucide-react";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { PRODUCT_ORDER } from "@/types/fuels/products";
import { formatRupiah } from "@/utils/format";
import { PageHeader } from "@/components/shared/PageHeader";
import { tripsCrumbs } from "@/utils/breadcrumbs";
import { NotePanel } from "@/components/shared/NotePanel";
import { ErrorState } from "@/components/shared/ErrorState";
import { CopyButton } from "@/components/ui/CopyButton";
import { SaveViewButton } from "@/features/personal/saved-views/SaveViewButton";
import { useDocumentTitle, useCanonicalUrl } from "@/hooks/use-document-title";
import { useMetaTags } from "@/utils/meta-tags";
import { useJsonLd, webPageSchema } from "@/utils/structured-data";
import { useTranslation, type TranslationKey } from "@/i18n";
import { stringField, useUrlState } from "@/hooks/use-url-state";
import {
  calculateTrip,
  compareProductCosts,
  fuelKindForProduct,
  kmPerLitreToLitresPer100Km,
  litresPer100KmToKmPerLitre,
  parseTripNumber,
  type TripValidationError,
} from "./trip";
import { RoutePlanner } from "./RoutePlanner";
import { resolveTripPoint, type EndpointState } from "./trip-points";
import { VehicleTemplatePicker } from "./VehicleTemplatePicker";
import { getVehicleTemplateById } from "./vehicle-templates";
import { estimateRoute, splitDuration, type GeoPoint } from "./route-estimate";

const tripUrlSpec = {
  province: stringField(""),
  product: stringField(""),
  distance: stringField(""),
  consumption: stringField(""),
  roundTrip: stringField("0"),
  tank: stringField(""),
  startFuel: stringField(""),
  vehicle: stringField(""),
  fromText: stringField(""),
  toText: stringField(""),
  fromLat: stringField(""),
  fromLng: stringField(""),
  fromLabel: stringField(""),
  toLat: stringField(""),
  toLng: stringField(""),
  toLabel: stringField(""),
};

const ERROR_KEYS: Record<TripValidationError, TranslationKey> = {
  distance: "trip.invalidDistance",
  consumption: "trip.invalidConsumption",
  price: "trip.invalidPrice",
  priceUnavailable: "trip.priceUnavailable",
  tank: "trip.invalidTank",
  startFuel: "trip.invalidStartFuel",
};

interface TripPreset {
  labelKey: TranslationKey;
  from: string;
  to: string;
  vehicleId: string;
  province: string;
  product: string;
}

const TRIP_PRESETS: readonly TripPreset[] = [
  {
    labelKey: "trip.presetJakartaBandung",
    from: "Jakarta",
    to: "Bandung",
    vehicleId: "honda-vario-160-157",
    province: "dki-jakarta",
    product: "PERTAMAX",
  },
  {
    labelKey: "trip.presetSurabayaMalang",
    from: "Surabaya",
    to: "Malang",
    vehicleId: "yamaha-nmax-155-155",
    province: "jawa-timur",
    product: "PERTAMAX",
  },
  {
    labelKey: "trip.presetYogyaSemarang",
    from: "Yogyakarta",
    to: "Semarang",
    vehicleId: "toyota-avanza-1329",
    province: "di-yogyakarta",
    product: "PERTALITE",
  },
];

const inputClass =
  "min-h-[44px] w-full rounded-[9px] border border-stone-300 bg-white px-2.5 py-1.5 text-[15px] text-stone-900 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100";
const labelClass =
  "mb-1 block text-[13px] font-semibold text-stone-700 dark:text-stone-300";
const hintClass = "mt-1 block text-xs text-stone-500 dark:text-stone-400";
const errorClass =
  "mt-1 block text-xs font-medium text-red-600 dark:text-red-400";

/**
 * Trip cost calculator (PG-20/NEW-03). Distance comes from one of three
 * sources — a bundled-city/address route estimate (offline first, with an
 * optional online address search + road route), a motorcycle template's
 * typical consumption, or values typed by the user — and everything is
 * mirrored in the URL so a calculation can be shared or restored.
 */
export default function TripPage() {
  const { t, locale } = useTranslation();
  const [url, setUrl] = useUrlState(tripUrlSpec);
  const [distanceManual, setDistanceManual] = useState(false);
  const [routeDistanceApplied, setRouteDistanceApplied] = useState(false);
  const [consumptionUnit, setConsumptionUnit] = useState<"kmpl" | "l100">(
    "kmpl"
  );

  const rupiah = (value: number) => formatRupiah(Math.round(value), locale);

  const index = useFuelStore((s) => s.index);
  const national = useFuelStore((s) => s.national);
  const nationalLoading = useFuelStore((s) => s.nationalLoading);
  const nationalError = useFuelStore((s) => s.nationalError);
  const fetchIndex = useFuelStore((s) => s.fetchIndex);
  const fetchNational = useFuelStore((s) => s.fetchNational);

  useDocumentTitle(t("trip.title"));
  useCanonicalUrl("/perjalanan");
  useMetaTags({ title: t("trip.title"), description: t("trip.lede") });
  useJsonLd(webPageSchema(t("trip.title")));

  useEffect(() => {
    void fetchIndex();
    void fetchNational();
  }, [fetchIndex, fetchNational]);

  const provinceOptions = useMemo(
    () =>
      index
        ? Object.values(index.provinsi).sort((a, b) =>
            a.name.localeCompare(b.name, "id")
          )
        : [],
    [index]
  );

  const provinceNameForSlug = useCallback(
    (slug: string) =>
      provinceOptions.find((p) => p.slug === slug)?.name ??
      national?.provinces.find((p) => p.province_slug === slug)?.province ??
      slug,
    [provinceOptions, national]
  );

  const fromEndpoint: EndpointState = {
    text: url.fromText,
    lat: url.fromLat,
    lng: url.fromLng,
    label: url.fromLabel,
  };
  const toEndpoint: EndpointState = {
    text: url.toText,
    lat: url.toLat,
    lng: url.toLng,
    label: url.toLabel,
  };

  const fromResolved = useMemo(
    () => resolveTripPoint(fromEndpoint, provinceNameForSlug),
    // fromEndpoint is rebuilt per render from the primitive URL fields.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [url.fromText, url.fromLat, url.fromLng, url.fromLabel, provinceNameForSlug]
  );
  const toResolved = useMemo(
    () => resolveTripPoint(toEndpoint, provinceNameForSlug),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [url.toText, url.toLat, url.toLng, url.toLabel, provinceNameForSlug]
  );

  const fromPoint: GeoPoint | null = useMemo(
    () =>
      fromResolved
        ? {
            lat: fromResolved.lat,
            lng: fromResolved.lng,
            label: fromResolved.label,
            provinceSlug: fromResolved.city?.provinceSlug,
          }
        : null,
    [fromResolved]
  );
  const toPoint: GeoPoint | null = useMemo(
    () =>
      toResolved
        ? {
            lat: toResolved.lat,
            lng: toResolved.lng,
            label: toResolved.label,
            provinceSlug: toResolved.city?.provinceSlug,
          }
        : null,
    [toResolved]
  );

  const applyRouteDistance = useCallback(
    (km: number) => {
      setUrl({ distance: String(Math.round(km * 10) / 10) });
      setDistanceManual(false);
      setRouteDistanceApplied(true);
    },
    [setUrl]
  );

  // When an endpoint change completes a route and the distance field is
  // still empty (and not manually typed), fold the typical estimate into
  // the same URL write — event-driven, so no effect mirrors state.
  const routeDistancePatch = useCallback(
    (fromE: EndpointState, toE: EndpointState) => {
      if (distanceManual) return {};
      // Fill an empty field, or refresh one a route previously supplied.
      // A distance that arrived via a shared link (no route applied yet)
      // is left alone.
      if (!routeDistanceApplied && url.distance.trim() !== "") return {};
      const fromP = resolveTripPoint(fromE, provinceNameForSlug);
      const toP = resolveTripPoint(toE, provinceNameForSlug);
      if (!fromP || !toP) return {};
      const estimate = estimateRoute(fromP, toP);
      if (!estimate || estimate.samePoint) return {};
      setRouteDistanceApplied(true);
      return { distance: String(Math.round(estimate.roadKmTypical * 10) / 10) };
    },
    [distanceManual, routeDistanceApplied, url.distance, provinceNameForSlug]
  );

  // A resolved origin city pre-selects its fuel-price province, but never
  // fights a province the user picked themselves afterwards.
  const prevFromSlugRef = useRef<string | null>(null);
  const lastAutoProvinceRef = useRef<string | null>(null);
  const fromCitySlug = fromResolved?.city?.provinceSlug ?? null;
  useEffect(() => {
    if (fromCitySlug === prevFromSlugRef.current) return;
    prevFromSlugRef.current = fromCitySlug;
    if (!fromCitySlug) return;
    if (url.province === "" || url.province === lastAutoProvinceRef.current) {
      if (url.province !== fromCitySlug) {
        lastAutoProvinceRef.current = fromCitySlug;
        // Keep the chosen product when the new province sells it; only
        // clear it when it does not (unknown until prices load).
        const productThere = national?.provinces
          .find((p) => p.province_slug === fromCitySlug)
          ?.products.find((p) => p.product === url.product);
        const keepProduct =
          url.product === "" ||
          !national ||
          (productThere !== undefined && productThere.price_rupiah !== null);
        setUrl({
          province: fromCitySlug,
          ...(keepProduct ? {} : { product: "" }),
        });
      }
    }
  }, [fromCitySlug, url.province, url.product, national, setUrl]);

  const handleEndpointChange = useCallback(
    (side: "from" | "to", patch: Partial<EndpointState>) => {
      const nextFrom: EndpointState = {
        text:
          side === "from" && patch.text !== undefined
            ? patch.text
            : url.fromText,
        lat:
          side === "from" && patch.lat !== undefined ? patch.lat : url.fromLat,
        lng:
          side === "from" && patch.lng !== undefined ? patch.lng : url.fromLng,
        label:
          side === "from" && patch.label !== undefined
            ? patch.label
            : url.fromLabel,
      };
      const nextTo: EndpointState = {
        text:
          side === "to" && patch.text !== undefined ? patch.text : url.toText,
        lat: side === "to" && patch.lat !== undefined ? patch.lat : url.toLat,
        lng: side === "to" && patch.lng !== undefined ? patch.lng : url.toLng,
        label:
          side === "to" && patch.label !== undefined
            ? patch.label
            : url.toLabel,
      };
      const routePatch = routeDistancePatch(nextFrom, nextTo);
      if (side === "from") {
        setUrl({
          ...(patch.text !== undefined ? { fromText: patch.text } : {}),
          ...(patch.lat !== undefined ? { fromLat: patch.lat } : {}),
          ...(patch.lng !== undefined ? { fromLng: patch.lng } : {}),
          ...(patch.label !== undefined ? { fromLabel: patch.label } : {}),
          ...routePatch,
        });
      } else {
        setUrl({
          ...(patch.text !== undefined ? { toText: patch.text } : {}),
          ...(patch.lat !== undefined ? { toLat: patch.lat } : {}),
          ...(patch.lng !== undefined ? { toLng: patch.lng } : {}),
          ...(patch.label !== undefined ? { toLabel: patch.label } : {}),
          ...routePatch,
        });
      }
    },
    [setUrl, url, routeDistancePatch]
  );

  const handleSwap = useCallback(() => {
    const routePatch = routeDistancePatch(toEndpoint, fromEndpoint);
    setUrl({
      fromText: url.toText,
      toText: url.fromText,
      fromLat: url.toLat,
      toLat: url.fromLat,
      fromLng: url.toLng,
      toLng: url.fromLng,
      fromLabel: url.toLabel,
      toLabel: url.fromLabel,
      ...routePatch,
    });
    // fromEndpoint/toEndpoint derive from the url fields used above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setUrl, url, routeDistancePatch]);

  const handleVehicleSelect = useCallback(
    (templateId: string) => {
      const template = getVehicleTemplateById(templateId);
      setUrl({
        vehicle: templateId,
        ...(template ? { consumption: String(template.kmPerLitre) } : {}),
        ...(template?.tankLitres != null
          ? { tank: String(template.tankLitres) }
          : {}),
      });
    },
    [setUrl]
  );

  const applyPreset = useCallback(
    (preset: TripPreset) => {
      const fromE: EndpointState = {
        text: preset.from,
        lat: "",
        lng: "",
        label: "",
      };
      const toE: EndpointState = {
        text: preset.to,
        lat: "",
        lng: "",
        label: "",
      };
      const fromP = resolveTripPoint(fromE, provinceNameForSlug);
      const toP = resolveTripPoint(toE, provinceNameForSlug);
      const estimate = fromP && toP ? estimateRoute(fromP, toP) : null;
      const template = getVehicleTemplateById(preset.vehicleId);
      setConsumptionUnit("kmpl");
      setDistanceManual(false);
      setRouteDistanceApplied(Boolean(estimate && !estimate.samePoint));
      setUrl({
        fromText: preset.from,
        toText: preset.to,
        fromLat: "",
        fromLng: "",
        fromLabel: "",
        toLat: "",
        toLng: "",
        toLabel: "",
        province: preset.province,
        product: preset.product,
        startFuel: "",
        roundTrip: "0",
        ...(estimate && !estimate.samePoint
          ? {
              distance: String(Math.round(estimate.roadKmTypical * 10) / 10),
            }
          : {}),
        ...(template
          ? {
              vehicle: template.id,
              consumption: String(template.kmPerLitre),
              ...(template.tankLitres != null
                ? { tank: String(template.tankLitres) }
                : {}),
            }
          : {}),
      });
    },
    [provinceNameForSlug, setUrl]
  );

  const handleReset = useCallback(() => {
    setDistanceManual(false);
    setRouteDistanceApplied(false);
    setConsumptionUnit("kmpl");
    setUrl({
      province: "",
      product: "",
      distance: "",
      consumption: "",
      roundTrip: "0",
      tank: "",
      startFuel: "",
      vehicle: "",
      fromText: "",
      toText: "",
      fromLat: "",
      fromLng: "",
      fromLabel: "",
      toLat: "",
      toLng: "",
      toLabel: "",
    });
  }, [setUrl]);

  const selectedProvince = national?.provinces.find(
    (p) => p.province_slug === url.province
  );
  const selectedProduct = selectedProvince?.products.find(
    (p) => p.product === url.product
  );
  const pricePerLitre =
    selectedProduct && selectedProduct.price_rupiah !== null
      ? selectedProduct.price_rupiah
      : null;

  const productOptions = useMemo(() => {
    if (selectedProvince) {
      const options = selectedProvince.products.map((p) => ({
        product: p.product,
        price: p.price_rupiah,
      }));
      if (
        url.product !== "" &&
        !options.some((o) => o.product === url.product)
      ) {
        options.push({ product: url.product, price: null });
      }
      return options;
    }
    return PRODUCT_ORDER.map((product) => ({ product, price: null }));
  }, [selectedProvince, url.product]);

  const priceFreshness = useMemo(() => {
    const raw = selectedProvince?.synced_at;
    if (!raw) return null;
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return null;
    return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "id-ID", {
      dateStyle: "medium",
    }).format(date);
  }, [selectedProvince, locale]);

  const cheapestProvince = useMemo(() => {
    if (!national || url.product === "") return null;
    let best: { province: string; slug: string; price: number } | null = null;
    for (const prov of national.provinces) {
      const found = prov.products.find((p) => p.product === url.product);
      if (
        found &&
        found.price_rupiah !== null &&
        (best === null || found.price_rupiah < best.price)
      ) {
        best = {
          province: prov.province,
          slug: prov.province_slug,
          price: found.price_rupiah,
        };
      }
    }
    return best;
  }, [national, url.product]);

  const destinationPrice = useMemo(() => {
    const destSlug = toResolved?.city?.provinceSlug ?? null;
    if (
      !destSlug ||
      !national ||
      url.product === "" ||
      destSlug === url.province
    )
      return null;
    const found = national.provinces
      .find((p) => p.province_slug === destSlug)
      ?.products.find((p) => p.product === url.product);
    if (!found || found.price_rupiah === null) return null;
    return {
      slug: destSlug,
      province: provinceNameForSlug(destSlug),
      price: found.price_rupiah,
    };
  }, [toResolved, national, url.product, url.province, provinceNameForSlug]);

  const routeDurationHours = useMemo(() => {
    if (!fromPoint || !toPoint) return null;
    const est = estimateRoute(fromPoint, toPoint);
    if (!est || est.samePoint) return null;
    return est.durationHoursTypical * (url.roundTrip === "1" ? 2 : 1);
  }, [fromPoint, toPoint, url.roundTrip]);

  const calculation = useMemo(
    () =>
      calculateTrip({
        distanceKm: parseTripNumber(url.distance),
        consumptionKmPerLitre: parseTripNumber(url.consumption),
        pricePerLitre,
        roundTrip: url.roundTrip === "1",
        tankCapacityLitres:
          url.tank.trim() === "" ? null : parseTripNumber(url.tank),
        startingFuelLitres:
          url.startFuel.trim() === "" ? null : parseTripNumber(url.startFuel),
        fuelKind: fuelKindForProduct(url.product),
      }),
    [
      url.distance,
      url.consumption,
      url.roundTrip,
      url.tank,
      url.startFuel,
      url.product,
      pricePerLitre,
    ]
  );

  const productComparison = useMemo(() => {
    if (!calculation.ok || !selectedProvince) return [];
    return compareProductCosts(
      selectedProvince.products.map((p) => ({
        product: p.product,
        pricePerLitre: p.price_rupiah,
      })),
      calculation.result.fuelLitres,
      url.product
    );
  }, [calculation, selectedProvince, url.product]);

  const hasAnyInput =
    url.distance !== "" ||
    url.consumption !== "" ||
    url.province !== "" ||
    url.tank !== "" ||
    url.startFuel !== "" ||
    url.fromText !== "" ||
    url.toText !== "";
  const errors = calculation.ok ? [] : calculation.errors;
  const priceChosen = url.province !== "" && url.product !== "";
  const fieldError = (kind: TripValidationError) => {
    if (!errors.includes(kind)) return null;
    if (kind === "priceUnavailable")
      return priceChosen ? t(ERROR_KEYS[kind]) : null;
    return hasAnyInput ? t(ERROR_KEYS[kind]) : null;
  };
  const summaryError =
    errors.find((kind) => kind !== "priceUnavailable" || priceChosen) ?? null;

  const consumptionDisplay = (() => {
    if (consumptionUnit === "kmpl") return url.consumption;
    const value = parseTripNumber(url.consumption);
    if (!Number.isFinite(value) || value <= 0) return "";
    return String(Math.round(kmPerLitreToLitresPer100Km(value) * 10) / 10);
  })();

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname}${window.location.search}`
      : "/perjalanan";

  const summaryText = calculation.ok
    ? [
        t("trip.title"),
        url.fromText.trim() !== "" && url.toText.trim() !== ""
          ? `${url.fromText} → ${url.toText}`
          : null,
        `${t("trip.totalDistance")}: ${t("trip.km", {
          count: formatLitres(calculation.result.totalDistanceKm, locale),
        })}`,
        `${t("trip.fuelNeeded")}: ${t("trip.litres", {
          count: formatLitres(calculation.result.fuelLitres, locale),
        })}`,
        `${t("trip.totalCost")}: ${rupiah(calculation.result.totalCostRupiah)}`,
        `${t("trip.pricePerLitreUsed")}: ${
          pricePerLitre !== null
            ? t("trip.perLitre", { amount: rupiah(pricePerLitre) })
            : "—"
        }`,
        shareUrl,
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  const formatDuration = (hours: number) => {
    const { hours: h, minutes: m } = splitDuration(hours);
    if (h > 0 && m > 0) return t("trip.hoursMinutes", { hours: h, minutes: m });
    if (h > 0) return t("trip.hoursOnly", { hours: h });
    return t("trip.minutesOnly", { minutes: m });
  };

  if (nationalError && !national) {
    return (
      <div>
        <TripHeader />
        <ErrorState
          message={nationalError}
          onRetry={() => void fetchNational(true)}
        />
      </div>
    );
  }

  const readySteps = [
    url.distance.trim() !== "" && parseTripNumber(url.distance) > 0,
    url.consumption.trim() !== "" && parseTripNumber(url.consumption) > 0,
    url.province !== "" && url.product !== "" && pricePerLitre !== null,
  ];
  const readyCount = readySteps.filter(Boolean).length;

  return (
    <div className="pb-1.5">
      <TripHeader />

      {calculation.ok && (
        <div className="sticky top-[69px] z-40 mt-2.5 rounded-[9px] border border-orange-200 bg-white/95 px-2.5 py-1.5 shadow-sm backdrop-blur lg:hidden dark:border-orange-900/60 dark:bg-stone-900/95">
          <p
            aria-live="polite"
            className="text-sm font-semibold text-stone-800 dark:text-stone-100"
          >
            {`${t("trip.totalCost")}: ${rupiah(calculation.result.totalCostRupiah)} · ${t("trip.litres", { count: formatLitres(calculation.result.fuelLitres, locale) })} · ${t("trip.km", { count: formatLitres(calculation.result.totalDistanceKm, locale) })}`}
          </p>
          <a
            href="#trip-result"
            className="mt-0.5 inline-flex min-h-[44px] items-center text-sm font-semibold text-orange-700 underline decoration-orange-300 underline-offset-2 dark:text-orange-300"
          >
            {t("trip.openResult")}
          </a>
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="space-y-3">
          <section
            aria-labelledby="trip-start-heading"
            className="rounded-[14px] border border-stone-200 bg-white p-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.05)] dark:border-stone-800 dark:bg-stone-900"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-orange-700 dark:text-orange-400">
                  {t("trip.presetTitle")}
                </p>
                <h2
                  id="trip-start-heading"
                  className="mt-0.5 text-[15px] font-bold text-stone-900 dark:text-white"
                >
                  {t("trip.emptyHint")}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <CopyButton text={shareUrl} label={t("trip.copyLink")} />
                {calculation.ok && (
                  <CopyButton text={summaryText} label={t("trip.copySummary")} />
                )}
                <SaveViewButton />
                <button
                  type="button"
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-[9px] border border-stone-300 px-2.5 py-1.5 text-sm font-semibold text-stone-700 transition-colors hover:border-orange-300 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:text-stone-300 dark:hover:border-orange-700 dark:hover:text-orange-300"
                  onClick={handleReset}
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  {t("trip.reset")}
                </button>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {TRIP_PRESETS.map((preset) => (
                <button
                  key={preset.labelKey}
                  type="button"
                  className="inline-flex min-h-[44px] items-center rounded-full border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-semibold text-stone-700 transition-colors hover:border-orange-400 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
                  onClick={() => applyPreset(preset)}
                >
                  {t(preset.labelKey)}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[12.5px] leading-relaxed text-stone-500 dark:text-stone-400">
              {t("trip.shareHint")}
            </p>
            <div
              role="note"
              className="mt-2 flex items-start gap-1.5 rounded-[9px] border border-amber-200 bg-amber-50 px-2.5 py-2 text-[13px] leading-relaxed text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-100"
            >
              <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[11px] font-bold text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                !
              </span>
              <p>{t("trip.estimateDisclaimer")}</p>
            </div>
          </section>

          <section
            aria-labelledby="trip-route-heading"
            className="rounded-[14px] border border-stone-200 bg-white p-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.05)] dark:border-stone-800 dark:bg-stone-900"
          >
            <StepHeading
              id="trip-route-heading"
              icon={<MapPinned size={16} aria-hidden="true" />}
              step={1}
              title={t("trip.sectionRoute")}
              description={t("trip.sectionRouteDesc")}
            />
            <div className="mt-2.5">
              <RoutePlanner
                from={fromEndpoint}
                to={toEndpoint}
                fromPoint={fromPoint}
                toPoint={toPoint}
                provinceNameForSlug={provinceNameForSlug}
                onEndpointChange={handleEndpointChange}
                onSwap={handleSwap}
                onApplyDistance={applyRouteDistance}
                distanceApplied={routeDistanceApplied}
                embedded
              />
            </div>

            <div className="mt-3 grid gap-2.5 border-t border-stone-200 pt-2.5 sm:grid-cols-2 dark:border-stone-800">
              <div>
                <label htmlFor="trip-distance" className={labelClass}>
                  {t("trip.distance")}
                </label>
                <input
                  id="trip-distance"
                  type="text"
                  inputMode="decimal"
                  enterKeyHint="done"
                  className={inputClass}
                  value={url.distance}
                  aria-invalid={fieldError("distance") ? true : undefined}
                  aria-describedby={
                    fieldError("distance")
                      ? "trip-distance-error"
                      : "trip-distance-hint"
                  }
                  onChange={(e) => {
                    // Clearing the field hands distance back to the route;
                    // typing a value makes it manual until Apply is used again.
                    setDistanceManual(e.target.value.trim() !== "");
                    setRouteDistanceApplied(false);
                    setUrl({ distance: e.target.value });
                  }}
                />
                <span id="trip-distance-hint" className={hintClass}>
                  {t("trip.distanceHint")}
                </span>
                {fieldError("distance") && (
                  <span id="trip-distance-error" className={errorClass}>
                    {fieldError("distance")}
                  </span>
                )}
              </div>

              <label className="flex min-h-[44px] cursor-pointer items-center gap-2 self-end rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-2 sm:mb-0.5 dark:border-stone-800 dark:bg-stone-950/40">
                <input
                  type="checkbox"
                  className="h-5 w-5 shrink-0 accent-orange-700"
                  checked={url.roundTrip === "1"}
                  onChange={(e) =>
                    setUrl({ roundTrip: e.target.checked ? "1" : "0" })
                  }
                />
                <span className="text-[14px] font-semibold text-stone-700 dark:text-stone-300">
                  {t("trip.roundTrip")}
                </span>
              </label>
            </div>
          </section>

          <section
            aria-labelledby="trip-vehicle-heading"
            className="rounded-[14px] border border-stone-200 bg-white p-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.05)] dark:border-stone-800 dark:bg-stone-900"
          >
            <StepHeading
              id="trip-vehicle-heading"
              icon={<Car size={16} aria-hidden="true" />}
              step={2}
              title={t("trip.sectionVehicle")}
              description={t("trip.sectionVehicleDesc")}
            />
            <div className="mt-2.5">
              <VehicleTemplatePicker
                vehicleId={url.vehicle}
                onSelect={handleVehicleSelect}
                embedded
              />
            </div>

            <div className="mt-3 grid gap-2.5 border-t border-stone-200 pt-2.5 sm:grid-cols-2 dark:border-stone-800">
              <div>
                <label htmlFor="trip-consumption" className={labelClass}>
                  {consumptionUnit === "kmpl"
                    ? t("trip.consumption")
                    : t("trip.consumptionL100")}
                </label>
                <input
                  id="trip-consumption"
                  type="text"
                  inputMode="decimal"
                  enterKeyHint="done"
                  className={inputClass}
                  value={consumptionDisplay}
                  aria-invalid={fieldError("consumption") ? true : undefined}
                  aria-describedby={
                    fieldError("consumption")
                      ? "trip-consumption-error"
                      : "trip-consumption-hint"
                  }
                  onChange={(e) => {
                    if (consumptionUnit === "kmpl") {
                      setUrl({ consumption: e.target.value, vehicle: "" });
                      return;
                    }
                    const raw = e.target.value;
                    if (raw.trim() === "") {
                      setUrl({ consumption: "", vehicle: "" });
                      return;
                    }
                    const parsed = parseTripNumber(raw);
                    if (Number.isFinite(parsed) && parsed > 0) {
                      setUrl({
                        consumption: String(
                          Math.round(litresPer100KmToKmPerLitre(parsed) * 10) / 10
                        ),
                        vehicle: "",
                      });
                    } else {
                      setUrl({ consumption: raw, vehicle: "" });
                    }
                  }}
                />
                <span id="trip-consumption-hint" className={hintClass}>
                  {consumptionUnit === "kmpl"
                    ? t("trip.consumptionHint")
                    : t("trip.consumptionL100Hint")}
                </span>
                <div className="mt-1.5 flex gap-1.5">
                  <button
                    type="button"
                    aria-pressed={consumptionUnit === "kmpl"}
                    className={`inline-flex min-h-[44px] items-center rounded-[9px] px-2.5 py-1.5 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                      consumptionUnit === "kmpl"
                        ? "bg-orange-700 text-white hover:bg-orange-800"
                        : "border border-stone-300 bg-white text-stone-700 hover:border-orange-400 hover:text-orange-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
                    }`}
                    onClick={() => setConsumptionUnit("kmpl")}
                  >
                    {t("trip.unitKmPerLitre")}
                  </button>
                  <button
                    type="button"
                    aria-pressed={consumptionUnit === "l100"}
                    className={`inline-flex min-h-[44px] items-center rounded-[9px] px-2.5 py-1.5 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                      consumptionUnit === "l100"
                        ? "bg-orange-700 text-white hover:bg-orange-800"
                        : "border border-stone-300 bg-white text-stone-700 hover:border-orange-400 hover:text-orange-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
                    }`}
                    onClick={() => setConsumptionUnit("l100")}
                  >
                    {t("trip.unitLitresPer100")}
                  </button>
                </div>
                {fieldError("consumption") && (
                  <span id="trip-consumption-error" className={errorClass}>
                    {fieldError("consumption")}
                  </span>
                )}
              </div>

              <div>
                <label htmlFor="trip-tank" className={labelClass}>
                  {t("trip.tankLabel")}
                </label>
                <input
                  id="trip-tank"
                  type="text"
                  inputMode="decimal"
                  enterKeyHint="done"
                  className={inputClass}
                  value={url.tank}
                  aria-invalid={fieldError("tank") ? true : undefined}
                  aria-describedby={
                    fieldError("tank") ? "trip-tank-error" : "trip-tank-hint"
                  }
                  onChange={(e) => setUrl({ tank: e.target.value })}
                />
                <span id="trip-tank-hint" className={hintClass}>
                  {t("trip.tankHint")}
                </span>
                {fieldError("tank") && (
                  <span id="trip-tank-error" className={errorClass}>
                    {fieldError("tank")}
                  </span>
                )}
              </div>

              <div className="sm:col-span-2 sm:max-w-[calc(50%-0.5rem)]">
                <label htmlFor="trip-startfuel" className={labelClass}>
                  {t("trip.startFuelLabel")}
                </label>
                <input
                  id="trip-startfuel"
                  type="text"
                  inputMode="decimal"
                  enterKeyHint="done"
                  className={inputClass}
                  value={url.startFuel}
                  aria-invalid={fieldError("startFuel") ? true : undefined}
                  aria-describedby={
                    fieldError("startFuel")
                      ? "trip-startfuel-error"
                      : "trip-startfuel-hint"
                  }
                  onChange={(e) => setUrl({ startFuel: e.target.value })}
                />
                <span id="trip-startfuel-hint" className={hintClass}>
                  {t("trip.startFuelHint")}
                </span>
                {fieldError("startFuel") && (
                  <span id="trip-startfuel-error" className={errorClass}>
                    {fieldError("startFuel")}
                  </span>
                )}
              </div>
            </div>
          </section>

          <section
            aria-labelledby="trip-price-heading"
            className="rounded-[14px] border border-stone-200 bg-white p-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.05)] dark:border-stone-800 dark:bg-stone-900"
          >
            <StepHeading
              id="trip-price-heading"
              icon={<Fuel size={16} aria-hidden="true" />}
              step={3}
              title={t("trip.sectionPrice")}
              description={t("trip.sectionPriceDesc")}
            />
            <form
              className="mt-2.5 grid gap-2.5 sm:grid-cols-2"
              onSubmit={(event) => event.preventDefault()}
            >
              <div>
                <label htmlFor="trip-province" className={labelClass}>
                  {t("trip.province")}
                </label>
                <select
                  id="trip-province"
                  className={inputClass}
                  value={url.province}
                  onChange={(e) =>
                    setUrl({ province: e.target.value, product: "" })
                  }
                >
                  <option value="">{t("trip.provincePlaceholder")}</option>
                  {provinceOptions.map((province) => (
                    <option key={province.slug} value={province.slug}>
                      {province.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="trip-product" className={labelClass}>
                  {t("trip.product")}
                </label>
                <select
                  id="trip-product"
                  className={inputClass}
                  value={url.product}
                  disabled={!url.province}
                  onChange={(e) => setUrl({ product: e.target.value })}
                >
                  <option value="">{t("trip.productPlaceholder")}</option>
                  {productOptions.map((option) => (
                    <option
                      key={option.product}
                      value={option.product}
                      disabled={Boolean(selectedProvince) && option.price === null}
                    >
                      {option.price !== null
                        ? `${option.product} — ${t("trip.perLitre", { amount: rupiah(option.price) })}`
                        : option.product}
                    </option>
                  ))}
                </select>
                <span className={hintClass}>
                  {nationalLoading && !national
                    ? t("trip.loading")
                    : t("trip.priceHint")}
                </span>
                {priceFreshness && (
                  <span className={`${hintClass} block`}>
                    {t("trip.priceFreshness", { date: priceFreshness })}
                  </span>
                )}
                {fieldError("priceUnavailable") && (
                  <span className={errorClass}>
                    {fieldError("priceUnavailable")}
                  </span>
                )}
              </div>
            </form>
          </section>
        </div>

        <aside
          id="trip-result"
          aria-labelledby="trip-result-heading"
          className="space-y-2.5 lg:sticky lg:top-[85px]"
        >
          <div className="rounded-[14px] border border-stone-200 bg-white p-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.05)] dark:border-stone-800 dark:bg-stone-900">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-stone-500 dark:text-stone-400">
                  {t("trip.sectionResult")}
                </p>
                <h2
                  id="trip-result-heading"
                  className="mt-0.5 text-[17px] font-bold text-stone-900 dark:text-white"
                >
                  {calculation.ok
                    ? rupiah(calculation.result.totalCostRupiah)
                    : t("trip.totalCost")}
                </h2>
                <p className="mt-0.5 text-[13px] leading-relaxed text-stone-500 dark:text-stone-400">
                  {calculation.ok
                    ? t("trip.sectionResultDesc")
                    : t("trip.sectionResultEmpty")}
                </p>
              </div>
              <span
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300"
                aria-hidden="true"
              >
                <Calculator size={18} />
              </span>
            </div>

            <div className="mt-2.5 flex items-center gap-1.5 text-[12px] text-stone-500 dark:text-stone-400">
              <span className="font-semibold text-stone-700 dark:text-stone-200">
                {readyCount}/3
              </span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                <div
                  className="h-full rounded-full bg-orange-500 transition-[width]"
                  style={{ width: `${(readyCount / 3) * 100}%` }}
                />
              </div>
            </div>

            {calculation.ok ? (
              <>
                <dl className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                  <ResultStat
                    label={t("trip.totalCost")}
                    value={rupiah(calculation.result.totalCostRupiah)}
                    emphasis
                  />
                  <ResultStat
                    label={t("trip.costPer100")}
                    value={t("trip.per100Km", {
                      amount: rupiah(calculation.result.costPer100Km),
                    })}
                  />
                  <ResultStat
                    label={t("trip.fuelNeeded")}
                    value={t("trip.litres", {
                      count: formatLitres(calculation.result.fuelLitres, locale),
                    })}
                  />
                  <ResultStat
                    label={t("trip.totalDistance")}
                    value={t("trip.km", {
                      count: formatLitres(
                        calculation.result.totalDistanceKm,
                        locale
                      ),
                    })}
                  />
                </dl>

                {destinationPrice && (
                  <p className="mt-2 rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-2 text-sm text-stone-600 dark:border-stone-700 dark:bg-stone-950/40 dark:text-stone-300">
                    {t("trip.destinationPrice", {
                      province: destinationPrice.province,
                      amount: rupiah(destinationPrice.price),
                    })}
                  </p>
                )}

                <details className="mt-2 rounded-[9px] border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-950/20">
                  <summary className="flex min-h-[44px] cursor-pointer items-center px-2.5 py-1.5 text-sm font-bold text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-white">
                    {t("trip.detailsTitle")}
                  </summary>
                  <dl className="grid gap-2 border-t border-stone-200 px-2 py-2 sm:grid-cols-2 lg:grid-cols-1 dark:border-stone-800">
                    <ResultStat
                      label={t("trip.pricePerLitreUsed")}
                      value={
                        pricePerLitre !== null
                          ? t("trip.perLitre", { amount: rupiah(pricePerLitre) })
                          : "—"
                      }
                    />
                    <ResultStat
                      label={t("trip.costPerKm")}
                      value={t("trip.perKm", {
                        amount: rupiah(calculation.result.costPerKmRupiah),
                      })}
                    />
                    <ResultStat
                      label={t("trip.consumption")}
                      value={t("trip.litresPer100", {
                        count: formatLitres(
                          calculation.result.litresPer100Km,
                          locale
                        ),
                      })}
                    />
                    {url.roundTrip === "1" && (
                      <ResultStat
                        label={t("trip.oneWayCost")}
                        value={rupiah(calculation.result.oneWayCostRupiah)}
                      />
                    )}
                    <ResultStat
                      label={t("trip.costRange")}
                      value={t("trip.costRangeValue", {
                        low: rupiah(calculation.result.costRangeRupiah.low),
                        high: rupiah(calculation.result.costRangeRupiah.high),
                      })}
                    />
                    <ResultStat
                      label={t("trip.budgetBuffer")}
                      value={rupiah(calculation.result.budgetWithBufferRupiah)}
                    />
                    {calculation.result.rangePerTankKm !== null && (
                      <ResultStat
                        label={t("trip.rangePerTank")}
                        value={t("trip.km", {
                          count: formatLitres(
                            calculation.result.rangePerTankKm,
                            locale
                          ),
                        })}
                      />
                    )}
                    {calculation.result.refuelsNeeded !== null && (
                      <ResultStat
                        label={t("trip.refuels")}
                        value={
                          calculation.result.refuelsNeeded === 0
                            ? t("trip.refuelsNone")
                            : `${t("trip.refuelsValue", {
                                count: calculation.result.refuelsNeeded,
                              })} · ${t("trip.refuelSpacing", {
                                km: formatLitres(
                                  calculation.result.rangePerTankKm ?? 0,
                                  locale
                                ),
                              })}`
                        }
                      />
                    )}
                    {routeDurationHours !== null && (
                      <ResultStat
                        label={t("trip.travelDuration")}
                        value={formatDuration(routeDurationHours)}
                      />
                    )}
                    <ResultStat
                      label={t("trip.co2")}
                      value={t("trip.co2Value", {
                        count: formatLitres(calculation.result.co2Kg, locale),
                      })}
                    />
                  </dl>
                </details>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  <CopyButton text={summaryText} label={t("trip.copySummary")} />
                </div>

                {cheapestProvince &&
                  cheapestProvince.slug !== url.province &&
                  pricePerLitre !== null &&
                  cheapestProvince.price < pricePerLitre && (
                    <p className="mt-2 rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-2 text-sm text-stone-600 dark:border-stone-700 dark:bg-stone-950/40 dark:text-stone-300">
                      <span className="font-bold text-stone-900 dark:text-white">
                        {t("trip.cheapestTitle")}:
                      </span>{" "}
                      {t("trip.cheapestValue", {
                        province: cheapestProvince.province,
                        amount: rupiah(cheapestProvince.price),
                      })}{" "}
                      ·{" "}
                      {t("trip.compareCheaper", {
                        amount: rupiah(pricePerLitre - cheapestProvince.price),
                      })}
                    </p>
                  )}

                {productComparison.length > 1 && (
                  <section
                    aria-labelledby="trip-compare-heading"
                    className="mt-3"
                  >
                    <h3
                      id="trip-compare-heading"
                      className="text-[14px] font-bold text-stone-900 dark:text-white"
                    >
                      {t("trip.compareTitle")}
                    </h3>
                    <ul className="mt-1.5 divide-y divide-stone-200 rounded-[9px] border border-stone-200 bg-white dark:divide-stone-800 dark:border-stone-800 dark:bg-stone-950/20">
                      {productComparison.map((row) => {
                        const isSelected = row.product === url.product;
                        return (
                          <li
                            key={row.product}
                            className="flex min-h-[44px] flex-wrap items-center gap-x-2 gap-y-0.5 px-2.5 py-1.5 text-sm"
                          >
                            <span
                              className={
                                isSelected
                                  ? "font-bold text-orange-800 dark:text-orange-300"
                                  : "font-semibold text-stone-800 dark:text-stone-100"
                              }
                            >
                              {row.product}
                            </span>
                            {isSelected && (
                              <span className="rounded-full bg-orange-100 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-orange-800 dark:bg-orange-950/50 dark:text-orange-300">
                                {t("trip.compareSelected")}
                              </span>
                            )}
                            <span className="ml-auto font-semibold text-stone-900 dark:text-white">
                              {rupiah(row.costRupiah)}
                            </span>
                            <span className="text-xs text-stone-500 dark:text-stone-400">
                              {isSelected
                                ? t("trip.compareSame")
                                : row.deltaVsSelectedRupiah < 0
                                  ? t("trip.compareCheaper", {
                                      amount: rupiah(
                                        Math.abs(row.deltaVsSelectedRupiah)
                                      ),
                                    })
                                  : t("trip.comparePricier", {
                                      amount: rupiah(row.deltaVsSelectedRupiah),
                                    })}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}
              </>
            ) : hasAnyInput && summaryError ? (
              <p
                role="alert"
                className="mt-2.5 rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-2 text-sm text-stone-600 dark:border-stone-700 dark:bg-stone-950/40 dark:text-stone-300"
              >
                {t(ERROR_KEYS[summaryError])}
              </p>
            ) : (
              <ul className="mt-2.5 space-y-1.5 text-sm text-stone-600 dark:text-stone-300">
                <li className="flex items-center gap-1.5">
                  <StatusDot done={readySteps[0]} />
                  <span>{t("trip.sectionRoute")}</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <StatusDot done={readySteps[1]} />
                  <span>{t("trip.sectionVehicle")}</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <StatusDot done={readySteps[2]} />
                  <span>{t("trip.sectionPrice")}</span>
                </li>
              </ul>
            )}
          </div>

          <NotePanel title={t("trip.noteTitle")}>
            <p>{t("trip.noteBody")}</p>
          </NotePanel>
        </aside>
      </div>
    </div>
  );
}

function formatLitres(value: number, locale: string): string {
  return new Intl.NumberFormat(locale === "en" ? "en-US" : "id-ID", {
    maximumFractionDigits: 1,
  }).format(value);
}

function StepHeading({
  id,
  icon,
  step,
  title,
  description,
}: {
  id?: string;
  icon: ReactNode;
  step: number;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-stone-500 dark:text-stone-400">
          {step}/3
        </p>
        <h2
          id={id}
          className="text-[17px] font-bold tracking-tight text-stone-900 dark:text-white"
        >
          {title}
        </h2>
        <p className="mt-0.5 text-[13px] leading-relaxed text-stone-600 dark:text-stone-400">
          {description}
        </p>
      </div>
    </div>
  );
}

function StatusDot({ done }: { done: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${
        done
          ? "border-orange-300 bg-orange-50 text-orange-700 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-300"
          : "border-stone-300 bg-white text-stone-400 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-500"
      }`}
    >
      {done ? "✓" : "·"}
    </span>
  );
}

function ResultStat({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div
      className={`rounded-[9px] border px-2.5 py-2 ${
        emphasis
          ? "border-orange-200 bg-orange-50 dark:border-orange-900/60 dark:bg-orange-950/30"
          : "border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900"
      }`}
    >
      <dt className="text-[11px] font-bold uppercase tracking-wide text-stone-500 dark:text-stone-400">
        {label}
      </dt>
      <dd
        className={`mt-0.5 text-[17px] font-extrabold ${
          emphasis
            ? "text-orange-800 dark:text-orange-300"
            : "text-stone-900 dark:text-white"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

function TripHeader() {
  const { t } = useTranslation();
  return (
    <PageHeader
      breadcrumbLabel={t("layout.breadcrumb")}
      crumbs={tripsCrumbs(t, { label: t("trip.title") })}
      eyebrow={undefined}
      title={t("trip.title")}
      lede={t("trip.lede")}
      badges={[
        {
          label: t("nav.trip"),
          tone: "brand" as const,
        },
      ]}
      action={
        <span
          className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300"
          aria-hidden="true"
        >
          <Calculator size={20} />
        </span>
      }
    />
  );
}
