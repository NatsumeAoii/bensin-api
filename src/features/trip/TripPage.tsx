import { useEffect, useMemo } from "react";
import { Calculator } from "lucide-react";
import { useFuelStore } from "@/stores/fuel-store";
import { PRODUCT_ORDER } from "@/types/products";
import { formatRupiah } from "@/utils/format";
import { PageHeader } from "@/components/PageHeader";
import { NotePanel } from "@/components/NotePanel";
import { ErrorState } from "@/components/ErrorState";
import { useDocumentTitle, useCanonicalUrl } from "@/utils/use-document-title";
import { useMetaTags } from "@/utils/meta-tags";
import { useJsonLd, webPageSchema } from "@/utils/structured-data";
import { useTranslation, type TranslationKey } from "@/i18n";
import { stringField, useUrlState } from "@/hooks/use-url-state";
import {
  calculateTrip,
  parseTripNumber,
  type TripValidationError,
} from "./trip";

const tripUrlSpec = {
  province: stringField(""),
  product: stringField(""),
  distance: stringField(""),
  consumption: stringField(""),
  roundTrip: stringField("0"),
};

const ERROR_KEYS: Record<TripValidationError, TranslationKey> = {
  distance: "trip.invalidDistance",
  consumption: "trip.invalidConsumption",
  price: "trip.invalidPrice",
  priceUnavailable: "trip.priceUnavailable",
};

const inputClass =
  "min-h-[44px] w-full rounded-[9px] border border-stone-300 bg-white px-3.5 py-2.5 text-[15px] text-stone-900 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100";
const labelClass =
  "mb-1.5 block text-[13px] font-semibold text-stone-700 dark:text-stone-300";
const hintClass = "mt-1.5 block text-xs text-stone-500 dark:text-stone-400";
const errorClass =
  "mt-1.5 block text-xs font-medium text-red-600 dark:text-red-400";

/**
 * Trip cost calculator (PG-20/NEW-03). Distance is typed manually and
 * mirrored in the URL so a calculation can be shared or restored after a
 * reload; no geocoding or distance API is ever called.
 */
export default function TripPage() {
  const { t, locale } = useTranslation();
  const [url, setUrl] = useUrlState(tripUrlSpec);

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

  const calculation = useMemo(
    () =>
      calculateTrip({
        distanceKm: parseTripNumber(url.distance),
        consumptionKmPerLitre: parseTripNumber(url.consumption),
        pricePerLitre,
        roundTrip: url.roundTrip === "1",
      }),
    [url.distance, url.consumption, url.roundTrip, pricePerLitre]
  );

  const hasAnyInput =
    url.distance !== "" || url.consumption !== "" || url.province !== "";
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

  return (
    <div className="pb-2">
      <TripHeader />

      <form
        className="grid gap-4 sm:grid-cols-2"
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
            onChange={(e) => setUrl({ province: e.target.value, product: "" })}
          >
            <option value="">{t("trip.province")}</option>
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
            <option value="">{t("trip.product")}</option>
            {PRODUCT_ORDER.map((product) => (
              <option key={product} value={product}>
                {product}
              </option>
            ))}
          </select>
          <span className={hintClass}>
            {nationalLoading && !national
              ? t("trip.loading")
              : t("trip.priceHint")}
          </span>
          {fieldError("priceUnavailable") && (
            <span className={errorClass} role="alert">
              {fieldError("priceUnavailable")}
            </span>
          )}
        </div>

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
            onChange={(e) => setUrl({ distance: e.target.value })}
          />
          <span id="trip-distance-hint" className={hintClass}>
            {t("trip.distanceHint")}
          </span>
          {fieldError("distance") && (
            <span id="trip-distance-error" className={errorClass} role="alert">
              {fieldError("distance")}
            </span>
          )}
        </div>

        <div>
          <label htmlFor="trip-consumption" className={labelClass}>
            {t("trip.consumption")}
          </label>
          <input
            id="trip-consumption"
            type="text"
            inputMode="decimal"
            enterKeyHint="done"
            className={inputClass}
            value={url.consumption}
            aria-invalid={fieldError("consumption") ? true : undefined}
            aria-describedby={
              fieldError("consumption")
                ? "trip-consumption-error"
                : "trip-consumption-hint"
            }
            onChange={(e) => setUrl({ consumption: e.target.value })}
          />
          <span id="trip-consumption-hint" className={hintClass}>
            {t("trip.consumptionHint")}
          </span>
          {fieldError("consumption") && (
            <span
              id="trip-consumption-error"
              className={errorClass}
              role="alert"
            >
              {fieldError("consumption")}
            </span>
          )}
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-center gap-3 sm:col-span-2">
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
      </form>

      <div aria-live="polite" className="mt-6">
        {calculation.ok ? (
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <ResultStat
              label={t("trip.totalCost")}
              value={formatRupiah(
                Math.round(calculation.result.totalCostRupiah),
                locale
              )}
              emphasis
            />
            <ResultStat
              label={t("trip.costPer100")}
              value={t("trip.per100Km", {
                amount: formatRupiah(
                  Math.round(calculation.result.costPer100Km),
                  locale
                ),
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
                count: formatLitres(calculation.result.totalDistanceKm, locale),
              })}
            />
          </dl>
        ) : hasAnyInput && summaryError ? (
          <p className="rounded-[9px] border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300">
            {t(ERROR_KEYS[summaryError])}
          </p>
        ) : null}
      </div>

      <NotePanel title={t("trip.noteTitle")}>
        <p>{t("trip.noteBody")}</p>
      </NotePanel>
    </div>
  );
}

function formatLitres(value: number, locale: string): string {
  return new Intl.NumberFormat(locale === "en" ? "en-US" : "id-ID", {
    maximumFractionDigits: 1,
  }).format(value);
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
      className={`rounded-[9px] border px-4 py-3 ${
        emphasis
          ? "border-orange-200 bg-orange-50 dark:border-orange-900/60 dark:bg-orange-950/30"
          : "border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900"
      }`}
    >
      <dt className="text-[11px] font-bold uppercase tracking-wide text-stone-500 dark:text-stone-400">
        {label}
      </dt>
      <dd
        className={`mt-1 text-[17px] font-extrabold ${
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
      crumbs={[
        { label: t("nav.overview"), to: "/" },
        { label: t("trip.title") },
      ]}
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
