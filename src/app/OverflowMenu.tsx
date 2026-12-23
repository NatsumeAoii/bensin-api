import {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
  type ReactNode,
} from "react";
import { NavLink, useLocation } from "react-router";
import { Check, ChevronDown, MoreHorizontal } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useTranslation } from "@/i18n";
import type { TranslationKey } from "@/i18n";
import { hasModifierKey, isComposingEvent } from "@/utils/keyboard";

export interface NavItem {
  to: string;
  label: TranslationKey;
  icon: LucideIcon;
  end?: boolean;
  /** Optional count badge (e.g. unread watchlist changes). */
  badgeCount?: number;
}

interface OverflowMenuProps {
  items: NavItem[];
  /** Label key for the trigger button aria-label */
  triggerLabel: TranslationKey;
}

const PANEL_BASE =
  "z-50 min-w-[224px] overflow-hidden rounded-xl border border-stone-200 bg-white p-1.5 shadow-[0_16px_40px_-12px_rgba(28,25,23,0.28)] dark:border-stone-700 dark:bg-stone-900";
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
      ? "absolute right-0 bottom-full mb-2"
      : "absolute right-0 top-full mt-2"
    : flipped
      ? "absolute top-full left-1/2 mt-2 -translate-x-1/2"
      : "absolute bottom-full left-1/2 mb-2 -translate-x-1/2";
  // Enter from the trigger side: drop when opening below it, rise when above.
  const enterClass =
    isDesktop !== flipped ? "animate-enter-drop" : "animate-enter-rise";

  // The trigger must show when the current page lives inside this menu,
  // otherwise users cannot tell where they are with the menu closed.
  const { pathname } = useLocation();
  const hasActiveItem = items.some((item) => matchesNavItem(item, pathname));
  const badgeTotal = items.reduce((sum, item) => sum + (item.badgeCount ?? 0), 0);
  const mobileChipActive = hasActiveItem || open;

  const triggerContent: ReactNode = isDesktop ? (
    <span className="inline-flex items-center gap-1.5">
      {t(triggerLabel)}
      {badgeTotal > 0 && !open && (
        <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-orange-100 px-1 py-0.5 text-[10px] font-bold leading-none text-orange-700 dark:bg-orange-950/60 dark:text-orange-300">
          {badgeTotal > 99 ? "99+" : badgeTotal}
        </span>
      )}
      <ChevronDown
        size={14}
        aria-hidden="true"
        className={`transition-transform duration-200 ease-out motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
      />
    </span>
  ) : (
    <span className="flex flex-col items-center gap-1">
      <span
        className={`relative flex h-7 items-center justify-center rounded-full px-3 transition-all duration-200 ease-out motion-reduce:transition-none ${
          mobileChipActive
            ? "bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300"
            : "text-stone-500 dark:text-stone-400"
        }`}
      >
        <MoreHorizontal size={20} aria-hidden="true" />
        {badgeTotal > 0 && !open && (
          <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-[16px] items-center justify-center rounded-full bg-orange-600 px-0.5 py-0.5 text-[9px] font-bold leading-none text-white">
            {badgeTotal > 9 ? "9+" : badgeTotal}
          </span>
        )}
      </span>
      <span
        className={`text-[10px] transition-colors duration-150 motion-reduce:transition-none ${
          hasActiveItem
            ? "font-bold text-orange-700 dark:text-orange-400"
            : "font-medium text-stone-500 dark:text-stone-400"
        }`}
      >
        {t(triggerLabel)}
      </span>
    </span>
  );

  const desktopTriggerTone = open
    ? "bg-stone-100 font-semibold text-stone-900 dark:bg-stone-800 dark:text-white"
    : hasActiveItem
      ? "font-semibold text-orange-700 dark:text-orange-400"
      : "font-medium text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white";
  const desktopTriggerBar =
    "after:absolute after:inset-x-4 after:bottom-[7px] after:h-[2px] after:origin-left after:rounded-full after:bg-orange-600 after:transition-transform after:duration-200 after:ease-out motion-reduce:after:transition-none " +
    (hasActiveItem ? "after:scale-x-100" : "after:scale-x-0");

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
            ? `relative inline-flex min-h-[44px] items-center rounded-md px-4 text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${desktopTriggerTone} ${desktopTriggerBar}`
            : mobileTriggerClass()
        }
      >
        {triggerContent}
      </button>

      {open && (
        <div
          ref={panelRef}
          role="menu"
          className={`max-h-[calc(100dvh-6rem)] overflow-y-auto ${panelAnchor} ${enterClass} ${PANEL_BASE}`}
        >
          {items.map((item) => {
            const Icon = item.icon;
            const badge =
              typeof item.badgeCount === "number" && item.badgeCount > 0 ? (
                <span className="ml-auto inline-flex min-w-[20px] items-center justify-center rounded-full bg-orange-100 px-1 py-0.5 text-[10px] font-bold leading-none text-orange-700 dark:bg-orange-950/60 dark:text-orange-300">
                  {item.badgeCount > 99 ? "99+" : item.badgeCount}
                </span>
              ) : null;
            if (isDesktop) {
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  role="menuitem"
                  end={item.end}
                  className={menuItemClass}
                  onClick={() => close(true)}
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        size={16}
                        aria-hidden="true"
                        className={`shrink-0 ${
                          isActive
                            ? "text-orange-600 dark:text-orange-400"
                            : "text-stone-500 dark:text-stone-400"
                        }`}
                      />
                      <span className="flex-1 text-left">{t(item.label)}</span>
                      {badge}
                      {isActive && (
                        <Check
                          size={15}
                          aria-hidden="true"
                          className="shrink-0 text-orange-600 dark:text-orange-400"
                        />
                      )}
                    </>
                  )}
                </NavLink>
              );
            }
            return (
              <NavLink
                key={item.to}
                to={item.to}
                role="menuitem"
                end={item.end}
                className={menuItemClass}
                onClick={() => close(true)}
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      size={16}
                      aria-hidden="true"
                      className={`shrink-0 ${
                        isActive
                          ? "text-orange-600 dark:text-orange-400"
                          : "text-stone-500 dark:text-stone-400"
                      }`}
                    />
                    <span
                      className="flex-1 text-left"
                      aria-current={isActive ? "page" : undefined}
                    >
                      {t(item.label)}
                    </span>
                    {badge}
                    {isActive && (
                      <Check
                        size={15}
                        aria-hidden="true"
                        className="shrink-0 text-orange-600 dark:text-orange-400"
                      />
                    )}
                  </>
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

/** Whether a nav item owns the current pathname (section highlighting). */
function matchesNavItem(item: NavItem, pathname: string): boolean {
  if (item.end || item.to === "/") return pathname === item.to;
  return pathname === item.to || pathname.startsWith(`${item.to}/`);
}

function menuItemClass({ isActive }: { isActive: boolean }): string {
  const base =
    "flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-orange-600";
  const active =
    "bg-orange-50 font-semibold text-orange-800 dark:bg-orange-950/40 dark:text-orange-300";
  const inactive =
    "font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-white";
  return `${base} ${isActive ? active : inactive}`;
}

function mobileTriggerClass(): string {
  return "flex min-h-[44px] min-w-[56px] flex-col items-center justify-center rounded-xl px-2 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600";
}
