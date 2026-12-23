import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Copy, Download, ExternalLink } from "lucide-react";
import { apiClient, getApiBaseUrl } from "@/api/client";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { useMetaTags } from "@/utils/meta-tags";
import { useJsonLd, webPageSchema } from "@/utils/structured-data";
import { getFileUrl } from "@/utils/canonical-url";
import { formatSyncTime } from "@/utils/date";
import { copyText } from "@/components/ui/copy-text";
import { useTranslation } from "@/i18n";
import { PageHeader } from "@/components/shared/PageHeader";
import { siteCrumbs } from "@/utils/breadcrumbs";
import { SkeletonLoader } from "@/components/shared/SkeletonLoader";
import { TrustSection } from "@/components/shared/TrustSection";

interface ManifestFile {
  path: string;
  sizeBytes: number;
  sha256: string;
}

interface DataManifest {
  generatedAt?: string;
  files: ManifestFile[];
}

const FALLBACK_FILES: ManifestFile[] = [
  { path: "v1/index.json", sizeBytes: 0, sha256: "" },
  { path: "v1/nasional.json", sizeBytes: 0, sha256: "" },
  { path: "v1/history/index.json", sizeBytes: 0, sha256: "" },
  { path: "v1/history/feed.json", sizeBytes: 0, sha256: "" },
  { path: "lokasi/catalog.json", sizeBytes: 0, sha256: "" },
  { path: "lokasi/ringkasan.json", sizeBytes: 0, sha256: "" },
  { path: "lokasi/spbu-index.json", sizeBytes: 0, sha256: "" },
  { path: "lokasi/lpg-index.json", sizeBytes: 0, sha256: "" },
  { path: "lokasi/ev-index.json", sizeBytes: 0, sha256: "" },
  { path: "lokasi/bright-index.json", sizeBytes: 0, sha256: "" },
];

