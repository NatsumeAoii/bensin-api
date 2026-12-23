import { useState } from "react";
import { Link } from "react-router";
import { Copy, Pencil, Trash2 } from "lucide-react";
import {
  absoluteSavedViewUrl,
  savedViewUrl,
  useSavedViewsStore,
  type SavedView,
} from "@/features/personal/saved-views/saved-views-store";
import { PageHeader } from "@/components/shared/PageHeader";
import { exploreCrumbs } from "@/utils/breadcrumbs";
import { EmptyState } from "@/components/ui/EmptyState";
import { copyText, useToast } from "@/components/ui";
import { useDocumentTitle, useCanonicalUrl } from "@/hooks/use-document-title";
import { useMetaTags } from "@/utils/meta-tags";
import { useJsonLd, webPageSchema } from "@/utils/structured-data";
import { useTranslation, type TranslationKey } from "@/i18n";

const inputClass =
  "min-h-[44px] w-full rounded-[9px] border border-stone-300 bg-white px-2.5 py-1.5 text-base text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 sm:text-[15px] dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100";
const labelClass =
  "mb-1 block text-[13px] font-semibold text-stone-700 dark:text-stone-300";
const primaryButtonClass =
  "inline-flex min-h-[44px] items-center justify-center gap-0.5 rounded-[9px] bg-orange-700 px-2.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600";
const ghostButtonClass =
  "inline-flex min-h-[44px] items-center justify-center gap-[3px] rounded-[9px] border border-stone-300 px-2.5 py-1.5 text-[13px] font-semibold text-stone-700 transition-colors hover:border-orange-300 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:text-stone-300 dark:hover:border-orange-700 dark:hover:text-orange-300";
const iconButtonClass =
  "inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[9px] text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-white";

const SCREEN_OPTIONS: Array<{ path: string; labelKey: TranslationKey }> = [
  { path: "/harga", labelKey: "nav.prices" },
  { path: "/provinsi", labelKey: "nav.provinces" },
  { path: "/nasional", labelKey: "nav.national" },
  { path: "/perubahan", labelKey: "nav.changes" },
  { path: "/lokasi", labelKey: "nav.locations" },
  { path: "/perjalanan", labelKey: "nav.trip" },
  { path: "/pantauan", labelKey: "nav.watchlist" },
  { path: "/daftar-stasiun", labelKey: "nav.shortlist" },
];

/**
 * Saved views (NEW-06): named URL-state combinations per screen. Restoring
 * a view navigates to exactly the stored path+query; copy URL produces an
 * absolute shareable link honoring the deployment base path.
 */
