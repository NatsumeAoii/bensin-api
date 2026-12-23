import { useId, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import type { LocationRecord } from "@/types/locations/location";
import {
  DEFAULT_LOCATION_LIST_STATE,
  LOCATION_PAGE_SIZE_OPTIONS,
  dedupeByShareKey,
  filterLocationRecords,
  formatLocationCount,
  sortLocationRecords,
  type AddressFilter,
  type LocationListState,
  type LocationSort,
} from "@/features/locations/location";
import { useDebouncedCallback } from "@/hooks/use-debounce";
import { LocationAddressCell } from "@/features/locations/components/LocationAddressCell";
import { LocationBadges } from "@/features/locations/components/LocationBadges";
import { EmptyState } from "@/components/ui/EmptyState";
import { useTranslation } from "@/i18n";

/**
 * Controlled (URL-backed, see LocationRecordsPage) or uncontrolled list.
 * The query input updates immediately; the committed query (which drives
 * filtering and the URL) follows after a 250 ms debounce.
 */

interface LocationRecordListProps {
  records: LocationRecord[];
  onOpen: (record: LocationRecord) => void;
  emptyMessage?: string;
  state?: LocationListState;
  onStateChange?: (updates: Partial<LocationListState>) => void;
}

export function LocationRecordList({
  records,
  onOpen,
  emptyMessage,
  state,
  onStateChange,
}: LocationRecordListProps) {
  const { t, locale } = useTranslation();
  const searchId = useId();
  const jumpId = useId();
  const jumpErrorId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [internal, setInternal] = useState<LocationListState>(
    DEFAULT_LOCATION_LIST_STATE
  );
  const current = state ?? internal;
  const update = (updates: Partial<LocationListState>) => {
    if (onStateChange) {
      onStateChange(updates);
    } else {
      setInternal((prev) => ({ ...prev, ...updates }));
    }
  };

  const [queryInput, setQueryInput] = useState(current.query);
  const [jumpValue, setJumpValue] = useState("");
  const [jumpError, setJumpError] = useState(false);
  const [commitQuery, cancelCommitQuery] = useDebouncedCallback(
    (value: string) => update({ query: value, page: 1 }),
    250
  );

  // External changes (Back/Forward) adjust the input during render.
  const [prevQuery, setPrevQuery] = useState(current.query);
  if (current.query !== prevQuery) {
    setPrevQuery(current.query);
    if (current.query !== queryInput) setQueryInput(current.query);
  }

  function handleQueryChange(value: string) {
    setQueryInput(value);
    commitQuery(value);
  }

  const { addressFilter, sort, pageSize } = current;
  const filtered = useMemo(
    () =>
      sortLocationRecords(
        filterLocationRecords(dedupeByShareKey(records), current.query, addressFilter),
        sort
      ),
    [records, current.query, addressFilter, sort]
  );

  const hasFilters = current.query.trim().length > 0 || addressFilter !== "all";

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(Math.max(1, current.page), totalPages);
  const start = (safePage - 1) * pageSize;
  const visible = filtered.slice(start, start + pageSize);

  function clearFilters() {
    cancelCommitQuery();
    setQueryInput("");
    update({ query: "", addressFilter: "all", page: 1 });
  }

  function goToPage(next: number) {
    const clamped = Math.min(totalPages, Math.max(1, Math.floor(next) || 1));
    update({ page: clamped });
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    // Focus + scroll reset: land keyboard users at the top of the list.
    requestAnimationFrame(() => {
      listRef.current?.focus({ preventScroll: true });
      listRef.current?.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start",
      });
    });
  }

  function handleJump(event: React.FormEvent) {
    event.preventDefault();
    const target = Number.parseInt(jumpValue.trim(), 10);
    if (!Number.isFinite(target) || target < 1 || target > totalPages) {
      setJumpError(true);
      return;
    }
    setJumpError(false);
    goToPage(target);
    setJumpValue("");
  }

  const end = Math.min(start + pageSize, filtered.length);
  const pageStatus = `${t("location.showing", {
    from: filtered.length ? start + 1 : 0,
    to: end,
    total: filtered.length,
  })}. ${t("location.page", { page: safePage, total: totalPages })}`;

  return (
    <div ref={listRef} tabIndex={-1} className="scroll-mt-16 outline-none">
      <p className="sr-only" role="status" aria-live="polite">
        {pageStatus}
      </p>
      <div className="mb-2.5 grid gap-[7.5px] rounded-xl border border-stone-200 bg-stone-50 p-2 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto] sm:items-end">
        <div>
          <label
            htmlFor={searchId}
            className="mb-1 block text-[10.5px] font-bold uppercase tracking-[0.07em] text-stone-500 dark:text-stone-400"
          >
            {t("location.searchRecords")}
          </label>
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-0.5/2 -translate-y-1/2 text-stone-500 dark:text-stone-500"
              aria-hidden="true"
            />
            <input
              id={searchId}
              type="search"
              value={queryInput}
              onChange={(event) => handleQueryChange(event.target.value)}
              placeholder={t("location.searchRecordsPlaceholder")}
              maxLength={100}
              className="min-h-[44px] w-full rounded-lg border border-stone-200 bg-white py-1.5 pl-6 pr-7 text-base text-stone-900 placeholder-stone-400 transition-colors focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 sm:text-sm dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder-stone-500"
            />
            {queryInput && (
              <button
                type="button"
                onClick={() => {
                  cancelCommitQuery();
                  setQueryInput("");
                  update({ query: "", page: 1 });
                }}
                aria-label={t("location.clearSearch")}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-stone-500 transition-colors hover:text-stone-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-orange-600 dark:hover:text-stone-200"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <label className="block">
          <span className="mb-1 block text-[10.5px] font-bold uppercase tracking-[0.07em] text-stone-500 dark:text-stone-400">
            {t("location.filterAddress")}
          </span>
          <select
            value={addressFilter}
            onChange={(event) =>
              update({
                addressFilter: event.target.value as AddressFilter,
                page: 1,
              })
            }
            className="min-h-[44px] w-full rounded-lg border border-stone-200 bg-white px-2 text-base font-medium text-stone-700 sm:text-sm focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200 sm:w-auto"
          >
            <option value="all">{t("location.addressAll")}</option>
            <option value="with">{t("location.addressWith")}</option>
            <option value="without">{t("location.addressWithout")}</option>
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-[10.5px] font-bold uppercase tracking-[0.07em] text-stone-500 dark:text-stone-400">
            {t("location.sort")}
          </span>
          <select
            value={sort}
            onChange={(event) =>
              update({ sort: event.target.value as LocationSort, page: 1 })
            }
            className="min-h-[44px] w-full rounded-lg border border-stone-200 bg-white px-2 text-base font-medium text-stone-700 sm:text-sm focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200 sm:w-auto"
          >
            <option value="name">{t("location.sortName")}</option>
            <option value="city">{t("location.sortCity")}</option>
            <option value="address">{t("location.sortAddress")}</option>
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-[10.5px] font-bold uppercase tracking-[0.07em] text-stone-500 dark:text-stone-400">
            {t("location.pageSize")}
          </span>
          <select
            value={pageSize}
            onChange={(event) =>
              update({ pageSize: Number(event.target.value), page: 1 })
            }
            className="min-h-[44px] w-full rounded-lg border border-stone-200 bg-white px-2 text-base font-medium text-stone-700 sm:text-sm focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200 sm:w-auto"
          >
            {LOCATION_PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {formatLocationCount(size, locale)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mb-2 flex flex-wrap items-center justify-between gap-0.5 text-[12.5px] text-stone-500 dark:text-stone-400">
        <span>
          {t("location.showing", {
            from: formatLocationCount(
              filtered.length === 0 ? 0 : start + 1,
              locale
            ),
            to: formatLocationCount(end, locale),
            total: formatLocationCount(filtered.length, locale),
          })}
        </span>
        {filtered.length > pageSize && (
          <span>
            {t("location.page", { page: safePage, total: totalPages })}
          </span>
        )}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          message={emptyMessage ?? t("location.noResults")}
          action={
            hasFilters
              ? {
                  label: t("location.clearFilters"),
                  onClick: clearFilters,
                }
              : undefined
          }
        />
      ) : (
        <ul className="grid list-none gap-0.5">
          {visible.map((record) => {
            const place = [record.city, record.province]
              .filter(Boolean)
              .join(" · ");
            const badges = record.badges.filter(
              (badge) => badge.label !== record.kind
            );
            const showId =
              record.id.length <= 12 && !record.title.includes(record.id);
            const showKind = record.family !== "spbu";
            return (
              <li
                key={record.shareKey}
                className="rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-2 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-colors hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900 dark:shadow-none dark:hover:border-stone-700"
              >
                <div className="flex items-start gap-[7.5px]">
                  {showId && (
                    <span className="mt-0.5 shrink-0 rounded-md border border-stone-200 bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold leading-5 text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                      {record.id}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-0.5 gap-y-[3px]">
                      <h2 className="text-sm font-semibold leading-6 text-stone-900 dark:text-stone-100">
                        {record.title}
                      </h2>
                      {showKind && (
                        <span className="rounded-[5px] bg-stone-100 px-1 py-0.5 text-[10.5px] font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                          {record.kind}
                        </span>
                      )}
                      {place && (
                        <span className="text-[12.5px] text-stone-500 dark:text-stone-400">
                          {place}
                        </span>
                      )}
                    </div>

                    <div className="mt-0.5">
                      <LocationAddressCell record={record} onOpen={onOpen} />
                    </div>

                    {badges.length > 0 && (
                      <LocationBadges badges={badges} className="mt-1.5" />
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {filtered.length > pageSize && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-[7.5px]">
          <button
            type="button"
            onClick={() => goToPage(safePage - 1)}
            disabled={safePage <= 1}
            className="inline-flex min-h-[44px] items-center gap-[3px] rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-700 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-colors hover:border-orange-400 hover:text-orange-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-orange-700 dark:hover:text-orange-400"
          >
            <ChevronLeft size={15} aria-hidden="true" />
            {t("location.prev")}
          </button>
          <div className="flex flex-wrap items-center gap-0.5">
            <span className="text-xs font-semibold tabular-nums text-stone-500 dark:text-stone-400">
              {safePage} / {totalPages}
            </span>
            <form
              onSubmit={handleJump}
              className="flex flex-wrap items-center gap-[3px]"
            >
              <label htmlFor={jumpId} className="sr-only">
                {t("location.goToPage")}
              </label>
              <input
                id={jumpId}
                type="number"
                inputMode="numeric"
                min={1}
                max={totalPages}
                value={jumpValue}
                onChange={(event) => {
                  setJumpValue(event.target.value);
                  setJumpError(false);
                }}
                placeholder={t("location.goToPage")}
                aria-invalid={jumpError || undefined}
                aria-describedby={jumpError ? jumpErrorId : undefined}
                className="min-h-[44px] w-20 rounded-[9px] border border-stone-200 bg-stone-50 px-1.5 py-1.5 text-center text-base font-semibold tabular-nums text-stone-700 shadow-[0_1px_2px_rgba(28,25,23,0.06)] focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 sm:text-xs dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200"
              />
              <button
                type="submit"
                disabled={!jumpValue.trim()}
                className="inline-flex min-h-[44px] items-center rounded-[9px] border border-stone-200 bg-stone-50 px-2 py-1.5 text-xs font-semibold text-stone-700 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-colors hover:border-orange-400 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-orange-700 dark:hover:text-orange-400"
              >
                {t("location.jump")}
              </button>
              {jumpError && (
                <p
                  id={jumpErrorId}
                  role="alert"
                  className="basis-full text-xs font-medium text-red-600 dark:text-red-400"
                >
                  {t("location.invalidPage", { total: totalPages })}
                </p>
              )}
            </form>
          </div>
          <button
            type="button"
            onClick={() => goToPage(safePage + 1)}
            disabled={safePage >= totalPages}
            className="inline-flex min-h-[44px] items-center gap-[3px] rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-700 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-colors hover:border-orange-400 hover:text-orange-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-orange-700 dark:hover:text-orange-400"
          >
            {t("location.next")}
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
