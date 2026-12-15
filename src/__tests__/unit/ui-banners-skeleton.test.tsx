import { describe, it, expect, vi } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Skeleton } from "@/components/ui/Skeleton";
import { SkeletonLoader } from "@/components/shared/SkeletonLoader";
import { EmptyState } from "@/components/ui/EmptyState";
import { useLocaleStore } from "@/app/stores/locale-store";
import { renderWithI18n } from "@/__tests__/test-utils";

describe("ui/StatusBanner (CMP-07)", () => {
  it("renders icon + text with a polite live region for every variant", () => {
    for (const variant of [
      "warning",
      "success",
      "info",
      "error",
      "stale",
    ] as const) {
      const { unmount } = renderWithI18n(
        <StatusBanner variant={variant} message={`Pesan ${variant}`} />
      );
      const banner = screen.getByRole("status");
      expect(banner).toHaveAttribute("aria-live", "polite");
      expect(banner).toHaveTextContent(`Pesan ${variant}`);
      expect(banner.querySelector("svg")).toBeInTheDocument();
      unmount();
    }
  });

  it("renders button and link actions", () => {
    const onClick = vi.fn();
    renderWithI18n(
      <StatusBanner
        variant="stale"
        message="Data lama"
        action={{ label: "Coba lagi", onClick }}
        linkAction={{ label: "Riwayat", href: "/perubahan/" }}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByRole("link", { name: "Riwayat" })).toHaveAttribute(
      "href",
      "/perubahan/"
    );
  });
});

describe("ui/Skeleton (CMP-08) + SkeletonLoader (CMPX-11)", () => {
  it("exposes the aria-busy contract with a localized label", () => {
    useLocaleStore.setState({ locale: "en" });
    renderWithI18n(
      <Skeleton variant="table-row" count={3} label="Loading table" />
    );

    const region = screen.getByRole("status", { name: "Loading table" });
    expect(region).toHaveAttribute("aria-busy", "true");
    expect(region.children).toHaveLength(3);
  });

  it("localizes the SkeletonLoader label instead of hardcoding Indonesian", async () => {
    useLocaleStore.setState({ locale: "id" });
    const { unmount } = renderWithI18n(<SkeletonLoader count={2} />);
    expect(
      screen.getByRole("status", { name: "Memuat data harga" })
    ).toBeInTheDocument();
    unmount();

    useLocaleStore.setState({ locale: "en" });
    renderWithI18n(<SkeletonLoader count={2} />);
    // EN dictionary loads lazily (I18N-01), so the label arrives async.
    expect(
      await screen.findByRole("status", { name: "Loading price data" })
    ).toBeInTheDocument();
  });

  it("supports the stat shape", () => {
    renderWithI18n(
      <Skeleton variant="stat" count={2} label="Memuat statistik" />
    );
    expect(
      screen.getByRole("status", { name: "Memuat statistik" }).children
    ).toHaveLength(2);
  });
});

describe("ui/EmptyState (CMP-06)", () => {
  it("renders title, icon slot, message and both recovery actions", () => {
    const primary = vi.fn();
    const secondary = vi.fn();
    renderWithI18n(
      <EmptyState
        title="Tidak ada hasil"
        message="Coba ubah kata kunci pencarian."
        icon={<span data-testid="empty-icon">ikon</span>}
        action={{ label: "Hapus filter", onClick: primary }}
        secondaryAction={{ label: "Lihat semua", onClick: secondary }}
      />
    );

    expect(
      screen.getByRole("heading", { name: "Tidak ada hasil" })
    ).toBeInTheDocument();
    expect(screen.getByTestId("empty-icon")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hapus filter" }));
    fireEvent.click(screen.getByRole("button", { name: "Lihat semua" }));
    expect(primary).toHaveBeenCalledOnce();
    expect(secondary).toHaveBeenCalledOnce();
  });
});
