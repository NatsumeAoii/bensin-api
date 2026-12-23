/* eslint-disable react-refresh/only-export-components -- API_ENDPOINTS is exported for the contract test */
import { useState, type FormEvent } from "react";
import { Copy, ExternalLink, Play } from "lucide-react";
import { getApiBaseUrl } from "@/api/client";
import { useMetaTags } from "@/utils/meta-tags";
import { useJsonLd, webPageSchema } from "@/utils/structured-data";
import { copyText } from "@/components/ui/copy-text";
import { useTranslation, type TranslationKey } from "@/i18n";
import { PageHeader } from "@/components/shared/PageHeader";
import { siteCrumbs } from "@/utils/breadcrumbs";
import { TrustSection } from "@/components/shared/TrustSection";

type EndpointGroup = "prices" | "history" | "locations";

interface ApiEndpoint {
  id: string;
  group: EndpointGroup;
  template: string;
  example: string;
  descriptionKey: TranslationKey;
}

export const API_ENDPOINTS: ApiEndpoint[] = [
  {
    id: "index",
    group: "prices",
    template: "/v1/index.json",
    example: "/v1/index.json",
    descriptionKey: "apiRef.epIndex",
  },
  {
    id: "national",
    group: "prices",
    template: "/v1/nasional.json",
    example: "/v1/nasional.json",
    descriptionKey: "apiRef.epNational",
  },
  {
    id: "province",
    group: "prices",
    template: "/v1/provinsi/{slug}.json",
    example: "/v1/provinsi/aceh.json",
    descriptionKey: "apiRef.epProvince",
  },
  {
    id: "history-index",
    group: "history",
    template: "/v1/history/index.json",
    example: "/v1/history/index.json",
    descriptionKey: "apiRef.epHistoryIndex",
  },
  {
    id: "history-feed",
    group: "history",
    template: "/v1/history/feed.json",
    example: "/v1/history/feed.json",
    descriptionKey: "apiRef.epHistoryFeed",
  },
  {
    id: "history-province",
    group: "history",
    template: "/v1/history/provinsi/{slug}.json",
    example: "/v1/history/provinsi/aceh.json",
    descriptionKey: "apiRef.epHistoryProvince",
  },
  {
    id: "catalog",
    group: "locations",
    template: "/lokasi/catalog.json",
    example: "/lokasi/catalog.json",
    descriptionKey: "apiRef.epCatalog",
  },
  {
    id: "summary",
    group: "locations",
    template: "/lokasi/ringkasan.json",
    example: "/lokasi/ringkasan.json",
    descriptionKey: "apiRef.epSummary",
  },
  {
    id: "spbu-index",
    group: "locations",
    template: "/lokasi/spbu-index.json",
    example: "/lokasi/spbu-index.json",
    descriptionKey: "apiRef.epSpbuIndex",
  },
  {
    id: "lpg-index",
    group: "locations",
    template: "/lokasi/lpg-index.json",
    example: "/lokasi/lpg-index.json",
    descriptionKey: "apiRef.epLpgIndex",
  },
  {
    id: "ev-index",
    group: "locations",
    template: "/lokasi/ev-index.json",
    example: "/lokasi/ev-index.json",
    descriptionKey: "apiRef.epEvIndex",
  },
  {
    id: "bright-index",
    group: "locations",
    template: "/lokasi/bright-index.json",
    example: "/lokasi/bright-index.json",
    descriptionKey: "apiRef.epBrightIndex",
  },
  {
    id: "spbu-city",
    group: "locations",
    template: "/lokasi/spbu/{province}/{city}.json",
    example: "/lokasi/spbu/aceh/aceh-besar-kabupaten.json",
    descriptionKey: "apiRef.epSpbuCity",
  },
  {
    id: "lpg-province",
    group: "locations",
    template: "/lokasi/lpg/{slug}.json",
    example: "/lokasi/lpg/aceh.json",
    descriptionKey: "apiRef.epLpgProvince",
  },
  {
    id: "ev-province",
    group: "locations",
    template: "/lokasi/ev/{slug}.json",
    example: "/lokasi/ev/bali.json",
    descriptionKey: "apiRef.epEvProvince",
  },
  {
    id: "bright-city",
    group: "locations",
    template: "/lokasi/bright/{slug}.json",
    example: "/lokasi/bright/surabaya.json",
    descriptionKey: "apiRef.epBrightCity",
  },
];

const MAX_RESPONSE_CHARS = 6000;

