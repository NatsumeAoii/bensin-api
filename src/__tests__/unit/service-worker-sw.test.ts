import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

/**
 * Behavioural regression tests for `public/sw.js`.
 *
 * The worker runs in a VM sandbox with a faithful CacheStorage mock
 * (origin-wide, like the real API). The core regression: another app
 * previously served from the same origin (localhost ports are shared)
 * cached an HTML document under `/src/types/location.ts`; the old
 * worker's global `caches.match()` found it and served HTML as a JS
 * module, white-screening the whole app before React could boot.
 */

function normalizeUrl(
  key: string | { url: string },
  ignoreSearch = false
): string {
  const raw = typeof key === "string" ? key : key.url;
  if (!ignoreSearch) return raw;
  const url = new URL(raw);
  url.search = "";
  return url.href;
}

class MockCache {
  private store: Map<string, Response>;

  constructor(store: Map<string, Response>) {
    this.store = store;
  }

  async match(
    key: string | { url: string },
    options?: { ignoreSearch?: boolean }
  ): Promise<Response | undefined> {
    const hit = this.store.get(
      normalizeUrl(key, options?.ignoreSearch ?? false)
    );
    return hit?.clone();
  }

  async put(key: string | { url: string }, response: Response): Promise<void> {
    this.store.set(normalizeUrl(key), response);
  }

  async delete(
    key: string | { url: string },
    options?: { ignoreSearch?: boolean }
  ): Promise<boolean> {
    return this.store.delete(normalizeUrl(key, options?.ignoreSearch ?? false));
  }

  async keys(): Promise<Request[]> {
    return [...this.store.keys()].map((url) => new Request(url));
  }
}

class MockCacheStorage {
  private stores = new Map<string, Map<string, Response>>();

  seed(cacheName: string, url: string, response: Response): void {
    if (!this.stores.has(cacheName)) this.stores.set(cacheName, new Map());
    this.stores.get(cacheName)!.set(normalizeUrl(url), response);
  }

  async open(name: string): Promise<MockCache> {
    if (!this.stores.has(name)) this.stores.set(name, new Map());
    return new MockCache(this.stores.get(name)!);
  }

  async keys(): Promise<string[]> {
    return [...this.stores.keys()];
  }

  async delete(name: string): Promise<boolean> {
    return this.stores.delete(name);
  }

  /** Real CacheStorage semantics: searches EVERY cache in the origin. */
  async match(
    key: string | { url: string },
    options?: { ignoreSearch?: boolean }
  ): Promise<Response | undefined> {
    for (const store of this.stores.values()) {
      const cache = new MockCache(store);
      const hit = await cache.match(key, options);
      if (hit) return hit;
    }
    return undefined;
  }
}

interface Harness {
  caches: MockCacheStorage;
  fetchMock: ReturnType<typeof vi.fn>;
  dispatchFetch: (
    request: {
      url: string;
      method?: string;
      mode?: string;
      destination?: string;
    },
    options?: { mode?: string; destination?: string }
  ) => Promise<Response | null>;
}

