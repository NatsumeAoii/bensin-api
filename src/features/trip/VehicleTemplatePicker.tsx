import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Bike, ChevronDown, Search } from "lucide-react";
import { useTranslation, type TranslationKey } from "@/i18n";
import {
  VEHICLE_CATEGORIES,
  filterVehicleTemplates,
  getVehicleTemplateById,
  listVehicleBrands,
  templateLitresPer100Km,
  type VehicleCategory,
  type VehicleSourceBasis,
  type VehicleTemplate,
} from "./vehicle-templates";

const inputClass =
  "min-h-[44px] w-full rounded-[9px] border border-stone-300 bg-white px-2.5 py-1.5 text-[15px] text-stone-900 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100";
const labelClass =
  "mb-1 block text-[13px] font-semibold text-stone-700 dark:text-stone-300";
const hintClass = "mt-1 block text-xs text-stone-500 dark:text-stone-400";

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
  "honda-scoopy-16",
  "honda-pcx-160-157",
  "yamaha-nmax-155-155",
  "yamaha-aerox-155-155",
  "toyota-avanza-1329",
  "honda-brio-1199",
] as const;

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
  /** When true, omit the outer section/heading (parent provides them). */
  embedded?: boolean;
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
  embedded = false,
}: VehicleTemplatePickerProps) {
  const { t, locale } = useTranslation();
  const [category, setCategory] = useState<VehicleCategory | "all">("all");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const selected = getVehicleTemplateById(vehicleId);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  const filtered = useMemo(
    () => filterVehicleTemplates({ query: search, category }),
    [search, category]
  );

  const popularTemplates = useMemo(
    () =>
      (search.trim() === "" && category === "all"
        ? POPULAR_TEMPLATE_IDS
        : []
      ).flatMap((id) => {
        const tpl = getVehicleTemplateById(id);
        return tpl ? [tpl] : [];
      }),
    [search, category]
  );

  const popularIds = useMemo(
    () => new Set(popularTemplates.map((t) => t.id)),
    [popularTemplates]
  );

  const visible = useMemo(() => {
    const rest = filtered.filter((t) => !popularIds.has(t.id));
    return [...popularTemplates, ...rest];
  }, [filtered, popularTemplates, popularIds]);

  const groups = useMemo(() => {
    const byBrand = new Map<string, VehicleTemplate[]>();
    for (const tpl of visible) {
      const arr = byBrand.get(tpl.brand) ?? [];
      arr.push(tpl);
      byBrand.set(tpl.brand, arr);
    }
    return listVehicleBrands()
      .filter((brand) => byBrand.has(brand))
      .map((brand) => ({ brand, items: byBrand.get(brand) ?? [] }));
  }, [visible]);

  const optionLabel = (tpl: VehicleTemplate) =>
    `${tpl.model} (${formatDecimal(tpl.displacementCc, locale)} cc ? ${formatDecimal(tpl.kmPerLitre, locale)} km/l)`;

  const selectTemplate = (id: string) => {
    onSelect(id);
    setOpen(false);
    setActiveIndex(-1);
    setSearch("");
  };

  const openPicker = () => {
    setOpen(true);
    setActiveIndex(-1);
    // focus search on next tick when it renders
    window.setTimeout(() => searchInputRef.current?.focus(), 0);
  };

  const onTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!open) openPicker();
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
    }
  };

  const onListKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      setActiveIndex(-1);
      (containerRef.current?.querySelector("[data-trip-vehicle-trigger]") as HTMLButtonElement | null)?.focus();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, visible.length - 1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
      return;
    }
    if (e.key === "Enter" && activeIndex >= 0 && visible[activeIndex]) {
      e.preventDefault();
      selectTemplate(visible[activeIndex].id);
    }
  };

  const activeOptionId = activeIndex >= 0 && visible[activeIndex] ? `trip-vehicle-opt-${visible[activeIndex].id}` : undefined;

  const content = (
    <>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <div>
          <label htmlFor="trip-vehicle-category" className={labelClass}>
            {t("trip.vehicleCategoryLabel")}
          </label>
          <select
            id="trip-vehicle-category"
            className={inputClass}
            value={category}
            onChange={(e) => {
              setCategory(e.target.value as VehicleCategory | "all");
              setActiveIndex(-1);
            }}
          >
            <option value="all">{t("trip.vehicleCategoryAll")}</option>
            {VEHICLE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {t(CATEGORY_KEYS[cat])}
              </option>
            ))}
          </select>
        </div>

        <div ref={containerRef} className="relative">
          <span id={`${listboxId}-label`} className={labelClass}>
            {t("trip.vehicleLabel")}
          </span>
          <button
            type="button"
            data-trip-vehicle-trigger="true"
            className={`${inputClass} flex items-center justify-between gap-1.5 text-left`}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-labelledby={`${listboxId}-label`}
            aria-describedby="trip-vehicle-detail"
            onClick={() => (open ? setOpen(false) : openPicker())}
            onKeyDown={onTriggerKeyDown}
          >
            <span className="min-w-0 truncate">
              {selected
                ? `${selected.brand} ${optionLabel(selected)}`
                : t("trip.vehicleCustom")}
            </span>
            <ChevronDown
              size={16}
              aria-hidden="true"
              className={`shrink-0 text-stone-500 transition-transform dark:text-stone-400 ${open ? "rotate-180" : ""}`}
            />
          </button>

          {open && (
            <div className="absolute z-30 mt-2 w-full rounded-[10px] border border-stone-200 bg-white shadow-lg dark:border-stone-700 dark:bg-stone-900">
              <div className="border-b border-stone-200 p-2 dark:border-stone-700">
                <label htmlFor="trip-vehicle-search" className="sr-only">
                  {t("trip.vehicleSearchLabel")}
                </label>
                <div className="relative">
                  <Search
                    size={15}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                  />
                  <input
                    ref={searchInputRef}
                    id="trip-vehicle-search"
                    type="text"
                    className={`${inputClass} pl-9`}
                    value={search}
                    placeholder={t("trip.vehicleSearchPlaceholder")}
                    autoComplete="off"
                    enterKeyHint="search"
                    role="combobox"
                    aria-expanded={open}
                    aria-controls={listboxId}
                    aria-activedescendant={activeOptionId}
                    aria-autocomplete="list"
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setActiveIndex(-1);
                    }}
                    onKeyDown={onListKeyDown}
                  />
                </div>
              </div>

              <ul
                id={listboxId}
                role="listbox"
                aria-labelledby={`${listboxId}-label`}
                className="max-h-72 overflow-auto py-1.5"
              >
                <li role="none">
                  <button
                    type="button"
                    role="option"
                    aria-selected={vehicleId === ""}
                    className={`flex min-h-[44px] w-full items-center px-3 py-2.5 text-left text-[14px] ${
                      vehicleId === ""
                        ? "bg-orange-50 font-semibold text-orange-800 dark:bg-orange-950/30 dark:text-orange-200"
                        : "text-stone-700 hover:bg-stone-50 dark:text-stone-200 dark:hover:bg-stone-800"
                    }`}
                    onClick={() => selectTemplate("")}
                  >
                    {t("trip.vehicleCustom")}
                  </button>
                </li>

                {visible.length === 0 ? (
                  <li className="px-3 py-3 text-sm text-stone-500 dark:text-stone-400">
                    {t("trip.vehicleNoResults")}
                  </li>
                ) : (
                  groups.map((group) => (
                    <li key={group.brand} role="none">
                      <div className="px-3 pb-1 pt-2.5 text-[11px] font-bold uppercase tracking-[0.06em] text-stone-500 dark:text-stone-400">
                        {group.brand}
                      </div>
                      <ul role="group" aria-label={group.brand}>
                        {group.items.map((tpl) => {
                          const flatIndex = visible.findIndex((v) => v.id === tpl.id);
                          const isActive = flatIndex === activeIndex;
                          const isSelected = tpl.id === vehicleId;
                          return (
                            <li key={tpl.id} role="none">
                              <button
                                id={`trip-vehicle-opt-${tpl.id}`}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                className={`flex min-h-[44px] w-full items-center px-3 py-2.5 text-left text-[14px] ${
                                  isSelected
                                    ? "bg-orange-50 font-semibold text-orange-800 dark:bg-orange-950/30 dark:text-orange-200"
                                    : isActive
                                      ? "bg-stone-100 text-stone-900 dark:bg-stone-800 dark:text-white"
                                      : "text-stone-700 hover:bg-stone-50 dark:text-stone-200 dark:hover:bg-stone-800"
                                }`}
                                onMouseEnter={() => setActiveIndex(flatIndex)}
                                onClick={() => selectTemplate(tpl.id)}
                              >
                                <span className="min-w-0 truncate">{optionLabel(tpl)}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </li>
                  ))
                )}
              </ul>
            </div>
          )}
        </div>
      </div>

      <p id="trip-vehicle-detail" aria-live="polite">
        {selected ? (
          <span className="mt-2 block rounded-[9px] border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200">
            <span className="font-semibold text-stone-900 dark:text-white">
              {selected.label}
            </span>{" "}
            ? {t("trip.vehicleCc", { cc: formatDecimal(selected.displacementCc, locale) })} ? {t(CATEGORY_KEYS[selected.category])}
            <span className="mt-0.5 block">
              {t("trip.vehicleBand", {
                low: formatDecimal(selected.kmPerLitreLow, locale),
                high: formatDecimal(selected.kmPerLitreHigh, locale),
                litres: formatDecimal(
                  Math.round(templateLitresPer100Km(selected) * 10) / 10,
                  locale
                ),
              })}
              {selected.tankLitres !== null &&
                ` ? ${t("trip.vehicleTank", { tank: formatDecimal(selected.tankLitres, locale) })}`}
            </span>
            <span className={`${hintClass} mt-0.5 block`}>
              {t(SOURCE_KEYS[selected.source])}
            </span>
          </span>
        ) : (
          <span className={`${hintClass} mt-1.5 block`}>
            {t("trip.vehicleNote")}
          </span>
        )}
      </p>
    </>
  );

  if (embedded) {
    return content;
  }

  return (
    <section aria-labelledby="trip-vehicle-heading" className="mt-4">
      <h2
        id="trip-vehicle-heading"
        className="flex items-center gap-1.5 text-[15px] font-bold text-stone-900 dark:text-white"
      >
        <Bike
          size={18}
          className="text-orange-600 dark:text-orange-400"
          aria-hidden="true"
        />
        {t("trip.vehicleTitle")}
      </h2>
      <div className="mt-2">{content}</div>
    </section>
  );
}
