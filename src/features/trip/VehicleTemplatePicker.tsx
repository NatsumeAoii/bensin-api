import { useMemo, useState } from "react";
import { Bike } from "lucide-react";
import { useTranslation, type TranslationKey } from "@/i18n";
import {
  VEHICLE_CATEGORIES,
  VEHICLE_POPULARITY,
  filterVehicleTemplates,
  getVehicleTemplateById,
  listVehicleBrands,
  templateLitresPer100Km,
  templatesByBrand,
  type VehicleCategory,
  type VehiclePopularity,
  type VehicleSourceBasis,
} from "./vehicle-templates";

const inputClass =
  "min-h-[44px] w-full rounded-[9px] border border-stone-300 bg-white px-3.5 py-2.5 text-[15px] text-stone-900 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100";
const labelClass =
  "mb-1.5 block text-[13px] font-semibold text-stone-700 dark:text-stone-300";
const hintClass = "mt-1.5 block text-xs text-stone-500 dark:text-stone-400";

const CATEGORY_KEYS: Record<VehicleCategory, TranslationKey> = {
  matic: "trip.vehicleCategoryMatic",
  bebek: "trip.vehicleCategoryBebek",
  sport: "trip.vehicleCategorySport",
  naked: "trip.vehicleCategoryNaked",
  trail: "trip.vehicleCategoryTrail",
  adventure: "trip.vehicleCategoryAdventure",
  cruiser: "trip.vehicleCategoryCruiser",
  retro: "trip.vehicleCategoryRetro",
  car: "trip.vehicleCategoryCar",
};

/** Fleet staples surfaced first when no filter/search narrows the list. */
const POPULAR_TEMPLATE_IDS = [
  "honda-beat-110",
  "honda-vario-160-157",
  "honda-scoopy-110",
  "honda-pcx-160-157",
  "yamaha-nmax-155-155",
  "yamaha-aerox-155-155",
  "toyota-avanza-1329",
  "honda-brio-1199",
] as const;

const POPULARITY_KEYS: Record<VehiclePopularity, TranslationKey> = {
  common: "trip.vehiclePopularityCommon",
  uncommon: "trip.vehiclePopularityUncommon",
  rare: "trip.vehiclePopularityRare",
};

const SOURCE_KEYS: Record<VehicleSourceBasis, TranslationKey> = {
  manufacturer: "trip.vehicleSourceManufacturer",
  "press-test": "trip.vehicleSourcePressTest",
  "owner-reports": "trip.vehicleSourceOwnerReports",
  mixed: "trip.vehicleSourceMixed",
};

