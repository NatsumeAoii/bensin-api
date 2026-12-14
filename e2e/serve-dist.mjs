import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";

/**
 * Minimal static server for the built dist/ tree, used by Playwright.
 * Mimics GitHub Pages closely enough for routing tests: real route
 * shells (dist/<route>/index.html) serve at their paths, the configured
 * base path prefixes everything, and unknown extensionless paths fall
 * back to 404.html/index.html like Pages does.
 *
 * E2E_BASE_PATH env: "/" or "/bensin-api/" (default).
 */

const PORT = Number(process.env.E2E_PORT ?? 4173);
const BASE = (process.env.E2E_BASE_PATH ?? "/bensin-api/").replace(/\/?$/, "/");
const DIST = join(import.meta.dirname, "..", "dist");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

function send(res, status, body, type) {
  res.writeHead(status, { "content-type": type });
  res.end(body);
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  let pathname = decodeURIComponent(url.pathname);

  if (!pathname.startsWith(BASE) && pathname !== BASE.slice(0, -1)) {
    send(res, 404, "outside base path", "text/plain");
    return;
  }
  pathname = pathname.slice(BASE.length - 1);
  if (pathname === "/" || pathname === "") pathname = "/index.html";

  const resolved = normalize(join(DIST, pathname));
  if (!resolved.startsWith(DIST)) {
    send(res, 403, "forbidden", "text/plain");
    return;
  }

  let file = resolved;
  if (existsSync(file) && statSync(file).isDirectory()) {
    file = join(file, "index.html");
  }
  if (existsSync(file) && statSync(file).isFile()) {
    send(
      res,
      200,
      readFileSync(file),
      MIME[extname(file)] ?? "application/octet-stream"
    );
    return;
  }

  // SPA fallback like GitHub Pages: unknown extensionless routes get the
  // 404 document (a copy of the shell) so the client router can render.
  const fallback = existsSync(join(DIST, "404.html"))
    ? join(DIST, "404.html")
    : join(DIST, "index.html");
  if (existsSync(fallback)) {
    send(res, 200, readFileSync(fallback), MIME[".html"]);
    return;
  }
  send(res, 404, "not found", "text/plain");
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Serving dist/ at http://127.0.0.1:${PORT}${BASE}`);
});