/** PG-17: scalar-style reference over the real deployed JSON endpoints. */
export default function ApiReferencePage() {
  const { t, locale } = useTranslation();
  const [selectedId, setSelectedId] = useState(API_ENDPOINTS[0].id);
  const [param, setParam] = useState("aceh");
  const [response, setResponse] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);

  useMetaTags({
    title: t("apiRef.title"),
    description: t("apiRef.lede"),
    path: "/api",
  });
  useJsonLd(webPageSchema(t("apiRef.title"), { path: "/api", locale }));

  const selected =
    API_ENDPOINTS.find((endpoint) => endpoint.id === selectedId) ??
    API_ENDPOINTS[0];
  const resolvedPath = selected.template.includes("{")
    ? selected.template.replace(/\{[^}]+\}/g, param.trim() || "aceh")
    : selected.example;
  const absoluteUrl = `${getApiBaseUrl()}${resolvedPath}`;
  const curlCommand = `curl -fsS "${absoluteUrl}"`;
  const fetchSnippet = `const res = await fetch("${absoluteUrl}");\nif (!res.ok) throw new Error("HTTP " + res.status);\nconst data = await res.json();\nconsole.log(data);`;

  async function handleTry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setErrorStatus(null);
    setResponse(null);
    setCopied(null);
    try {
      const res = await fetch(absoluteUrl);
      if (!res.ok) {
        setErrorStatus(res.status);
        return;
      }
      const text = await res.text();
      let pretty = text;
      try {
        pretty = JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        // Non-JSON body: show raw text.
      }
      setResponse(
        pretty.length > MAX_RESPONSE_CHARS
          ? `${pretty.slice(0, MAX_RESPONSE_CHARS)}\n…`
          : pretty
      );
    } catch {
      setErrorStatus(0);
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy(kind: "curl" | "fetch") {
    const ok = await copyText(kind === "curl" ? curlCommand : fetchSnippet);
    setCopied(ok ? kind : null);
    setCopyFailed(!ok);
  }

  const groupLabel: Record<EndpointGroup, TranslationKey> = {
    prices: "apiRef.groupPrices",
    history: "apiRef.groupHistory",
    locations: "apiRef.groupLocations",
  };
  const groups: EndpointGroup[] = ["prices", "history", "locations"];

  const endpointButtonClass = (active: boolean) =>
    `inline-flex min-h-[44px] items-center rounded-full border px-2.5 py-1 text-[12.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
      active
        ? "border-orange-700 bg-orange-700 text-white hover:bg-orange-800"
        : "border-stone-200 bg-white text-stone-700 hover:border-orange-300 hover:text-orange-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
    }`;

  return (
    <div>
      <PageHeader
        breadcrumbLabel={t("layout.breadcrumb")}
        crumbs={siteCrumbs({ label: t("apiRef.title") })}
        title={t("apiRef.title")}
        lede={t("apiRef.lede")}
      />

      <TrustSection title={t("apiRef.endpointsTitle")}>
        {groups.map((group) => (
          <div key={group}>
            <h3 className="text-[13px] font-bold text-stone-800 dark:text-stone-200">
              {t(groupLabel[group])}
            </h3>
            <ul className="mt-1.5 space-y-0.5">
              {API_ENDPOINTS.filter((endpoint) => endpoint.group === group).map(
                (endpoint) => (
                  <li
                    key={endpoint.id}
                    className="flex flex-wrap items-center gap-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(endpoint.id);
                        setResponse(null);
                        setErrorStatus(null);
                        setCopied(null);
                      }}
                      aria-pressed={endpoint.id === selectedId}
                      className={endpointButtonClass(
                        endpoint.id === selectedId
                      )}
                    >
                      <code>{endpoint.template}</code>
                    </button>
                    <span>{t(endpoint.descriptionKey)}</span>
                    <a
                      href={`${getApiBaseUrl()}${endpoint.example}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-[3px] text-[12.5px] font-semibold text-orange-700 hover:text-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-orange-400"
                    >
                      <ExternalLink size={13} aria-hidden="true" />
                      {t("apiRef.openJson")}
                    </a>
                  </li>
                )
              )}
            </ul>
          </div>
        ))}
      </TrustSection>

      <TrustSection title={t("apiRef.tryIt")}>
        <p>{t("apiRef.contractNote")}</p>

        <div className="mt-1.5 rounded-[12px] border border-stone-200 bg-stone-50 p-2 dark:border-stone-800 dark:bg-stone-900/60">
          <p className="mb-1.5 text-[12px] font-bold uppercase tracking-[0.05em] text-stone-500 dark:text-stone-400">{t("apiRef.presetTitle")}</p>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className={endpointButtonClass(selectedId === "province")} onClick={() => { setSelectedId("province"); setParam("dki-jakarta"); setResponse(null); setErrorStatus(null); }}>{t("apiRef.presetProvince")}</button>
            <button type="button" className={endpointButtonClass(selectedId === "national")} onClick={() => { setSelectedId("national"); setResponse(null); setErrorStatus(null); }}>{t("apiRef.presetProduct")}</button>
            <button type="button" className={endpointButtonClass(selectedId === "history-province")} onClick={() => { setSelectedId("history-province"); setParam("dki-jakarta"); setResponse(null); setErrorStatus(null); }}>{t("apiRef.presetHistory")}</button>
          </div>
        </div>

        <form onSubmit={handleTry} className="mt-2 space-y-[7.5px]">
          <div className="flex flex-wrap items-end gap-0.5">
            <div>
              <label
                htmlFor="api-param"
                className="mb-0.5 block text-[12px] font-semibold text-stone-700 dark:text-stone-300"
              >
                {t("apiRef.paramLabel")}
              </label>
              <input
                id="api-param"
                type="text"
                value={param}
                onChange={(event) => setParam(event.target.value)}
                disabled={!selected.template.includes("{")}
                className="min-h-[44px] w-56 rounded-[9px] border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[9px] bg-orange-700 px-2.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:opacity-60"
            >
              <Play size={15} aria-hidden="true" />
              {loading ? t("apiRef.loading") : t("apiRef.tryButton")}
            </button>
            <button
              type="button"
              onClick={() => handleCopy("curl")}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[9px] border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-semibold text-stone-700 transition-colors hover:border-orange-300 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
            >
              <Copy size={15} aria-hidden="true" />
              {copied === "curl" ? t("apiRef.copied") : t("apiRef.copyCurl")}
            </button>
            <button
              type="button"
              onClick={() => handleCopy("fetch")}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[9px] border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-semibold text-stone-700 transition-colors hover:border-orange-300 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
            >
              <Copy size={15} aria-hidden="true" />
              {copied === "fetch" ? t("apiRef.snippetCopied") : t("apiRef.copySnippet")}
            </button>
            {copyFailed && (
              <span
                role="status"
                className="text-[13px] text-red-600 dark:text-red-400"
              >
                {t("apiRef.copyFailed")}
              </span>
            )}
          </div>

          <div className="mt-1.5 grid gap-2 md:grid-cols-2">
            <div>
              <p className="mb-1 text-[12px] font-bold uppercase tracking-[0.05em] text-stone-500 dark:text-stone-400">{t("apiRef.snippetCurl")}</p>
              <pre className="overflow-auto rounded-[10px] border border-stone-200 bg-stone-950 p-2 text-[12px] leading-relaxed text-stone-100 dark:border-stone-800"><code>{curlCommand}</code></pre>
            </div>
            <div>
              <p className="mb-1 text-[12px] font-bold uppercase tracking-[0.05em] text-stone-500 dark:text-stone-400">{t("apiRef.snippetFetch")}</p>
              <pre className="overflow-auto rounded-[10px] border border-stone-200 bg-stone-950 p-2 text-[12px] leading-relaxed text-stone-100 dark:border-stone-800"><code>{fetchSnippet}</code></pre>
            </div>
          </div>
        </form>

        {errorStatus !== null && (
          <p
            role="alert"
            className="text-sm font-medium text-red-700 dark:text-red-300"
          >
            {t("apiRef.errorHttp", { status: errorStatus })}
          </p>
        )}
        {response !== null && (
          <div>
            <h3 className="text-[13px] font-bold text-stone-800 dark:text-stone-200">
              {t("apiRef.responseTitle")}
            </h3>
            <pre className="mt-1.5 max-h-96 overflow-auto rounded-[10px] border border-stone-200 bg-stone-950 p-2.5 text-[12px] leading-relaxed text-stone-100 dark:border-stone-800">
              {response}
            </pre>
          </div>
        )}
      </TrustSection>

      <TrustSection title={t("apiRef.cacheTitle")}>
        <p>{t("apiRef.cacheBody")}</p>
      </TrustSection>
    </div>
  );
}