function formatDecimal(value: number, locale: string): string {
  return new Intl.NumberFormat(locale === "en" ? "en-US" : "id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(value);
}

interface VehicleTemplatePickerProps {
  vehicleId: string;
  onSelect: (templateId: string) => void;
}

/**
 * A–Z motorcycle template picker: brand-grouped select with a text
 * filter, plus a detail line (cc, typical consumption band in km/l and
 * l/100 km, category, how common it is, tank size, source basis).
 * Selecting a template is handled by the parent, which copies its
 * consumption (and tank, when known) into the calculator inputs.
 */
export function VehicleTemplatePicker({
  vehicleId,
  onSelect,
}: VehicleTemplatePickerProps) {
  const { t, locale } = useTranslation();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<VehicleCategory | "all">("all");
  const [popularity, setPopularity] = useState<VehiclePopularity | "all">(
    "all"
  );

  const selected = getVehicleTemplateById(vehicleId);

  const showPopular =
    search.trim() === "" && category === "all" && popularity === "all";

  const popularTemplates = useMemo(
    () =>
      (showPopular ? POPULAR_TEMPLATE_IDS : []).flatMap((id) => {
        const tpl = getVehicleTemplateById(id);
        return tpl ? [tpl] : [];
      }),
    [showPopular]
  );

  const brands = useMemo(() => {
    const hits = filterVehicleTemplates({
      query: search,
      category,
      popularity,
    });
    const hitIds = new Set(hits.map((h) => h.id));
    // Never hide the currently selected template behind the filter.
    const current = getVehicleTemplateById(vehicleId);
    if (current && !hitIds.has(current.id)) hitIds.add(current.id);
    const popularIds = new Set(popularTemplates.map((tpl) => tpl.id));
    return listVehicleBrands()
      .map((brand) => ({
        brand,
        items: templatesByBrand(brand).filter(
          (tpl) => hitIds.has(tpl.id) && !popularIds.has(tpl.id)
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [search, vehicleId, category, popularity, popularTemplates]);

  const optionLabel = (tpl: (typeof popularTemplates)[number]) =>
    `${tpl.model} (${formatDecimal(tpl.displacementCc, locale)} cc · ${formatDecimal(tpl.kmPerLitre, locale)} km/l)`;

  return (
    <section aria-labelledby="trip-vehicle-heading" className="mt-6">
      <h2
        id="trip-vehicle-heading"
        className="flex items-center gap-2 text-[15px] font-bold text-stone-900 dark:text-white"
      >
        <Bike
          size={18}
          className="text-orange-600 dark:text-orange-400"
          aria-hidden="true"
        />
        {t("trip.vehicleTitle")}
      </h2>

      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="trip-vehicle-search" className={labelClass}>
            {t("trip.vehicleSearchLabel")}
          </label>
          <input
            id="trip-vehicle-search"
            type="text"
            className={inputClass}
            value={search}
            placeholder={t("trip.vehicleSearchPlaceholder")}
            autoComplete="off"
            enterKeyHint="search"
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div>
          <label htmlFor="trip-vehicle" className={labelClass}>
            {t("trip.vehicleLabel")}
          </label>
          <select
            id="trip-vehicle"
            className={inputClass}
            value={vehicleId}
            aria-describedby="trip-vehicle-detail"
            onChange={(e) => onSelect(e.target.value)}
          >
            <option value="">{t("trip.vehicleCustom")}</option>
            {popularTemplates.length > 0 && (
              <optgroup label={t("trip.vehiclePopular")}>
                {popularTemplates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.brand} {optionLabel(tpl)}
                  </option>
                ))}
              </optgroup>
            )}
            {brands.map((group) => (
              <optgroup key={group.brand} label={group.brand}>
                {group.items.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {optionLabel(tpl)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="trip-vehicle-category" className={labelClass}>
            {t("trip.vehicleCategoryLabel")}
          </label>
          <select
            id="trip-vehicle-category"
            className={inputClass}
            value={category}
            onChange={(e) =>
              setCategory(e.target.value as VehicleCategory | "all")
            }
          >
            <option value="all">{t("trip.vehicleCategoryAll")}</option>
            {VEHICLE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {t(CATEGORY_KEYS[cat])}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="trip-vehicle-popularity" className={labelClass}>
            {t("trip.vehiclePopularityLabel")}
          </label>
          <select
            id="trip-vehicle-popularity"
            className={inputClass}
            value={popularity}
            onChange={(e) =>
              setPopularity(e.target.value as VehiclePopularity | "all")
            }
          >
            <option value="all">{t("trip.vehiclePopularityAll")}</option>
            {VEHICLE_POPULARITY.map((pop) => (
              <option key={pop} value={pop}>
                {t(POPULARITY_KEYS[pop])}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p id="trip-vehicle-detail" aria-live="polite">
        {selected ? (
          <span className="mt-2 block rounded-[9px] border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200">
            <span className="font-semibold text-stone-900 dark:text-white">
              {selected.label}
            </span>{" "}
            ·{" "}
            {t("trip.vehicleCc", {
              cc: formatDecimal(selected.displacementCc, locale),
            })}{" "}
            · {t(CATEGORY_KEYS[selected.category])} ·{" "}
            {t(POPULARITY_KEYS[selected.popularity])}
            <span className="block mt-1">
              {t("trip.vehicleBand", {
                low: formatDecimal(selected.kmPerLitreLow, locale),
                high: formatDecimal(selected.kmPerLitreHigh, locale),
                litres: formatDecimal(
                  Math.round(templateLitresPer100Km(selected) * 10) / 10,
                  locale
                ),
              })}
              {selected.tankLitres !== null &&
                ` · ${t("trip.vehicleTank", { tank: formatDecimal(selected.tankLitres, locale) })}`}
            </span>
            <span className={`${hintClass} mt-1`}>
              {t(SOURCE_KEYS[selected.source])}
            </span>
          </span>
        ) : (
          <span className={`${hintClass} mt-2 block`}>
            {t("trip.vehicleNote")}
          </span>
        )}
      </p>
    </section>
  );
}
