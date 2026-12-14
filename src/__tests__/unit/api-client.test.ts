import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { apiClient, ApiError, clearApiCache } from "../../api/client";

describe("API Client", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // The transport caches per path (60 s prices / 5 min locations) and
    // dedups in-flight requests; module state must not leak across tests.
    clearApiCache();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  describe("ApiError class", () => {
    it("creates error with NETWORK_ERROR code", () => {
      const error = new ApiError("NETWORK_ERROR");
      expect(error.message).toBe("NETWORK_ERROR");
      expect(error.code).toBe("NETWORK_ERROR");
      expect(error.status).toBeUndefined();
      expect(error.name).toBe("ApiError");
      expect(error).toBeInstanceOf(Error);
    });

    it("creates error with HTTP_ERROR code and status", () => {
      const error = new ApiError("HTTP_ERROR", { status: 404 });
      expect(error.message).toBe("HTTP 404");
      expect(error.code).toBe("HTTP_ERROR");
      expect(error.status).toBe(404);
    });

    it("creates error with TIMEOUT code", () => {
      const error = new ApiError("TIMEOUT");
      expect(error.code).toBe("TIMEOUT");
    });

    it("creates error with PARSE_ERROR code", () => {
      const error = new ApiError("PARSE_ERROR");
      expect(error.code).toBe("PARSE_ERROR");
    });
  });

  describe("fetchJson via apiClient methods", () => {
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

    const validProvince = {
      province: "Prov. DKI Jakarta",
      province_slug: "dki-jakarta",
      pertamina_updated_at: "2026-06-01T15:59:37.000Z",
      synced_at: "2026-06-07T10:52:30.997106Z",
      products: [
        { product: "PERTAMAX", price_rupiah: 12600, availability: "available" },
      ],
    };

    const validNational = {
      version: "v1",
      synced_at: "2026-06-07T10:52:30.988674Z",
      pertamina_updated_at: "2026-06-01T15:59:37.000Z",
      provinces: [validProvince],
    };

    it("getIndex fetches from correct URL", async () => {
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(
          new Response(JSON.stringify(validIndex), { status: 200 })
        );

      const result = await apiClient.getIndex();

      expect(fetchSpy).toHaveBeenCalledWith(
        "/v1/index.json",
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
      expect(result).toEqual(validIndex);
    });

    it("getProvince fetches from correct URL with slug", async () => {
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(
          new Response(JSON.stringify(validProvince), { status: 200 })
        );

      const result = await apiClient.getProvince("dki-jakarta");

      expect(fetchSpy).toHaveBeenCalledWith(
        "/v1/provinsi/dki-jakarta.json",
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
      expect(result).toEqual(validProvince);
    });

    it("getNational fetches from correct URL", async () => {
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(
          new Response(JSON.stringify(validNational), { status: 200 })
        );

      const result = await apiClient.getNational();

      expect(fetchSpy).toHaveBeenCalledWith(
        "/v1/nasional.json",
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
      expect(result).toEqual(validNational);
    });

    it("uses explicit API base URL override without a duplicate slash", async () => {
      vi.stubEnv("VITE_API_BASE_URL", "https://example.test/bensin-api/");
      const validHistory = {
        province: "Prov. DKI Jakarta",
        province_slug: "dki-jakarta",
        products: {
          PERTAMAX: [{ date: "2026-06-07", price_rupiah: 12300 }],
        },
      };
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(
          new Response(JSON.stringify(validHistory), { status: 200 })
        );

      const result = await apiClient.getHistory("dki-jakarta");

      expect(fetchSpy).toHaveBeenCalledWith(
        "https://example.test/bensin-api/v1/history/provinsi/dki-jakarta.json",
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
      expect(result).toEqual(validHistory);
    });

    it("throws VALIDATION_ERROR when payload shape is invalid", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response(JSON.stringify({ api_name: "bensin-api", provinsi: {} }), {
          status: 200,
        })
      );

      await expect(apiClient.getIndex()).rejects.toMatchObject({
        code: "VALIDATION_ERROR",
      });
    });

    it("throws INVALID_INPUT for a malformed slug without fetching", async () => {
      const fetchSpy = vi.spyOn(globalThis, "fetch");

      await expect(
        apiClient.getProvince("../etc/passwd")
      ).rejects.toMatchObject({
        code: "INVALID_INPUT",
      });
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("throws HTTP_ERROR for non-200 response", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response("Not Found", { status: 404 })
      );

      await expect(apiClient.getProvince("invalid-slug")).rejects.toThrow(
        ApiError
      );
      await expect(apiClient.getProvince("invalid-slug")).rejects.toMatchObject(
        {
          code: "HTTP_ERROR",
          status: 404,
          message: "HTTP 404",
        }
      );
    });

    it("throws PARSE_ERROR when response is not valid JSON", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response("not json content", {
          status: 200,
          headers: { "Content-Type": "text/plain" },
        })
      );

      await expect(apiClient.getIndex()).rejects.toThrow(ApiError);
      await expect(apiClient.getIndex()).rejects.toMatchObject({
        code: "PARSE_ERROR",
      });
    });

    it("treats an HTML SPA fallback as a missing endpoint", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response("<!doctype html><html></html>", {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        })
      );

      await expect(apiClient.getIndex()).rejects.toMatchObject({
        code: "HTTP_ERROR",
        status: 404,
      });
    });

    it("throws NETWORK_ERROR when fetch fails with TypeError", async () => {
      vi.spyOn(globalThis, "fetch").mockRejectedValue(
        new TypeError("Failed to fetch")
      );

      await expect(apiClient.getIndex()).rejects.toThrow(ApiError);
      await expect(apiClient.getIndex()).rejects.toMatchObject({
        code: "NETWORK_ERROR",
      });
    });

    it("throws TIMEOUT when request is aborted", async () => {
      vi.spyOn(globalThis, "fetch").mockRejectedValue(
        new DOMException("The operation was aborted.", "AbortError")
      );

      await expect(apiClient.getIndex()).rejects.toMatchObject({
        code: "TIMEOUT",
      });
    });

    it("rejects with CANCELLED (not TIMEOUT) when the caller signal is already aborted", async () => {
      const fetchSpy = vi.spyOn(globalThis, "fetch");
      const controller = new AbortController();
      controller.abort();

      await expect(
        apiClient.getIndex({ signal: controller.signal })
      ).rejects.toMatchObject({ code: "CANCELLED" });
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("rejects with CANCELLED when the caller aborts mid-flight", async () => {
      const controller = new AbortController();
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

      const pending = apiClient.getProvince("dki-jakarta", {
        signal: controller.signal,
      });
      controller.abort();

      await expect(pending).rejects.toMatchObject({ code: "CANCELLED" });
    });

    it("threads the caller signal through location getters", async () => {
      const controller = new AbortController();
      controller.abort();

      await expect(
        apiClient.getLocationCatalog({ signal: controller.signal })
      ).rejects.toMatchObject({ code: "CANCELLED" });
      await expect(
        apiClient.getSpbuCity("aceh", "banda-aceh", {
          signal: controller.signal,
        })
      ).rejects.toMatchObject({ code: "CANCELLED" });
    });

    it("clears timeout after successful response", async () => {
      const clearTimeoutSpy = vi.spyOn(globalThis, "clearTimeout");
      vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response(JSON.stringify(validIndex), { status: 200 })
      );

      await apiClient.getIndex();

      expect(clearTimeoutSpy).toHaveBeenCalled();
    });

    it("clears timeout after failed response", async () => {
      const clearTimeoutSpy = vi.spyOn(globalThis, "clearTimeout");
      vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response("", { status: 500 })
      );

      await expect(apiClient.getIndex()).rejects.toThrow();
      expect(clearTimeoutSpy).toHaveBeenCalled();
    });
  });
});
