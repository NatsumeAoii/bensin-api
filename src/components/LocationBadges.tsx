import type { LocationBadge, LocationBadgeTone } from "@/types/location";

const toneClass: Record<LocationBadgeTone, string> = {
  accent:
    "bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300",
  accent2: "bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300",
  good: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  warn: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  neutral: "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300",
};

interface LocationBadgesProps {
  badges: LocationBadge[];
  className?: string;
}

export function LocationBadges({
  badges,
  className = "",
}: LocationBadgesProps) {
  if (badges.length === 0) return null;

  return (
    <div className={`flex flex-wrap gap-1 ${className}`}>
      {badges.map((badge) => (
        <span
          key={`${badge.label}-${badge.tone}`}
          className={`inline-flex items-center rounded-full px-2 py-[3px] text-[11px] font-semibold ${toneClass[badge.tone]}`}
        >
          {badge.label}
        </span>
      ))}
    </div>
  );
}
