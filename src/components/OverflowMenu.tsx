import {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
  type ReactNode,
} from "react";
import { NavLink, useLocation } from "react-router";
import { MoreHorizontal } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useTranslation } from "@/i18n";
import type { TranslationKey } from "@/i18n";
import { hasModifierKey, isComposingEvent } from "@/utils/keyboard";

export interface NavItem {
  to: string;
  label: TranslationKey;
  icon: LucideIcon;
  end?: boolean;
}

interface OverflowMenuProps {
  items: NavItem[];
  /** Label key for the trigger button aria-label */
  triggerLabel: TranslationKey;
}

const PANEL_BASE =
  "z-50 min-w-[160px] overflow-hidden rounded-[14px] border border-stone-200 bg-stone-50 shadow-[0_4px_16px_-4px_rgba(28,25,23,0.10),0_2px_6px_-2px_rgba(28,25,23,0.06)] dark:border-stone-700 dark:bg-stone-900 dark:shadow-none";
const TYPEAHEAD_RESET_MS = 500;
const VIEWPORT_MARGIN_PX = 8;

type MenuVariant = "desktop" | "mobile";

/**
 * Shared open/close + keyboard behaviour for both overflow menus (S12):
 * Escape returns focus to the trigger, arrows wrap, Home/End jump,
 * Tab closes without stealing focus, printable keys typeahead through the
 * labels, outside click and route changes close, and the panel flips to
 * the other side of the trigger when it would overflow the viewport
 * (CMPX-10). `desktop` anchors below by default; `mobile` above.
 */
function useOverflowMenu(labels: string[], variant: MenuVariant) {
  const [open, setOpen] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const pendingFocusRef = useRef<"first" | "last" | null>(null);
  const typeaheadRef = useRef<{
    buffer: string;
    timer: ReturnType<typeof setTimeout> | null;
  }>({
    buffer: "",
    timer: null,
  });
  const location = useLocation();

  /** Close and (by default) return focus to the trigger — Escape/select. */
  const close = useCallback((returnFocus = true) => {
    setOpen(false);
    setFlipped(false);
    if (returnFocus) buttonRef.current?.focus();
  }, []);

  const toggle = useCallback(() => {
    setFlipped(false);
    setOpen((prev) => !prev);
  }, []);

  // Close on route change — setState in effect is correct here because
  // location changes are an external event, not a cascading render.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- route change is an external event, not a cascading render */
    setOpen(false);
    setFlipped(false);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [location.pathname]);

  // Close on outside click. Focus is deliberately NOT stolen back to the
  // trigger: the user clicked somewhere else on purpose.
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setFlipped(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  // Viewport-edge flip: measure the freshly mounted panel and anchor it to
  // the other side of the trigger when it would leave the viewport.
  useLayoutEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    if (variant === "desktop") {
      if (rect.bottom > viewportHeight - VIEWPORT_MARGIN_PX && rect.top > 120) {
        setFlipped(true);
      }
    } else if (
      rect.top < VIEWPORT_MARGIN_PX &&
      viewportHeight - rect.bottom > 120
    ) {
      setFlipped(true);
    }
  }, [open, variant]);

  // Focus the first/last item when opened from the trigger with arrows.
  useEffect(() => {
    if (!open || !pendingFocusRef.current) return;
    const menuItems =
      containerRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]');
    if (menuItems?.length) {
      const target =
        pendingFocusRef.current === "first"
          ? menuItems[0]
          : menuItems[menuItems.length - 1];
      target.focus();
    }
    pendingFocusRef.current = null;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const typeaheadState = typeaheadRef.current;

    function menuItems(): HTMLElement[] {
      return Array.from(
        containerRef.current?.querySelectorAll<HTMLElement>(
          '[role="menuitem"]'
        ) ?? []
      );
    }

    function focusItem(index: number) {
      const items = menuItems();
      if (items.length === 0) return;
      const wrapped = ((index % items.length) + items.length) % items.length;
      items[wrapped].focus();
    }

    function typeahead(char: string) {
      const state = typeaheadState;
      if (state.timer) clearTimeout(state.timer);
      state.buffer += char.toLowerCase();
      state.timer = setTimeout(() => {
        state.buffer = "";
        state.timer = null;
      }, TYPEAHEAD_RESET_MS);

      const items = menuItems();
      if (items.length === 0) return;
      const current = items.indexOf(document.activeElement as HTMLElement);
      // Repeating one key cycles through its matches (standard menu
      // behaviour); otherwise match the whole typed prefix.
      const repeated = state.buffer
        .split("")
        .every((c) => c === state.buffer[0]);
      const prefix = repeated ? state.buffer[0] : state.buffer;
      for (let step = 1; step <= items.length; step++) {
        const idx = (current + step) % items.length;
        const label = (labels[idx] ?? items[idx].textContent ?? "")
          .trim()
          .toLowerCase();
        if (label.startsWith(prefix)) {
          items[idx].focus();
          return;
        }
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        close(true);
        return;
      }
      if (e.key === "Tab") {
        // Tab-out close: let focus move on naturally to the next control.
        close(false);
        return;
      }
      if (isComposingEvent(e) || hasModifierKey(e)) return;

      const items = menuItems();
      if (items.length === 0) return;
      const current = items.indexOf(document.activeElement as HTMLElement);

      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          focusItem(current + 1);
          break;
        case "ArrowUp":
          e.preventDefault();
          focusItem(current - 1 < 0 ? items.length - 1 : current - 1);
          break;
        case "Home":
          e.preventDefault();
          focusItem(0);
          break;
        case "End":
          e.preventDefault();
          focusItem(items.length - 1);
          break;
        default:
          if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            typeahead(e.key);
          }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (typeaheadState.timer) clearTimeout(typeaheadState.timer);
      typeaheadState.timer = null;
      typeaheadState.buffer = "";
    };
  }, [open, close, labels]);

  /** Arrow keys on the closed trigger open the menu at the edge item. */
  const handleTriggerKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (open) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        pendingFocusRef.current = "first";
        setOpen(true);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        pendingFocusRef.current = "last";
        setOpen(true);
      }
    },
    [open]
  );

  return {
    open,
    flipped,
    containerRef,
    panelRef,
    buttonRef,
    toggle,
    close,
    handleTriggerKeyDown,
  };
}

