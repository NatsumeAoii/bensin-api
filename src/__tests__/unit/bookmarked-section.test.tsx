import { describe, it, expect, beforeEach } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { BookmarkedSection } from "@/features/personal/bookmarks/BookmarkedSection";
import { useBookmarkStore } from "@/features/personal/bookmarks/bookmark-store";
import { renderWithI18n } from "@/__tests__/test-utils";

const names = {
  aceh: "Aceh",
  bali: "Bali",
  "dki-jakarta": "DKI Jakarta",
};

function renderSection() {
  return renderWithI18n(
    <MemoryRouter>
      <BookmarkedSection provinceNames={names} />
    </MemoryRouter>
  );
}

describe("BookmarkedSection", () => {
  beforeEach(() => {
    useBookmarkStore.setState({ bookmarks: [] });
    localStorage.clear();
  });

  it("renders nothing when no bookmarks", () => {
    const { container } = renderSection();
    expect(container.textContent).toBe("");
  });

  it("shows bookmarked province names", () => {
    useBookmarkStore.setState({ bookmarks: ["aceh", "bali"] });
    renderSection();
    expect(screen.getByText("Aceh")).toBeInTheDocument();
    expect(screen.getByText("Bali")).toBeInTheDocument();
  });

  it("shows the section header", () => {
    useBookmarkStore.setState({ bookmarks: ["aceh"] });
    renderSection();
    expect(screen.getByText("Provinsi Tersimpan")).toBeInTheDocument();
  });

  it("shows count badge", () => {
    useBookmarkStore.setState({ bookmarks: ["aceh", "bali"] });
    renderSection();
    expect(screen.getByText("2 tersimpan")).toBeInTheDocument();
  });

  it("clear all button requires confirmation via dialog", () => {
    useBookmarkStore.setState({ bookmarks: ["aceh"] });
    renderSection();

    fireEvent.click(screen.getByText("Hapus semua"));

    // First click opens the confirm dialog; nothing is cleared yet.
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(
      screen.getByText("Hapus semua provinsi tersimpan?")
    ).toBeInTheDocument();
    expect(useBookmarkStore.getState().bookmarks).toEqual(["aceh"]);

    // Cancel is localized, never a hardcoded aria-label.
    const dialog = screen.getByRole("dialog");
    fireEvent.click(
      Array.from(dialog.querySelectorAll("button")).find(
        (b) => b.textContent === "Batal"
      )!
    );
    expect(useBookmarkStore.getState().bookmarks).toEqual(["aceh"]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Confirming actually clears, and the snapshot survives for undo.
    fireEvent.click(screen.getByText("Hapus semua"));
    const confirmDialog = screen.getByRole("dialog");
    fireEvent.click(
      Array.from(confirmDialog.querySelectorAll("button")).find(
        (b) => b.textContent === "Hapus semua"
      )!
    );
    expect(useBookmarkStore.getState().bookmarks).toEqual([]);
    expect(useBookmarkStore.getState().lastCleared).toEqual(["aceh"]);
  });

  it("each chip has a labeled remove button with a 44px target", () => {
    useBookmarkStore.setState({ bookmarks: ["aceh"] });
    renderSection();

    const removeBtn = screen.getByRole("button", {
      name: "Hapus Aceh dari simpanan",
    });
    expect(removeBtn.className).toContain("min-h-[44px]");

    fireEvent.click(removeBtn);
    expect(useBookmarkStore.getState().bookmarks).toEqual([]);
    expect(useBookmarkStore.getState().lastRemoved?.slug).toBe("aceh");
  });

  it("links navigate to province pages", () => {
    useBookmarkStore.setState({ bookmarks: ["aceh"] });
    renderSection();
    const link = screen.getByText("Aceh").closest("a");
    expect(link).toHaveAttribute("href", "/provinsi/aceh");
  });
});
