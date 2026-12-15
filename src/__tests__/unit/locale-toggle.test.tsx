import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { LocaleToggle } from "@/components/LocaleToggle";
import { useLocaleStore } from "@/stores/locale-store";
import { loadEnglishDictionary } from "@/i18n/translations";
import { renderWithI18n } from "@/__tests__/test-utils";

// The EN dictionary is a lazy chunk (I18N-01); preload it so EN renders
// synchronously in these tests.
beforeAll(async () => {
  await loadEnglishDictionary();
});

describe("LocaleToggle", () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: "id" });
    document.documentElement.lang = "id";
    localStorage.clear();
  });

  it("renders with 'ID' text when locale is Indonesian", () => {
    useLocaleStore.setState({ locale: "id" });
    renderWithI18n(<LocaleToggle />);

    expect(screen.getByText("ID")).toBeInTheDocument();
  });

  it("renders with 'EN' text when locale is English", () => {
    useLocaleStore.setState({ locale: "en" });
    renderWithI18n(<LocaleToggle />);

    expect(screen.getByText("EN")).toBeInTheDocument();
  });

  it("announces the current language on the trigger (CMPX-05)", () => {
    useLocaleStore.setState({ locale: "id" });
    renderWithI18n(<LocaleToggle />);

    const button = screen.getByRole("button", {
      name: /^ID: .*Bahasa Indonesia/,
    });
    expect(button).toHaveAttribute("aria-haspopup", "menu");
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("opens a two-option menu with the current locale checked", () => {
    useLocaleStore.setState({ locale: "id" });
    renderWithI18n(<LocaleToggle />);

    fireEvent.click(screen.getByRole("button", { name: /^(ID|EN): / }));

    expect(
      screen.getByRole("menuitemradio", { name: /Bahasa Indonesia/ })
    ).toHaveAttribute("aria-checked", "true");
    expect(
      screen.getByRole("menuitemradio", { name: "English" })
    ).toHaveAttribute("aria-checked", "false");
  });

  it("switches locale from the menu and updates document language", () => {
    useLocaleStore.setState({ locale: "id" });
    renderWithI18n(<LocaleToggle />);

    fireEvent.click(screen.getByRole("button", { name: /^(ID|EN): / }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "English" }));

    expect(useLocaleStore.getState().locale).toBe("en");
    expect(document.documentElement.lang).toBe("en");
  });

  it("switches back to Indonesian from the EN locale", () => {
    useLocaleStore.setState({ locale: "en" });
    renderWithI18n(<LocaleToggle />);

    fireEvent.click(screen.getByRole("button", { name: /^EN: .*English/ }));
    fireEvent.click(
      screen.getByRole("menuitemradio", { name: /Bahasa Indonesia/ })
    );

    expect(useLocaleStore.getState().locale).toBe("id");
    expect(document.documentElement.lang).toBe("id");
  });

  it("closes on Escape and returns focus to the trigger", () => {
    renderWithI18n(<LocaleToggle />);
    const trigger = screen.getByRole("button", { name: /^(ID|EN): / });

    fireEvent.click(trigger);
    const option = screen.getByRole("menuitemradio", {
      name: /Bahasa Indonesia/,
    });
    fireEvent.keyDown(option, { key: "Escape" });

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });

  it("has minimum 44x44px touch target", () => {
    renderWithI18n(<LocaleToggle />);
    const button = screen.getByRole("button");

    expect(button.className).toContain("min-h-[44px]");
    expect(button.className).toContain("min-w-[44px]");
  });

  it("renders the Languages icon", () => {
    const { container } = renderWithI18n(<LocaleToggle />);
    const svg = container.querySelector("svg");
    expect(svg).toBeInTheDocument();
  });
});
