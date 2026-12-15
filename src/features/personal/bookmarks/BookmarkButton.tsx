import { useId } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import {
  MAX_BOOKMARKS,
  useBookmarkStore,
} from "@/features/personal/bookmarks/bookmark-store";
import { Tooltip, useToast } from "@/components/ui";
import { useTranslation } from "@/i18n";

interface BookmarkButtonProps {
  slug: string;
  /** Display name used in toasts; falls back to the slug. */
  provinceName?: string;
}

export function BookmarkButton({ slug, provinceName }: BookmarkButtonProps) {
  const { t } = useTranslation();
  const { push } = useToast();
  const hintId = useId();
  const bookmarks = useBookmarkStore((s) => s.bookmarks);
  const toggleBookmark = useBookmarkStore((s) => s.toggleBookmark);
  const undoRemove = useBookmarkStore((s) => s.undoRemove);
  const isBookmarked = bookmarks.includes(slug);
  const atCap = !isBookmarked && bookmarks.length >= MAX_BOOKMARKS;
  const displayName = provinceName ?? slug;

  function handleClick() {
    const result = toggleBookmark(slug);
    if (result === "cap") {
      push({ message: t("bookmark.atCap"), variant: "error" });
      return;
    }
    if (result === "removed") {
      push({
        message: t("bookmark.removed", { name: displayName }),
        variant: "success",
        action: { label: t("common.undo"), onClick: undoRemove },
      });
    }
  }

  const tooltipLabel = atCap
    ? t("bookmark.atCapShort")
    : isBookmarked
      ? t("bookmark.remove")
      : t("bookmark.save");

  return (
    <span className="inline-flex flex-col items-end">
      <Tooltip label={tooltipLabel}>
        <button
          type="button"
          onClick={handleClick}
          aria-pressed={isBookmarked}
          aria-label={isBookmarked ? t("bookmark.remove") : t("bookmark.save")}
          aria-describedby={atCap ? hintId : undefined}
          title={tooltipLabel}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-stone-600 transition-colors hover:bg-stone-100 hover:text-orange-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-orange-400"
        >
          {isBookmarked ? (
            <BookmarkCheck
              size={18}
              aria-hidden="true"
              className="text-orange-500"
            />
          ) : (
            <Bookmark size={18} aria-hidden="true" />
          )}
        </button>
      </Tooltip>
      {atCap && (
        <span id={hintId} className="sr-only">
          {t("bookmark.atCap")}
        </span>
      )}
    </span>
  );
}
