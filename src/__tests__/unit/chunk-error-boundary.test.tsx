import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { ChunkErrorBoundary } from "@/components/ChunkErrorBoundary";
import { renderWithI18n } from "@/__tests__/test-utils";

function BrokenChunk(): never {
  throw new Error("chunk load failed");
}

describe("ChunkErrorBoundary", () => {
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it("reloads instead of resetting a cached rejected lazy import", () => {
    const reload = vi.fn();
    renderWithI18n(
      <ChunkErrorBoundary onReload={reload}>
        <BrokenChunk />
      </ChunkErrorBoundary>
    );

    fireEvent.click(screen.getByRole("button"));
    expect(reload).toHaveBeenCalledOnce();
  });

  it("shows localized copy instead of a hardcoded message (CMPX-02)", () => {
    renderWithI18n(
      <ChunkErrorBoundary onReload={vi.fn()}>
        <BrokenChunk />
      </ChunkErrorBoundary>
    );

    expect(screen.getByText(/Gagal memuat halaman/)).toBeInTheDocument();
    expect(
      screen.getByText(/Muat ulang untuk mengambil versi/)
    ).toBeInTheDocument();
  });

  it("offers a clear-cache recovery when a service worker controls the page", () => {
    const original = Object.getOwnPropertyDescriptor(
      navigator,
      "serviceWorker"
    );
    Object.defineProperty(navigator, "serviceWorker", {
      value: { controller: {} },
      configurable: true,
    });
    try {
      const onClearCache = vi.fn();
      renderWithI18n(
        <ChunkErrorBoundary onReload={vi.fn()} onClearCache={onClearCache}>
          <BrokenChunk />
        </ChunkErrorBoundary>
      );

      fireEvent.click(screen.getByRole("button", { name: /Hapus cache/ }));
      expect(onClearCache).toHaveBeenCalledOnce();
    } finally {
      if (original) {
        Object.defineProperty(navigator, "serviceWorker", original);
      } else {
        delete (navigator as unknown as Record<string, unknown>).serviceWorker;
      }
    }
  });
});
