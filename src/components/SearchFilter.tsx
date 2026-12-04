import { useId } from "react";
import { Search, X } from "lucide-react";
import { useTranslation } from "@/i18n";

interface SearchFilterProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
}

/**
 * Prototype-style search field: flat stone surface, 9px radius, orange
 * focus ring, and a clear button only while there is a query.
 */
export function SearchFilter({
  value,
  onChange,
  placeholder = "Cari provinsi...",
  label = "Cari provinsi",
}: SearchFilterProps) {
  const { t } = useTranslation();
  const inputId = useId();
  const hasValue = value.length > 0;

  return (
    <div className="relative">
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>

      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
        <Search
          size={16}
          className="text-stone-400 dark:text-stone-500"
          aria-hidden="true"
        />
      </div>

      <input
        id={inputId}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={100}
        className="w-full rounded-[9px] border border-stone-200 bg-stone-50 py-2.5 pl-10 pr-10 text-[13.5px] text-stone-900 placeholder-stone-400 shadow-[0_1px_2px_rgba(28,25,23,0.04)] transition-colors focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:placeholder-stone-500 dark:focus:border-orange-500 dark:focus:ring-orange-500/20"
      />

      {hasValue && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label={t("search.clearFilter")}
          className="absolute inset-y-0 right-0 flex items-center pr-3 text-stone-400 transition-colors hover:text-stone-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-500 dark:hover:text-stone-300"
        >
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
