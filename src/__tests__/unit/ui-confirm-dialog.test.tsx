import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { renderWithI18n } from "@/__tests__/test-utils";

function Harness({
  onConfirm,
  onCancel,
}: {
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        buka dialog
      </button>
      <ConfirmDialog
        open={open}
        title="Hapus semua simpanan?"
        description="Tindakan ini tidak dapat dibatalkan."
        confirmLabel="Ya, hapus"
        cancelLabel="Batal"
        onConfirm={() => {
          setOpen(false);
          onConfirm();
        }}
        onCancel={() => {
          setOpen(false);
          onCancel();
        }}
      />
    </>
  );
}

describe("ui/ConfirmDialog (CMP-03)", () => {
  it("is labelled/described and traps focus, cycling with Tab", () => {
    renderWithI18n(<Harness onConfirm={vi.fn()} onCancel={vi.fn()} />);
    const trigger = screen.getByRole("button", { name: "buka dialog" });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAccessibleName("Hapus semua simpanan?");
    expect(dialog).toHaveAccessibleDescription(
      "Tindakan ini tidak dapat dibatalkan."
    );

    const confirm = screen.getByRole("button", { name: "Ya, hapus" });
    const cancel = screen.getByRole("button", { name: "Batal" });
    expect(document.activeElement).toBe(confirm);

    // Tab from the last focusable (confirm) wraps to the first (cancel).
    confirm.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(cancel);
    // Shift+Tab from the first wraps back to the last.
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(confirm);
  });

  it("cancels on Escape and returns focus to the trigger", () => {
    const onCancel = vi.fn();
    renderWithI18n(<Harness onConfirm={vi.fn()} onCancel={onCancel} />);
    const trigger = screen.getByRole("button", { name: "buka dialog" });
    trigger.focus();
    fireEvent.click(trigger);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });

    expect(onCancel).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });

  it("confirms through the confirm button", () => {
    const onConfirm = vi.fn();
    renderWithI18n(<Harness onConfirm={onConfirm} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "buka dialog" }));

    fireEvent.click(screen.getByRole("button", { name: "Ya, hapus" }));

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
