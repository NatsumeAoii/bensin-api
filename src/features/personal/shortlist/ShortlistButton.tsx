import { useLocation } from "react-router";
import { BookmarkPlus, Check } from "lucide-react";
import type { LocationRecord } from "@/types/locations/location";
import {
  useShortlistStore,
  shortlistEntryId,
} from "@/features/personal/shortlist/shortlist-store";
import { useToast } from "@/components/ui";
import { useTranslation } from "@/i18n";

interface ShortlistButtonProps {
  record: LocationRecord;
}

/**
 * Save/remove toggle for the location sheet (ST-07 UI entry point). The
 * snapshot is text-only: title, kind, address, city, province, and the
 * page it was saved from. Removal is undoable via toast.
 */
export function ShortlistButton({ record }: ShortlistButtonProps) {
  const { t } = useTranslation();
  const { push } = useToast();
  const { pathname } = useLocation();
  const entries = useShortlistStore((s) => s.entries);
  const addEntry = useShortlistStore((s) => s.addEntry);
  const removeEntry = useShortlistStore((s) => s.removeEntry);
  const undoRemove = useShortlistStore((s) => s.undoRemove);

  const id = shortlistEntryId(pathname, record.shareKey);
  const saved = entries.some((entry) => entry.id === id);

  function handleClick() {
    if (saved) {
      removeEntry(id);
      push({
        message: t("shortlist.removed", { title: record.title }),
        variant: "success",
        action: { label: t("common.undo"), onClick: undoRemove },
      });
      return;
    }
    const created = addEntry({
      shareKey: record.shareKey,
      family: record.family,
      title: record.title,
      kind: record.kind,
      address: record.address,
      city: record.city,
      province: record.province,
      pagePath: pathname,
    });
    if (created) {
      push({ message: t("shortlist.saved"), variant: "success" });
    } else {
      push({ message: t("shortlist.atCap", { count: 100 }), variant: "error" });
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={saved}
      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[9px] border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-bold text-stone-700 transition-colors hover:border-stone-300 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:bg-stone-800 dark:hover:text-white"
    >
      {saved ? (
        <Check size={13} aria-hidden="true" className="text-orange-600" />
      ) : (
        <BookmarkPlus size={13} aria-hidden="true" />
      )}
      {saved ? t("shortlist.removeSaved") : t("shortlist.saveAction")}
    </button>
  );
}
