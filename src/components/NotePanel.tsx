import type { ReactNode } from "react";

interface NotePanelProps {
  title: string;
  children: ReactNode;
  className?: string;
}

/**
 * Warm orange note panel from the prototype, used for design and
 * reading-context notes.
 */
export function NotePanel({ title, children, className = "" }: NotePanelProps) {
  return (
    <section
      className={`mt-7 rounded-[14px] border border-orange-200 bg-orange-50 px-4 py-3.5 dark:border-orange-900/60 dark:bg-orange-950/20 ${className}`}
    >
      <h2 className="text-[13px] font-bold text-orange-700 dark:text-orange-300">
        {title}
      </h2>
      <div className="mt-1.5 text-[13px] leading-relaxed text-stone-700 dark:text-stone-300">
        {children}
      </div>
    </section>
  );
}
