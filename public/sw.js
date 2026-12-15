/**
 * Pertamindex service worker (R-01/R-02, NEW-09).
 *
 * Hand-written (no Workbox dependency) so the cache strategy stays
 * auditable in one file. Strategies:
 * - Navigations: network-first with a 4 s timeout → cached page copy →
 *   precached app shell → offline.html. The precached shell alone can
 *   render any route offline because the SPA reads the path itself.
 * - Hashed build assets / fonts / images: cache-first.
 * - Static JSON (`v1/`, `lokasi/`): stale-while-revalidate, bounded.
 *
 * Updates never activate silently: the worker waits until the user
 * accepts the update prompt, which posts SKIP_WAITING. Rollback path:
 * set KILL_SWITCH to true and deploy — the worker unregisters, clears
 * every cache, and reloads open clients. Bump CACHE_VERSION to purge
 * stale runtime data on the next activation.
 *
 * Cache lookups MUST stay scoped to this app's own caches
 * (`matchOwnCaches`). The Cache Storage API is origin-wide: on shared
 * origins (e.g. localhost during development, where several projects
 * take turns on one port) another app's worker may have cached an HTML
 * document under a URL this app later requests as a script. A global
 * `caches.match()` would serve that HTML as JavaScript and white-screen
 * the app before any React error boundary can run (v2 fix). Dev-server
 * module URLs (`/src/`, `/@vite/`, `/node_modules/`) are never
 * intercepted at all, so HMR always wins over any stale worker.
 */

const KILL_SWITCH = false;
const CACHE_VERSION = "v2";
const SHELL_CACHE = `pertamindex-shell-${CACHE_VERSION}`;
const RUNTIME_CACHE = `pertamindex-runtime-${CACHE_VERSION}`;
const DATA_CACHE = `pertamindex-data-${CACHE_VERSION}`;
const CURRENT_CACHES = [SHELL_CACHE, RUNTIME_CACHE, DATA_CACHE];

const SCOPE = self.registration.scope;
const OFFLINE_URL = new URL("offline.html", SCOPE).href;
const META_URL = new URL("__pertamindex_meta__", SCOPE).href;
const NAVIGATION_TIMEOUT_MS = 4000;
const MAX_RUNTIME_ENTRIES = 160;
const MAX_DATA_ENTRIES = 90;

const PRECACHE_URLS = [
  SCOPE,
  OFFLINE_URL,
  new URL("manifest.webmanifest", SCOPE).href,
  new URL("favicon.svg", SCOPE).href,
  new URL("apple-touch-icon.png", SCOPE).href,
  new URL("icons/icon-192.png", SCOPE).href,
  new URL("icons/icon-512.png", SCOPE).href,
  new URL("icons/icon-maskable-512.png", SCOPE).href,
];

async function rememberCachedAt() {
  const cache = await caches.open(SHELL_CACHE);
  await cache.put(
    META_URL,
    new Response(new Date().toISOString(), {
      headers: { "Content-Type": "text/plain" },
    })
  );
}

async function readCachedAt() {
  const cache = await caches.open(SHELL_CACHE);
  const response = await cache.match(META_URL);
  if (!response) {
    return null;
  }
  const text = await response.text();
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

async function pruneCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) {
    return;
  }
  const excess = keys.length - maxEntries;
  await Promise.all(keys.slice(0, excess).map((key) => cache.delete(key)));
}

async function storeResponse(cacheName, request, response, maxEntries) {
  const cache = await caches.open(cacheName);
  await cache.put(request, response.clone());
  await pruneCache(cacheName, maxEntries);
}

function fetchWithTimeout(request, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(request, { signal: controller.signal }).finally(() => {
    clearTimeout(timer);
  });
}

async function offlineFallbackResponse() {
  const shellCache = await caches.open(SHELL_CACHE);
  const offline = await shellCache.match(OFFLINE_URL);
  const cachedAt = await readCachedAt();
  const label = cachedAt
    ? cachedAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })
    : "—";
  const html = offline
    ? (await offline.text()).replaceAll("__PERTAMINDEX_CACHED_AT__", label)
    : "<!doctype html><title>Pertamindex</title><p>Anda offline.</p>";
  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

/**
 * Matches a request against THIS app's caches only, never the
 * origin-wide `caches.match()` (see header). Returns the response plus
 * the cache it came from so callers can evict poisoned entries.
 */
async function matchOwnCaches(key, options) {
  for (const name of CURRENT_CACHES) {
    const cache = await caches.open(name);
    const response = await cache.match(key, options);
    if (response) {
      return { response, cacheName: name };
    }
  }
  return null;
}

/**
 * A cached entry whose Content-Type cannot be what the request asked
 * for (classically: an HTML document cached by another app's worker
 * under a script URL) must never be served — the browser would reject
 * the module outright and the app would white-screen at boot.
 */
function isUsableCachedResponse(response, request) {
  const type = (response.headers.get("content-type") || "").toLowerCase();
  if (!type) {
    return true;
  }
  switch (request.destination) {
    case "script":
      return !type.includes("text/html");
    case "style":
      return type.includes("text/css");
    case "font":
      return !type.includes("text/html");
    case "image":
      return type.startsWith("image/");
    default:
      // JSON data requests and anything else: HTML is never usable data.
      return !(type.includes("text/html") && request.url.endsWith(".json"));
  }
}

