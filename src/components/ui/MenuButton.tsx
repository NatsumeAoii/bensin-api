import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface MenuOption {
  value: string;
  label: string;
  icon?: LucideIcon;
}

interface MenuButtonProps {
  /** Accessible name for the trigger button (includes the current value). */
  ariaLabel: string;
  /** Trigger content — icon and/or visible current-value text. */
  children: ReactNode;
  options: MenuOption[];
  value: string;
  onSelect: (value: string) => void;
  className?: string;
}

/**
 * Small single-select menu button shared by the locale and theme toggles
 * (CMPX-05/06). Keyboard contract: ArrowUp/ArrowDown move between options,
 * Home/End jump, Escape closes and returns focus to the trigger, Tab
 * closes, typing a letter jumps to the next matching option. Outside
 * click closes. The current value is visible on the trigger itself.
 */
export function MenuButton({
  ariaLabel,
  children,
  options,
  value,
  onSelect,
  className,
}: MenuButtonProps) {
  const [open, setOpen] = useState(false);
  const buttonId = useId();
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (!open) return;
    const selectedIndex = Math.max(
      0,
      options.findIndex((o) => o.value === value)
    );
    optionRefs.current[selectedIndex]?.focus();

    function onPointerDown(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open, options, value]);

  function close(returnFocus = false) {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  }

  function focusOption(index: number) {
    const wrapped = (index + options.length) % options.length;
    optionRefs.current[wrapped]?.focus();
  }

  function handleMenuKeyDown(e: React.KeyboardEvent) {
    const current = optionRefs.current.indexOf(
      document.activeElement as HTMLButtonElement
    );
    if (e.key === "Escape") {
      e.preventDefault();
      close(true);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      focusOption(current + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      focusOption(current - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      focusOption(0);
    } else if (e.key === "End") {
      e.preventDefault();
      focusOption(options.length - 1);
    } else if (e.key === "Tab") {
      close();
    } else if (e.key.length === 1) {
      const letter = e.key.toLowerCase();
      const start = current + 1;
      for (let i = 0; i < options.length; i++) {
        const idx = (start + i) % options.length;
        if (options[idx].label.toLowerCase().startsWith(letter)) {
          e.preventDefault();
          focusOption(idx);
          break;
        }
      }
    }
  }

  return (
    <div ref={rootRef} className="relative inline-flex">
      <button
        ref={buttonRef}
        id={buttonId}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) close(true);
        }}
        className={className}
      >
        {children}
      </button>
      {open && (
        <ul
          id={menuId}
          role="menu"
          aria-labelledby={buttonId}
          onKeyDown={handleMenuKeyDown}
          className="animate-enter-drop absolute right-0 top-full z-[300] mt-2 min-w-[176px] rounded-[12px] border border-stone-200 bg-white p-1.5 shadow-lg dark:border-stone-700 dark:bg-stone-900"
        >
          {options.map((option, index) => {
            const Icon = option.icon;
            const selected = option.value === value;
            return (
              <li key={option.value} role="none">
                <button
                  ref={(el) => {
                    optionRefs.current[index] = el;
                  }}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  tabIndex={-1}
                  onClick={() => {
                    onSelect(option.value);
                    close(true);
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-[9px] px-3 py-2.5 text-left text-[13px] font-semibold text-stone-700 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  {Icon && <Icon size={16} aria-hidden="true" />}
                  <span className="flex-1">{option.label}</span>
                  {selected && (
                    <Check
                      size={15}
                      aria-hidden="true"
                      className="text-orange-600 dark:text-orange-400"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
