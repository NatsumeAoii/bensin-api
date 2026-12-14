import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  retryDynamicImport,
  jitteredDelayMs,
  isChunkLoadError,
  CHUNK_RELOAD_SENTINEL_KEY,
} from "@/utils/retry-import";

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: vi.fn((key: string) => map.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      map.set(key, value);
    }),
  };
}

describe("retryDynamicImport", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("resolves with the module on first success without retrying", async () => {
    const mod = { default: "page" };
    const importFn = vi.fn().mockResolvedValue(mod);

    const result = await retryDynamicImport(importFn, {
      random: () => 0.5,
    });

    expect(result).toBe(mod);
    expect(importFn).toHaveBeenCalledTimes(1);
  });

  it("retries with backoff and resolves when a later attempt succeeds", async () => {
    const mod = { default: "page" };
    const importFn = vi
      .fn()
      .mockRejectedValueOnce(new Error("chunk load failed"))
      .mockRejectedValueOnce(new Error("chunk load failed"))
      .mockResolvedValueOnce(mod);

    const promise = retryDynamicImport(importFn, {
      baseDelayMs: 100,
      random: () => 0,
      reloadOnChunkFailure: false,
    });
    await vi.advanceTimersByTimeAsync(10_000);

    await expect(promise).resolves.toBe(mod);
    expect(importFn).toHaveBeenCalledTimes(3);
  });

  it("rejects with the last error after all retries fail", async () => {
    const importFn = vi
      .fn()
      .mockRejectedValueOnce(new Error("first"))
      .mockRejectedValueOnce(new Error("second"))
      .mockRejectedValueOnce(new Error("third"));

    const promise = retryDynamicImport(importFn, {
      baseDelayMs: 100,
      random: () => 0,
      reloadOnChunkFailure: false,
    });
    const assertion = expect(promise).rejects.toThrow("third");
    await vi.advanceTimersByTimeAsync(10_000);
    await assertion;
    expect(importFn).toHaveBeenCalledTimes(3);
  });

  it("honors the legacy numeric base-delay argument", async () => {
    const mod = { default: "page" };
    const importFn = vi
      .fn()
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce(mod);

    const promise = retryDynamicImport(importFn, 200);
    await vi.advanceTimersByTimeAsync(10_000);

    await expect(promise).resolves.toBe(mod);
    expect(importFn).toHaveBeenCalledTimes(2);
  });

  it("reloads once for a removed chunk and sets the sentinel", async () => {
    const storage = fakeStorage();
    const reload = vi.fn();
    const importFn = vi
      .fn()
      .mockRejectedValue(
        new Error("Failed to fetch dynamically imported module")
      );

    const promise = retryDynamicImport(importFn, {
      baseDelayMs: 10,
      random: () => 0,
      storage,
      reload,
    });
    const assertion = expect(promise).rejects.toThrow(
      "Failed to fetch dynamically imported module"
    );
    await vi.advanceTimersByTimeAsync(10_000);
    await assertion;

    expect(reload).toHaveBeenCalledTimes(1);
    expect(storage.map.get(CHUNK_RELOAD_SENTINEL_KEY)).toBe("1");
  });

  it("does not reload again when the sentinel is already set", async () => {
    const storage = fakeStorage({ [CHUNK_RELOAD_SENTINEL_KEY]: "1" });
    const reload = vi.fn();
    const importFn = vi
      .fn()
      .mockRejectedValue(new Error("Loading chunk 42 failed"));

    const promise = retryDynamicImport(importFn, {
      baseDelayMs: 10,
      random: () => 0,
      storage,
      reload,
    });
    const assertion = expect(promise).rejects.toThrow("Loading chunk");
    await vi.advanceTimersByTimeAsync(10_000);
    await assertion;

    expect(reload).not.toHaveBeenCalled();
  });

  it("never reloads for non-chunk errors", async () => {
    const reload = vi.fn();
    const importFn = vi.fn().mockRejectedValue(new Error("boom"));

    const promise = retryDynamicImport(importFn, {
      baseDelayMs: 10,
      random: () => 0,
      storage: fakeStorage(),
      reload,
    });
    const assertion = expect(promise).rejects.toThrow("boom");
    await vi.advanceTimersByTimeAsync(10_000);
    await assertion;

    expect(reload).not.toHaveBeenCalled();
  });
});

describe("jitteredDelayMs", () => {
  it("stays within [cap/2, cap] and doubles per attempt", () => {
    const atZero = () => 0;
    const atOne = () => 1;
    expect(jitteredDelayMs(0, 100, atZero)).toBe(50);
    expect(jitteredDelayMs(0, 100, atOne)).toBe(100);
    expect(jitteredDelayMs(1, 100, atZero)).toBe(100);
    expect(jitteredDelayMs(2, 100, atOne)).toBe(400);
  });
});

describe("isChunkLoadError", () => {
  it("recognizes browser chunk failures and rejects other errors", () => {
    expect(
      isChunkLoadError(new Error("Failed to fetch dynamically imported module"))
    ).toBe(true);
    expect(
      isChunkLoadError(new Error("Importing a module script failed."))
    ).toBe(true);
    const named = new Error("x");
    named.name = "ChunkLoadError";
    expect(isChunkLoadError(named)).toBe(true);
    expect(isChunkLoadError(new Error("network unreachable"))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
  });
});
