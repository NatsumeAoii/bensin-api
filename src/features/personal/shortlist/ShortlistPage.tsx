import { useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  ExternalLink,
  Trash2,
} from "lucide-react";
import {
  useShortlistStore,
  type ShortlistEntry,
} from "@/features/personal/shortlist/shortlist-store";
import { PageHeader } from "@/components/shared/PageHeader";
import { exploreCrumbs } from "@/utils/breadcrumbs";
import { EmptyState } from "@/components/ui/EmptyState";
import { copyText, useToast } from "@/components/ui";
import { useDocumentTitle, useCanonicalUrl } from "@/hooks/use-document-title";
import { useMetaTags } from "@/utils/meta-tags";
import { useJsonLd, webPageSchema } from "@/utils/structured-data";
import { useTranslation } from "@/i18n";
import { buildRouteText, downloadRouteText } from "./export";

const iconButtonClass =
  "inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[9px] text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-white disabled:cursor-not-allowed disabled:opacity-40";
const actionButtonClass =
  "inline-flex min-h-[44px] items-center justify-center gap-0.5 rounded-[9px] border border-stone-300 px-2.5 py-1.5 text-[13px] font-semibold text-stone-700 transition-colors hover:border-orange-300 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:text-stone-300 dark:hover:border-orange-700 dark:hover:text-orange-300";

/**
 * Station shortlist (NEW-05): saved location records in the user's order,
 * with per-place notes and a text-only route export.
 */
export default function ShortlistPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { push } = useToast();
  const entries = useShortlistStore((s) => s.entries);
  const removeEntry = useShortlistStore((s) => s.removeEntry);
  const undoRemove = useShortlistStore((s) => s.undoRemove);
  const moveEntry = useShortlistStore((s) => s.moveEntry);
  const persistError = useShortlistStore((s) => s.persistError);

  useDocumentTitle(t("shortlist.title"));
  useCanonicalUrl("/daftar-stasiun");
  useMetaTags({
    title: t("shortlist.title"),
    description: t("shortlist.lede"),
  });
  useJsonLd(webPageSchema(t("shortlist.title")));

  function handleRemove(entry: ShortlistEntry) {
    removeEntry(entry.id);
    push({
      message: t("shortlist.removed", { title: entry.title }),
      variant: "success",
      action: { label: t("common.undo"), onClick: undoRemove },
    });
  }

  async function handleExportCopy() {
    const ok = await copyText(
      buildRouteText(entries, t("shortlist.noAddress"))
    );
    push({
      message: ok ? t("shortlist.exported") : t("common.copyFailed"),
      variant: ok ? "success" : "error",
    });
  }

  function handleExportDownload() {
    downloadRouteText(buildRouteText(entries, t("shortlist.noAddress")));
  }

  return (
    <div className="pb-1.5">
      <PageHeader
        breadcrumbLabel={t("layout.breadcrumb")}
        crumbs={exploreCrumbs(t, { label: t("shortlist.title") })}
        title={t("shortlist.title")}
        lede={t("shortlist.lede")}
      />

      {persistError && (
        <p
          role="status"
          className="mb-3 rounded-[9px] border border-amber-300 bg-amber-50 px-2.5 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          {t("common.storageError")}
        </p>
      )}

      {entries.length === 0 ? (
        <EmptyState
          message={t("shortlist.empty")}
          action={{
            label: t("location.title"),
            onClick: () => void navigate("/lokasi"),
          }}
        />
      ) : (
        <>
          <div className="mb-2.5 flex flex-wrap gap-0.5">
            <button
              type="button"
              className={actionButtonClass}
              onClick={() => void handleExportCopy()}
            >
              <Copy size={15} aria-hidden="true" />
              {t("shortlist.exportCopy")}
            </button>
            <button
              type="button"
              className={actionButtonClass}
              onClick={handleExportDownload}
            >
              <Download size={15} aria-hidden="true" />
              {t("shortlist.exportDownload")}
            </button>
          </div>

          <ol className="grid gap-[7.5px]">
            {entries.map((entry, index) => (
              <li
                key={entry.id}
                className="rounded-[14px] border border-stone-200 bg-white p-2.5 dark:border-stone-800 dark:bg-stone-900"
              >
                <div className="flex flex-wrap items-start gap-0.5">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[15px] font-bold text-stone-900 dark:text-white">
                      {index + 1}. {entry.title}
                    </h2>
                    <p className="text-xs font-semibold uppercase tracking-wide text-orange-700 dark:text-orange-400">
                      {entry.kind}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                      {entry.address ??
                        [entry.city, entry.province]
                          .filter(Boolean)
                          .join(", ") ??
                        ""}
                      {!entry.address && !entry.city && !entry.province
                        ? t("shortlist.noAddress")
                        : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-[3px]">
                    <button
                      type="button"
                      className={iconButtonClass}
                      disabled={index === 0}
                      aria-label={t("shortlist.moveUp", { title: entry.title })}
                      onClick={() => moveEntry(entry.id, -1)}
                    >
                      <ArrowUp size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={iconButtonClass}
                      disabled={index === entries.length - 1}
                      aria-label={t("shortlist.moveDown", {
                        title: entry.title,
                      })}
                      onClick={() => moveEntry(entry.id, 1)}
                    >
                      <ArrowDown size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={`${iconButtonClass} hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 dark:hover:text-red-400`}
                      aria-label={t("shortlist.removed", {
                        title: entry.title,
                      })}
                      onClick={() => handleRemove(entry)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <NoteEditor key={`${entry.id}:${entry.note}`} entry={entry} />

                <p className="mt-2">
                  <Link
                    to={entry.pagePath}
                    className="inline-flex min-h-[44px] items-center gap-[3px] text-sm font-semibold text-orange-700 underline-offset-4 transition-colors hover:text-orange-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-orange-300"
                  >
                    {t("shortlist.openLocation")}
                    <ExternalLink size={13} aria-hidden="true" />
                  </Link>
                </p>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

function NoteEditor({ entry }: { entry: ShortlistEntry }) {
  const { t } = useTranslation();
  const setNote = useShortlistStore((s) => s.setNote);
  const [draft, setDraft] = useState(entry.note);
  const dirty = draft.trim() !== entry.note.trim();

  return (
    <div className="mt-2">
      <label
        htmlFor={`note-${entry.id}`}
        className="mb-1 block text-[13px] font-semibold text-stone-700 dark:text-stone-300"
      >
        {t("shortlist.noteLabel", { title: entry.title })}
      </label>
      <textarea
        id={`note-${entry.id}`}
        className="w-full rounded-[9px] border border-stone-300 bg-white px-2.5 py-1.5 text-base text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 sm:text-sm dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
        rows={2}
        maxLength={500}
        placeholder={t("shortlist.notePlaceholder")}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      {dirty && (
        <div className="mt-1.5 flex flex-wrap gap-0.5">
          <button
            type="button"
            className="inline-flex min-h-[44px] items-center rounded-[9px] bg-orange-700 px-2.5 py-1.5 text-[13px] font-semibold text-white transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
            onClick={() => setNote(entry.id, draft)}
          >
            {t("common.save")}
          </button>
          <button
            type="button"
            className={actionButtonClass}
            onClick={() => setDraft(entry.note)}
          >
            {t("common.cancel")}
          </button>
        </div>
      )}
    </div>
  );
}