export default function SavedViewsPage() {
  const { t } = useTranslation();
  const { push } = useToast();
  const views = useSavedViewsStore((s) => s.views);
  const createView = useSavedViewsStore((s) => s.createView);
  const renameView = useSavedViewsStore((s) => s.renameView);
  const removeView = useSavedViewsStore((s) => s.removeView);
  const undoRemove = useSavedViewsStore((s) => s.undoRemove);
  const persistError = useSavedViewsStore((s) => s.persistError);

  const [name, setName] = useState("");
  const [screen, setScreen] = useState("/perubahan");
  const [query, setQuery] = useState("");
  const [formError, setFormError] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

  useDocumentTitle(t("views.title"));
  useCanonicalUrl("/tampilan");
  useMetaTags({ title: t("views.title"), description: t("views.lede") });
  useJsonLd(webPageSchema(t("views.title")));

  function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    const search = query.trim()
      ? query.trim().startsWith("?")
        ? query.trim()
        : `?${query.trim()}`
      : "";
    const created = createView({ name, path: screen, search });
    if (!created) {
      setFormError(true);
      return;
    }
    setFormError(false);
    setName("");
    setQuery("");
    push({
      message: t("views.created", { name: created.name }),
      variant: "success",
    });
  }

  async function handleCopy(view: SavedView) {
    const ok = await copyText(absoluteSavedViewUrl(view));
    push({
      message: ok ? t("views.urlCopied") : t("common.copyFailed"),
      variant: ok ? "success" : "error",
    });
  }

  function handleDelete(view: SavedView) {
    removeView(view.id);
    push({
      message: t("views.deleted", { name: view.name }),
      variant: "success",
      action: { label: t("common.undo"), onClick: undoRemove },
    });
  }

  function handleRename(view: SavedView, event: React.FormEvent) {
    event.preventDefault();
    if (renameView(view.id, renameDraft)) {
      push({
        message: t("views.renamed", { name: renameDraft.trim() }),
        variant: "success",
      });
      setRenamingId(null);
    }
  }

  return (
    <div className="pb-1.5">
      <PageHeader
        breadcrumbLabel={t("layout.breadcrumb")}
        crumbs={exploreCrumbs(t, { label: t("views.title") })}
        title={t("views.title")}
        lede={t("views.lede")}
      />

      {persistError && (
        <p
          role="status"
          className="mb-3 rounded-[9px] border border-amber-300 bg-amber-50 px-2.5 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          {t("common.storageError")}
        </p>
      )}

      <section aria-label={t("views.create")} className="mb-3">
        <h2 className="mb-2 text-[15px] font-bold text-stone-900 dark:text-white">
          {t("views.create")}
        </h2>
        <form
          onSubmit={handleCreate}
          className="grid gap-[7.5px] rounded-[14px] border border-stone-200 bg-white p-2.5 dark:border-stone-800 dark:bg-stone-900"
        >
          <div>
            <label htmlFor="view-name" className={labelClass}>
              {t("views.nameLabel")}
            </label>
            <input
              id="view-name"
              type="text"
              className={inputClass}
              value={name}
              maxLength={60}
              required
              placeholder={t("views.namePlaceholder")}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="grid gap-[7.5px] sm:grid-cols-2">
            <div>
              <label htmlFor="view-screen" className={labelClass}>
                {t("views.screenLabel")}
              </label>
              <select
                id="view-screen"
                className={inputClass}
                value={screen}
                onChange={(e) => setScreen(e.target.value)}
              >
                {SCREEN_OPTIONS.map((option) => (
                  <option key={option.path} value={option.path}>
                    {t(option.labelKey)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="view-query" className={labelClass}>
                {t("views.queryLabel")}
              </label>
              <input
                id="view-query"
                type="text"
                className={inputClass}
                value={query}
                maxLength={2000}
                aria-describedby="view-query-hint"
                onChange={(e) => setQuery(e.target.value)}
              />
              <span
                id="view-query-hint"
                className="mt-1 block text-xs text-stone-500 dark:text-stone-400"
              >
                {t("views.queryHint")}
              </span>
            </div>
          </div>
          {formError && (
            <p
              role="alert"
              className="text-sm font-medium text-red-600 dark:text-red-400"
            >
              {t("views.invalid")}
            </p>
          )}
          <div>
            <button type="submit" className={primaryButtonClass}>
              {t("views.create")}
            </button>
          </div>
        </form>
      </section>

      {views.length === 0 ? (
        <EmptyState message={t("views.empty")} />
      ) : (
        <ul className="grid gap-[7.5px]">
          {views.map((view) => (
            <li
              key={view.id}
              className="rounded-[14px] border border-stone-200 bg-white p-2.5 dark:border-stone-800 dark:bg-stone-900"
            >
              {renamingId === view.id ? (
                <form
                  onSubmit={(event) => handleRename(view, event)}
                  className="flex flex-wrap items-end gap-0.5"
                >
                  <div className="min-w-[220px] flex-1">
                    <label htmlFor={`rename-${view.id}`} className={labelClass}>
                      {t("views.renameLabel", { name: view.name })}
                    </label>
                    <input
                      id={`rename-${view.id}`}
                      type="text"
                      className={inputClass}
                      value={renameDraft}
                      maxLength={60}
                      required
                      onChange={(e) => setRenameDraft(e.target.value)}
                    />
                  </div>
                  <button type="submit" className={primaryButtonClass}>
                    {t("common.rename")}
                  </button>
                  <button
                    type="button"
                    className={ghostButtonClass}
                    onClick={() => setRenamingId(null)}
                  >
                    {t("common.cancel")}
                  </button>
                </form>
              ) : (
                <>
                  <div className="flex flex-wrap items-start gap-0.5">
                    <div className="min-w-0 flex-1">
                      <h2 className="text-[15px] font-bold text-stone-900 dark:text-white">
                        {view.name}
                      </h2>
                      <p className="mt-0.5 break-all font-mono text-xs text-stone-500 dark:text-stone-400">
                        {savedViewUrl(view)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-[3px]">
                      <button
                        type="button"
                        className={iconButtonClass}
                        aria-label={t("views.renameLabel", { name: view.name })}
                        onClick={() => {
                          setRenamingId(view.id);
                          setRenameDraft(view.name);
                        }}
                      >
                        <Pencil size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={iconButtonClass}
                        aria-label={t("views.copyUrl", { name: view.name })}
                        onClick={() => void handleCopy(view)}
                      >
                        <Copy size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={`${iconButtonClass} hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 dark:hover:text-red-400`}
                        aria-label={t("views.deleted", { name: view.name })}
                        onClick={() => handleDelete(view)}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-2">
                    <Link
                      to={savedViewUrl(view)}
                      className="inline-flex min-h-[44px] items-center rounded-[9px] bg-orange-700 px-2.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
                      aria-label={t("views.restore", { name: view.name })}
                    >
                      {t("views.restore", { name: view.name })}
                    </Link>
                  </p>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
