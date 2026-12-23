import { Link } from "react-router";
import { useMetaTags } from "@/utils/meta-tags";
import { useJsonLd, webPageSchema } from "@/utils/structured-data";
import { useTranslation } from "@/i18n";
import { PageHeader } from "@/components/shared/PageHeader";
import { siteCrumbs } from "@/utils/breadcrumbs";
import {
  TrustExternalLink,
  TrustSection,
} from "@/components/shared/TrustSection";

const REPO = "https://github.com/NatsumeAoii/bensin-api";

/** PG-15: how prices are set, snapshot semantics, and corrections. */
export default function AboutDataPage() {
  const { t, locale } = useTranslation();

  useMetaTags({
    title: t("aboutData.title"),
    description: t("aboutData.lede"),
    path: "/tentang/data",
  });
  useJsonLd(
    webPageSchema(t("aboutData.title"), { path: "/tentang/data", locale })
  );

  const internalLinkClass =
    "font-semibold text-orange-700 underline decoration-orange-300 underline-offset-2 transition-colors hover:text-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-orange-400 dark:decoration-orange-700 dark:hover:text-orange-300";

  return (
    <div>
      <PageHeader
        breadcrumbLabel={t("layout.breadcrumb")}
        crumbs={siteCrumbs({ label: t("aboutData.title") })}
        title={t("aboutData.title")}
        lede={t("aboutData.lede")}
      />

      <TrustSection title={t("aboutData.priceSettingTitle")}>
        <p>{t("aboutData.priceSettingBody")}</p>
      </TrustSection>

      <TrustSection title={t("aboutData.effectiveTitle")}>
        <p>{t("aboutData.effectiveBody")}</p>
        <p>
          <Link to="/harga" className={internalLinkClass}>
            {t("aboutData.viewPrices")}
          </Link>
        </p>
      </TrustSection>

      <TrustSection title={t("aboutData.ftzTitle")}>
        <p>{t("aboutData.ftzBody")}</p>
      </TrustSection>

      <TrustSection title={t("aboutData.coverageTitle")}>
        <p>{t("aboutData.coverageBody")}</p>
      </TrustSection>

      <TrustSection title={t("aboutData.noCoordsTitle")}>
        <p>{t("aboutData.noCoordsBody")}</p>
      </TrustSection>

      <TrustSection title={t("aboutData.staleTitle")}>
        <p>{t("aboutData.staleBody")}</p>
        <p>
          <Link to="/status" className={internalLinkClass}>
            {t("aboutData.viewStatus")}
          </Link>
        </p>
      </TrustSection>

      <TrustSection title={t("aboutData.correctionsTitle")}>
        <p>{t("aboutData.correctionsBody")}</p>
      </TrustSection>

      <TrustSection title={t("aboutData.privacyTitle")}>
        <p>{t("aboutData.privacyBody")}</p>
      </TrustSection>

      <TrustSection title={t("aboutData.sourcesTitle")}>
        <ul className="list-disc space-y-0.5 pl-3">
          <li>
            <TrustExternalLink href={`${REPO}/blob/main/README.md#data-shape`}>
              {t("aboutData.readmeDataShape")}
            </TrustExternalLink>
          </li>
          <li>
            <TrustExternalLink href={`${REPO}/blob/main/README.md#public-api`}>
              {t("aboutData.readmeApi")}
            </TrustExternalLink>
          </li>
          <li>
            <TrustExternalLink href={`${REPO}/blob/main/pipeline/config.py`}>
              {t("aboutData.pipelineConfig")}
            </TrustExternalLink>
          </li>
        </ul>
      </TrustSection>
    </div>
  );
}
