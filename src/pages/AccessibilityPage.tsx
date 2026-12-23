import { useMetaTags } from "@/utils/meta-tags";
import { useJsonLd, webPageSchema } from "@/utils/structured-data";
import { useTranslation } from "@/i18n";
import { PageHeader } from "@/components/shared/PageHeader";
import { siteCrumbs } from "@/utils/breadcrumbs";
import { NotePanel } from "@/components/shared/NotePanel";
import {
  TrustExternalLink,
  TrustSection,
} from "@/components/shared/TrustSection";

/** PG-19: accessibility statement with honest known gaps. */
export default function AccessibilityPage() {
  const { t, locale } = useTranslation();

  useMetaTags({
    title: t("accessibility.title"),
    description: t("accessibility.lede"),
    path: "/aksesibilitas",
  });
  useJsonLd(
    webPageSchema(t("accessibility.title"), { path: "/aksesibilitas", locale })
  );

  return (
    <div>
      <PageHeader
        breadcrumbLabel={t("layout.breadcrumb")}
        crumbs={siteCrumbs({ label: t("accessibility.title") })}
        title={t("accessibility.title")}
        lede={t("accessibility.lede")}
        badges={[{ label: t("accessibility.reviewed"), tone: "neutral" }]}
      />

      <TrustSection title={t("accessibility.targetTitle")}>
        <p>{t("accessibility.targetBody")}</p>
      </TrustSection>

      <TrustSection title={t("accessibility.featuresTitle")}>
        <ul className="list-disc space-y-0.5 pl-3">
          <li>{t("accessibility.featureKeyboard")}</li>
          <li>{t("accessibility.featureChart")}</li>
          <li>{t("accessibility.featureMotion")}</li>
        </ul>
      </TrustSection>

      <TrustSection title={t("accessibility.knownTitle")}>
        <ul className="list-disc space-y-0.5 pl-3">
          <li>{t("accessibility.gapChart")}</li>
          <li>{t("accessibility.gapLocale")}</li>
          <li>{t("accessibility.gapMap")}</li>
        </ul>
      </TrustSection>

      <TrustSection title={t("accessibility.contactTitle")}>
        <p>{t("accessibility.contactBody")}</p>
        <p>
          <TrustExternalLink href="https://github.com/NatsumeAoii/bensin-api/issues/new">
            {t("accessibility.reportIssue")}
          </TrustExternalLink>
        </p>
      </TrustSection>

      <NotePanel title={t("accessibility.reviewed")}>
        <p>{t("accessibility.targetBody")}</p>
      </NotePanel>
    </div>
  );
}
