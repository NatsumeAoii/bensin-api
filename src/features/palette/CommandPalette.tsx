import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal as createDomPortal } from "react-dom";
import { useNavigate } from "react-router";
import { CornerDownLeft, Search, X } from "lucide-react";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { usePaletteStore } from "@/features/palette/palette-store";
import { PRODUCT_ORDER } from "@/types/fuels/products";
import { LOCATION_FAMILY_INFO } from "@/features/locations/location";
import type { LocationFamily } from "@/types/locations/location";
import { useTranslation, type TranslationKey } from "@/i18n";
import { rankPaletteItems, type PaletteItem } from "./palette";

const FAMILIES: LocationFamily[] = ["spbu", "lpg", "ev", "bright"];

const PAGE_ITEMS: Array<{
  id: string;
  labelKey: TranslationKey;
  path: string;
}> = [
  { id: "page:/", labelKey: "nav.overview", path: "/" },
  { id: "page:/bahan-bakar", labelKey: "nav.prices", path: "/bahan-bakar" },
  { id: "page:/harga", labelKey: "nav.fuelPrices", path: "/harga" },
  { id: "page:/provinsi", labelKey: "nav.provinces", path: "/provinsi" },
  { id: "page:/nasional", labelKey: "nav.national", path: "/nasional" },
  { id: "page:/perubahan", labelKey: "nav.changes", path: "/perubahan" },
  { id: "page:/peringkat", labelKey: "ranking.title", path: "/peringkat" },
  { id: "page:/lokasi", labelKey: "nav.locations", path: "/lokasi" },
  { id: "page:/perjalanan", labelKey: "nav.trip", path: "/perjalanan" },
  { id: "page:/pantauan", labelKey: "nav.watchlist", path: "/pantauan" },
  {
    id: "page:/daftar-stasiun",
    labelKey: "nav.shortlist",
    path: "/daftar-stasiun",
  },
  { id: "page:/tampilan", labelKey: "nav.savedViews", path: "/tampilan" },
];

/**
 * Command palette (PG-21): Ctrl/Cmd+K opens a combobox/listbox search over
 * pages, provinces, products, and location families, with persisted
 * recents first when the query is empty. Focus stays in the input
 * (`aria-activedescendant`); Escape closes and returns focus to the
 * element that opened the palette.
 */
