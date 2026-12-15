import { describe, it, expect, beforeEach, vi } from "vitest";
import { screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { BarChart3, Map } from "lucide-react";
import { OverflowMenu, DesktopOverflowMenu } from "@/components/OverflowMenu";
import type { NavItem } from "@/components/OverflowMenu";
import { useLocaleStore } from "@/stores/locale-store";
import { renderWithI18n } from "@/__tests__/test-utils";

const testItems: NavItem[] = [
  { to: "/lokasi", label: "nav.locations", icon: Map },
];

const multiItems: NavItem[] = [
  { to: "/lokasi", label: "nav.locations", icon: Map },
  { to: "/nasional", label: "nav.national", icon: BarChart3 },
];

function renderMobile(items: NavItem[] = testItems, initialEntry = "/") {
  return renderWithI18n(
    <MemoryRouter initialEntries={[initialEntry]}>
      <OverflowMenu items={items} triggerLabel="nav.more" />
    </MemoryRouter>
  );
}

function renderDesktop(items: NavItem[] = testItems, initialEntry = "/") {
  return renderWithI18n(
    <MemoryRouter initialEntries={[initialEntry]}>
      <DesktopOverflowMenu items={items} triggerLabel="nav.more" />
    </MemoryRouter>
  );
}

describe("OverflowMenu (mobile)", () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: "id" });
    localStorage.clear();
  });

  it("renders trigger button with correct aria attributes", () => {
    renderMobile();
    const button = screen.getByRole("button", { name: /jelajahi/i });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveAttribute("aria-haspopup", "menu");
  });

  it("opens menu on trigger click", () => {
    renderMobile();
    const button = screen.getByRole("button", { name: /jelajahi/i });
    fireEvent.click(button);

    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("renders menu items when open", () => {
    renderMobile();
    fireEvent.click(screen.getByRole("button", { name: /jelajahi/i }));

    const menuItems = screen.getAllByRole("menuitem");
    expect(menuItems).toHaveLength(1);
    expect(menuItems[0]).toHaveTextContent("Stasiun");
  });

  it("closes on second trigger click", () => {
    renderMobile();
    const button = screen.getByRole("button", { name: /jelajahi/i });
    fireEvent.click(button);
    expect(screen.getByRole("menu")).toBeInTheDocument();

    fireEvent.click(button);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("closes on Escape key", () => {
    renderMobile();
    fireEvent.click(screen.getByRole("button", { name: /jelajahi/i }));
    expect(screen.getByRole("menu")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("closes on outside click", () => {
    renderMobile();
    fireEvent.click(screen.getByRole("button", { name: /jelajahi/i }));
    expect(screen.getByRole("menu")).toBeInTheDocument();

    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("navigates with ArrowDown/ArrowUp keys", () => {
    renderMobile(multiItems);
    fireEvent.click(screen.getByRole("button", { name: /jelajahi/i }));

    const menuItems = screen.getAllByRole("menuitem");
    fireEvent.keyDown(document, { key: "ArrowDown" });
    expect(document.activeElement).toBe(menuItems[0]);

    fireEvent.keyDown(document, { key: "ArrowDown" });
    expect(document.activeElement).toBe(menuItems[1]);

    // Wraps to first
    fireEvent.keyDown(document, { key: "ArrowDown" });
    expect(document.activeElement).toBe(menuItems[0]);

    // Wraps to last
    fireEvent.keyDown(document, { key: "ArrowUp" });
    expect(document.activeElement).toBe(menuItems[1]);
  });

  it("closes when clicking a menu item", () => {
    renderMobile();
    fireEvent.click(screen.getByRole("button", { name: /jelajahi/i }));

    const menuItem = screen.getByRole("menuitem");
    fireEvent.click(menuItem);

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});

describe("DesktopOverflowMenu", () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: "id" });
    localStorage.clear();
  });

  it("renders trigger button with correct aria attributes", () => {
    renderDesktop();
    const button = screen.getByRole("button", { name: /jelajahi/i });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveAttribute("aria-haspopup", "menu");
  });

  it("opens menu on trigger click", () => {
    renderDesktop();
    const button = screen.getByRole("button", { name: /jelajahi/i });
    fireEvent.click(button);

    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("renders menu items with correct text", () => {
    renderDesktop(multiItems);
    fireEvent.click(screen.getByRole("button", { name: /jelajahi/i }));

    const menuItems = screen.getAllByRole("menuitem");
    expect(menuItems).toHaveLength(2);
    expect(menuItems[0]).toHaveTextContent("Stasiun");
    expect(menuItems[1]).toHaveTextContent("Perbandingan nasional");
  });

  it("closes on Escape key", () => {
    renderDesktop();
    fireEvent.click(screen.getByRole("button", { name: /jelajahi/i }));
    expect(screen.getByRole("menu")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("closes on outside click", () => {
    renderDesktop();
    fireEvent.click(screen.getByRole("button", { name: /jelajahi/i }));
    expect(screen.getByRole("menu")).toBeInTheDocument();

    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("has role=menu on dropdown and role=menuitem on items", () => {
    renderDesktop(multiItems);
    fireEvent.click(screen.getByRole("button", { name: /jelajahi/i }));

    const menu = screen.getByRole("menu");
    expect(menu).toBeInTheDocument();

    const items = within(menu).getAllByRole("menuitem");
    expect(items).toHaveLength(2);
  });

  it("navigates with ArrowDown/ArrowUp keys", () => {
    renderDesktop(multiItems);
    fireEvent.click(screen.getByRole("button", { name: /jelajahi/i }));

    const menuItems = screen.getAllByRole("menuitem");
    fireEvent.keyDown(document, { key: "ArrowDown" });
    expect(document.activeElement).toBe(menuItems[0]);

    fireEvent.keyDown(document, { key: "ArrowDown" });
    expect(document.activeElement).toBe(menuItems[1]);

    // Wraps to first
    fireEvent.keyDown(document, { key: "ArrowDown" });
    expect(document.activeElement).toBe(menuItems[0]);
  });

  it("closes when clicking a menu item", () => {
    renderDesktop();
    fireEvent.click(screen.getByRole("button", { name: /jelajahi/i }));

    fireEvent.click(screen.getByRole("menuitem"));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("jumps to first/last item with Home/End (CMPX-10)", () => {
    renderDesktop(multiItems);
    fireEvent.click(screen.getByRole("button", { name: /jelajahi/i }));
    const menuItems = screen.getAllByRole("menuitem");

    fireEvent.keyDown(document, { key: "End" });
    expect(document.activeElement).toBe(menuItems[1]);

    fireEvent.keyDown(document, { key: "Home" });
    expect(document.activeElement).toBe(menuItems[0]);
  });

  it("supports typeahead: typing a letter focuses the matching item", () => {
    renderDesktop(multiItems);
    fireEvent.click(screen.getByRole("button", { name: /jelajahi/i }));
    const menuItems = screen.getAllByRole("menuitem");

    // "Perbandingan nasional" starts with P; "Stasiun" does not.
    fireEvent.keyDown(document, { key: "p" });
    expect(document.activeElement).toBe(menuItems[1]);

    // The buffer accumulates within 500 ms: "pe" still matches it.
    fireEvent.keyDown(document, { key: "e" });
    expect(document.activeElement).toBe(menuItems[1]);
  });

  it("typeahead finds the first item when starting from the trigger", () => {
    renderDesktop(multiItems);
    fireEvent.click(screen.getByRole("button", { name: /jelajahi/i }));
    const menuItems = screen.getAllByRole("menuitem");

    fireEvent.keyDown(document, { key: "s" });
    expect(document.activeElement).toBe(menuItems[0]);
  });

  it("closes on Tab without returning focus to the trigger", () => {
    renderDesktop(multiItems);
    const trigger = screen.getByRole("button", { name: /jelajahi/i });
    fireEvent.click(trigger);
    fireEvent.keyDown(document, { key: "ArrowDown" });
    expect(screen.getByRole("menu")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Tab" });

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(document.activeElement).not.toBe(trigger);
  });

  it("flips above the trigger when the panel would overflow the viewport", () => {
    const rectSpy = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        if (this.getAttribute?.("role") === "menu") {
          return {
            x: 0,
            y: 700,
            width: 160,
            height: 120,
            top: 700,
            bottom: 820,
            left: 0,
            right: 160,
            toJSON: () => ({}),
          } as DOMRect;
        }
        return {
          x: 0,
          y: 0,
          width: 0,
          height: 0,
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
          toJSON: () => ({}),
        } as DOMRect;
      });

    try {
      renderDesktop(multiItems);
      fireEvent.click(screen.getByRole("button", { name: /jelajahi/i }));

      const menu = screen.getByRole("menu");
      // Default anchor is below (top-full); flipped panels anchor above.
      expect(menu.className).toContain("bottom-full");
      expect(menu.className).not.toContain("top-full");
    } finally {
      rectSpy.mockRestore();
    }
  });
});
