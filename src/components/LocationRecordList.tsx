import { useId, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import type { LocationRecord } from "@/types/location";
import {
  filterLocationRecords,
  formatLocationCount,
  sortLocationRecords,
  type AddressFilter,
  type LocationSort,
} from "@/utils/location";
import { LocationAddressCell } from "@/components/LocationAddressCell";
import { LocationBadges } from "@/components/LocationBadges";
import { EmptyState } from "@/components/EmptyState";
import { useTranslation } from "@/i18n";

interface LocationRecordListProps {
  records: LocationRecord[];
  onOpen: (record: LocationRecord) => void;
  emptyMessage?: string;
}

const PAGE_SIZE = 20;

export function LocationRecordList({
  records,
  onOpen,
  emptyMessage,
}: LocationRecordListProps) {
  const { t } = useTranslation();
  const searchId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [addressFilter, setAddressFilter] = useState<AddressFilter>("all");
  const [sort, setSort] = useState<LocationSort>("name");
  const [page, setPage] = useState(1);

  const filtered = useMemo(
    () =>
      sortLocationRecords(
        filterLocationRecords(records, query, addressFilter),
        sort
      ),
    [records, query, addressFilter, sort]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);
  const hasFilters = query.trim().length > 0 || addressFilter !== "all";

  function resetPage() {
    setPage(1);
  }

  function clearFilters() {
    setQuery("");
    setAddressFilter("all");
    setPage(1);
  }

  function goToPage(next: number) {
    setPage(next);
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    requestAnimationFrame(() => {
      listRef.current?.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start",
      });
    });
  }

  const end = Math.min(start + PAGE_SIZE, filtered.length);
  const pageStatus = `${t("location.showing", {
    from: filtered.length ? start + 1 : 0,
    to: end,
    total: filtered.length,
  })}. ${t("location.page", { page: safePage, total: totalPages })}`;

  return (
    <div ref={listRef} className="scroll-mt-24">
      <p className="sr-only" role="status" aria-live="polite">
        {pageStatus}
      </p>
      <div className="mb-4 grid gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
        <div>
          <label
            htmlFor={searchId}
            className="mb-1.5 block text-[10.5px] font-bold uppercase tracking-[0.07em] text-stone-500 dark:text-stone-400"
          >
            {t("location.searchRecords")}
          </label>
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 dark:text-stone-500"
              aria-hidden="true"
            />
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                resetPage();
              }}
              placeholder={t("location.searchRecordsPlaceholder")}
              maxLength={100}
              className="w-full rounded-lg border border-stone-200 bg-white py-2 pl-9 pr-9 text-sm text-stone-900 placeholder-stone-400 transition-colors focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder-stone-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  resetPage();
                }}
                aria-label={t("location.clearSearch")}
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-[10.5px] font-bold uppercase tracking-[0.07em] text-stone-500 dark:text-stone-400">
            {t("location.filterAddress")}
          </span>
          <select
            value={addressFilter}
            onChange={(event) => {
              setAddressFilter(event.target.value as AddressFilter);
              resetPage();
            }}
            className="min-h-[40px] w-full rounded-lg border border-stone-200 bg-white px-3 text-sm font-medium text-stone-700 focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200 sm:w-auto"
          >
            <option value="all">{t("location.addressAll")}</option>
            <option value="with">{t("location.addressWith")}</option>
            <option value="without">{t("location.addressWithout")}</option>
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-[10.5px] font-bold uppercase tracking-[0.07em] text-stone-500 dark:text-stone-400">
            {t("location.sort")}
          </span>
          <select
            value={sort}
            onChange={(event) => {
              setSort(event.target.value as LocationSort);
              resetPage();
            }}
            className="min-h-[40px] w-full rounded-lg border border-stone-200 bg-white px-3 text-sm font-medium text-stone-700 focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200 sm:w-auto"
          >
            <option value="name">{t("location.sortName")}</option>
            <option value="city">{t("location.sortCity")}</option>
            <option value="address">{t("location.sortAddress")}</option>
          </select>
        </label>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-stone-500 dark:text-stone-400">
        <span>
          {t("location.showing", {
            from: formatLocationCount(filtered.length === 0 ? 0 : start + 1),
            to: formatLocationCount(
              Math.min(start + PAGE_SIZE, filtered.length)
            ),
            total: formatLocationCount(filtered.length),
          })}
        </span>
        {filtered.length > PAGE_SIZE && (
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
        <ul className="grid list-none gap-2">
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
                className="rounded-[9px] border border-stone-200 bg-stone-50 px-3.5 py-3 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-colors hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900 dark:shadow-none dark:hover:border-stone-700"
              >
                <div className="flex items-start gap-3">
                  {showId && (
                    <span className="mt-0.5 shrink-0 rounded-md border border-stone-200 bg-stone-100 px-2 py-0.5 font-mono text-[11px] font-semibold leading-5 text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                      {record.id}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <h2 className="text-sm font-semibold leading-6 text-stone-900 dark:text-stone-100">
                        {record.title}
                      </h2>
                      {showKind && (
                        <span className="rounded-[5px] bg-stone-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                          {record.kind}
                        </span>
                      )}
                      {place && (
                        <span className="text-[12.5px] text-stone-500 dark:text-stone-400">
                          {place}
                        </span>
                      )}
                    </div>

                    <div className="mt-1">
                      <LocationAddressCell record={record} onOpen={onOpen} />
                    </div>

                    {badges.length > 0 && (
                      <LocationBadges badges={badges} className="mt-2" />
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {filtered.length > PAGE_SIZE && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => goToPage(Math.max(1, safePage - 1))}
            disabled={safePage <= 1}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[9px] border border-stone-200 bg-stone-50 px-4 py-2 text-xs font-semibold text-stone-700 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-colors hover:border-orange-400 hover:text-orange-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-orange-700 dark:hover:text-orange-400"
          >
            <ChevronLeft size={15} aria-hidden="true" />
            {t("location.prev")}
          </button>
          <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => goToPage(Math.min(totalPages, safePage + 1))}
            disabled={safePage >= totalPages}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[9px] border border-stone-200 bg-stone-50 px-4 py-2 text-xs font-semibold text-stone-700 shadow-[0_1px_2px_rgba(28,25,23,0.06)] transition-colors hover:border-orange-400 hover:text-orange-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-orange-700 dark:hover:text-orange-400"
          >
            {t("location.next")}
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
