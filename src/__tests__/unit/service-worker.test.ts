import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  registerServiceWorker,
  resetServiceWorkerRegistrationForTests,
} from "@/utils/service-worker";

describe("registerServiceWorker (R-01)", () => {
  const originalServiceWorker = navigator.serviceWorker;

  beforeEach(() => {
    resetServiceWorkerRegistrationForTests();
  });

  afterEach(() => {
    Object.defineProperty(navigator, "serviceWorker", {
      value: originalServiceWorker,
      configurable: true,
    });
    vi.restoreAllMocks();
  });

  it("does nothing when disabled (dev default)", async () => {
    const register = vi.fn().mockResolvedValue({});
    Object.defineProperty(navigator, "serviceWorker", {
      value: { register },
      configurable: true,
    });

    await expect(registerServiceWorker({ enabled: false })).resolves.toBeNull();
    expect(register).not.toHaveBeenCalled();
  });

  it("in dev, unregisters a stale own worker and deletes only pertamindex caches", async () => {
    const ours = {
      active: {
        scriptURL: new URL("/sw.js", window.location.href).href,
      },
      unregister: vi.fn().mockResolvedValue(true),
    };
    const otherApp = {
      active: { scriptURL: "http://localhost:9999/other-sw.js" },
      unregister: vi.fn().mockResolvedValue(true),
    };
    const register = vi.fn().mockResolvedValue({});
    Object.defineProperty(navigator, "serviceWorker", {
      value: {
        register,
        getRegistrations: vi.fn().mockResolvedValue([ours, otherApp]),
      },
      configurable: true,
    });
    const deleteCache = vi.fn().mockResolvedValue(true);
    Object.defineProperty(globalThis, "caches", {
      value: {
        keys: vi
          .fn()
          .mockResolvedValue([
            "pertamindex-runtime-v1",
            "pertamindex-shell-v1",
            "other-app-v3",
          ]),
        delete: deleteCache,
      },
      configurable: true,
    });

    try {
      await expect(
        registerServiceWorker({ enabled: false, scriptUrl: "/sw.js" })
      ).resolves.toBeNull();
      await vi.waitFor(() => {
        expect(ours.unregister).toHaveBeenCalledTimes(1);
      });
      expect(otherApp.unregister).not.toHaveBeenCalled();
      expect(register).not.toHaveBeenCalled();
      expect(deleteCache).toHaveBeenCalledWith("pertamindex-runtime-v1");
      expect(deleteCache).toHaveBeenCalledWith("pertamindex-shell-v1");
      expect(deleteCache).not.toHaveBeenCalledWith("other-app-v3");
    } finally {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (globalThis as any).caches;
    }
  });

  it("registers once and shares the promise across calls", async () => {
    const registration = { update: vi.fn().mockResolvedValue(undefined) };
    const register = vi.fn().mockResolvedValue(registration);
    Object.defineProperty(navigator, "serviceWorker", {
      value: { register },
      configurable: true,
    });

    const [a, b] = await Promise.all([
      registerServiceWorker({ enabled: true, scriptUrl: "/sw.js" }),
      registerServiceWorker({ enabled: true, scriptUrl: "/sw.js" }),
    ]);

    expect(a).toBe(registration);
    expect(b).toBe(registration);
    expect(register).toHaveBeenCalledTimes(1);
    expect(register).toHaveBeenCalledWith("/sw.js");
  });

  it("swallows registration failures and resolves null", async () => {
    const register = vi.fn().mockRejectedValue(new Error("blocked"));
    Object.defineProperty(navigator, "serviceWorker", {
      value: { register },
      configurable: true,
    });
    vi.spyOn(console, "debug").mockImplementation(() => undefined);

    await expect(
      registerServiceWorker({ enabled: true, scriptUrl: "/sw.js" })
    ).resolves.toBeNull();
  });
});
