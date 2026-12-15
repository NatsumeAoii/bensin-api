import { Monitor, Moon, Sun } from "lucide-react";
import { useThemeStore, type ThemeMode } from "@/app/stores/theme-store";
import { useTranslation } from "@/i18n";
import { MenuButton } from "@/components/ui/MenuButton";

const modeIcon: Record<ThemeMode, typeof Sun> = {
  light: Sun,
  dark: Moon,
  system: Monitor,
};

/**
 * Theme selector (CMPX-06): three-way light / dark / system menu. While
 * the mode is "system", OS light/dark changes apply live (the store owns
 * the matchMedia listener); the trigger icon shows the effective choice.
 */
export function ThemeToggle() {
  const mode = useThemeStore((state) => state.mode);
  const setMode = useThemeStore((state) => state.setMode);
  const { t } = useTranslation();

  const modeLabel: Record<ThemeMode, string> = {
    light: t("theme.modeLight"),
    dark: t("theme.modeDark"),
    system: t("theme.modeSystem"),
  };

  const Icon = modeIcon[mode];
  const ariaLabel = `${t("theme.selectMode")} — ${t("theme.currentMode", { name: modeLabel[mode] })}`;

  return (
    <MenuButton
      ariaLabel={ariaLabel}
      value={mode}
      onSelect={(v) => setMode(v as ThemeMode)}
      options={[
        { value: "light", label: modeLabel.light, icon: Sun },
        { value: "dark", label: modeLabel.dark, icon: Moon },
        { value: "system", label: modeLabel.system, icon: Monitor },
      ]}
      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white"
    >
      <Icon size={20} aria-hidden="true" />
    </MenuButton>
  );
}
