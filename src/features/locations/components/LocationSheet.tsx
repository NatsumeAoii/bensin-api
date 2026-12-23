import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Flag,
  MapPin,
  Navigation,
  Share2,
  X,
} from "lucide-react";
import { Link } from "react-router";
import type { LocationRecord } from "@/types/locations/location";
import {
  buildErrataMailto,
  buildLocationShareUrl,
  buildMapsRouteUrl,
  buildMapsSearchUrl,
  isUsableAddress,
} from "@/features/locations/location";
import { copyText } from "@/components/ui/copy-text";
import { getDateFormatter } from "@/i18n/formatters";
import { LocationBadges } from "@/features/locations/components/LocationBadges";
import { LocationFuelPriceStrip } from "@/features/locations/components/LocationFuelPriceStrip";
import { ShortlistButton } from "@/features/personal/shortlist/ShortlistButton";
import { useTranslation } from "@/i18n";
import type { Product } from "@/types/fuels/api";

interface FuelContext {
  provinceSlug: string;
  provinceName: string;
  products: Product[];
  effectiveAt?: string | null;
}

interface LocationSheetProps {
  record: LocationRecord | null;
  onClose: () => void;
  /** Step to the neighbouring record (buttons omitted when undefined). */
  onPrevious?: () => void;
  onNext?: () => void;
  positionLabel?: string;
  /** ISO timestamp of the location snapshot, shown as a meta row. */
  refreshedAt?: string | null;
  /** Optional provincial fuel-price context (regional, not this station). */
  fuelContext?: FuelContext | null;
}

const SWIPE_CLOSE_THRESHOLD_PX = 80;

type ActionStatus = "idle" | "copied" | "error";

/**
 * Local location detail overlay. It is intentionally not stored in the URL
 * until the user shares it, and it never fetches a map or a route itself.
 */
