import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { createHash } from "crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "fs";
import { resolve } from "path";
import { fileURLToPath } from "url";

const rootDir = fileURLToPath(new URL(".", import.meta.url));

/**
 * Content-Security-Policy for the production build. GitHub Pages cannot set
 * response headers, so the policy ships as a <meta> tag. It is injected only
 * into the build output — NOT the dev server, where Vite's HMR needs inline
 * scripts and websocket connections that a strict CSP would block.
 */
function resolveConnectSources(apiBaseUrl?: string): string[] {
  const sources = new Set(["'self'"]);
  const configured = apiBaseUrl?.trim();
  if (configured) {
    try {
      // Only absolute URLs need a CSP origin; relative bases stay same-origin.
      const url = new URL(configured);
      if (url.protocol === "http:" || url.protocol === "https:") {
        sources.add(url.origin);
      }
    } catch {
      // Relative base (for example "/bensin-api/") is covered by 'self'.
    }
  }
  // Keep the canonical production API host allowed even when the build runs
  // without an explicit VITE_API_BASE_URL.
  sources.add("https://portfolio.whub.my.id");
  return [...sources];
}

function buildCsp(
  inlineScriptHashes: string[] = [],
  connectSources: string[] = ["'self'"]
): string {
  const scriptSrc = ["'self'", ...inlineScriptHashes].join(" ");
  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    // Tailwind/inline product-color styles require 'unsafe-inline' for styles.
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data:",
    `connect-src ${connectSources.join(" ")}`,
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

function cspPlugin(connectSources: string[]): Plugin {
  return {
    name: "inject-csp-meta",
    apply: "build",
    transformIndexHtml(html) {
      const inlineScripts = Array.from(
        html.matchAll(/<script>([\s\S]*?)<\/script>/g),
        (match) => match[1]
      );
      const hashes = inlineScripts.map(
        (script) =>
          `'sha256-${createHash("sha256").update(script).digest("base64")}'`
      );
      const tag = `<meta http-equiv="Content-Security-Policy" content="${buildCsp(hashes, connectSources)}" />`;
      const withCsp = html.replace(
        /<meta charset="[^"]+"\s*\/?>/i,
        (charset) => `${charset}\n    ${tag}`
      );
      return withCsp === html
        ? html.replace(/<head>/, `<head>\n    ${tag}`)
        : withCsp;
    },
  };
}

function staticApiPlugin(): Plugin {
  return {
    name: "copy-static-api",
    apply: "build",
    closeBundle() {
      const source = resolve(rootDir, "v1");
      const target = resolve(rootDir, "dist", "v1");

      if (!existsSync(source)) return;

      rmSync(target, { recursive: true, force: true });
      cpSync(source, target, { recursive: true });
    },
  };
}

interface SpbuIndex {
  provinces: Record<string, { cities: Record<string, unknown> }>;
}

interface FuelIndex {
  provinsi: Record<string, unknown>;
}

interface ProvinceIndex {
  provinces: Record<string, unknown>;
}

interface BrightIndex {
  cities: Record<string, unknown>;
}

/**
 * GitHub Pages serves a project site from a static tree and cannot rewrite
 * deep links to index.html. Copy the built shell into every known route so
 * direct visits, shares, and crawlers get a 200 instead of the 404 document.
 * The client-side router then renders the matching page.
 */
function routeShellsPlugin(): Plugin {
  return {
    name: "generate-route-shells",
    apply: "build",
    closeBundle() {
      const dist = resolve(rootDir, "dist");
      const shellPath = resolve(dist, "index.html");
      if (!existsSync(shellPath)) return;

      const shell = readFileSync(shellPath);
      const routes = new Map<
        string,
        { priority: string; changefreq: string }
      >();

      const add = (route: string, priority = "0.6", changefreq = "weekly") => {
        const normalized = route.replace(/^\/+|\/+$/g, "");
        if (!normalized) return;
        for (const segment of normalized.split("/")) {
          if (!/^[a-z0-9-]+$/.test(segment)) {
            throw new Error(`Unsafe route segment in "${normalized}"`);
          }
        }
        routes.set(normalized, { priority, changefreq });
      };

      const readJson = <T>(file: string): T =>
        JSON.parse(readFileSync(resolve(rootDir, file), "utf8")) as T;

      add("harga", "0.9", "hourly");
      add("provinsi", "0.9", "hourly");
      add("nasional", "0.8", "daily");
      add("perubahan", "0.8", "hourly");
      add("lokasi", "0.7", "daily");
      for (const family of ["spbu", "lpg", "ev", "bright"]) {
        add(`lokasi/${family}`, "0.7", "weekly");
      }

      const fuel = readJson<FuelIndex>("v1/index.json");
      for (const slug of Object.keys(fuel.provinsi)) {
        add(`provinsi/${slug}`, "0.7", "weekly");
      }

      const spbu = readJson<SpbuIndex>("public/lokasi/spbu-index.json");
      for (const [province, entry] of Object.entries(spbu.provinces)) {
        add(`lokasi/spbu/${province}`, "0.6", "weekly");
        for (const city of Object.keys(entry.cities)) {
          add(`lokasi/spbu/${province}/${city}`, "0.5", "monthly");
        }
      }

      for (const family of ["lpg", "ev"] as const) {
        const index = readJson<ProvinceIndex>(
          `public/lokasi/${family}-index.json`
        );
        for (const slug of Object.keys(index.provinces)) {
          add(`lokasi/${family}/${slug}`, "0.5", "monthly");
        }
      }

      const bright = readJson<BrightIndex>("public/lokasi/bright-index.json");
      for (const slug of Object.keys(bright.cities)) {
        add(`lokasi/bright/${slug}`, "0.5", "monthly");
      }

      for (const route of routes.keys()) {
        const directory = resolve(dist, route);
        mkdirSync(directory, { recursive: true });
        writeFileSync(resolve(directory, "index.html"), shell);
      }

      const baseUrl = "https://portfolio.whub.my.id/bensin-api/";
      const urls = [
        { loc: baseUrl, priority: "1.0", changefreq: "hourly" },
        ...Array.from(routes, ([route, meta]) => ({
          loc: `${baseUrl}${route}/`,
          ...meta,
        })),
      ];
      const sitemap = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...urls.map(
          ({ loc, priority, changefreq }) =>
            `  <url>\n    <loc>${loc}</loc>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`
        ),
        "</urlset>",
        "",
      ].join("\n");
      writeFileSync(resolve(dist, "sitemap.xml"), sitemap);
      console.log(
        `Generated ${routes.size} route shells and ${urls.length} sitemap URLs`
      );
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, rootDir, "VITE_");
  return {
    base: command === "build" ? "/bensin-api/" : "/",
    plugins: [
      react(),
      tailwindcss(),
      cspPlugin(resolveConnectSources(env.VITE_API_BASE_URL)),
      staticApiPlugin(),
      routeShellsPlugin(),
    ],
    css: {
      transformer: "lightningcss",
    },
    build: {
      cssMinify: "lightningcss",
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes("node_modules")) {
              // Isolate the icon library so its weight doesn't invalidate the
              // core vendor chunk when app code changes.
              if (id.includes("lucide-react")) {
                return "icons";
              }
              if (
                id.includes("/react/") ||
                id.includes("/react-dom/") ||
                id.includes("/react-router/") ||
                id.includes("/zustand/")
              ) {
                return "vendor";
              }
            }
          },
        },
      },
    },
    resolve: {
      alias: {
        "@": resolve(rootDir, "src"),
      },
    },
  };
});
