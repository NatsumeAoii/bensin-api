import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { MapPin, ArrowLeft, Search, Flag } from "lucide-react";
import { useMetaTags } from "@/utils/meta-tags";
import { useTranslation, type TranslationKey } from "@/i18n";
import { apiClient } from "@/api/client";

interface ProvinceOption {
  slug: string;
  name: string;
}

const POPULAR: Array<{ to: string; labelKey: TranslationKey }> = [
  { to: "/harga", labelKey: "nav.prices" },
  { to: "/provinsi", labelKey: "nav.provinces" },
  { to: "/nasional", labelKey: "nav.national" },
  { to: "/perubahan", labelKey: "nav.changes" },
  { to: "/lokasi", labelKey: "nav.locations" },
  { to: "/data", labelKey: "footer.data" },
];

/**
 * 404 Not Found page — displayed when no route matches.
 * Offers province search, popular destinations, and a broken-link report
 * (PG-11) instead of a dead end. Marked noindex: it is not a real page.
 */
export default function NotFoundPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState("");
  const [provinces, setProvinces] = useState<ProvinceOption[]>([]);
  const [searched, setSearched] = useState(false);

  useMetaTags({
    title: t("notFound.title"),
    description: t("notFound.description"),
    noindex: true,
  });

  useEffect(() => {
    let cancelled = false;
    apiClient
      .getIndex()
      .then((index) => {
        if (cancelled) return;
        setProvinces(
          Object.values(index.provinsi).map((entry) => ({
            slug: entry.slug,
            name: entry.name,
          }))
        );
      })
      .catch(() => {
        // Search suggestions are optional; popular links still work.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const matches = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) return [];
    return provinces
      .filter((province) => province.name.toLocaleLowerCase().includes(needle))
      .slice(0, 6);
  }, [provinces, query]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearched(true);
    const first = matches[0];
    if (first) {
      navigate(`/provinsi/${first.slug}`);
    }
  }

  const reportHref = `https://github.com/NatsumeAoii/bensin-api/issues/new?title=${encodeURIComponent(
    `Broken link: ${location.pathname}`
  )}&body=${encodeURIComponent(
    `The page ${location.pathname} returned the not-found view.\n\nWhat I expected:\n\nRoute that should exist (if any):\n`
  )}`;

  const inputClass =
    "min-h-[44px] w-full rounded-[9px] border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900 placeholder:text-stone-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100";
  const popularLinkClass =
    "inline-flex min-h-[44px] items-center rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[13px] font-semibold text-stone-700 transition-colors hover:border-orange-300 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-orange-700 dark:hover:text-orange-300";

  return (
    <div className="flex justify-center py-4">
      <div className="flex w-full max-w-xl flex-col items-center gap-[12px] rounded-[14px] border border-dashed border-stone-300 bg-stone-50/60 p-3 text-center dark:border-stone-700 dark:bg-stone-900/60 sm:p-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-[14px] bg-orange-50 dark:bg-orange-950/40">
          <MapPin
            className="h-8 w-8 text-orange-500 dark:text-orange-400"
            aria-hidden="true"
          />
        </div>

        <div className="space-y-0.5">
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900 dark:text-white">
            404
          </h1>
          <p className="text-base font-medium text-stone-700 dark:text-stone-300">
            {t("notFound.heading")}
          </p>
          <p className="text-[13.5px] text-stone-500 dark:text-stone-400">
            {t("notFound.description")}
          </p>
        </div>

        <form
          role="search"
          onSubmit={handleSubmit}
          className="w-full space-y-[7.5px] text-left"
        >
          <label htmlFor="notfound-search" className="sr-only">
            {t("notFound.searchLabel")}
          </label>
          <div className="flex gap-0.5">
            <input
              id="notfound-search"
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setSearched(false);
              }}
              placeholder={t("notFound.searchPlaceholder")}
              className={inputClass}
            />
            <button
              type="submit"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[9px] bg-orange-700 px-2.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
            >
              <Search size={16} aria-hidden="true" />
              {t("notFound.searchSubmit")}
            </button>
          </div>
          {matches.length > 0 && (
            <ul
              className="flex flex-wrap gap-0.5"
              aria-label={t("notFound.searchLabel")}
            >
              {matches.map((province) => (
                <li key={province.slug}>
                  <Link
                    to={`/provinsi/${province.slug}`}
                    className={popularLinkClass}
                  >
                    {province.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {searched && matches.length === 0 && query.trim() && (
            <p
              role="status"
              className="text-[13px] text-stone-500 dark:text-stone-400"
            >
              {t("notFound.searchNoMatch")}
            </p>
          )}
        </form>

        <div className="w-full text-left">
          <h2 className="text-[13px] font-bold text-stone-800 dark:text-stone-200">
            {t("notFound.popularTitle")}
          </h2>
          <ul className="mt-2 flex flex-wrap gap-0.5">
            {POPULAR.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className={popularLinkClass}>
                  {t(item.labelKey)}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-[7.5px]">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[9px] bg-orange-700 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            {t("notFound.backHome")}
          </Link>
          <a
            href={reportHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[9px] border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-semibold text-stone-700 transition-colors hover:border-orange-300 hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
          >
            <Flag size={15} aria-hidden="true" />
            {t("notFound.reportBrokenLink")}
          </a>
        </div>
      </div>
    </div>
  );
}
