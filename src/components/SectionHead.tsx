import type { ReactNode } from "react";

interface SectionHeadProps {
  title: string;
  hint?: string;
  action?: ReactNode;
  id?: string;
}

/**
 * Prototype-style section heading: bold title, muted hint, optional action.
 */
export function SectionHead({ title, hint, action, id }: SectionHeadProps) {
  return (
    <div className="mb-3.5 flex flex-wrap items-baseline gap-2">
      <h2
        id={id}
        className="text-[19px] font-bold tracking-tight text-stone-900 dark:text-white"
      >
        {title}
      </h2>
      {hint && (
        <span className="text-[13px] text-stone-500 dark:text-stone-400">
          {hint}
        </span>
      )}
      {action && <span className="ml-auto">{action}</span>}
    </div>
  );
}
