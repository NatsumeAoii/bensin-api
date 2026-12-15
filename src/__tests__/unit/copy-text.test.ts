import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { copyText } from "@/components/ui/copy-text";

function defineClipboard(writeText: unknown) {
  const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  Object.defineProperty(navigator, "clipboard", {
    value: writeText === undefined ? undefined : { writeText },
    configurable: true,
  });
  return () => {
    if (original) Object.defineProperty(navigator, "clipboard", original);
    else delete (navigator as { clipboard?: unknown }).clipboard;
  };
}

describe("copyText (UT-25 single implementation)", () => {
  let restoreClipboard: () => void = () => {};
  let execCommandSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    // jsdom does not implement document.execCommand; define the seam.
    execCommandSpy = vi.fn().mockReturnValue(true);
    Object.defineProperty(document, "execCommand", {
      value: execCommandSpy,
      configurable: true,
    });
  });

  afterEach(() => {
    restoreClipboard();
    vi.restoreAllMocks();
  });

  it("copies via the async Clipboard API when available", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    restoreClipboard = defineClipboard(writeText);

    await expect(copyText("https://example.test/x")).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith("https://example.test/x");
    expect(execCommandSpy).not.toHaveBeenCalled();
  });

  it("falls back to textarea execCommand when Clipboard API rejects", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    restoreClipboard = defineClipboard(writeText);

    await expect(copyText("fallback")).resolves.toBe(true);
    expect(execCommandSpy).toHaveBeenCalledWith("copy");
  });

  it("uses the textarea path when navigator.clipboard is unavailable", async () => {
    restoreClipboard = defineClipboard(undefined);

    await expect(copyText("legacy")).resolves.toBe(true);
    expect(execCommandSpy).toHaveBeenCalledWith("copy");
  });

  it("removes the temporary textarea after copying", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    restoreClipboard = defineClipboard(writeText);

    await copyText("cleanup");

    expect(document.querySelector("textarea")).toBeNull();
  });
});
