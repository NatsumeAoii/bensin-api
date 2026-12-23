import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowRightLeft,
  MapPin,
  Route as RouteIcon,
  Search,
} from "lucide-react";
import { useTranslation } from "@/i18n";
import { cityLabel, searchCities } from "./indonesia-cities";
import {
  applyRoutedDistance,
  estimateRoute,
  splitDuration,
  type GeoPoint,
  type RouteEstimate,
} from "./route-estimate";
import type { EndpointState } from "./trip-points";
import {
  fetchDrivingRoute,
  searchAddresses,
  type AddressSuggestion,
} from "./address-search";

const inputClass =
  "min-h-[44px] w-full rounded-[9px] border border-stone-300 bg-white px-2.5 py-1.5 text-[15px] text-stone-900 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100";
const labelClass =
  "mb-1 block text-[13px] font-semibold text-stone-700 dark:text-stone-300";
const hintClass = "mt-1 block text-xs text-stone-500 dark:text-stone-400";

type Side = "from" | "to";

interface RoutePlannerProps {
  from: EndpointState;
  to: EndpointState;
  fromPoint: GeoPoint | null;
  toPoint: GeoPoint | null;
  provinceNameForSlug: (slug: string) => string;
  onEndpointChange: (side: Side, patch: Partial<EndpointState>) => void;
  onSwap: () => void;
  /** Rounded typical road km to write into the distance field. */
  onApplyDistance: (km: number) => void;
  distanceApplied: boolean;
  /** When true, omit the outer section/heading (parent provides them). */
  embedded?: boolean;
}

function formatNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale === "en" ? "en-US" : "id-ID", {
    maximumFractionDigits: 0,
  }).format(value);
}

