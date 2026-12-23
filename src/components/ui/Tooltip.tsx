import { cloneElement, useId, useState, type ReactElement } from "react";

interface TooltipProps {
  /** Tooltip body text. Must never be the only place essential content lives. */
  label: string;
  children: ReactElement;
  /** Placement of the bubble relative to the trigger. */
  side?: "top" | "bottom";
}

type Handler<E> = (event: E) => void;

interface TriggerProps {
  "aria-describedby"?: string;
  onMouseEnter?: Handler<React.MouseEvent>;
  onMouseLeave?: Handler<React.MouseEvent>;
  onFocus?: Handler<React.FocusEvent>;
  onBlur?: Handler<React.FocusEvent>;
  onKeyDown?: Handler<React.KeyboardEvent>;
}

/**
 * APG tooltip pattern (CMP-01): shows on hover and on focus, stays while the
 * pointer is over the trigger or the bubble itself (WCAG 1.4.13 hoverable),
 * dismisses with Escape without moving focus, and merges its id into the
 * trigger's existing aria-describedby instead of replacing it.
 *
 * The tooltip never receives focus. Essential information must also be
 * reachable without hover (visible text, aria-label, or a details view).
 */
export function Tooltip({ label, children, side = "top" }: TooltipProps) {
  const tooltipId = useId();
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const childProps = children.props as TriggerProps;
  const describedBy = [
    childProps["aria-describedby"],
    visible ? tooltipId : undefined,
  ]
    .filter(Boolean)
    .join(" ");

  function show() {
    setDismissed(false);
    setVisible(true);
  }

  function hide() {
    setVisible(false);
  }

  const triggerProps: TriggerProps = {
    "aria-describedby": describedBy || undefined,
    onMouseEnter: (e) => {
      childProps.onMouseEnter?.(e);
      show();
    },
    onMouseLeave: (e) => {
      // Do not hide here: the pointer may be moving onto the bubble, which
      // the wrapper's mouse-leave handles (hoverable per WCAG 1.4.13).
      childProps.onMouseLeave?.(e);
    },
    onFocus: (e) => {
      childProps.onFocus?.(e);
      if (!dismissed) show();
    },
    onBlur: (e) => {
      childProps.onBlur?.(e);
      hide();
    },
    onKeyDown: (e) => {
      childProps.onKeyDown?.(e);
      if (e.key === "Escape") {
        // Dismiss only; focus stays on the trigger per APG.
        setDismissed(true);
        setVisible(false);
      }
    },
  };

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={show}
      onMouseLeave={hide}
    >
      {cloneElement(
        children,
        triggerProps as unknown as Partial<Parameters<typeof cloneElement>[1]> &
          Record<string, unknown>
      )}
      {visible && (
        <span
          id={tooltipId}
          role="tooltip"
          onMouseEnter={show}
          className={`pointer-events-auto absolute left-1/2 z-50 w-max max-w-[240px] -translate-x-1/2 rounded-[9px] bg-stone-900 px-2 py-1.5 text-[12px] leading-snug text-stone-50 shadow-lg dark:bg-stone-100 dark:text-stone-900 ${
            side === "top" ? "bottom-full mb-1.5" : "top-full mt-1.5"
          }`}
        >
          {label}
        </span>
      )}
    </span>
  );
}