async function handleNavigation(request) {
  try {
    const response = await fetchWithTimeout(request, NAVIGATION_TIMEOUT_MS);
    if (response.ok) {
      await storeResponse(RUNTIME_CACHE, request, response, 30);
      await rememberCachedAt();
    }
    return response;
  } catch {
    const cachedPage = (
      await matchOwnCaches(request, { ignoreSearch: true })
    )?.response;
    if (cachedPage) {
      return cachedPage;
    }
    const shell = (await matchOwnCaches(SCOPE, { ignoreSearch: true }))
      ?.response;
    if (shell) {
      return shell;
    }
    return offlineFallbackResponse();
  }
}

async function handleCacheFirst(request) {
  const hit = await matchOwnCaches(request, { ignoreSearch: true });
  if (hit && isUsableCachedResponse(hit.response, request)) {
    return hit.response;
  }
  if (hit) {
    // Poisoned entry (e.g. HTML under a script URL): evict, then refetch.
    const cache = await caches.open(hit.cacheName);
    await cache.delete(request, { ignoreSearch: true });
  }
  const response = await fetch(request);
  if (response.ok) {
    await storeResponse(RUNTIME_CACHE, request, response, MAX_RUNTIME_ENTRIES);
  }
  return response;
}

async function stampResponse(response) {
  const headers = new Headers(response.headers);
  headers.set("x-sw-cached-at", new Date().toISOString());
  const body = await response.clone().text();
  return new Response(body, {
    status: response.status,
    headers,
  });
}

async function handleStaleWhileRevalidate(request) {
  const hit = await matchOwnCaches(request, { ignoreSearch: true });
  let cached = hit?.response ?? null;
  if (cached && !isUsableCachedResponse(cached, request)) {
    const cache = await caches.open(hit.cacheName);
    await cache.delete(request, { ignoreSearch: true });
    cached = null;
  }
  const network = fetch(request)
    .then(async (response) => {
      if (response.ok) {
        await storeResponse(
          DATA_CACHE,
          request,
          await stampResponse(response),
          MAX_DATA_ENTRIES
        );
      }
      return response;
    })
    .catch(() => null);
  if (cached) {
    void network;
    return cached;
  }
  const fresh = await network;
  return fresh ?? new Response("null", {
    status: 503,
    headers: { "Content-Type": "application/json" },
  });
}

function isStaticAsset(request, url) {
  const scopePath = new URL(SCOPE).pathname;
  if (url.pathname.startsWith(`${scopePath}assets/`)) {
    return true;
  }
  return ["font", "image", "style", "script"].includes(request.destination);
}

/**
 * Vite dev-server module URLs must never be intercepted: a stale worker
 * left over on a dev origin would otherwise serve outdated (or, via
 * timestamped `?t=` URLs, ever-accumulating) modules against HMR.
 * Production builds never request these paths, so this is a no-op there.
 */
function isDevModuleRequest(url) {
  const path = url.pathname;
  return (
    path.includes("/src/") ||
    path.includes("/node_modules/") ||
    path.includes("/@fs/") ||
    path.startsWith(`${new URL(SCOPE).pathname}@`)
  );
}

function isStaticJson(url) {
  return (
    url.pathname.endsWith(".json") &&
    (url.pathname.includes("/v1/") || url.pathname.includes("/lokasi/"))
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      if (KILL_SWITCH) {
        return;
      }
      const cache = await caches.open(SHELL_CACHE);
      // allSettled: one missing icon must not abort the whole precache.
      await Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url)));
      await rememberCachedAt();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter(
            (name) =>
              name.startsWith("pertamindex-") && !CURRENT_CACHES.includes(name)
          )
          .map((name) => caches.delete(name))
      );
      if (KILL_SWITCH) {
        const clients = await self.clients.matchAll({
          type: "window",
          includeUncontrolled: true,
        });
        await Promise.all(clients.map((client) => client.navigate(client.url)));
        await self.registration.unregister();
        return;
      }
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  const type = event.data?.type;
  if (type === "SKIP_WAITING") {
    void self.skipWaiting();
  } else if (type === "KILL") {
    event.waitUntil(
      (async () => {
        const names = await caches.keys();
        await Promise.all(
          names
            .filter((name) => name.startsWith("pertamindex-"))
            .map((name) => caches.delete(name))
        );
        const clients = await self.clients.matchAll({
          type: "window",
          includeUncontrolled: true,
        });
        await Promise.all(clients.map((client) => client.navigate(client.url)));
        await self.registration.unregister();
      })()
    );
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") {
    return;
  }
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) {
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(request));
    return;
  }
  if (isDevModuleRequest(url)) {
    return;
  }
  if (isStaticJson(url)) {
    event.respondWith(handleStaleWhileRevalidate(request));
    return;
  }
  if (isStaticAsset(request, url)) {
    event.respondWith(handleCacheFirst(request));
  }
});
