import { describe, it, expect, beforeEach } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { CommandPalette } from "@/features/palette/CommandPalette";
import { useFuelStore } from "@/features/fuels/fuel-store";
import { usePaletteStore } from "@/features/palette/palette-store";
import { renderWithI18n } from "@/__tests__/test-utils";

describe("CommandPalette (PG-21)", () => {
  beforeEach(() => {
    localStorage.clear();
    usePaletteStore.setState({ recents: [], persistError: false });
    useFuelStore.setState({ index: null, indexError: null, retryCount: {} });
  });

  function openPalette() {
    renderWithI18n(
      <MemoryRouter>
        <CommandPalette />
      </MemoryRouter>
    );
    const trigger = screen.getByRole("button", {
      name: /^Cari… Ctrl K: Buka pencarian perintah$/,
    });
    trigger.focus();
    fireEvent.click(trigger);
    return trigger;
  }

  it("opens with combobox/listbox semantics and focus in the input", () => {
    openPalette();
    const input = screen.getByRole("combobox", { name: "Pencarian perintah" });
    expect(input).toBeInTheDocument();
    expect(document.activeElement).toBe(input);
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(input).toHaveAttribute("aria-activedescendant");
  });

  it("arrow keys move the active descendant", () => {
    openPalette();
    const input = screen.getByRole("combobox", { name: "Pencarian perintah" });
    const first = input.getAttribute("aria-activedescendant");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    const second = input.getAttribute("aria-activedescendant");
    expect(second).toBeTruthy();
    expect(second).not.toBe(first);
    const option = document.getElementById(second!);
    expect(option).toHaveAttribute("aria-selected", "true");
  });

  it("filters by fuzzy query", () => {
    openPalette();
    const input = screen.getByRole("combobox", { name: "Pencarian perintah" });
    fireEvent.change(input, { target: { value: "perjalanan" } });
    expect(
      screen.getByRole("option", { name: /Perjalanan/ })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: /Provinsi/ })
    ).not.toBeInTheDocument();
  });

  it("Escape closes and returns focus to the trigger", () => {
    const trigger = openPalette();
    const input = screen.getByRole("combobox", { name: "Pencarian perintah" });
    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });

  it("Ctrl+K opens the palette", () => {
    renderWithI18n(
      <MemoryRouter>
        <CommandPalette />
      </MemoryRouter>
    );
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(
      screen.getByRole("combobox", { name: "Pencarian perintah" })
    ).toBeInTheDocument();
  });
});
