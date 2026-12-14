import { screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, beforeEach } from "vitest";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useThemeStore } from "@/stores/theme-store";
import { renderWithI18n } from "@/__tests__/test-utils";

describe("ThemeToggle", () => {
  beforeEach(() => {
    localStorage.clear();
    useThemeStore.setState({ theme: "light", mode: "light" });
  });

  it("announces the current mode on the trigger", () => {
    renderWithI18n(<ThemeToggle />);

    const button = screen.getByRole("button", {
      name: /Mode tampilan.*Mode terang/,
    });
    expect(button).toBeInTheDocument();
    expect(button.className).toContain("min-h-[44px]");
  });

  it("opens a three-way menu and selects dark mode", () => {
    renderWithI18n(<ThemeToggle />);

    fireEvent.click(screen.getByRole("button", { name: /Mode tampilan/ }));

    const darkOption = screen.getByRole("menuitemradio", {
      name: /Mode gelap/,
    });
    fireEvent.click(darkOption);

    expect(useThemeStore.getState().mode).toBe("dark");
    expect(useThemeStore.getState().theme).toBe("dark");
    expect(localStorage.getItem("bbm-theme")).toBe("dark");
  });

  it("marks the current mode as checked in the menu", () => {
    useThemeStore.setState({ theme: "dark", mode: "dark" });
    renderWithI18n(<ThemeToggle />);

    fireEvent.click(screen.getByRole("button", { name: /Mode gelap/ }));

    expect(
      screen.getByRole("menuitemradio", { name: /Mode gelap/ })
    ).toHaveAttribute("aria-checked", "true");
    expect(
      screen.getByRole("menuitemradio", { name: /Mode terang/ })
    ).toHaveAttribute("aria-checked", "false");
  });

  it("selects system mode from the menu", () => {
    renderWithI18n(<ThemeToggle />);

    fireEvent.click(screen.getByRole("button", { name: /Mode tampilan/ }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Sistem/ }));

    expect(useThemeStore.getState().mode).toBe("system");
    expect(localStorage.getItem("bbm-theme")).toBe("system");
  });
});