/** PG-18: downloads with build-time sizes and SHA-256 checksums. */
export default function DataDownloadsPage() {
  const { t, locale, formatters } = useTranslation();
  const [files, setFiles] = useState<ManifestFile[] | null>(null);
  const [manifestAvailable, setManifestAvailable] = useState(true);
  const [builtAt, setBuiltAt] = useState<string | null>(null);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const index = useFuelStore((s) => s.index);
  const fetchIndex = useFuelStore((s) => s.fetchIndex);
  const [provinceSlug, setProvinceSlug] = useState("dki-jakarta");
  const [productName, setProductName] = useState("pertamax");

  useMetaTags({
    title: t("dataDownloads.title"),
    description: t("dataDownloads.lede"),
    path: "/data",
  });
  useJsonLd(webPageSchema(t("dataDownloads.title"), { path: "/data", locale }));

  useEffect(() => {
    void fetchIndex();
  }, [fetchIndex]);

  const provinceOptions = useMemo(
    () =>
      index
        ? Object.values(index.provinsi).sort((a, b) => a.name.localeCompare(b.name, "id"))
        : [],
    [index]
  );

  const productOptions = useMemo(() => {
    // Common public product slugs used on the site
    return ["pertamax", "pertalite", "pertamax-green-95", "pertamax-turbo", "dexlite", "pertamina-dex", "biosolar"];
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch(getFileUrl("/data-manifest.json"))
      .then(async (res) => {
        if (!res.ok) throw new Error("manifest unavailable");
        return (await res.json()) as DataManifest;
      })
      .then((manifest) => {
        if (cancelled) return;
        setFiles(manifest.files);
        setBuiltAt(manifest.generatedAt ?? null);
        setManifestAvailable(true);
      })
      .catch(() => {
        if (cancelled) return;
        setManifestAvailable(false);
        apiClient
          .getIndex()
          .then((index) => {
            if (cancelled) return;
            const sizes = new Map(
              Object.values(index.provinsi).map((entry) => [
                entry.path.replace(/^\//, ""),
                entry.file_size_bytes,
              ])
            );
            setFiles(
              FALLBACK_FILES.map((file) => ({
                ...file,
                sizeBytes: sizes.get(file.path) ?? 0,
              }))
            );
            setBuiltAt(index.generated_at ?? index.synced_at ?? null);
          })
          .catch(() => {
            if (!cancelled) setFiles(FALLBACK_FILES);
          });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleCopySha(file: ManifestFile) {
    if (!file.sha256) return;
    const ok = await copyText(file.sha256);
    if (ok) setCopiedPath(file.path);
  }

  const linkClass =
    "inline-flex min-h-[44px] items-center gap-[3px] rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[13px] font-semibold text-stone-700 transition-colors hover:border-orange-300 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300";

  return (
    <div>
      <PageHeader
        breadcrumbLabel={t("layout.breadcrumb")}
        crumbs={siteCrumbs({ label: t("dataDownloads.title") })}
        title={t("dataDownloads.title")}
        lede={t("dataDownloads.lede")}
        badges={
          builtAt
            ? [
                {
                  label: t("dataDownloads.builtWith", {
                    time: formatSyncTime(builtAt, new Date(), locale),
                  }),
                  tone: "neutral",
                },
              ]
            : undefined
        }
      />

      <section className="mb-4 rounded-[14px] border border-stone-200 bg-stone-50 p-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.06)] dark:border-stone-800 dark:bg-stone-900 dark:shadow-none">
        <h2 className="text-[15px] font-bold text-stone-900 dark:text-white">{t("dataDownloads.presetsTitle")}</h2>
        <p className="mt-0.5 text-[13px] leading-relaxed text-stone-600 dark:text-stone-400">{t("dataDownloads.presetsHint")}</p>
        <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-stone-700 dark:text-stone-300">{t("dataDownloads.presetProvinceLabel")}</span>
            <select
              value={provinceSlug}
              onChange={(e) => setProvinceSlug(e.target.value)}
              className="min-h-[44px] w-full rounded-[9px] border border-stone-300 bg-white px-2 py-1.5 text-sm text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            >
              {(provinceOptions.length
                ? provinceOptions
                : [{ slug: "dki-jakarta", name: "DKI Jakarta" }]
              ).map((p) => (
                <option key={p.slug} value={p.slug}>{p.name}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-stone-700 dark:text-stone-300">{t("dataDownloads.presetProductLabel")}</span>
            <select
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              className="min-h-[44px] w-full rounded-[9px] border border-stone-300 bg-white px-2 py-1.5 text-sm text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            >
              {productOptions.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <a href={`${getApiBaseUrl()}/v1/provinsi/${provinceSlug}.json`} download className={linkClass}>
            <Download size={14} aria-hidden="true" />
            {t("dataDownloads.presetDownloadProvince")}
          </a>
          <a href={`${getApiBaseUrl()}/v1/history/provinsi/${provinceSlug}.json`} download className={linkClass}>
            <Download size={14} aria-hidden="true" />
            {t("dataDownloads.presetDownloadHistory")}
          </a>
          <a href={`${getApiBaseUrl()}/v1/nasional.json`} download className={linkClass}>
            <Download size={14} aria-hidden="true" />
            {t("dataDownloads.presetDownloadNational")}
          </a>
          <Link to={`/produk/${productName}`} className={linkClass}>
            <ExternalLink size={14} aria-hidden="true" />
            {t("dataDownloads.presetOpenProduct")}
          </Link>
        </div>
        <p className="mt-2 text-[12px] text-stone-500 dark:text-stone-400">{t("dataDownloads.presetAllProvinceHistory")}</p>
      </section>

      {!files ? (
        <SkeletonLoader count={4} />
      ) : (
        <>
          <p className="max-w-[72ch] text-sm leading-7 text-stone-600 dark:text-stone-400">
            {manifestAvailable
              ? t("dataDownloads.manifestNote")
              : t("dataDownloads.manifestUnavailable")}
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[13px]">
              <caption className="sr-only">{t("dataDownloads.title")}</caption>
              <thead>
                <tr className="border-b border-stone-200 dark:border-stone-700">
                  <th
                    scope="col"
                    className="pb-1.5 pr-2.5 font-semibold text-stone-700 dark:text-stone-300"
                  >
                    {t("dataDownloads.tableFile")}
                  </th>
                  <th
                    scope="col"
                    className="pb-1.5 pr-2.5 font-semibold text-stone-700 dark:text-stone-300"
                  >
                    {t("dataDownloads.tableSize")}
                  </th>
                  <th
                    scope="col"
                    className="pb-1.5 pr-2.5 font-semibold text-stone-700 dark:text-stone-300"
                  >
                    {t("dataDownloads.tableSha")}
                  </th>
                  <th
                    scope="col"
                    className="pb-1.5 font-semibold text-stone-700 dark:text-stone-300"
                  >
                    {t("dataDownloads.tableDownload")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {files.map((file) => (
                  <tr
                    key={file.path}
                    className="border-b border-stone-100 dark:border-stone-800"
                  >
                    <td className="py-1.5 pr-2.5">
                      <code className="break-all">{file.path}</code>
                    </td>
                    <td className="py-1.5 pr-2.5 tabular-nums text-stone-600 dark:text-stone-400">
                      {file.sizeBytes > 0
                        ? `${formatters.number(file.sizeBytes)} B`
                        : "—"}
                    </td>
                    <td className="max-w-[260px] py-1.5 pr-2.5">
                      {file.sha256 ? (
                        <span className="flex items-center gap-[3px]">
                          <code className="truncate" title={file.sha256}>
                            {file.sha256.slice(0, 16)}…
                          </code>
                          <button
                            type="button"
                            onClick={() => handleCopySha(file)}
                            aria-label={t("dataDownloads.copySha")}
                            className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-md text-stone-500 transition-colors hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-400"
                          >
                            <Copy size={14} aria-hidden="true" />
                          </button>
                          {copiedPath === file.path && (
                            <span
                              role="status"
                              className="shrink-0 text-xs text-stone-500 dark:text-stone-400"
                            >
                              {t("dataDownloads.copied")}
                            </span>
                          )}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-1.5">
                      <a
                        href={`${getApiBaseUrl()}/${file.path}`}
                        download
                        className={linkClass}
                      >
                        <Download size={14} aria-hidden="true" />
                        {t("dataDownloads.tableDownload")}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <TrustSection title={t("dataDownloads.licenseTitle")}>
        <p>{t("dataDownloads.licenseBody")}</p>
        <p>
          <Link
            to="/api"
            className="font-semibold text-orange-700 underline decoration-orange-300 underline-offset-2 hover:text-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-orange-400"
          >
            {t("dataDownloads.viewApi")}
          </Link>
        </p>
      </TrustSection>
    </div>
  );
}
