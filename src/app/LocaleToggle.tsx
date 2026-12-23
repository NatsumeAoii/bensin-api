import { Languages } from "lucide-react";
import { useTranslation } from "@/i18n";
import type { Locale } from "@/i18n";
import { MenuButton } from "@/components/ui/MenuButton";

/**
 * Locale selector (CMPX-05): a two-option menu that shows the current
 * language on the trigger instead of the old blind toggle.
 */
export function LocaleToggle() {
  const { locale, setLocale, t } = useTranslation();

  const currentCode = locale === "id" ? "ID" : "EN";
  const currentName =
    locale === "id" ? t("locale.languageNameId") : t("locale.languageNameEn");
  // Name starts with the visible code (WCAG 2.5.3 label-in-name).
  const ariaLabel = `${currentCode}: ${t("locale.selectLanguage")}, ${t("locale.currentLanguage", { name: currentName })}`;

  return (
    <MenuButton
      ariaLabel={ariaLabel}
      value={locale}
      onSelect={(v) => setLocale(v as Locale)}
      options={[
        { value: "id", label: t("locale.languageNameId") },
        { value: "en", label: t("locale.languageNameEn") },
      ]}
      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full border border-stone-200 bg-white px-2.5 text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white"
    >
      <Languages size={18} aria-hidden="true" />
      <span className="text-xs font-bold uppercase">{currentCode}</span>
    </MenuButton>
  );
}
