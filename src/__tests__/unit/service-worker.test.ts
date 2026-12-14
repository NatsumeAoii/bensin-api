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
