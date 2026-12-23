import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Bell, Trash2 } from "lucide-react";
import { useFuelStore } from "@/features/fuels/fuel-store";
import {
  useWatchlistStore,
  MAX_WATCHES,
} from "@/features/personal/watchlist/watchlist-store";
import { PRODUCT_ORDER } from "@/types/fuels/products";
import { sortProductNames } from "@/utils/products";
import { formatDeltaRupiah, formatPrice } from "@/utils/format";
import { PageHeader } from "@/components/shared/PageHeader";
import { exploreCrumbs } from "@/utils/breadcrumbs";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { SkeletonLoader } from "@/components/shared/SkeletonLoader";
import { useToast } from "@/components/ui";
import { useDocumentTitle, useCanonicalUrl } from "@/hooks/use-document-title";
import { useMetaTags } from "@/utils/meta-tags";
import { useJsonLd, webPageSchema } from "@/utils/structured-data";
import { useTranslation } from "@/i18n";
import {
  countTotalUnread,
  formatEventDate,
  latestWatchEventDate,
  summarizeWatch,
  unreadEventsForWatch,
} from "./diff";

const inputClass =
  "min-h-[44px] w-full rounded-[9px] border border-stone-300 bg-white px-2.5 py-1.5 text-base text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 sm:text-[15px] dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100";
const labelClass =
  "mb-1 block text-[13px] font-semibold text-stone-700 dark:text-stone-300";
const primaryButtonClass =
  "inline-flex min-h-[44px] items-center justify-center gap-0.5 rounded-[9px] bg-orange-700 px-2.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed disabled:opacity-50";
const ghostButtonClass =
  "inline-flex min-h-[44px] items-center justify-center gap-[3px] rounded-[9px] border border-stone-300 px-2.5 py-1.5 text-[13px] font-semibold text-stone-700 transition-colors hover:border-orange-300 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:text-stone-300 dark:hover:border-orange-700 dark:hover:text-orange-300";

/**
 * Watchlist inbox (NEW-04): local watches over province+product pairs,
 * unread events derived from the shared history feed, and mark-read state
 * persisted per watch (ST-06). No accounts, no push, no email.
 */
