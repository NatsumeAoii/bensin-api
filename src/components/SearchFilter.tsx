import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import { useTranslation } from "@/i18n";
import { useDebouncedValue } from "@/hooks/use-debounce";
import { shouldHandleGlobalShortcut } from "@/utils/keyboard";

interface SearchFilterProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  /**
   * When > 0, keystrokes update the field immediately but `onChange` fires
   * only after this many ms of quiet (10 keystrokes → 1 filter run).
   * Clearing always notifies immediately. Defaults to immediate (0).
   */
  debounceMs?: number;
  /** Optional result-count announcement rendered in a polite live region. */
  resultCountSlot?: ReactNode;
}

/**
 * Search field with `role="search"` form semantics (CMPX-09): Escape
 * clears, `/` focuses from anywhere except inputs/modals/modifiers,
 * `enterKeyHint="search"` for mobile keyboards, and an optional polite
 * result-count slot. The clear button appears only while there is a query.
 */
export function SearchFilter({
  value,
  onChange,
  placeholder = "Cari provinsi...",
  label = "Cari provinsi",
  debounceMs = 0,
  resultCountSlot,
}: SearchFilterProps) {
  const { t } = useTranslation();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const debouncing = debounceMs > 0;

  const [innerValue, setInnerValue] = useState(value);
  // Parent-driven changes (clear-all buttons, URL state) win over the
  // field's local echo. Adjusting during render is the React-sanctioned
  // pattern for deriving state from a changed prop (no effect cascade).
  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    setInnerValue(value);
  }

  const debouncedValue = useDebouncedValue(innerValue, debounceMs);
  useEffect(() => {
    if (debouncing && debouncedValue !== value) {
      onChange(debouncedValue);
    }
  }, [debouncing, debouncedValue, value, onChange]);

  const displayValue = debouncing ? innerValue : value;
  const hasValue = displayValue.length > 0;

  function clear() {
    if (debouncing) setInnerValue("");
    onChange("");
  }

  // "/" focuses the field from anywhere except inputs, editable surfaces,
  // modal dialogs, IME compositions, and browser modifier chords.
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== "/" || e.repeat) return;
      if (!shouldHandleGlobalShortcut(e)) return;
      if (document.querySelector('dialog[open], [aria-modal="true"]')) return;
      e.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <>
      <form
        role="search"
        onSubmit={(e) => e.preventDefault()}
        className="relative"
      >
        <label htmlFor={inputId} className="sr-only">
          {label}
        </label>

        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
          <Search
            size={16}
            className="text-stone-500 dark:text-stone-500"
            aria-hidden="true"
          />
        </div>

        <input
          ref={inputRef}
          id={inputId}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          value={displayValue}
          onChange={(e) => {
            const next = e.target.value;
            if (debouncing) setInnerValue(next);
            else onChange(next);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape" && displayValue.length > 0) {
              e.preventDefault();
              clear();
            }
          }}
          placeholder={placeholder}
          maxLength={100}
          className="min-h-[44px] w-full rounded-[9px] border border-stone-200 bg-stone-50 py-2.5 pl-10 pr-11 text-base text-stone-900 placeholder-stone-400 shadow-[0_1px_2px_rgba(28,25,23,0.04)] transition-colors focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 sm:text-[13.5px] dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:placeholder-stone-500 dark:focus:border-orange-500 dark:focus:ring-orange-500/20"
        />

        {hasValue && (
          <button
            type="button"
            onClick={clear}
            aria-label={t("search.clearFilter")}
            className="absolute inset-y-0 right-0 flex min-w-[44px] items-center justify-center text-stone-500 transition-colors hover:text-stone-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-500 dark:hover:text-stone-300"
          >
            <X size={15} aria-hidden="true" />
          </button>
        )}
      </form>
      {resultCountSlot != null && (
        <span aria-live="polite">{resultCountSlot}</span>
      )}
    </>
  );
}
