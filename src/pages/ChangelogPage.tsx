import { useEffect, useState } from "react";
import { apiClient } from "@/api/client";
import { useMetaTags } from "@/utils/meta-tags";
import { useJsonLd, webPageSchema } from "@/utils/structured-data";
import { getFileUrl } from "@/utils/canonical-url";
import { formatSyncTime, formatDateOnly } from "@/utils/date";
import { useTranslation, type TranslationKey } from "@/i18n";
import { PageHeader } from "@/components/shared/PageHeader";
import { siteCrumbs } from "@/utils/breadcrumbs";
import { TrustSection } from "@/components/shared/TrustSection";

interface ReleaseManifest {
  appVersion: string;
  apiVersion: string;
  generatedAt: string;
  sourceHash: string | null;
  provinsiCount: number;
}

interface HistoryEntry {
  date: string;
  titleKey: TranslationKey;
  bodyKey: TranslationKey;
}

const HISTORY_ENTRIES: HistoryEntry[] = [
  {
    date: "2026-12-05",
    titleKey: "changelog.entryRebrandTitle",
    bodyKey: "changelog.entryRebrandBody",
  },
  {
    date: "2026-12-05",
    titleKey: "changelog.entryAssuranceTitle",
    bodyKey: "changelog.entryAssuranceBody",
  },
  {
    date: "2026-12-05",
    titleKey: "changelog.entryRelayTitle",
    bodyKey: "changelog.entryRelayBody",
  },
  {
    date: "2026-06-01",
    titleKey: "changelog.entryInitialTitle",
    bodyKey: "changelog.entryInitialBody",
  },
];

/** PG-22: deployed release surface; newest entry comes from the build manifest. */
export default function ChangelogPage() {
  const { t, locale } = useTranslation();
  const [release, setRelease] = useState<ReleaseManifest | null>(null);
  const [manifestAvailable, setManifestAvailable] = useState(true);

  useMetaTags({
    title: t("changelog.title"),
    description: t("changelog.lede"),
    path: "/catatan-rilis",
  });
  useJsonLd(
    webPageSchema(t("changelog.title"), { path: "/catatan-rilis", locale })
  );

  useEffect(() => {
    let cancelled = false;
    fetch(getFileUrl("/changelog.json"))
      .then(async (res) => {
        if (!res.ok) throw new Error("changelog manifest unavailable");
        return (await res.json()) as ReleaseManifest;
      })
      .then((manifest) => {
        if (!cancelled) setRelease(manifest);
      })
      .catch(() => {
        if (cancelled) return;
        setManifestAvailable(false);
        apiClient
          .getIndex()
          .then((index) => {
            if (cancelled) return;
            setRelease({
              appVersion: "1.0.0",
              apiVersion: index.version,
              generatedAt: index.generated_at ?? index.synced_at,
              sourceHash: index.source_hash ?? null,
              provinsiCount: index.provinsi_count,
            });
          })
          .catch(() => {
            // Static history entries below still render.
          });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div>
      <PageHeader
        breadcrumbLabel={t("layout.breadcrumb")}
        crumbs={siteCrumbs({ label: t("changelog.title") })}
        title={t("changelog.title")}
        lede={t("changelog.lede")}
      />

      <TrustSection title={t("changelog.currentTitle")}>
        {release ? (
          <dl className="space-y-[3px] text-sm">
            <div>
              {t("changelog.versionLabel", { version: release.appVersion })}
            </div>
            <div>
              {t("changelog.apiVersion", { version: release.apiVersion })}
            </div>
            <div>
              {t("changelog.snapshotAt", {
                time: formatSyncTime(release.generatedAt, new Date(), locale),
              })}
            </div>
            {release.sourceHash && (
              <div>
                {t("changelog.sourceHash", {
                  hash: release.sourceHash.slice(0, 12),
                })}
              </div>
            )}
          </dl>
        ) : (
          <p>{t("changelog.manifestUnavailable")}</p>
        )}
        {!manifestAvailable && release && (
          <p className="text-[13px]">{t("changelog.manifestUnavailable")}</p>
        )}
      </TrustSection>

      <TrustSection title={t("changelog.historyTitle")}>
        <ol className="space-y-[12px]">
          {HISTORY_ENTRIES.map((entry) => (
            <li key={`${entry.date}-${entry.titleKey}`}>
              <p className="text-[12px] font-semibold tracking-wide text-stone-500 uppercase dark:text-stone-400">
                {formatDateOnly(entry.date, locale)}
              </p>
              <h3 className="mt-0.5 text-sm font-bold text-stone-900 dark:text-white">
                {t(entry.titleKey)}
              </h3>
              <p>{t(entry.bodyKey)}</p>
            </li>
          ))}
        </ol>
      </TrustSection>
    </div>
  );
}
