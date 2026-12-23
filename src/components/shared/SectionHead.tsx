import type { ReactNode } from "react";

interface SectionHeadProps {
  title: string;
  hint?: string;
  action?: ReactNode;
  id?: string;
  /** Heading level under PageHeader's h1. Defaults to h2; never skip levels. */
  level?: 2 | 3;
}

/**
 * Section heading (CMPX-18): h2 by default under the page h1, optional h3
 * for subsections, muted hint, optional action slot.
 */
export function SectionHead({
  title,
  hint,
  action,
  id,
  level = 2,
}: SectionHeadProps) {
  const className =
    level === 2
      ? "text-[19px] font-bold tracking-tight text-stone-900 dark:text-white"
      : "text-[15px] font-bold tracking-tight text-stone-900 dark:text-white";
  const heading =
    level === 2 ? (
      <h2 id={id} className={className}>
        {title}
      </h2>
    ) : (
      <h3 id={id} className={className}>
        {title}
      </h3>
    );

  return (
    <div className="mb-2.5 flex flex-wrap items-baseline gap-0.5">
      {heading}
      {hint && (
        <span className="text-[13px] text-stone-500 dark:text-stone-400">
          {hint}
        </span>
      )}
      {action && <span className="ml-auto">{action}</span>}
    </div>
  );
}