export function CommandPalette() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const fetchIndex = useFuelStore((s) => s.fetchIndex);
  const index = useFuelStore((s) => s.index);
  const recents = usePaletteStore((s) => s.recents);
  const recordRecent = usePaletteStore((s) => s.recordRecent);
  const clearRecents = usePaletteStore((s) => s.clearRecents);

  const baseId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const listboxId = `palette-list-${baseId}`;
  const hintId = `palette-hint-${baseId}`;
  const inputRef = useRef<HTMLInputElement>(null);
  const invokerRef = useRef<Element | null>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const openPalette = useCallback(() => {
    invokerRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setQuery("");
    setActiveIndex(0);
    setOpen(true);
    void fetchIndex();
  }, [fetchIndex]);

  const closePalette = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus && invokerRef.current instanceof HTMLElement) {
      invokerRef.current.focus({ preventScroll: true });
    }
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k" &&
        !event.repeat &&
        !event.isComposing
      ) {
        event.preventDefault();
        openPalette();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [openPalette]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus({ preventScroll: true });
    // The portal input can miss the first focus call when it runs before
    // the portal commit lands (slow CI runners); retry after paint.
    const frame = requestAnimationFrame(() => {
      if (document.activeElement !== inputRef.current) {
        inputRef.current?.focus({ preventScroll: true });
      }
    });
    // Escape closes from anywhere in the palette, not only in the input.
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closePalette(true);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, closePalette]);

  const items = useMemo<PaletteItem[]>(() => {
    const pageItems: PaletteItem[] = PAGE_ITEMS.map((page) => ({
      id: page.id,
      title: t(page.labelKey),
      group: t("palette.groupPages"),
      path: page.path,
      keywords: page.path,
    }));
    const provinceItems: PaletteItem[] = index
      ? Object.values(index.provinsi).map((province) => ({
          id: `province:${province.slug}`,
          title: province.name,
          group: t("palette.groupProvinces"),
          path: `/provinsi/${province.slug}`,
          keywords: province.slug,
        }))
      : [];
    const productItems: PaletteItem[] = PRODUCT_ORDER.map((product) => ({
      id: `product:${product}`,
      title: product,
      group: t("palette.groupProducts"),
      path: `/perubahan?product=${encodeURIComponent(product)}`,
      keywords: `harga ${product} perubahan`,
    }));
    const familyItems: PaletteItem[] = FAMILIES.map((family) => ({
      id: `family:${family}`,
      title: LOCATION_FAMILY_INFO[family].label,
      subtitle: t(`location.family.${family}.blurb` as TranslationKey),
      group: t("palette.groupFamilies"),
      path: `/lokasi/${family}`,
      keywords: family,
    }));
    return [...pageItems, ...provinceItems, ...productItems, ...familyItems];
  }, [index, t]);

  const visible = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      const byId = new Map(items.map((item) => [item.id, item]));
      const recentItems = recents
        .map((id) => byId.get(id))
        .filter((item): item is PaletteItem => Boolean(item));
      const recentIds = new Set(recentItems.map((item) => item.id));
      const rest = items.filter((item) => !recentIds.has(item.id));
      return { recentItems, rest, ranked: [...recentItems, ...rest] };
    }
    return {
      recentItems: [] as PaletteItem[],
      rest: [] as PaletteItem[],
      ranked: rankPaletteItems(items, trimmed),
    };
  }, [items, query, recents]);

  const flatItems = visible.ranked;
  const safeActiveIndex =
    flatItems.length === 0 ? 0 : Math.min(activeIndex, flatItems.length - 1);

  function selectItem(item: PaletteItem) {
    recordRecent(item.id);
    closePalette(false);
    void navigate(item.path);
  }

  function onInputKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      closePalette(true);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (flatItems.length > 0) {
        setActiveIndex((i) => (i + 1) % flatItems.length);
      }
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (flatItems.length > 0) {
        setActiveIndex((i) => (i <= 0 ? flatItems.length - 1 : i - 1));
      }
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(Math.max(0, flatItems.length - 1));
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const item = flatItems[safeActiveIndex];
      if (item) selectItem(item);
    }
  }

  const activeItem = flatItems[safeActiveIndex];
  const activeId = activeItem
    ? `${listboxId}-option-${activeItem.id}`
    : undefined;

  function renderOptions(groupItems: PaletteItem[]): React.ReactNode {
    return groupItems.map((item) => {
      const indexInFlat = flatItems.findIndex((entry) => entry.id === item.id);
      const isActive = indexInFlat === safeActiveIndex;
      return (
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- keyboard is owned by the combobox input (APG listbox pattern)
        <li
          key={item.id}
          id={`${listboxId}-option-${item.id}`}
          role="option"
          aria-selected={isActive}
          className={`flex min-h-[44px] cursor-pointer items-center gap-1 px-3.5 py-2.5 text-sm ${
            isActive
              ? "bg-orange-50 text-stone-900 dark:bg-orange-950/40 dark:text-white"
              : "text-stone-700 dark:text-stone-300"
          }`}
          onMouseEnter={() => setActiveIndex(indexInFlat)}
          onClick={() => selectItem(item)}
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{item.title}</span>
            {item.subtitle && (
              <span className="block truncate text-xs text-stone-500 dark:text-stone-400">
                {item.subtitle}
              </span>
            )}
          </span>
          {isActive && (
            <CornerDownLeft
              size={14}
              aria-hidden="true"
              className="shrink-0 text-orange-600"
            />
          )}
        </li>
      );
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={openPalette}
        aria-label={`${t("palette.searchLabel")} Ctrl K: ${t("palette.open")}`}
        aria-haspopup="dialog"
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-full border border-stone-200 bg-white text-stone-500 transition-colors hover:border-stone-300 hover:text-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 lg:w-44 lg:justify-start lg:px-3.5 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-400 dark:hover:border-stone-600 dark:hover:text-stone-200"
      >
        <Search size={16} aria-hidden="true" className="shrink-0" />
        <span className="hidden flex-1 text-left text-[13px] font-medium lg:inline">
          {t("palette.searchLabel")}
        </span>
        <kbd
          aria-hidden="true"
          className="hidden rounded border border-stone-300 bg-stone-50 px-1.5 py-0.5 font-sans text-[10px] font-bold text-stone-500 xl:inline dark:border-stone-600 dark:bg-stone-800 dark:text-stone-400"
        >
          Ctrl K
        </kbd>
      </button>

      {open &&
        createDomPortal(
          <div className="fixed inset-0 z-[450] flex items-start justify-center p-4 pt-[10vh]">
            <button
              type="button"
              aria-label={t("common.close")}
              tabIndex={-1}
              className="absolute inset-0 bg-stone-950/50"
              onClick={() => closePalette(true)}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t("palette.label")}
              className="animate-enter-fade-scale relative w-full max-w-lg rounded-[14px] border border-stone-200 bg-white shadow-xl dark:border-stone-700 dark:bg-stone-900"
            >
              <div className="flex items-center gap-1 border-b border-stone-200 px-4 dark:border-stone-800">
                <Search
                  size={18}
                  aria-hidden="true"
                  className="shrink-0 text-stone-500"
                />
                <input
                  ref={inputRef}
                  type="text"
                  role="combobox"
                  aria-expanded={true}
                  aria-controls={listboxId}
                  aria-activedescendant={activeId}
                  aria-autocomplete="list"
                  aria-describedby={hintId}
                  aria-label={t("palette.label")}
                  autoComplete="off"
                  className="min-h-[52px] flex-1 bg-transparent text-base text-stone-900 outline-none placeholder:text-stone-400 sm:text-[15px] dark:text-stone-100"
                  placeholder={t("palette.placeholder")}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActiveIndex(0);
                  }}
                  onKeyDown={onInputKeyDown}
                />
                <button
                  type="button"
                  aria-label={t("common.close")}
                  className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-stone-500 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-400 dark:hover:bg-stone-800"
                  onClick={() => closePalette(true)}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
              <p id={hintId} className="sr-only">
                {t("palette.hint")}
              </p>

              {flatItems.length === 0 ? (
                <p className="px-4 py-6 text-sm text-stone-500 dark:text-stone-400">
                  {t("palette.empty")}
                </p>
              ) : (
                <ul
                  id={listboxId}
                  role="listbox"
                  aria-label={t("palette.label")}
                  className="max-h-[50vh] overflow-y-auto py-2"
                >
                  {visible.recentItems.length > 0 && (
                    <li role="group" aria-label={t("palette.groupRecents")}>
                      <span className="block px-3.5 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                        {t("palette.groupRecents")}
                      </span>
                      <ul role="none" className="contents">
                        {renderOptions(visible.recentItems)}
                      </ul>
                    </li>
                  )}
                  {groupBy(
                    visible.recentItems.length > 0 ? visible.rest : flatItems,
                    (item) => item.group
                  ).map(([group, groupItems]) => (
                    <li key={group} role="group" aria-label={group}>
                      <span className="block px-3.5 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                        {group}
                      </span>
                      <ul role="none" className="contents">
                        {renderOptions(groupItems)}
                      </ul>
                    </li>
                  ))}
                </ul>
              )}

              {recents.length > 0 && (
                <div className="flex items-center justify-between border-t border-stone-200 px-4 py-2 dark:border-stone-800">
                  <span className="text-xs text-stone-500 dark:text-stone-400">
                    {t("palette.groupRecents")}
                  </span>
                  <button
                    type="button"
                    className="inline-flex min-h-[44px] items-center rounded-[9px] px-2 text-xs font-semibold text-stone-500 transition-colors hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-400"
                    onClick={clearRecents}
                  >
                    {t("palette.clearRecents")}
                  </button>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

function groupBy<T>(
  items: T[],
  key: (item: T) => string
): Array<[string, T[]]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const group = key(item);
    const existing = groups.get(group);
    if (existing) existing.push(item);
    else groups.set(group, [item]);
  }
  return [...groups.entries()];
}
