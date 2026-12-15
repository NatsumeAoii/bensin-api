import { describe, it, expect, beforeEach } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { BookmarkButton } from "@/features/personal/bookmarks/BookmarkButton";
import { useBookmarkStore } from "@/features/personal/bookmarks/bookmark-store";
import { renderWithI18n } from "@/__tests__/test-utils";

describe("BookmarkButton", () => {
  beforeEach(() => {
    useBookmarkStore.setState({ bookmarks: [] });
    localStorage.clear();
  });

  it("renders Bookmark icon when not bookmarked", () => {
    const { container } = renderWithI18n(<BookmarkButton slug="aceh" />);
    const svg = container.querySelector("svg");
    expect(svg).toBeInTheDocument();
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "false");
  });

  it("renders BookmarkCheck icon when bookmarked", () => {
    useBookmarkStore.setState({ bookmarks: ["aceh"] });
    const { container } = renderWithI18n(<BookmarkButton slug="aceh" />);
    const svg = container.querySelector("svg");
    expect(svg).toBeInTheDocument();
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "true");
  });

  it("toggles bookmark on click", () => {
    renderWithI18n(<BookmarkButton slug="aceh" />);
    fireEvent.click(screen.getByRole("button"));
    expect(useBookmarkStore.getState().bookmarks).toContain("aceh");
  });

  it("has correct aria-label when not bookmarked", () => {
    renderWithI18n(<BookmarkButton slug="aceh" />);
    expect(screen.getByRole("button")).toHaveAttribute(
      "aria-label",
      "Simpan provinsi"
    );
  });

  it("has correct aria-label when bookmarked", () => {
    useBookmarkStore.setState({ bookmarks: ["aceh"] });
    renderWithI18n(<BookmarkButton slug="aceh" />);
    expect(screen.getByRole("button")).toHaveAttribute(
      "aria-label",
      "Hapus dari simpanan"
    );
  });

  it("explains the cap via aria-describedby when full", () => {
    const slugs = Array.from({ length: 20 }, (_, i) => `slug-${i}`);
    useBookmarkStore.setState({ bookmarks: slugs });
    renderWithI18n(<BookmarkButton slug="aceh" />);

    const button = screen.getByRole("button");
    const describedBy = button.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    expect(screen.getByText("Maksimum 20 provinsi tersimpan")).toHaveAttribute(
      "id",
      describedBy!
    );

    fireEvent.click(button);
    expect(useBookmarkStore.getState().bookmarks).toHaveLength(20);
    expect(useBookmarkStore.getState().bookmarks).not.toContain("aceh");
  });

  it("has minimum 44x44px touch target", () => {
    renderWithI18n(<BookmarkButton slug="aceh" />);
    const button = screen.getByRole("button");
    expect(button.className).toContain("min-h-[44px]");
    expect(button.className).toContain("min-w-[44px]");
  });
});