export default function WatchlistPage() {
  const { t, locale } = useTranslation();
  const { push } = useToast();

  const index = useFuelStore((s) => s.index);
  const historyFeed = useFuelStore((s) => s.historyFeed);
  const historyFeedLoading = useFuelStore((s) => s.historyFeedLoading);
  const historyFeedError = useFuelStore((s) => s.historyFeedError);
  const fetchIndex = useFuelStore((s) => s.fetchIndex);
  const fetchHistoryFeed = useFuelStore((s) => s.fetchHistoryFeed);

  const watches = useWatchlistStore((s) => s.watches);
  const addWatch = useWatchlistStore((s) => s.addWatch);
  const removeWatch = useWatchlistStore((s) => s.removeWatch);
  const undoRemove = useWatchlistStore((s) => s.undoRemove);
  const markRead = useWatchlistStore((s) => s.markRead);
  const persistError = useWatchlistStore((s) => s.persistError);

  const [provinceSlug, setProvinceSlug] = useState("");
  const [product, setProduct] = useState("");

  useDocumentTitle(t("watchlist.title"));
  useCanonicalUrl("/pantauan");
  useMetaTags({
    title: t("watchlist.title"),
    description: t("watchlist.lede"),
  });
  useJsonLd(webPageSchema(t("watchlist.title")));

  useEffect(() => {
    void fetchIndex();
    void fetchHistoryFeed();
  }, [fetchIndex, fetchHistoryFeed]);

  const events = useMemo(() => historyFeed ?? [], [historyFeed]);

  const provinceOptions = useMemo(
    () =>
      index
        ? Object.values(index.provinsi).sort((a, b) =>
            a.name.localeCompare(b.name, "id")
          )
        : [],
    [index]
  );

  const productOptions = useMemo(() => {
    const fromFeed = new Set<string>(events.map((e) => e.product));
    return sortProductNames([...new Set([...PRODUCT_ORDER, ...fromFeed])]);
  }, [events]);

  const unreadTotal = useMemo(
    () => countTotalUnread(watches, events),
    [watches, events]
  );

  const inbox = useMemo(() => {
    const rows: Array<{ watchId: string; event: (typeof events)[number] }> = [];
    for (const watch of watches) {
      for (const event of unreadEventsForWatch(watch, events)) {
        rows.push({ watchId: watch.id, event });
      }
    }
    return rows.sort((a, b) => b.event.date.localeCompare(a.event.date));
  }, [watches, events]);

  function handleAdd(event: React.FormEvent) {
    event.preventDefault();
    const province = provinceOptions.find((p) => p.slug === provinceSlug);
    if (!province || !product) return;
    const baseline = events.reduce(
      (max, e) =>
        e.province_slug === provinceSlug &&
        e.product === product &&
        e.date > max
          ? e.date
          : max,
      ""
    );
    const created = addWatch({
      provinceSlug,
      provinceName: province.name,
      product,
      baselineDate: baseline || undefined,
    });
    if (created) {
      push({
        message: t("watchlist.added", {
          product: created.product,
          province: created.provinceName || created.provinceSlug,
        }),
        variant: "success",
      });
    } else {
      push({
        message: t("watchlist.atCap", { count: MAX_WATCHES }),
        variant: "error",
      });
    }
  }

  function handleRemove(id: string) {
    const watch = watches.find((w) => w.id === id);
    removeWatch(id);
    if (watch) {
      push({
        message: t("watchlist.removed", {
          product: watch.product,
          province: watch.provinceName || watch.provinceSlug,
        }),
        variant: "success",
        action: { label: t("common.undo"), onClick: undoRemove },
      });
    }
  }

  function handleMarkAllRead() {
    for (const watch of watches) {
      markRead(watch.id, latestWatchEventDate(watch, events));
    }
  }

  const loading = historyFeedLoading && !historyFeed;

  return (
    <div className="pb-1.5">
      <PageHeader
        breadcrumbLabel={t("layout.breadcrumb")}
        crumbs={exploreCrumbs(t, { label: t("watchlist.title") })}
        title={t("watchlist.title")}
        lede={t("watchlist.lede")}
        badges={
          unreadTotal > 0
            ? [
                {
                  label: t("watchlist.unreadCount", { count: unreadTotal }),
                  tone: "brand" as const,
                },
              ]
            : undefined
        }
      />

      {persistError && (
        <p
          role="status"
          className="mb-3 rounded-[9px] border border-amber-300 bg-amber-50 px-2.5 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          {t("common.storageError")}
        </p>
      )}

      <section aria-label={t("watchlist.add")} className="mb-3">
        <h2 className="mb-2 flex items-center gap-0.5 text-[15px] font-bold text-stone-900 dark:text-white">
          <Bell size={16} aria-hidden="true" className="text-orange-600" />
          {t("watchlist.add")}
        </h2>
        <form
          onSubmit={handleAdd}
          className="grid items-end gap-[7.5px] rounded-[14px] border border-stone-200 bg-white p-2.5 dark:border-stone-800 dark:bg-stone-900 sm:grid-cols-[1fr_1fr_auto]"
        >
          <div>
            <label htmlFor="watch-province" className={labelClass}>
              {t("watchlist.province")}
            </label>
            <select
              id="watch-province"
              className={inputClass}
              value={provinceSlug}
              required
              onChange={(e) => setProvinceSlug(e.target.value)}
            >
              <option value="">{t("watchlist.province")}</option>
              {provinceOptions.map((province) => (
                <option key={province.slug} value={province.slug}>
                  {province.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="watch-product" className={labelClass}>
              {t("watchlist.product")}
            </label>
            <select
              id="watch-product"
              className={inputClass}
              value={product}
              required
              onChange={(e) => setProduct(e.target.value)}
            >
              <option value="">{t("watchlist.product")}</option>
              {productOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className={primaryButtonClass}
            disabled={!provinceSlug || !product}
          >
            <Bell size={16} aria-hidden="true" />
            {t("watchlist.add")}
          </button>
        </form>
      </section>

      {historyFeedError && !historyFeed ? (
        <ErrorState
          message={historyFeedError}
          onRetry={() => void fetchHistoryFeed(true)}
        />
      ) : loading ? (
        <SkeletonLoader count={4} />
      ) : watches.length === 0 ? (
        <EmptyState message={t("watchlist.empty")} />
      ) : (
        <>
          <section aria-label={t("watchlist.title")} className="mb-3">
            <div className="mb-2 flex flex-wrap items-center gap-0.5">
              <h2 className="text-[15px] font-bold text-stone-900 dark:text-white">
                {t("watchlist.title")}
              </h2>
              <span className="rounded-full bg-orange-50 px-1.5 py-0.5 text-[10px] font-bold text-orange-700 dark:bg-orange-950/40 dark:text-orange-300">
                {t("watchlist.unreadCount", { count: unreadTotal })}
              </span>
              <div className="flex-1" />
              <button
                type="button"
                className={ghostButtonClass}
                onClick={handleMarkAllRead}
                disabled={unreadTotal === 0}
              >
                {t("watchlist.markAllRead")}
              </button>
            </div>

            <ul className="grid gap-1.5">
              {watches.map((watch) => {
                const summary = summarizeWatch(watch, events);
                const { unreadCount, latestEvent } = summary;
                const name = watch.provinceName || watch.provinceSlug;
                const lastVisitLabel =
                  watch.lastReadDate && watch.lastReadDate !== "1970-01-01"
                    ? t("watchlist.sinceLastVisit", {
                        date: formatEventDate(watch.lastReadDate, locale),
                      })
                    : t("watchlist.sinceLastVisitFirst");
                return (
                  <li
                    key={watch.id}
                    className="rounded-[12px] border border-stone-200 bg-white px-2.5 py-2.5 dark:border-stone-800 dark:bg-stone-900"
                  >
                    <div className="flex flex-wrap items-start gap-1.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                            {watch.product} ? {name}
                          </p>
                          {unreadCount > 0 && (
                            <span className="inline-flex items-center rounded-full bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-700 dark:bg-orange-950/50 dark:text-orange-300">
                              {t("watchlist.unreadBadge", { count: unreadCount })}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                          {lastVisitLabel}
                        </p>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <Link
                          to={`/provinsi/${watch.provinceSlug}`}
                          className={ghostButtonClass}
                        >
                          {t("watchlist.openProvince")}
                        </Link>
                        <button
                          type="button"
                          className={ghostButtonClass}
                          disabled={unreadCount === 0}
                          onClick={() =>
                            markRead(watch.id, latestWatchEventDate(watch, events))
                          }
                        >
                          {t("watchlist.markRead")}
                        </button>
                        <button
                          type="button"
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[9px] text-stone-500 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-400 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                          aria-label={t("watchlist.remove", {
                            product: watch.product,
                            province: name,
                          })}
                          onClick={() => handleRemove(watch.id)}
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-2 rounded-[9px] border border-stone-100 bg-stone-50 px-2 py-1.5 dark:border-stone-800 dark:bg-stone-950/40">
                      <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-stone-500 dark:text-stone-400">
                        {t("watchlist.latestChange")}
                      </p>
                      {latestEvent ? (
                        <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-sm text-stone-700 dark:text-stone-200">
                          <span className="font-semibold tabular-nums">
                            {formatPrice(latestEvent.old_price, undefined, locale)} {"->"} {formatPrice(latestEvent.new_price, undefined, locale)}
                          </span>
                          <span className="text-[13px] font-medium text-stone-600 dark:text-stone-300">
                            ({formatDeltaRupiah(latestEvent.change_absolute, latestEvent.change_percent, locale)})
                          </span>
                          <span className="text-xs text-stone-500 dark:text-stone-400">
                            {formatEventDate(latestEvent.date, locale)}
                          </span>
                        </div>
                      ) : (
                        <p className="mt-1 text-[13px] text-stone-500 dark:text-stone-400">
                          {t("watchlist.noChangesYet")}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-label={t("watchlist.inbox")}>
            <h2 className="mb-2 text-[15px] font-bold text-stone-900 dark:text-white">
              {t("watchlist.inbox")}
            </h2>
            {inbox.length === 0 ? (
              <EmptyState message={t("watchlist.noUnread")} />
            ) : (
              <ul className="grid gap-0.5">
                {inbox.map(({ event }) => (
                  <li
                    key={`${event.date}-${event.province_slug}-${event.product}-${event.new_price}`}
                    className="flex flex-wrap items-baseline gap-x-[7.5px] gap-y-[3px] rounded-[9px] border border-stone-200 bg-white px-2.5 py-2 dark:border-stone-800 dark:bg-stone-900"
                  >
                    <span className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                      {event.product}
                    </span>
                    <Link
                      to={`/provinsi/${event.province_slug}`}
                      className="text-sm font-medium text-orange-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-orange-300"
                    >
                      {event.province}
                    </Link>
                    <span className="text-sm text-stone-600 dark:text-stone-300">
                      {formatPrice(event.old_price, undefined, locale)} →{" "}
                      {formatPrice(event.new_price, undefined, locale)} (
                      {formatDeltaRupiah(
                        event.change_absolute,
                        event.change_percent,
                        locale
                      )}
                      )
                    </span>
                    <span className="ml-auto text-xs text-stone-500 dark:text-stone-400">
                      {formatEventDate(event.date, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <p className="mt-4 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
        {t("watchlist.feedHint")}
      </p>
    </div>
  );
}
