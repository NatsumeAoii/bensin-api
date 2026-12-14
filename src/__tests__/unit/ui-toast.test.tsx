import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, fireEvent, act } from "@testing-library/react";
import { ToastProvider, useToast } from "@/components/ui/Toast";
import { renderWithI18n } from "@/__tests__/test-utils";

function Harness({ onUndo }: { onUndo: () => void }) {
  const { push } = useToast();
  return (
    <button
      type="button"
      onClick={() =>
        push({
          message: "Provinsi dihapus",
          variant: "success",
          action: { label: "Urungkan", onClick: onUndo },
          durationMs: 5000,
        })
      }
    >
      picu
    </button>
  );
}

function renderHarness(onUndo = vi.fn()) {
  return {
    onUndo,
    ...renderWithI18n(
      <ToastProvider>
        <Harness onUndo={onUndo} />
      </ToastProvider>
    ),
  };
}

describe("ui/Toast (CMP-02)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it("shows a polite success toast with a working Undo action", () => {
    const { onUndo } = renderHarness();
    fireEvent.click(screen.getByRole("button", { name: "picu" }));

    const toast = screen.getByRole("status");
    expect(toast).toHaveTextContent("Provinsi dihapus");

    fireEvent.click(screen.getByRole("button", { name: "Urungkan" }));
    expect(onUndo).toHaveBeenCalledOnce();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("pauses auto-dismiss on hover and resumes on leave", () => {
    renderHarness();
    fireEvent.click(screen.getByRole("button", { name: "picu" }));
    const toast = screen.getByRole("status");

    act(() => {
      vi.advanceTimersByTime(4000);
    });
    fireEvent.mouseEnter(toast);
    act(() => {
      vi.advanceTimersByTime(10000);
    });
    expect(screen.getByRole("status")).toBeInTheDocument();

    fireEvent.mouseLeave(toast);
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("auto-dismisses after the duration when untouched", () => {
    renderHarness();
    fireEvent.click(screen.getByRole("button", { name: "picu" }));

    act(() => {
      vi.advanceTimersByTime(5001);
    });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("asserts error toasts", () => {
    function ErrorHarness() {
      const { push } = useToast();
      return (
        <button
          type="button"
          onClick={() => push({ message: "Gagal menyimpan", variant: "error" })}
        >
          picu-error
        </button>
      );
    }
    renderWithI18n(
      <ToastProvider>
        <ErrorHarness />
      </ToastProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: "picu-error" }));

    const alert = screen.getByRole("alert");
    expect(alert).toHaveAttribute("aria-live", "assertive");
    expect(alert).toHaveTextContent("Gagal menyimpan");
  });
});