interface OverflowMenuCoreProps extends OverflowMenuProps {
  variant: MenuVariant;
}

function OverflowMenuCore({
  items,
  triggerLabel,
  variant,
}: OverflowMenuCoreProps) {
  const { t } = useTranslation();
  const labels = items.map((item) => t(item.label));
  const {
    open,
    flipped,
    containerRef,
    panelRef,
    buttonRef,
    toggle,
    close,
    handleTriggerKeyDown,
  } = useOverflowMenu(labels, variant);

  const isDesktop = variant === "desktop";
  const panelAnchor = isDesktop
    ? flipped
      ? "absolute right-0 bottom-full mb-1"
      : "absolute right-0 top-full mt-1"
    : flipped
      ? "absolute top-full left-1/2 mt-2 -translate-x-1/2"
      : "absolute bottom-full left-1/2 mb-2 -translate-x-1/2";

  const triggerContent: ReactNode = isDesktop ? (
    <span className="inline-flex items-center gap-2">
      <MoreHorizontal size={16} aria-hidden="true" />
      {t(triggerLabel)}
    </span>
  ) : (
    <span className="flex flex-col items-center gap-0.5">
      <MoreHorizontal size={20} aria-hidden="true" />
      <span className="text-[10px] font-semibold">{t(triggerLabel)}</span>
    </span>
  );

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        onKeyDown={handleTriggerKeyDown}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={t(triggerLabel)}
        className={
          isDesktop
            ? desktopNavClass({ isActive: false })
            : mobileNavClass({ isActive: false })
        }
      >
        {triggerContent}
      </button>

      {open && (
        <div
          ref={panelRef}
          role="menu"
          className={`max-h-[calc(100dvh-6rem)] overflow-y-auto ${panelAnchor} ${PANEL_BASE}`}
        >
          {items.map((item) => {
            const Icon = item.icon;
            if (isDesktop) {
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  role="menuitem"
                  end={item.end}
                  className={({ isActive }) =>
                    `flex min-h-[40px] items-center gap-2 px-4 py-2.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                      isActive
                        ? "bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900"
                        : "text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-white"
                    }`
                  }
                  onClick={() => close(true)}
                >
                  <Icon size={16} aria-hidden="true" />
                  {t(item.label)}
                </NavLink>
              );
            }
            return (
              <NavLink
                key={item.to}
                to={item.to}
                role="menuitem"
                end={item.end}
                className={desktopNavClass}
                onClick={() => close(true)}
              >
                {({ isActive }) => (
                  <span
                    className="inline-flex items-center gap-2"
                    aria-current={isActive ? "page" : undefined}
                  >
                    <Icon size={16} aria-hidden="true" />
                    {t(item.label)}
                  </span>
                )}
              </NavLink>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Overflow/dropdown menu for secondary nav items.
 * Desktop: dropdown anchored to trigger button.
 * Mobile: rendered inline in mobile bottom nav context.
 */
export function OverflowMenu(props: OverflowMenuProps) {
  return <OverflowMenuCore {...props} variant="mobile" />;
}

/**
 * Desktop overflow trigger in the header nav.
 */
export function DesktopOverflowMenu(props: OverflowMenuProps) {
  return <OverflowMenuCore {...props} variant="desktop" />;
}

function desktopNavClass({ isActive }: { isActive: boolean }): string {
  const base =
    "inline-flex min-h-[36px] items-center gap-2 rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600";
  const active =
    "bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900";
  const inactive =
    "text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-white";
  return `${base} ${isActive ? active : inactive}`;
}

function mobileNavClass({ isActive }: { isActive: boolean }): string {
  const base =
    "flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-4 py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600";
  const active =
    "bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900";
  const inactive = "text-stone-500 dark:text-stone-400";
  return `${base} ${isActive ? active : inactive}`;
}
