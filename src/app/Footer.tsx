import { ExternalLink, Fuel } from "lucide-react";
import { useTranslation } from "@/i18n";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { formatSyncTime } from "@/utils/date";

const GITHUB_REPO = "https://github.com/NatsumeAoii/bensin-api";
const apiBase = import.meta.env.BASE_URL || "/";

const trustLinkClass =
  "inline-flex min-h-[44px] items-center gap-1 px-1 font-semibold text-stone-600 transition-colors hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-400 dark:hover:text-orange-400";

/**
 * App footer (CMPX-04): trust cluster linking the in-app methodology,
 * status, data downloads, API reference, accessibility statement, and
 * release notes (A8 trust pages), plus a data-sync stamp read from the
 * last loaded snapshot. Only the licence stays an external repo link.
 */
export function Footer() {
  const { t, locale } = useTranslation();
  const syncedAt = useFuelStore(
    (s) => s.index?.synced_at ?? s.national?.synced_at ?? null
  );

  const trustLinks = [
    { label: t("footer.aboutData"), href: `${apiBase}tentang/data/` },
    { label: t("footer.status"), href: `${apiBase}status/` },
    { label: t("footer.data"), href: `${apiBase}data/` },
    { label: t("footer.api"), href: `${apiBase}api/` },
    { label: t("footer.accessibility"), href: `${apiBase}aksesibilitas/` },
    { label: t("footer.changelog"), href: `${apiBase}catatan-rilis/` },
    { label: t("footer.licence"), href: `${GITHUB_REPO}/blob/main/LICENSE` },
    { label: t("footer.feed"), href: `${apiBase}v1/changes.xml` },
  ];

  return (
    <footer className="border-t border-stone-200 dark:border-stone-800">
      <div className="mx-auto flex max-w-[1180px] flex-col items-center gap-0.5 px-3 py-4 text-center">
        <div className="flex items-center gap-0.5">
          <span className="flex h-6 w-6 items-center justify-center rounded-[7px] bg-gradient-to-br from-orange-500 to-orange-600">
            <Fuel size={13} className="text-white" aria-hidden="true" />
          </span>
          <span className="text-[13px] font-bold text-stone-900 dark:text-white">
            Pertam<span className="text-orange-700">index</span>
          </span>
        </div>
        <p className="max-w-md text-xs leading-relaxed text-stone-500 dark:text-stone-400">
          {t("footer.description")}
        </p>
        <nav
          aria-label={t("footer.navLabel")}
          className="flex flex-wrap items-center justify-center gap-x-[7.5px] gap-y-[3px] text-xs text-stone-500 dark:text-stone-400"
        >
          {trustLinks.map((link, index) => (
            <span key={link.label} className="flex items-center gap-[7.5px]">
              {index > 0 && <span aria-hidden="true">·</span>}
              <a
                href={link.href}
                target={link.href.startsWith("http") ? "_blank" : undefined}
                rel={
                  link.href.startsWith("http")
                    ? "noopener noreferrer"
                    : undefined
                }
                className={trustLinkClass}
              >
                {link.label}
              </a>
            </span>
          ))}
        </nav>
        <div className="flex flex-wrap items-center justify-center gap-x-[7.5px] gap-y-[3px] text-xs text-stone-500 dark:text-stone-400">
          <a
            href={GITHUB_REPO}
            target="_blank"
            rel="noopener noreferrer"
            className={trustLinkClass}
          >
            <ExternalLink size={12} aria-hidden="true" />
            {t("footer.viewGithub")}
          </a>
          <span aria-hidden="true">·</span>
          <span>{t("footer.dataSource")}</span>
          {syncedAt && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {t("footer.dataStamp", {
                  time: formatSyncTime(syncedAt, new Date(), locale),
                })}
              </span>
            </>
          )}
        </div>
      </div>
    </footer>
  );
}
