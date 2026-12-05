import { ExternalLink, Fuel } from "lucide-react";
import { useTranslation } from "@/i18n";

/**
 * App footer — prototype-style centered attribution with a quiet GitHub link.
 */
export function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="border-t border-stone-200 dark:border-stone-800">
      <div className="mx-auto flex max-w-[1180px] flex-col items-center gap-2 px-5 py-6 text-center">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-[7px] bg-gradient-to-br from-orange-500 to-orange-600">
            <Fuel size={13} className="text-white" aria-hidden="true" />
          </span>
          <span className="text-[13px] font-bold text-stone-900 dark:text-white">
            Pertam<span className="text-orange-600">index</span>
          </span>
        </div>
        <p className="max-w-md text-xs leading-relaxed text-stone-500 dark:text-stone-400">
          {t("footer.description")}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-stone-500 dark:text-stone-400">
          <a
            href="https://github.com/NatsumeAoii/bensin-api"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[32px] items-center gap-1 font-semibold text-stone-600 transition-colors hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-400 dark:hover:text-orange-400"
          >
            <ExternalLink size={12} aria-hidden="true" />
            {t("footer.viewGithub")}
          </a>
          <span aria-hidden="true">·</span>
          <span>{t("footer.dataSource")}</span>
        </div>
      </div>
    </footer>
  );
}
