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
      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full text-stone-600 transition-colors hover:bg-stone-100 hover:text-orange-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-orange-400"
    >
      <Languages size={18} aria-hidden="true" />
      <span className="text-xs font-bold uppercase">{currentCode}</span>
    </MenuButton>
  );
}
