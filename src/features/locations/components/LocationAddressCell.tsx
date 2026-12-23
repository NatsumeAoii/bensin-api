import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
} from "lucide-react";
import type { LocationRecord } from "@/types/locations/location";
import {
  buildMapsSearchUrl,
  isUsableAddress,
} from "@/features/locations/location";
import { copyText } from "@/components/ui/copy-text";
import { useTranslation } from "@/i18n";

interface LocationAddressCellProps {
  record: LocationRecord;
  onOpen: (record: LocationRecord) => void;
  fallback?: string;
}

/** Addresses longer than this start clamped with an expand toggle. */
const LONG_ADDRESS_LENGTH = 120;

/**
 * The address is the action: the address text links to a Google Maps text
 * search. Long addresses can be expanded in place, copied with feedback,
 * and carry a source tag; a separate Detail button opens the sheet.
 */
export function LocationAddressCell({
  record,
  onOpen,
  fallback,
}: LocationAddressCellProps) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<number | undefined>(undefined);
  const mapsUrl = buildMapsSearchUrl(record);
  const usable = isUsableAddress(record.address);
  const fallbackLabel = fallback ?? t("location.noAddress");
  const address = record.address ?? "";
  const isLong = address.length > LONG_ADDRESS_LENGTH;

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  async function handleCopy() {
    const ok = await copyText(address);
    if (!ok) return;
    setCopied(true);
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-0.5 gap-y-[3px]">
      {usable && mapsUrl ? (
        <>
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={t("location.mapsTitle")}
            className="group inline-flex max-w-full items-baseline gap-x-0.5 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
          >
            <span
              className={`text-[13px] leading-6 text-stone-600 underline decoration-stone-300 underline-offset-[3px] transition-colors group-hover:text-stone-900 group-hover:decoration-orange-500 dark:text-stone-400 dark:decoration-stone-600 dark:group-hover:text-stone-200 ${
                isLong && !expanded ? "line-clamp-1.5" : ""
              }`}
            >
              {address}
            </span>
          </a>
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={t("location.mapsTitle")}
            className="inline-flex min-h-[36px] items-center gap-[3px] rounded-full bg-orange-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-orange-700 transition-colors hover:bg-orange-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:bg-orange-950/40 dark:text-orange-300 dark:hover:bg-orange-900/40"
          >
            {t("location.mapsAction")}
            <ExternalLink size={10} aria-hidden="true" />
          </a>
        </>
      ) : (
        <span
          className="text-[13px] italic leading-6 text-stone-500 dark:text-stone-400"
          title={t("location.addressUnavailable")}
        >
          {fallbackLabel}
        </span>
      )}

      {usable && isLong && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="inline-flex min-h-[36px] items-center gap-[3px] rounded-md px-1 text-[11px] font-semibold text-orange-700 transition-colors hover:text-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-orange-300 dark:hover:text-orange-200"
        >
          {expanded ? (
            <>
              {t("location.showLessAddress")}
              <ChevronUp size={12} aria-hidden="true" />
            </>
          ) : (
            <>
              {t("location.showFullAddress")}
              <ChevronDown size={12} aria-hidden="true" />
            </>
          )}
        </button>
      )}

      {usable && (
        <button
          type="button"
          onClick={handleCopy}
          aria-label={t("location.copyAddress")}
          className="inline-flex min-h-[36px] items-center gap-[3px] rounded-md border border-stone-200 bg-stone-100 px-1.5 py-0.5 text-[11px] font-semibold text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:bg-stone-700 dark:hover:text-white"
        >
          {copied ? (
            <Check size={12} aria-hidden="true" />
          ) : (
            <Copy size={12} aria-hidden="true" />
          )}
          {copied ? t("location.addressCopied") : t("location.copyAddress")}
        </button>
      )}
      <span aria-live="polite" className="sr-only">
        {copied ? t("location.addressCopied") : ""}
      </span>

      <button
        type="button"
        onClick={() => onOpen(record)}
        aria-label={t("location.detailAria", { name: record.title })}
        className="inline-flex min-h-[36px] items-center rounded-md border border-stone-200 bg-stone-100 px-1.5 py-0.5 text-[11px] font-semibold text-stone-600 transition-colors hover:border-stone-300 hover:bg-stone-200 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:bg-stone-700 dark:hover:text-white"
      >
        {t("location.openDetail")}
      </button>

      <span className="inline-flex items-center rounded-[5px] bg-stone-100 px-1 py-0.5 text-[10px] font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-400">
        {t("location.sourceTag", { source: record.source })}
      </span>
    </div>
  );
}
