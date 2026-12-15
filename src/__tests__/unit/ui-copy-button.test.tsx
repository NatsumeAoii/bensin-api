import { describe, it, expect, vi, afterEach } from "vitest";
import { screen, fireEvent, waitFor } from "@testing-library/react";
import { CopyButton } from "@/components/ui/CopyButton";
import { renderWithI18n } from "@/__tests__/test-utils";

function defineClipboard(value: unknown) {
  const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  Object.defineProperty(navigator, "clipboard", {
    value,
    configurable: true,
  });
  return () => {
    if (original) Object.defineProperty(navigator, "clipboard", original);
    else delete (navigator as unknown as Record<string, unknown>).clipboard;
  };
}

describe("ui/CopyButton (CMP-04)", () => {
  const cleanups: Array<() => void> = [];
  afterEach(() => {
    while (cleanups.length) cleanups.pop()?.();
    vi.restoreAllMocks();
  });

  it("copies via the Clipboard API and shows a copied state", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    cleanups.push(defineClipboard({ writeText }));

    renderWithI18n(<CopyButton text="https://example.test/x" />);
    fireEvent.click(screen.getByRole("button", { name: "Salin" }));

    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith("https://example.test/x")
    );
    expect(await screen.findByText("Disalin")).toBeInTheDocument();
  });

  it("falls back to textarea copy on a non-secure origin", async () => {
    cleanups.push(defineClipboard(undefined));
    const execCommand = vi.fn().mockReturnValue(true);
    (document as unknown as Record<string, unknown>).execCommand = execCommand;

    renderWithI18n(<CopyButton text="teks cadangan" />);
    fireEvent.click(screen.getByRole("button", { name: "Salin" }));

    expect(await screen.findByText("Disalin")).toBeInTheDocument();
    expect(execCommand).toHaveBeenCalledWith("copy");
  });

  it("shows a distinct failure state when every path fails", async () => {
    cleanups.push(
      defineClipboard({
        writeText: vi.fn().mockRejectedValue(new Error("denied")),
      })
    );
    (document as unknown as Record<string, unknown>).execCommand = vi
      .fn()
      .mockReturnValue(false);

    renderWithI18n(<CopyButton text="gagal" />);
    fireEvent.click(screen.getByRole("button", { name: "Salin" }));

    expect(await screen.findByText("Gagal menyalin")).toBeInTheDocument();
  });
});
