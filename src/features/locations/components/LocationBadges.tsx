import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Tag,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type {
  LocationBadge,
  LocationBadgeTone,
} from "@/types/locations/location";

const toneClass: Record<LocationBadgeTone, string> = {
  accent:
    "bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300",
  accent2: "bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300",
  good: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  warn: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  neutral: "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300",
};

/**
 * Tone → icon. Every badge carries an icon *and* its text label, so meaning
 * never depends on colour alone (CMPX-24).
 */
const toneIcon: Record<LocationBadgeTone, LucideIcon> = {
  accent: Zap,
  accent2: Info,
  good: CheckCircle2,
  warn: AlertTriangle,
  neutral: Tag,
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
    <div className={`flex flex-wrap gap-[3px] ${className}`}>
      {badges.map((badge) => {
        const Icon = toneIcon[badge.tone];
        return (
          <span
            key={`${badge.label}-${badge.tone}`}
            className={`inline-flex items-center gap-[3px] rounded-full px-1.5 py-[3px] text-[11px] font-semibold ${toneClass[badge.tone]}`}
          >
            <Icon size={11} aria-hidden="true" className="shrink-0" />
            {badge.label}
          </span>
        );
      })}
    </div>
  );
}
