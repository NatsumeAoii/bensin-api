import { screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { StaleDataBanner } from "@/components/shared/StaleDataBanner";
import { renderWithI18n } from "@/__tests__/test-utils";

describe("StaleDataBanner", () => {
  it("renders nothing when not visible", () => {
    const { container } = renderWithI18n(<StaleDataBanner visible={false} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders the warning when visible", () => {
    renderWithI18n(<StaleDataBanner visible={true} />);
    expect(
      screen.getByText(/Data mungkin sudah tidak terbaru/)
    ).toBeInTheDocument();
  });

  it("uses role='status' with aria-live='polite'", () => {
    renderWithI18n(<StaleDataBanner visible={true} />);
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
  });

  it("names the actual sync time and links to the change history (CMPX-13)", () => {
    const syncedAt = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    renderWithI18n(<StaleDataBanner visible={true} syncedAt={syncedAt} />);

    expect(screen.getByText(/terakhir diperbarui/)).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Lihat riwayat perubahan" });
    expect(link.getAttribute("href")).toContain("perubahan/");
  });

  it("disappears when visible flips back to false (fresh data returned)", () => {
    const { rerender } = renderWithI18n(<StaleDataBanner visible={true} />);
    expect(screen.getByRole("status")).toBeInTheDocument();

    rerender(<StaleDataBanner visible={false} />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