export function LocationSheet({
  record,
  onClose,
  onPrevious,
  onNext,
  positionLabel,
  refreshedAt,
  fuelContext,
}: LocationSheetProps) {
  const { t, locale } = useTranslation();
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const touchStartY = useRef<number | null>(null);
  const [dragOffset, setDragOffset] = useState(0);
  const [addressStatus, setAddressStatus] = useState<ActionStatus>("idle");
  const [shareStatus, setShareStatus] = useState<ActionStatus>("idle");
  const [dragging, setDragging] = useState(false);

  // Confirmation labels revert after a moment so the button reads as an
  // action again instead of staying stuck on its result.
  useEffect(() => {
    if (addressStatus === "idle") return;
    const timer = window.setTimeout(() => setAddressStatus("idle"), 2500);
    return () => window.clearTimeout(timer);
  }, [addressStatus]);

  useEffect(() => {
    if (shareStatus === "idle") return;
    const timer = window.setTimeout(() => setShareStatus("idle"), 2500);
    return () => window.clearTimeout(timer);
  }, [shareStatus]);

  useEffect(() => {
    if (!record) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const appRoot = document.getElementById("root");
    appRoot?.setAttribute("inert", "");

    const getFocusable = () =>
      Array.from(
        panelRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ) ?? []
      ).filter((element) => element.offsetParent !== null);

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      const target = event.target as HTMLElement | null;
      const typing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT";
      if (!typing && event.key === "ArrowLeft" && onPrevious) {
        event.preventDefault();
        onPrevious();
        return;
      }
      if (!typing && event.key === "ArrowRight" && onNext) {
        event.preventDefault();
        onNext();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = getFocusable();
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    closeRef.current?.focus({ preventScroll: true });
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      appRoot?.removeAttribute("inert");
      previousFocus?.focus({ preventScroll: true });
    };
  }, [record, onClose, onPrevious, onNext]);

  if (!record) return null;

  const mapsUrl = buildMapsSearchUrl(record);
  const routeUrl = buildMapsRouteUrl(record);
  const usableAddress = isUsableAddress(record.address);
  const meta: Array<{ label: string; value: string; full?: boolean }> = [];
  if (record.city) {
    meta.push({ label: t("location.city"), value: record.city });
  }
  if (record.province) {
    meta.push({ label: t("location.province"), value: record.province });
  }
  if (record.kind) {
    meta.push({ label: t("location.type"), value: record.kind });
  }
  if (record.status && record.status !== record.kind) {
    meta.push({ label: t("location.status"), value: record.status });
  }
  meta.push({ label: t("location.id"), value: record.id, full: true });
  if (refreshedAt) {
    const refreshedDate = new Date(refreshedAt);
    if (!Number.isNaN(refreshedDate.getTime())) {
      meta.push({
        label: t("location.lastRefreshedLabel"),
        value: getDateFormatter(locale, {
          day: "numeric",
          month: "short",
          year: "numeric",
        }).format(refreshedDate),
        full: true,
      });
    }
  }

  // Keep the two-column grid balanced when the inline fields are odd.
  if (meta.filter((item) => !item.full).length % 2 === 1) {
    for (let index = meta.length - 1; index >= 0; index -= 1) {
      if (!meta[index].full) {
        meta[index].full = true;
        break;
      }
    }
  }

  const note =
    record.family === "ev"
      ? t("location.noteEv")
      : record.family === "bright"
        ? t("location.noteBright")
        : null;

  async function handleCopyAddress() {
    if (!record || !usableAddress) return;
    const ok = await copyText(record.address ?? "");
    setAddressStatus(ok ? "copied" : "error");
  }

  function handleTouchStart(event: React.TouchEvent) {
    // Vertical drag-to-close only matches the mobile bottom sheet; the
    // desktop panel enters from the right, so dragging it down is off-axis.
    if (window.matchMedia("(min-width: 640px)").matches) return;
    setDragging(true);
    touchStartY.current = event.touches[0]?.clientY ?? null;
  }

  function handleTouchMove(event: React.TouchEvent) {
    if (touchStartY.current === null) return;
    const dy =
      (event.touches[0]?.clientY ?? touchStartY.current) - touchStartY.current;
    setDragOffset(Math.max(0, dy));
  }

  function handleTouchEnd() {
    if (dragOffset > SWIPE_CLOSE_THRESHOLD_PX) {
      onClose();
    }
    touchStartY.current = null;
    setDragging(false);
    setDragOffset(0);
  }

  async function handleShare() {
    if (!record) return;
    const ok = await copyText(buildLocationShareUrl(record));
    setShareStatus(ok ? "copied" : "error");
  }

  return createPortal(
    <div className="fixed inset-0 z-[300]">
      <div
        className="absolute inset-0 bg-stone-950/55 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-sheet-title"
        aria-describedby="location-sheet-desc"
        style={
          dragOffset > 0
            ? { transform: `translateY(${dragOffset}px)` }
            : undefined
        }
        className={`location-sheet-panel absolute inset-y-0 right-0 flex w-full max-w-md flex-col overflow-y-auto border-l border-stone-200 bg-stone-50 text-stone-900 shadow-2xl dark:border-stone-800 dark:bg-stone-950 dark:text-stone-100 max-sm:inset-y-auto max-sm:bottom-0 max-sm:max-h-[88vh] max-sm:rounded-t-[14px] max-sm:border-l-0 max-sm:border-t ${dragging ? "" : "transition-transform duration-200 ease-out motion-reduce:transition-none"}`}
      >
        <div
          className="sticky top-0 z-10 border-b border-stone-200 bg-stone-50/95 px-3 py-2.5 backdrop-blur-xl dark:border-stone-800 dark:bg-stone-950/95"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div
            className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-stone-300 dark:bg-stone-600 sm:hidden"
            aria-hidden="true"
          />
          <div className="flex items-start justify-between gap-[9px]">
            <div className="min-w-0">
              <p className="mb-0.5 flex items-center gap-[3px] text-[10.5px] font-bold uppercase tracking-[0.07em] text-orange-800 dark:text-orange-400">
                <MapPin size={11} aria-hidden="true" />
                {t("location.sheetKicker", { kind: record.kind })}
              </p>
              <h2
                id="location-sheet-title"
                className="text-[19px] font-extrabold leading-tight tracking-tight text-stone-900 dark:text-white"
              >
                {record.title}
              </h2>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label={t("location.closeSheet")}
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[9px] border border-stone-200 bg-stone-50 text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {(onPrevious || onNext) && (
          <div className="flex items-center justify-between gap-0.5 border-b border-stone-200 px-3 py-1.5 dark:border-stone-800">
            <button
              type="button"
              onClick={onPrevious}
              disabled={!onPrevious}
              aria-label={t("location.prevRecord")}
              className="inline-flex min-h-[44px] items-center gap-[3px] rounded-[9px] border border-stone-200 bg-stone-50 px-2 py-1.5 text-xs font-bold text-stone-700 transition-colors hover:border-stone-300 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white"
            >
              <ChevronLeft size={15} aria-hidden="true" />
              {t("location.prev")}
            </button>
            {positionLabel && (
              <span className="text-xs font-semibold tabular-nums text-stone-600 dark:text-stone-400">
                {positionLabel}
              </span>
            )}
            <button
              type="button"
              onClick={onNext}
              disabled={!onNext}
              aria-label={t("location.nextRecord")}
              className="inline-flex min-h-[44px] items-center gap-[3px] rounded-[9px] border border-stone-200 bg-stone-50 px-2 py-1.5 text-xs font-bold text-stone-700 transition-colors hover:border-stone-300 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:bg-stone-700 dark:hover:text-white"
            >
              {t("location.next")}
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="px-3 py-3">
          <p
            id="location-sheet-desc"
            className="mb-2.5 text-[12.5px] leading-relaxed text-stone-600 dark:text-stone-400"
          >
            {t("location.sheetLede")}
          </p>

          {usableAddress && mapsUrl ? (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-base font-semibold leading-relaxed text-stone-900 underline decoration-orange-300 underline-offset-4 transition-colors hover:text-orange-700 hover:decoration-orange-500 dark:text-stone-100 dark:decoration-orange-800 dark:hover:text-orange-400"
            >
              {record.address}
            </a>
          ) : (
            <p className="text-sm font-semibold text-stone-600 dark:text-stone-400">
              {t("location.sheetAddressMissing")}
            </p>
          )}

          <LocationBadges badges={record.badges} className="mt-2 gap-[3px]" />

          {fuelContext && fuelContext.products.length > 0 && (
            <div className="mt-3 rounded-[12px] border border-stone-200 bg-white p-2.5 dark:border-stone-800 dark:bg-stone-900">
              <div className="mb-1.5 flex items-start gap-1.5 rounded-[9px] border border-amber-200 bg-amber-50 px-2 py-1.5 text-[12.5px] leading-relaxed text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-100">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[11px] font-bold text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                  !
                </span>
                <div>
                  <p className="font-semibold">{t("location.stationPriceNoteTitle")}</p>
                  <p className="mt-0.5">{t("location.stationPriceNote", { province: fuelContext.provinceName })}</p>
                </div>
              </div>
              <LocationFuelPriceStrip
                provinceSlug={fuelContext.provinceSlug}
                provinceName={fuelContext.provinceName}
                products={fuelContext.products}
                effectiveAt={fuelContext.effectiveAt}
              />
              <p className="mt-1.5 text-[12px] text-stone-500 dark:text-stone-400">
                <Link
                  to={`/lokasi/spbu/${fuelContext.provinceSlug}`}
                  className="font-semibold text-orange-700 underline decoration-orange-300 underline-offset-2 hover:text-orange-800 dark:text-orange-400"
                >
                  {t("location.spbuDirectory")}
                </Link>
              </p>
            </div>
          )}

          <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-[9px] border border-stone-200 bg-stone-200 dark:border-stone-700 dark:bg-stone-700">
            {meta.map(({ label, value, full }) => (
              <div
                key={label}
                className={`bg-stone-50 px-2 py-1.5 dark:bg-stone-900 ${full ? "col-span-2" : ""}`}
              >
                <dt className="mb-0.5 text-[9.5px] font-bold uppercase tracking-[0.07em] text-stone-600 dark:text-stone-300">
                  {label}
                </dt>
                <dd className="text-[12.5px] font-semibold leading-snug text-stone-900 dark:text-stone-100">
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-3 grid gap-0.5">
            {mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[9px] bg-orange-700 px-2.5 py-1.5 text-xs font-bold text-white shadow-[0_1px_2px_rgba(28,25,23,0.12)] transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
              >
                {t("location.mapsAction")}
                <ExternalLink size={13} aria-hidden="true" />
              </a>
            )}
            {routeUrl && (
              <a
                href={routeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-bold text-stone-700 transition-colors hover:border-stone-300 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:bg-stone-800 dark:hover:text-white"
              >
                <Navigation size={13} aria-hidden="true" />
                {t("location.route")}
              </a>
            )}
            {usableAddress && (
              <button
                type="button"
                onClick={handleCopyAddress}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-bold text-stone-700 transition-colors hover:border-stone-300 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:bg-stone-800 dark:hover:text-white"
              >
                {addressStatus === "copied" ? (
                  <Check size={13} aria-hidden="true" />
                ) : addressStatus === "error" ? (
                  <AlertCircle size={13} aria-hidden="true" />
                ) : (
                  <Copy size={13} aria-hidden="true" />
                )}
                {addressStatus === "copied"
                  ? t("location.addressCopied")
                  : addressStatus === "error"
                    ? t("location.addressCopyFailed")
                    : t("location.copyAddress")}
              </button>
            )}
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-bold text-stone-700 transition-colors hover:border-stone-300 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:bg-stone-800 dark:hover:text-white"
            >
              {shareStatus === "copied" ? (
                <Check size={13} aria-hidden="true" />
              ) : shareStatus === "error" ? (
                <AlertCircle size={13} aria-hidden="true" />
              ) : (
                <Share2 size={13} aria-hidden="true" />
              )}
              {shareStatus === "copied"
                ? t("location.linkCopied")
                : shareStatus === "error"
                  ? t("location.linkCopyFailed")
                  : t("location.share")}
            </button>
            <ShortlistButton record={record} />
            <a
              href={buildErrataMailto(record)}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-bold text-stone-700 transition-colors hover:border-stone-300 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:bg-stone-800 dark:hover:text-white"
            >
              <Flag size={13} aria-hidden="true" />
              {t("location.reportErrata")}
            </a>
          </div>

          <div aria-live="polite" className="sr-only">
            {addressStatus === "copied" && t("location.addressCopied")}
            {addressStatus === "error" && t("location.addressCopyFailed")}
            {shareStatus === "copied" && t("location.linkCopied")}
            {shareStatus === "error" && t("location.linkCopyFailed")}
          </div>

          {note && (
            <p className="mt-2.5 border-l-2 border-amber-400 pl-2 text-[11.5px] leading-relaxed text-stone-500 dark:border-amber-500 dark:text-stone-400">
              {note}
            </p>
          )}

          <p className="mt-2.5 text-[10.5px] leading-relaxed text-stone-600 dark:text-stone-300">
            {t("location.sheetSource", { source: record.source })}
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
}