function createHarness(): Harness {
  const caches = new MockCacheStorage();
  const fetchMock = vi.fn(async (input: unknown) => {
    const url =
      typeof input === "string"
        ? input
        : ((input as { url: string }).url ?? String(input));
    if (url.startsWith("http://localhost/__pertamindex_meta__")) {
      return new Response("2026-01-01T00:00:00.000Z", {
        headers: { "Content-Type": "text/plain" },
      });
    }
    if (url.endsWith(".json")) {
      return new Response(JSON.stringify({ ok: true }), {
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.endsWith(".js")) {
      return new Response("console.log('fresh module')", {
        headers: { "Content-Type": "text/javascript" },
      });
    }
    return new Response("<!doctype html><title>fresh shell</title>", {
      headers: { "Content-Type": "text/html" },
    });
  });

  const listeners = new Map<string, (event: unknown) => void>();
  const selfObject = {
    registration: { scope: "http://localhost/" },
    location: { origin: "http://localhost" },
    addEventListener: (type: string, handler: (e: unknown) => void) => {
      listeners.set(type, handler);
    },
  };

  const context = vm.createContext({
    self: selfObject,
    caches,
    fetch: fetchMock,
    console,
    setTimeout,
    clearTimeout,
    AbortController,
    Response,
    Headers,
    Request,
    URL,
    Promise,
    Date,
    Map,
    Set,
    JSON,
    Math,
    Number,
    String,
    Array,
    Object,
    Boolean,
    Error,
    TypeError,
  });

  const source = readFileSync(join(process.cwd(), "public/sw.js"), "utf8");
  vm.runInContext(source, context, { filename: "sw.js" });

  const fetchHandler = listeners.get("fetch");
  if (!fetchHandler) throw new Error("sw.js registered no fetch handler");

  return {
    caches,
    fetchMock,
    async dispatchFetch(request, options = {}) {
      let responded: Promise<Response> | null = null;
      const event = {
        request: {
          method: "GET",
          mode: options.mode ?? "cors",
          destination: options.destination ?? "script",
          ...request,
        },
        respondWith(promise: Promise<Response>) {
          responded = promise;
        },
      };
      fetchHandler(event);
      if (responded === null) return null;
      return responded;
    },
  };
}

describe("public/sw.js fetch handling (white-screen regression)", () => {
  let harness: Harness;

  beforeEach(() => {
    harness = createHarness();
  });

  it("never serves another app's cached HTML as a script module", async () => {
    // The poisoned state from the bug: a different app's worker cached
    // an HTML document under this app's asset URL on the same origin.
    harness.caches.seed(
      "other-app-v3",
      "http://localhost/assets/index-abc123.js",
      new Response("<!doctype html><title>other app</title>", {
        headers: { "Content-Type": "text/html" },
      })
    );

    const response = await harness.dispatchFetch(
      { url: "http://localhost/assets/index-abc123.js" },
      { destination: "script" }
    );

    expect(response).not.toBeNull();
    expect(response!.headers.get("content-type")).toContain("javascript");
    await expect(response!.text()).resolves.toContain("fresh module");
  });

  it("evicts and refetches its own poisoned HTML-under-script entry", async () => {
    harness.caches.seed(
      "pertamindex-runtime-v2",
      "http://localhost/assets/index-abc123.js",
      new Response("<!doctype html><title>stale</title>", {
        headers: { "Content-Type": "text/html" },
      })
    );

    const response = await harness.dispatchFetch(
      { url: "http://localhost/assets/index-abc123.js" },
      { destination: "script" }
    );

    expect(response).not.toBeNull();
    await expect(response!.text()).resolves.toContain("fresh module");
  });

  it("does not intercept Vite dev-server module requests at all", async () => {
    const response = await harness.dispatchFetch(
      { url: "http://localhost/src/types/location.ts" },
      { destination: "script" }
    );

    expect(response).toBeNull();
    expect(harness.fetchMock).not.toHaveBeenCalled();
  });

  it("offline navigation falls back to its own shell, not another app's page", async () => {
    harness.caches.seed(
      "other-app-v3",
      "http://localhost/perjalanan",
      new Response("<title>other app page</title>", {
        headers: { "Content-Type": "text/html" },
      })
    );
    harness.caches.seed(
      "pertamindex-shell-v2",
      "http://localhost/",
      new Response("<title>own shell</title>", {
        headers: { "Content-Type": "text/html" },
      })
    );
    harness.fetchMock.mockRejectedValue(new Error("offline"));

    const response = await harness.dispatchFetch(
      { url: "http://localhost/perjalanan" },
      { mode: "navigate", destination: "document" }
    );

    expect(response).not.toBeNull();
    await expect(response!.text()).resolves.toContain("own shell");
  });

  it("evicts HTML cached under a JSON data URL", async () => {
    harness.caches.seed(
      "pertamindex-data-v2",
      "http://localhost/v1/nasional.json",
      new Response("<!doctype html><title>stale</title>", {
        headers: { "Content-Type": "text/html" },
      })
    );

    const response = await harness.dispatchFetch(
      { url: "http://localhost/v1/nasional.json" },
      { destination: "" }
    );

    expect(response).not.toBeNull();
    expect(response!.headers.get("content-type")).toContain("json");
    await expect(response!.json()).resolves.toEqual({ ok: true });
  });
});
