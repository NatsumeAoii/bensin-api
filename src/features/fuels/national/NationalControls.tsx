import { ArrowUpDown, Layers } from "lucide-react";
import { SearchFilter } from "@/components/shared/SearchFilter";
import type { AvailabilityFilter } from "@/features/fuels/comparison";
import { useTranslation } from "@/i18n";

const pillBase =
  "inline-flex min-h-[44px] items-center rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600";
const pillActive =
  "bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900";
const pillInactive =
  "border border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300 hover:text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white";

function pillClass(active: boolean): string {
  return `${pillBase} ${active ? pillActive : pillInactive}`;
}

interface ProductPillsProps {
  products: string[];
  effectiveProduct: string;
  onSelect: (product: string) => void;
}

export function ProductPills({
  products,
  effectiveProduct,
  onSelect,
}: ProductPillsProps) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t("national.selectProduct")} className="mb-4">
      <div
        className="flex flex-wrap gap-[3px]"
        role="group"
        aria-label={t("national.products")}
      >
        {products.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => onSelect(name)}
            aria-pressed={effectiveProduct === name}
            className={pillClass(effectiveProduct === name)}
          >
            {name}
          </button>
        ))}
      </div>
    </nav>
  );
}

interface SortGroupControlsProps {
  sort: "asc" | "desc";
  grouped: boolean;
  onToggleSort: () => void;
  onToggleGroup: () => void;
}

export function SortGroupControls({
  sort,
  grouped,
  onToggleSort,
  onToggleGroup,
}: SortGroupControlsProps) {
  const { t } = useTranslation();
  return (
    <div className="mb-4 flex flex-wrap items-center gap-[3px]">
      <button
        type="button"
        onClick={onToggleSort}
        aria-label={
          sort === "asc" ? t("national.sortDesc") : t("national.sortAsc")
        }
        className="inline-flex min-h-[44px] items-center gap-[3px] rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-[12.5px] font-semibold text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white"
      >
        <ArrowUpDown size={13} aria-hidden="true" />
        {sort === "asc" ? "↑" : "↓"}
      </button>
      <button
        type="button"
        onClick={onToggleGroup}
        aria-pressed={grouped}
        className={pillClass(grouped)}
      >
        <Layers size={13} aria-hidden="true" />
        {t("national.groupByRegion")}
      </button>
    </div>
  );
}

interface AvailabilityPillsProps {
  value: AvailabilityFilter;
  counts: Record<AvailabilityFilter, number>;
  onChange: (value: AvailabilityFilter) => void;
}

export function AvailabilityPills({
  value,
  counts,
  onChange,
}: AvailabilityPillsProps) {
  const { t } = useTranslation();
  const options: Array<{ key: AvailabilityFilter; label: string }> = [
    { key: "all", label: t("national.filterAll") },
    { key: "available", label: t("national.filterAvailable") },
    { key: "unavailable", label: t("national.filterUnavailable") },
    { key: "missing", label: t("national.filterMissing") },
  ];

  return (
    <div
      className="mt-4 flex flex-wrap gap-[3px]"
      role="group"
      aria-label={t("national.filterAvailabilityLabel")}
    >
      {options.map((opt) => (
        <button
          key={opt.key}
          type="button"
          onClick={() => onChange(opt.key)}
          aria-pressed={value === opt.key}
          className={pillClass(value === opt.key)}
        >
          {opt.label}
          <span
            className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
              value === opt.key
                ? "bg-stone-700 dark:bg-stone-300/60"
                : "bg-stone-200/60 dark:bg-stone-700/60"
            }`}
          >
            {counts[opt.key]}
          </span>
        </button>
      ))}
    </div>
  );
}

interface NationalSearchProps {
  value: string;
  onChange: (value: string) => void;
}

export function NationalSearch({ value, onChange }: NationalSearchProps) {
  const { t } = useTranslation();
  return (
    <div className="mt-4">
      <SearchFilter
        value={value}
        onChange={onChange}
        placeholder={t("search.placeholder")}
        label={t("search.label")}
      />
    </div>
  );
}
