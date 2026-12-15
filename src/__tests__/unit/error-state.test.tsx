import { screen, fireEvent, act } from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { ErrorState } from "@/components/shared/ErrorState";
import { ApiError } from "@/api/client";
import { renderWithI18n } from "@/__tests__/test-utils";

describe("ErrorState", () => {
  it("renders error message and retry button as a pair", () => {
    const onRetry = vi.fn();
    renderWithI18n(
      <ErrorState message="Gagal memuat data" onRetry={onRetry} />
    );

    expect(screen.getByText("Gagal memuat data")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Coba Lagi" })
    ).toBeInTheDocument();
  });

  it("calls onRetry when retry button is clicked", () => {
    const onRetry = vi.fn();
    renderWithI18n(
      <ErrorState message="Gagal memuat data" onRetry={onRetry} />
    );

    fireEvent.click(screen.getByRole("button", { name: "Coba Lagi" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("shows 'Coba lagi nanti' and disables button when disabled is true", () => {
    const onRetry = vi.fn();
    renderWithI18n(
      <ErrorState message="Gagal memuat data" onRetry={onRetry} disabled />
    );

    const button = screen.getByRole("button", { name: "Coba lagi nanti" });
    expect(button).toBeDisabled();
  });

  it("does not call onRetry when button is disabled and clicked", () => {
    const onRetry = vi.fn();
    renderWithI18n(
      <ErrorState message="Gagal memuat data" onRetry={onRetry} disabled />
    );

    fireEvent.click(screen.getByRole("button", { name: "Coba lagi nanti" }));
    expect(onRetry).not.toHaveBeenCalled();
  });

  it("relies on role=alert semantics without a redundant aria-live", () => {
    const onRetry = vi.fn();
    renderWithI18n(
      <ErrorState message="Koneksi terlalu lama" onRetry={onRetry} />
    );

    const alert = screen.getByRole("alert");
    expect(alert).not.toHaveAttribute("aria-live");
  });

  it("never shows a retry prompt for a cancelled request", () => {
    const onRetry = vi.fn();
    renderWithI18n(
      <ErrorState message={new ApiError("CANCELLED")} onRetry={onRetry} />
    );

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("counts down Retry-After before enabling retry on transient errors", () => {
    vi.useFakeTimers();
    try {
      const onRetry = vi.fn();
      renderWithI18n(
        <ErrorState
          message={
            new ApiError("HTTP_ERROR", { status: 503, retryAfterMs: 3000 })
          }
          onRetry={onRetry}
        />
      );

      const button = screen.getByRole("button", { name: /3 detik/ });
      expect(button).toBeDisabled();

      act(() => {
        vi.advanceTimersByTime(3000);
      });

      expect(
        screen.getByRole("button", { name: "Coba Lagi" })
      ).not.toBeDisabled();
    } finally {
      vi.useRealTimers();
    }
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows 'Coba Lagi' button text when not disabled", () => {
    const onRetry = vi.fn();
    renderWithI18n(
      <ErrorState
        message="Gagal memuat data"
        onRetry={onRetry}
        disabled={false}
      />
    );

    expect(
      screen.getByRole("button", { name: "Coba Lagi" })
    ).not.toBeDisabled();
  });

  it("retry button has minimum 44x44px tap target", () => {
    const onRetry = vi.fn();
    renderWithI18n(
      <ErrorState message="Gagal memuat data" onRetry={onRetry} />
    );

    const button = screen.getByRole("button", { name: "Coba Lagi" });
    expect(button.className).toContain("min-h-[44px]");
    expect(button.className).toContain("min-w-[44px]");
  });
});