function formatOneDecimal(value: number, locale: string): string {
  return new Intl.NumberFormat(locale === "en" ? "en-US" : "id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(value);
}

export function RoutePlanner({
  from,
  to,
  fromPoint,
  toPoint,
  provinceNameForSlug,
  onEndpointChange,
  onSwap,
  onApplyDistance,
  distanceApplied,
  embedded = false,
}: RoutePlannerProps) {
  const { t, locale } = useTranslation();
  const fromListId = useId();
  const toListId = useId();
  const [routing, setRouting] = useState(false);
  const [searchingSide, setSearchingSide] = useState<Side | null>(null);
  const [noResultsSide, setNoResultsSide] = useState<Side | null>(null);
  const [suggestions, setSuggestions] = useState<{
    side: Side;
    query: string;
    items: AddressSuggestion[];
  } | null>(null);
  const [routed, setRouted] = useState<{
    key: string;
    estimate: RouteEstimate;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);

  const offlineEstimate = useMemo(
    () => (fromPoint && toPoint ? estimateRoute(fromPoint, toPoint) : null),
    [fromPoint, toPoint]
  );

  const pointKey =
    fromPoint && toPoint
      ? `${fromPoint.lat},${fromPoint.lng}|${toPoint.lat},${toPoint.lng}`
      : "";

  // Upgrade the offline band with a real road route when both ends are
  // resolved and online routing answers; any failure keeps the estimate.
  useEffect(() => {
    if (!fromPoint || !toPoint || !offlineEstimate) return;
    if (offlineEstimate.samePoint) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    let cancelled = false;
    // Debounce: typing resolves a city mid-word, so wait until the points
    // settle before spending an OSRM request on them.
    const timer = setTimeout(() => {
      setRouting(true);
      void fetchDrivingRoute(fromPoint, toPoint, {
        signal: controller.signal,
      })
        .then((result) => {
          if (cancelled || !result) return;
          setRouted({
            key: pointKey,
            estimate: applyRoutedDistance(
              offlineEstimate,
              result.distanceKm,
              result.durationSeconds > 0 ? result.durationSeconds : undefined
            ),
          });
        })
        .finally(() => {
          if (!cancelled) setRouting(false);
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
    // offlineEstimate identity changes with the points; keyed by pointKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointKey]);

  const estimate =
    routed && routed.key === pointKey ? routed.estimate : offlineEstimate;

  const durationText = (hours: number) => {
    const { hours: h, minutes: m } = splitDuration(hours);
    if (h > 0 && m > 0) return t("trip.hoursMinutes", { hours: h, minutes: m });
    if (h > 0) return t("trip.hoursOnly", { hours: h });
    return t("trip.minutesOnly", { minutes: m });
  };

  const runAddressSearch = async (side: Side) => {
    const query = (side === "from" ? from : to).text;
    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;
    setSearchingSide(side);
    setNoResultsSide(null);
    setSuggestions(null);
    const items = await searchAddresses(query, {
      limit: 5,
      signal: controller.signal,
    });
    if (controller.signal.aborted) return;
    if (searchAbortRef.current === controller) {
      setSearchingSide(null);
    }
    if (items.length === 0) {
      setNoResultsSide(side);
      return;
    }
    setSuggestions({ side, query, items });
  };

  const pickSuggestion = (side: Side, item: AddressSuggestion) => {
    onEndpointChange(side, {
      text: item.shortLabel,
      // 5 decimals ≈ 1 m — keeps shared URLs short without losing meaning.
      lat: String(Math.round(item.lat * 1e5) / 1e5),
      lng: String(Math.round(item.lng * 1e5) / 1e5),
      label: item.shortLabel,
    });
    setSuggestions(null);
    setNoResultsSide(null);
    // The suggestion button unmounts now; return focus to the input.
    document.getElementById(`trip-${side}`)?.focus();
  };

  const renderSide = (side: Side) => {
    const endpoint = side === "from" ? from : to;
    const point = side === "from" ? fromPoint : toPoint;
    const labelKey = side === "from" ? "trip.fromLabel" : "trip.toLabel";
    const hintKey = side === "from" ? "trip.fromHint" : "trip.toHint";
    const showSearchButton = point === null && endpoint.text.trim().length >= 3;
    const listId = side === "from" ? fromListId : toListId;
    const hintId = `trip-${side}-hint`;
    // Ranked top hits only — rendering every bundled city into the DOM on
    // each keystroke was hundreds of unused <option> elements.
    const cityOptions =
      endpoint.text.trim().length > 0 ? searchCities(endpoint.text, 8) : [];
    return (
      <div>
        <label htmlFor={`trip-${side}`} className={labelClass}>
          {t(labelKey)}
        </label>
        <div className="flex gap-1.5">
          <input
            id={`trip-${side}`}
            type="text"
            className={inputClass}
            value={endpoint.text}
            list={listId}
            autoComplete="off"
            enterKeyHint="search"
            aria-describedby={hintId}
            onChange={(e) => {
              // Any edit invalidates the previous search outcome.
              searchAbortRef.current?.abort();
              setSearchingSide(null);
              setSuggestions(null);
              setNoResultsSide(null);
              onEndpointChange(side, {
                text: e.target.value,
                lat: "",
                lng: "",
                label: "",
              });
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setSuggestions(null);
                setNoResultsSide(null);
              }
            }}
          />
          <datalist id={listId}>
            {cityOptions.map((city) => (
              <option
                key={city.id}
                value={cityLabel(city, provinceNameForSlug(city.provinceSlug))}
              />
            ))}
          </datalist>
          {showSearchButton && (
            <button
              type="button"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-[9px] border border-stone-300 bg-white px-2 text-[13px] font-semibold text-stone-700 transition-colors hover:border-orange-400 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
              onClick={() => void runAddressSearch(side)}
              disabled={searchingSide === side}
            >
              <Search size={16} aria-hidden="true" />
              {searchingSide === side
                ? t("trip.addressSearching")
                : t("trip.addressSearch")}
            </button>
          )}
        </div>
        <span id={hintId} className={hintClass}>
          {t(hintKey)}
        </span>
        {point && (
          <span className="mt-0.5 block text-xs font-medium text-stone-600 dark:text-stone-300">
            <MapPin
              size={12}
              className="mr-0.5 inline-block align-[-2px] text-orange-600 dark:text-orange-400"
              aria-hidden="true"
            />
            {point.label}
          </span>
        )}
        {noResultsSide === side && (
          <span
            className="mt-0.5 block text-xs font-medium text-red-600 dark:text-red-400"
            role="alert"
          >
            {t("trip.addressNoResults")}
          </span>
        )}
        {suggestions && suggestions.side === side && (
          <div className="mt-1.5">
            <span className={hintClass}>
              {t("trip.addressResultsLabel", { label: suggestions.query })}
            </span>
            <ul className="mt-0.5 overflow-hidden rounded-[9px] border border-stone-200 dark:border-stone-700">
              {suggestions.items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="flex min-h-[44px] w-full items-center gap-1.5 bg-white px-2 py-1.5 text-left text-[13px] text-stone-800 transition-colors hover:bg-orange-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-orange-600 dark:bg-stone-900 dark:text-stone-100 dark:hover:bg-stone-800"
                    onClick={() => pickSuggestion(side, item)}
                  >
                    <MapPin
                      size={14}
                      className="shrink-0 text-orange-600"
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  };

  const content = (
    <>
      <div className="grid items-start gap-2 sm:grid-cols-[1fr_auto_1fr]">
        {renderSide("from")}
        <button
          type="button"
          className="inline-flex min-h-[44px] items-center justify-center gap-1 self-start rounded-[9px] border border-stone-300 bg-white px-2 text-[13px] font-semibold text-stone-700 transition-colors hover:border-orange-400 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 sm:mt-5 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
          onClick={onSwap}
          aria-label={t("trip.swap")}
          title={t("trip.swap")}
        >
          <ArrowRightLeft size={16} aria-hidden="true" />
          <span className="sm:hidden">{t("trip.swap")}</span>
        </button>
        {renderSide("to")}
      </div>

      <p className={`${hintClass} mt-1.5`}>{t("trip.addressOnlineNote")}</p>

      {estimate && fromPoint && toPoint && (
        <div
          aria-live="polite"
          className="mt-2 rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-2 text-sm text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
        >
          <p className="font-semibold text-stone-900 dark:text-white">
            {fromPoint.label} → {toPoint.label}
          </p>
          <p className="mt-0.5">
            {t("trip.routeStraight", {
              count: formatNumber(estimate.straightLineKm, locale),
            })}
            {" · "}
            {t("trip.routeRoadEstimate", {
              low: formatNumber(estimate.roadKmLow, locale),
              typical: formatNumber(estimate.roadKmTypical, locale),
              high: formatNumber(estimate.roadKmHigh, locale),
            })}
            {" · "}
            {t("trip.routeDuration", {
              duration: durationText(estimate.durationHoursTypical),
            })}
          </p>
          <p className={hintClass}>
            {estimate.source === "routed"
              ? t("trip.routeSourceRouted")
              : t("trip.routeSourceOffline")}
            {routing && estimate.source !== "routed" && (
              <> · {t("trip.routeRouting")}</>
            )}
          </p>
          {estimate.samePoint && (
            <p className="mt-0.5">{t("trip.routeSamePoint")}</p>
          )}
          {estimate.involvesSeaLikely && !estimate.samePoint && (
            <p className="mt-0.5 font-medium text-amber-700 dark:text-amber-300">
              {t("trip.routeSeaWarning")}
            </p>
          )}
          {!estimate.samePoint && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                className="inline-flex min-h-[44px] items-center rounded-[9px] bg-orange-700 px-2.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
                onClick={() => onApplyDistance(estimate.roadKmTypical)}
              >
                {t("trip.routeUseDistance", {
                  count: formatOneDecimal(estimate.roadKmTypical, locale),
                })}
              </button>
              {distanceApplied && (
                <span className="text-xs text-stone-500 dark:text-stone-400">
                  {t("trip.routeDistanceApplied")}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );

  if (embedded) {
    return content;
  }

  return (
    <section aria-labelledby="trip-route-heading" className="mt-4">
      <h2
        id="trip-route-heading"
        className="flex items-center gap-1.5 text-[15px] font-bold text-stone-900 dark:text-white"
      >
        <RouteIcon
          size={18}
          className="text-orange-600 dark:text-orange-400"
          aria-hidden="true"
        />
        {t("trip.routeTitle")}
      </h2>
      <div className="mt-2">{content}</div>
    </section>
  );
}
