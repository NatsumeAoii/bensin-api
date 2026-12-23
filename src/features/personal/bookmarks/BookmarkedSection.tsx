import { useState } from "react";
import { Link } from "react-router";
import { Bookmark, Trash2, X } from "lucide-react";
import { useBookmarkStore } from "@/features/personal/bookmarks/bookmark-store";
import { ConfirmDialog, useToast } from "@/components/ui";
import { useTranslation } from "@/i18n";

interface BookmarkedSectionProps {
  /** Map of slug → province name for display */
  provinceNames: Record<string, string>;
}

export function BookmarkedSection({ provinceNames }: BookmarkedSectionProps) {
  const { t } = useTranslation();
  const { push } = useToast();
  const bookmarks = useBookmarkStore((s) => s.bookmarks);
  const clearAll = useBookmarkStore((s) => s.clearAll);
  const restoreCleared = useBookmarkStore((s) => s.restoreCleared);
  const toggleBookmark = useBookmarkStore((s) => s.toggleBookmark);
  const undoRemove = useBookmarkStore((s) => s.undoRemove);
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (bookmarks.length === 0) return null;

  function handleClearAll() {
    clearAll();
    setConfirmOpen(false);
    push({
      message: t("bookmark.cleared"),
      variant: "success",
      action: { label: t("common.undo"), onClick: restoreCleared },
    });
  }

  function handleRemove(slug: string) {
    const name = provinceNames[slug] ?? slug;
    if (toggleBookmark(slug) === "removed") {
      push({
        message: t("bookmark.removed", { name }),
        variant: "success",
        action: { label: t("common.undo"), onClick: undoRemove },
      });
    }
  }

  return (
    <section className="mb-3" aria-label={t("bookmark.section")}>
      <div className="mb-2 flex items-center gap-0.5">
        <Bookmark size={15} className="text-orange-500" aria-hidden="true" />
        <h2 className="text-[13.5px] font-bold text-stone-800 dark:text-stone-200">
          {t("bookmark.section")}
        </h2>
        <span className="rounded-full bg-orange-50 px-1.5 py-0.5 text-[10px] font-bold text-orange-700 dark:bg-orange-950/40 dark:text-orange-300">
          {t("bookmark.count", { count: bookmarks.length })}
        </span>
        <div className="flex-1" />
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="inline-flex min-h-[44px] min-w-[44px] items-center gap-[3px] rounded-lg px-1.5 text-xs font-medium text-stone-500 transition-colors hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-400 dark:hover:text-red-400"
        >
          <Trash2 size={12} aria-hidden="true" />
          {t("bookmark.clearAll")}
        </button>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title={t("bookmark.clearConfirm")}
        confirmLabel={t("bookmark.clearAll")}
        cancelLabel={t("common.cancel")}
        destructive
        onConfirm={handleClearAll}
        onCancel={() => setConfirmOpen(false)}
      />

      <div className="flex gap-0.5 overflow-x-auto pb-1.5 scrollbar-thin">
        {bookmarks.map((slug) => {
          const name = provinceNames[slug] ?? slug;
          return (
            <span
              key={slug}
              className="inline-flex shrink-0 items-center rounded-full border border-stone-200 bg-stone-50 transition-colors hover:border-stone-300 dark:border-stone-700 dark:bg-stone-900 dark:hover:border-stone-600"
            >
              <Link
                to={`/provinsi/${slug}`}
                className="inline-flex min-h-[44px] items-center gap-[3px] rounded-l-full py-1.5 pl-2.5 pr-0.5 text-[12.5px] font-semibold text-stone-600 transition-colors hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-300 dark:hover:text-white"
              >
                <span className="whitespace-nowrap">{name}</span>
              </Link>
              <button
                type="button"
                onClick={() => handleRemove(slug)}
                aria-label={t("bookmark.removeNamed", { name })}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-r-full text-stone-500 transition-colors hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-500 dark:hover:text-red-400"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </span>
          );
        })}
      </div>
    </section>
  );
}
