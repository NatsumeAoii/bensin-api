import { useState } from "react";
import { useLocation } from "react-router";
import { Bookmark, X } from "lucide-react";
import { useSavedViewsStore } from "@/features/personal/saved-views/saved-views-store";
import { useToast } from "@/components/ui";
import { useTranslation } from "@/i18n";

/**
 * "Save this view" affordance for list pages (ST-08 capture path): stores
 * the current pathname+query under a caller-chosen name. Invalid names
 * (empty/too long/control chars) are rejected by the store and explained
 * inline instead of failing silently.
 */
export function SaveViewButton() {
  const { t } = useTranslation();
  const { push } = useToast();
  const location = useLocation();
  const createView = useSavedViewsStore((s) => s.createView);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState(false);

  function handleSave(event: React.FormEvent) {
    event.preventDefault();
    const created = createView({
      name,
      path: location.pathname,
      search: location.search,
    });
    if (!created) {
      setError(true);
      return;
    }
    setError(false);
    setName("");
    setOpen(false);
    push({
      message: t("views.created", { name: created.name }),
      variant: "success",
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        className="inline-flex min-h-[44px] items-center gap-2 rounded-[9px] border border-stone-300 px-2.5 py-1.5 text-sm font-semibold text-stone-700 transition-colors hover:border-orange-300 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:text-stone-300 dark:hover:border-orange-700 dark:hover:text-orange-300"
        onClick={() => setOpen(true)}
      >
        <Bookmark size={16} aria-hidden="true" />
        {t("views.saveCurrent")}
      </button>
    );
  }

  return (
    <form
      onSubmit={handleSave}
      className="flex flex-wrap items-end gap-0.5 rounded-[9px] border border-stone-200 bg-white p-2 dark:border-stone-800 dark:bg-stone-900"
    >
      <div className="min-w-[200px] flex-1">
        <label
          htmlFor="save-view-name"
          className="mb-1 block text-[13px] font-semibold text-stone-700 dark:text-stone-300"
        >
          {t("views.nameLabel")}
        </label>
        <input
          id="save-view-name"
          type="text"
          ref={(el) => el?.focus({ preventScroll: true })}
          className="min-h-[44px] w-full rounded-[9px] border border-stone-300 bg-white px-2.5 py-1.5 text-[15px] text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
          value={name}
          maxLength={60}
          required
          placeholder={t("views.namePlaceholder")}
          onChange={(e) => setName(e.target.value)}
        />
        {error && (
          <span
            role="alert"
            className="mt-1 block text-xs font-medium text-red-600 dark:text-red-400"
          >
            {t("views.invalid")}
          </span>
        )}
      </div>
      <button
        type="submit"
        className="inline-flex min-h-[44px] items-center rounded-[9px] bg-orange-700 px-2.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
      >
        {t("common.save")}
      </button>
      <button
        type="button"
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[9px] text-stone-500 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-400 dark:hover:bg-stone-800"
        aria-label={t("common.cancel")}
        onClick={() => {
          setOpen(false);
          setError(false);
        }}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </form>
  );
}
