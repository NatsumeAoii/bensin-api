import { screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { RefreshButton } from "@/components/shared/RefreshButton";
import { renderWithI18n } from "@/__tests__/test-utils";

describe("RefreshButton", () => {
  it("renders a button with an accessible label", () => {
    renderWithI18n(<RefreshButton onRefresh={vi.fn()} loading={false} />);
    expect(
      screen.getByRole("button", { name: "Perbarui data" })
    ).toBeInTheDocument();
  });

  it("calls onRefresh when clicked", () => {
    const onRefresh = vi.fn();
    renderWithI18n(<RefreshButton onRefresh={onRefresh} loading={false} />);

    fireEvent.click(screen.getByRole("button", { name: "Perbarui data" }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it("is disabled while loading", () => {
    renderWithI18n(<RefreshButton onRefresh={vi.fn()} loading={true} />);
    expect(
      screen.getByRole("button", { name: "Perbarui data" })
    ).toBeDisabled();
  });

  it("does not call onRefresh when disabled and clicked", () => {
    const onRefresh = vi.fn();
    renderWithI18n(<RefreshButton onRefresh={onRefresh} loading={true} />);

    fireEvent.click(screen.getByRole("button", { name: "Perbarui data" }));
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it("has a minimum 44x44px tap target", () => {
    renderWithI18n(<RefreshButton onRefresh={vi.fn()} loading={false} />);
    const button = screen.getByRole("button");
    expect(button.className).toContain("min-h-[44px]");
    expect(button.className).toContain("min-w-[44px]");
  });

  it("shows the last-refreshed time in its tooltip (CMPX-16)", () => {
    renderWithI18n(
      <RefreshButton
        onRefresh={vi.fn()}
        loading={false}
        lastRefreshedAt={new Date().toISOString()}
      />
    );
    const button = screen.getByRole("button", { name: "Perbarui data" });

    fireEvent.focus(button);

    expect(screen.getByRole("tooltip")).toHaveTextContent(
      /Terakhir diperbarui/
    );
    expect(button.getAttribute("aria-describedby")).toContain(
      screen.getByRole("tooltip").id
    );
  });

  it("explains why it is disabled while loading", () => {
    renderWithI18n(<RefreshButton onRefresh={vi.fn()} loading={true} />);
    const button = screen.getByRole("button", { name: "Perbarui data" });

    expect(button).toBeDisabled();
    expect(screen.getByText("Penyegaran sedang berlangsung")).toBeTruthy();
  });

  it("uses a reduced-motion-safe spinner", () => {
    renderWithI18n(<RefreshButton onRefresh={vi.fn()} loading={true} />);
    const svg = screen
      .getByRole("button", { name: "Perbarui data" })
      .querySelector("svg");
    expect(svg?.getAttribute("class")).toContain("motion-safe:animate-spin");
  });
});
