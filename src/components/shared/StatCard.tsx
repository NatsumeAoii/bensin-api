import { Info, Minus, TrendingDown, TrendingUp } from "lucide-react";
import { Tooltip } from "@/components/ui";
import { useTranslation } from "@/i18n";

export interface StatCardDelta {
  /** Pre-formatted delta text, e.g. "+Rp 150 (+1,2%)". */
  text: string;
  direction: "up" | "down" | "flat";
}

interface StatCardProps {
  label: string;
  value: string;
  foot?: string;
  /** Trend line with icon and text, never colour alone. */
  delta?: StatCardDelta;
  /** Definition shown via a focusable info tooltip next to the label. */
  definition?: string;
}

const deltaIcons = {
  up: TrendingUp,
  down: TrendingDown,
  flat: Minus,
} as const;

const deltaClasses = {
  up: "text-red-600 dark:text-red-400",
  down: "text-emerald-600 dark:text-emerald-400",
  flat: "text-stone-500 dark:text-stone-400",
} as const;

/**
 * Prototype stat card: flat stone surface, orange top accent, uppercase
 * label, large tabular value, muted footnote. Optional delta trend and a
 * definition tooltip keep terms like "cakupan" explained in place.
 */
export function StatCard({
  label,
  value,
  foot,
  delta,
  definition,
}: StatCardProps) {
  const { t } = useTranslation();
  const DeltaIcon = delta ? deltaIcons[delta.direction] : null;

  const labelRow = (
    <p className="flex items-center gap-[3px] text-[11.5px] font-bold uppercase tracking-[0.055em] text-stone-500 dark:text-stone-400">
      {label}
      {definition && (
        <Tooltip label={definition}>
          <button
            type="button"
            aria-label={t("stat.definitionLabel", { label })}
            className="relative inline-flex h-5 w-5 items-center justify-center rounded-full after:absolute after:-inset-3 after:content-[''] text-stone-500 transition-colors hover:text-orange-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-orange-600 dark:text-stone-500 dark:hover:text-orange-400"
          >
            <Info size={13} aria-hidden="true" />
          </button>
        </Tooltip>
      )}
    </p>
  );

  return (
    <div className="relative overflow-hidden rounded-[14px] border border-stone-200 bg-stone-50 px-2.5 py-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none">
      <div
        className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-orange-500 to-orange-600 opacity-90"
        aria-hidden="true"
      />
      {labelRow}
      <p className="mt-1 text-[27px] font-extrabold tracking-tight text-stone-900 tabular-nums dark:text-white">
        {value}
      </p>
      {delta && DeltaIcon && (
        <p
          className={`mt-0.5 flex items-center gap-[3px] text-[12.5px] font-semibold ${deltaClasses[delta.direction]}`}
        >
          <DeltaIcon size={13} aria-hidden="true" className="shrink-0" />
          {delta.text}
        </p>
      )}
      {foot && (
        <p className="mt-0.5 text-[12.5px] text-stone-500 dark:text-stone-400">
          {foot}
        </p>
      )}
    </div>
  );
}
