import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient, clearApiCache, parseRetryAfter } from "../../api/client";

const validIndex = {
  api_name: "Indonesia Fuel Price API",
  version: "v1",
  author: "Nasrullah Gunawan",
  github_repository: "https://github.com/NatsumeAoii/bensin-api",
  synced_at: "2026-06-07T10:52:30.988674Z",
  pertamina_updated_at: "2026-06-01T15:59:37.000Z",
  provinsi_count: 0,
  provinsi: {},
  endpoints: { all_provinces: "/v1/nasional.json" },
};

function jsonResponse(body: unknown, init?: ResponseInit): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

describe("transport: dedup, cache, retry (API-04/API-05/API-07/API-09)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    clearApiCache();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("dedups simultaneous identical requests into one fetch", async () => {
    let resolveFetch!: (response: Response) => void;
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(
        () => new Promise<Response>((resolve) => (resolveFetch = resolve))
      );

    const catalog = {
      version: "v1",
      sections: [],
      families: [],
    };
    const a = apiClient.getLocationCatalog();
    const b = apiClient.getLocationCatalog();
    resolveFetch(jsonResponse(catalog));

    await expect(a).resolves.toEqual(catalog);
    await expect(b).resolves.toEqual(catalog);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("serves the price cache within staleTime and refetches after it", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(() => Promise.resolve(jsonResponse(validIndex)));

    await apiClient.getIndex();
    await apiClient.getIndex();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(61_000);
    await apiClient.getIndex();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("forceRefresh bypasses the cache read", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(() => Promise.resolve(jsonResponse(validIndex)));

    await apiClient.getIndex();
    await apiClient.getIndex({ forceRefresh: true });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("does not cache failures", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(new TypeError("down"))
      .mockResolvedValue(jsonResponse(validIndex));

    await expect(apiClient.getIndex()).rejects.toMatchObject({
      code: "NETWORK_ERROR",
    });
    await expect(apiClient.getIndex()).resolves.toEqual(validIndex);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("retries a 503 once after the Retry-After delay", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response("busy", {
          status: 503,
          headers: { "Retry-After": "2" },
        })
      )
      .mockResolvedValue(jsonResponse(validIndex));

    const pending = apiClient.getIndex();
    await vi.advanceTimersByTimeAsync(1_999);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toEqual(validIndex);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("does not retry when retries=0; default is exactly one retry", async () => {
    const busy = () =>
      Promise.resolve(
        new Response("busy", { status: 503, headers: { "Retry-After": "0" } })
      );
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(busy);

    await expect(apiClient.getIndex({ retries: 0 })).rejects.toMatchObject({
      code: "HTTP_ERROR",
      status: 503,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const pending = apiClient.getIndex();
    const expectation = expect(pending).rejects.toMatchObject({
      code: "HTTP_ERROR",
      status: 503,
    });
    await vi.advanceTimersByTimeAsync(0);
    await expectation;
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });

  it("honours a per-call timeout override (API-07)", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(
              new DOMException("The operation was aborted.", "AbortError")
            );
          });
        })
    );

    const pending = apiClient.getIndex({ timeoutMs: 1_000 });
    const expectation = expect(pending).rejects.toMatchObject({
      code: "TIMEOUT",
    });
    await vi.advanceTimersByTimeAsync(1_000);
    await expectation;
  });

  it("getAllHistory reports progress and per-slug failure reasons (API-06)", async () => {
    const historyFor = (slug: string) => ({
      province: slug,
      province_slug: slug,
      products: { PERTAMAX: [{ date: "2026-06-07", price_rupiah: 12300 }] },
    });
    vi.spyOn(globalThis, "fetch").mockImplementation((url) => {
      const path = String(url);
      if (path.includes("aceh")) {
        return Promise.resolve(jsonResponse(historyFor("aceh")));
      }
      return Promise.resolve(new Response("Not Found", { status: 404 }));
    });

    const progress: { completed: number; total: number; failed: number }[] = [];
    const results = await apiClient.getAllHistory(["aceh", "bali", "aceh"], {
      onProgress: (event) => progress.push(event),
    });

    expect(results).toHaveLength(2);
    const [aceh, bali] = results;
    expect(aceh).toMatchObject({ slug: "aceh", status: "fulfilled" });
    expect(bali).toMatchObject({ slug: "bali", status: "rejected" });
    if (bali.status === "rejected") {
      expect(bali.reason.code).toBe("HTTP_ERROR");
      expect(bali.reason.status).toBe(404);
    }
    expect(progress.at(-1)).toMatchObject({
      completed: 2,
      total: 2,
      failed: 1,
    });
  });
});

describe("parseRetryAfter (API-07)", () => {
  const now = Date.parse("Wed, 21 Oct 2015 07:28:00 GMT");

  it("parses delta-seconds", () => {
    expect(parseRetryAfter("120", now)).toBe(120_000);
    expect(parseRetryAfter(" 0 ", now)).toBe(0);
  });

  it("parses HTTP-date and clamps past dates (clock skew) to 0", () => {
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:29:30 GMT", now)).toBe(90_000);
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:00:00 GMT", now)).toBe(0);
  });

  it("returns undefined for absent or unparseable values", () => {
    expect(parseRetryAfter(null, now)).toBeUndefined();
    expect(parseRetryAfter("soon", now)).toBeUndefined();
  });
});
