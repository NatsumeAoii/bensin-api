import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen } from "@testing-library/react";
import { AppErrorBoundary } from "@/components/AppErrorBoundary";
import { renderWithI18n } from "@/__tests__/test-utils";

function Broken(): never {
  throw new Error("boom detail");
}

describe("AppErrorBoundary (CMPX-01)", () => {
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    consoleError.mockRestore();
  });

  it("shows a copyable code+route reference with reload and home actions, without a stack", () => {
    renderWithI18n(
      <AppErrorBoundary>
        <Broken />
      </AppErrorBoundary>
    );

    expect(screen.getByText("Aplikasi mengalami masalah")).toBeInTheDocument();
    const code = screen.getByText(/boom detail/);
    expect(code.tagName).toBe("CODE");
    expect(code.textContent).not.toContain("at ");
    expect(
      screen.getByRole("button", { name: /Muat Ulang/ })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Beranda/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salin" })).toBeInTheDocument();
  });

  it("resets when the resetKey (route) changes", () => {
    const { rerender } = renderWithI18n(
      <AppErrorBoundary resetKey="/provinsi/aceh">
        <Broken />
      </AppErrorBoundary>
    );
    expect(screen.getByText("Aplikasi mengalami masalah")).toBeInTheDocument();

    rerender(
      <AppErrorBoundary resetKey="/harga">
        <div>halaman sehat</div>
      </AppErrorBoundary>
    );

    expect(screen.getByText("halaman sehat")).toBeInTheDocument();
    expect(
      screen.queryByText("Aplikasi mengalami masalah")
    ).not.toBeInTheDocument();
  });

  it("renders children normally when there is no error", () => {
    renderWithI18n(
      <AppErrorBoundary>
        <div>konten normal</div>
      </AppErrorBoundary>
    );
    expect(screen.getByText("konten normal")).toBeInTheDocument();
  });
});
