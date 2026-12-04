interface StatCardProps {
  label: string;
  value: string;
  foot: string;
}

/**
 * Prototype stat card: flat stone surface, orange top accent, uppercase
 * label, large tabular value, muted footnote.
 */
export function StatCard({ label, value, foot }: StatCardProps) {
  return (
    <div className="relative overflow-hidden rounded-[14px] border border-stone-200 bg-stone-50 px-4 py-4 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none">
      <div
        className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-orange-500 to-orange-600 opacity-90"
        aria-hidden="true"
      />
      <p className="text-[11.5px] font-bold uppercase tracking-[0.055em] text-stone-500 dark:text-stone-400">
        {label}
      </p>
      <p className="mt-1.5 text-[27px] font-extrabold tracking-tight text-stone-900 tabular-nums dark:text-white">
        {value}
      </p>
      <p className="mt-0.5 text-[12.5px] text-stone-500 dark:text-stone-400">
        {foot}
      </p>
    </div>
  );
}
