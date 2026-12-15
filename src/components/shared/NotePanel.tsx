import { useId, useState, type ReactNode } from "react";
import { AlertTriangle, ChevronDown, Info } from "lucide-react";

interface NotePanelProps {
  title: string;
  children: ReactNode;
  className?: string;
  variant?: "info" | "warning";
  /**
   * Long caveats collapse behind a toggle on small screens (expanded by
   * default on wider viewports). The toggle is a real button with
   * aria-expanded/aria-controls, so keyboard users can open it anywhere.
   */
  collapsible?: boolean;
}

const variantClasses = {
  info: {
    panel:
      "border-orange-200 bg-orange-50 dark:border-orange-900/60 dark:bg-orange-950/20",
    title: "text-orange-700 dark:text-orange-300",
    Icon: Info,
  },
  warning: {
    panel:
      "border-amber-300 bg-amber-50 dark:border-amber-800/60 dark:bg-amber-950/20",
    title: "text-amber-800 dark:text-amber-300",
    Icon: AlertTriangle,
  },
} as const;

/**
 * Warm note panel used for design and reading-context notes. The warning
 * variant carries an icon and stronger tone so caveats are not colour-only.
 */
export function NotePanel({
  title,
  children,
  className = "",
  variant = "info",
  collapsible = false,
}: NotePanelProps) {
  const bodyId = useId();
  const { panel, title: titleClass, Icon } = variantClasses[variant];
  const [expanded, setExpanded] = useState(() => {
    if (typeof window === "undefined" || !window.matchMedia) return true;
    return window.matchMedia("(min-width: 640px)").matches;
  });

  const heading = (
    <span className="inline-flex items-center gap-[3px]">
      <Icon size={14} aria-hidden="true" className="shrink-0" />
      {title}
    </span>
  );

  return (
    <section
      className={`mt-5 rounded-[14px] border px-4 py-3.5 ${panel} ${className}`}
    >
      {collapsible ? (
        <h2 className={`text-[13px] font-bold ${titleClass}`}>
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={bodyId}
            onClick={() => setExpanded((value) => !value)}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-[7px] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
          >
            {heading}
            <ChevronDown
              size={15}
              aria-hidden="true"
              className={`shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`}
            />
          </button>
        </h2>
      ) : (
        <h2 className={`text-[13px] font-bold ${titleClass}`}>{heading}</h2>
      )}
      <div
        id={bodyId}
        hidden={collapsible && !expanded}
        className="mt-1.5 text-[13px] leading-relaxed text-stone-700 dark:text-stone-300"
      >
        {children}
      </div>
    </section>
  );
}
