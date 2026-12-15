import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  notifyStorageWriteFailure,
  resetStorageWriteFailureForTests,
  STORAGE_WRITE_FAILED_EVENT,
} from "@/utils/storage-notice";
import { useThemeStore } from "@/app/stores/theme-store";
import { useLocaleStore } from "@/app/stores/locale-store";

describe("storage write-failure notice (R-14)", () => {
  beforeEach(() => {
    resetStorageWriteFailureForTests();
    localStorage.clear();
  });

  it("dispatches exactly once per session", () => {
    const listener = vi.fn();
    window.addEventListener(STORAGE_WRITE_FAILED_EVENT, listener);

    expect(notifyStorageWriteFailure()).toBe(true);
    expect(notifyStorageWriteFailure()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);

    window.removeEventListener(STORAGE_WRITE_FAILED_EVENT, listener);
  });

  it("fires from the theme store when persistence is blocked", () => {
    const listener = vi.fn();
    window.addEventListener(STORAGE_WRITE_FAILED_EVENT, listener);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("QuotaExceededError");
    });

    expect(() => useThemeStore.getState().setTheme("dark")).not.toThrow();
    expect(listener).toHaveBeenCalledTimes(1);

    window.removeEventListener(STORAGE_WRITE_FAILED_EVENT, listener);
    vi.mocked(Storage.prototype.setItem).mockRestore();
  });

  it("fires from the locale store when persistence is blocked", () => {
    resetStorageWriteFailureForTests();
    const listener = vi.fn();
    window.addEventListener(STORAGE_WRITE_FAILED_EVENT, listener);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("QuotaExceededError");
    });

    expect(() => useLocaleStore.getState().setLocale("en")).not.toThrow();
    expect(listener).toHaveBeenCalledTimes(1);
    // Restore the user's locale for later tests in this file.
    useLocaleStore.setState({ locale: "id" });

    window.removeEventListener(STORAGE_WRITE_FAILED_EVENT, listener);
    vi.mocked(Storage.prototype.setItem).mockRestore();
  });
});
