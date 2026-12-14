import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { createHash } from "crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "fs";
import { resolve } from "path";
import { fileURLToPath } from "url";
import { buildChangesFeed } from "./scripts/changes-feed.mjs";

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
      const hashes = inlineScripts.map((script) => {
        // Browsers hash inline scripts after HTML input-stream newline
        // normalization (CRLF/CR -> LF). Hashing the raw bytes instead
        // makes the CSP hash depend on the builder's OS: on Windows
        // (CRLF checkout) the hash never matches what the browser
        // computes, and the inline boot script is blocked on every page.
        const normalized = script.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
        return `'sha256-${createHash("sha256").update(normalized).digest("base64")}'`;
      });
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
  provinces: Record<string, { name: string; cities: Record<string, unknown> }>;
}

interface FuelIndex {
  versi?: string;
  version?: string;
  generated_at?: string;
  synced_at?: string;
  source_hash?: string | null;
  provinsi_count?: number;
  provinsi: Record<string, { name?: string }>;
}

interface ProvinceIndex {
  provinces: Record<string, unknown>;
}

interface BrightIndex {
  cities: Record<string, unknown>;
}

interface NationalIndex {
  provinces: Array<{ products: Array<{ product: string }> }>;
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

      const shell = readFileSync(shellPath, "utf8");
      const baseUrl = "https://portfolio.whub.my.id/bensin-api/";
      const routes = new Map<
        string,
        {
          priority: string;
          changefreq: string;
          title: string;
          description: string;
        }
      >();

      const escapeHtml = (value: string): string =>
        value
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");

      const humanizeSlug = (slug: string): string =>
        slug
          .split("-")
          .filter(Boolean)
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join(" ");

      const add = (
        route: string,
        priority = "0.6",
        changefreq = "weekly",
        title?: string,
        description?: string
      ) => {
        const normalized = route.replace(/^\/+|\/+$/g, "");
        if (!normalized) return;
        for (const segment of normalized.split("/")) {
          if (!/^[a-z0-9-]+$/.test(segment)) {
            throw new Error(`Unsafe route segment in "${normalized}"`);
          }
        }
        const fallbackTitle = humanizeSlug(
          normalized.split("/").pop() ?? normalized
        );
        routes.set(normalized, {
          priority,
          changefreq,
          title: title ?? fallbackTitle,
          description:
            description ??
            "Harga BBM terkini dan direktori SPBU, LPG, EV, serta Bright seluruh Indonesia dari Pertamindex.",
        });
      };

      const readJson = <T>(file: string): T =>
        JSON.parse(readFileSync(resolve(rootDir, file), "utf8")) as T;

      add(
        "bahan-bakar",
        "0.9",
        "hourly",
        "Ringkasan BBM",
        "Semua permukaan harga BBM dalam satu tempat: matriks harga, peringkat, riwayat, provinsi, dan perbandingan nasional."
      );
      add(
        "harga",
        "0.9",
        "hourly",
        "Harga BBM Indonesia",
        "Harga resmi Pertamina per provinsi untuk 9 produk BBM. Bandingkan antarprovinsi dan periksa tanggal berlaku serta waktu pemeriksaan terakhir."
      );
      add(
        "provinsi",
        "0.9",
        "hourly",
        "Harga BBM per Provinsi",
        "Pilih provinsi untuk melihat seluruh produk, riwayat perubahan, dan tautan ke direktori SPBU di provinsi tersebut."
      );
      add(
        "nasional",
        "0.8",
        "daily",
        "Perbandingan Nasional",
        "Bandingkan harga satu produk BBM di seluruh provinsi Indonesia, tandai provinsi untuk perbandingan berdampingan, dan ekspor hasilnya."
      );
      add(
        "peringkat",
        "0.8",
        "daily",
        "Peringkat Harga BBM",
        "Satu produk BBM dari termurah ke termahal di seluruh provinsi, dari snapshot nasional yang sama dengan halaman perbandingan."
      );
      add(
        "perubahan",
        "0.8",
        "hourly",
        "Riwayat Perubahan Harga",
        "Setiap perubahan harga BBM yang tercatat dari penyimpanan berbasis perubahan — satu titik per revisi, bukan per sinkronisasi."
      );
      add(
        "lokasi",
        "0.7",
        "daily",
        "Direktori Lokasi",
        "SPBU, LPG, EV, dan Bright Store dari data MyPertamina — direktori teks tanpa koordinat dan tanpa jarak."
      );
      add(
        "lokasi/cari",
        "0.7",
        "daily",
        "Cari Lokasi",
        "Cari SPBU, LPG, EV, dan Bright di seluruh Indonesia lewat direktori teks Pertamindex."
      );
      add("perjalanan", "0.6", "weekly");
      add("pantauan", "0.5", "weekly");
      add("daftar-stasiun", "0.5", "weekly");
      add("tampilan", "0.4", "monthly");
      add(
        "tentang/data",
        "0.6",
        "monthly",
        "Tentang Data",
        "Bagaimana harga ditetapkan, tanggal berlaku vs terakhir diperiksa, FTZ Sabang dan Batam, gerbang cakupan pipeline, kebijakan tanpa koordinat, dan cara melaporkan koreksi."
      );
      add(
        "status",
        "0.7",
        "hourly",
        "Status Data",
        "Kesehatan snapshot harga, riwayat, dan direktori lokasi yang sedang disajikan, dibaca dari file yang sama dengan halaman harga."
      );
      add(
        "api",
        "0.7",
        "weekly",
        "Dokumentasi API",
        "Endpoint JSON publik Pertamindex dengan coba langsung, perintah curl, dan catatan cache serta pembaruan."
      );
      add(
        "data",
        "0.7",
        "daily",
        "Unduh Data",
        "File JSON harga dan lokasi beserta ukuran dan SHA-256 yang dihitung saat situs dibangun, plus ketentuan lisensi."
      );
      add(
        "aksesibilitas",
        "0.6",
        "monthly",
        "Aksesibilitas",
        "Target WCAG 2.2 AA Pertamindex, fitur yang tersedia, kesenjangan yang diketahui, dan cara melaporkan hambatan aksesibilitas."
      );
      add(
        "catatan-rilis",
        "0.5",
        "weekly",
        "Catatan Rilis",
        "Versi aplikasi dan API terpasang beserta riwayat perubahan skema dan data Pertamindex."
      );
      for (const family of ["spbu", "lpg", "ev", "bright"]) {
        add(`lokasi/${family}`, "0.7", "weekly");
      }

      const fuel = readJson<FuelIndex>("v1/index.json");
      for (const [slug, entry] of Object.entries(fuel.provinsi)) {
        const name = entry.name ?? humanizeSlug(slug);
        add(
          `provinsi/${slug}`,
          "0.7",
          "weekly",
          `Harga BBM ${name}`,
          `Harga BBM resmi Pertamina di ${name} — ketersediaan produk, tanggal berlaku, dan riwayat perubahan harga provinsi.`
        );
      }

      // One product page per distinct product in the national snapshot.
      // The slug rule mirrors src/utils/slug.ts `productSlug` (lowercase,
      // non-alphanumeric runs collapse to single hyphens).
      const nationalProducts = readJson<NationalIndex>("v1/nasional.json");
      const productNames = new Map<string, string>();
      for (const province of nationalProducts.provinces) {
        for (const item of province.products) {
          const slug = item.product
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
          if (slug && !productNames.has(slug)) {
            productNames.set(slug, item.product);
          }
        }
      }
      for (const [slug, product] of productNames) {
        add(
          `produk/${slug}`,
          "0.6",
          "weekly",
          `Harga ${product}`,
          `Harga ${product} di seluruh provinsi Indonesia — rentang nasional, provinsi termurah dan termahal, serta ringkasan perubahan terakhir.`
        );
      }

      const spbu = readJson<SpbuIndex>("public/lokasi/spbu-index.json");
      for (const [province, entry] of Object.entries(spbu.provinces)) {
        add(
          `lokasi/spbu/${province}`,
          "0.6",
          "weekly",
          `SPBU di ${entry.name}`,
          `Daftar SPBU di ${entry.name} dari data MyPertamina, dikelompokkan per kota/kabupaten.`
        );
        for (const city of Object.keys(entry.cities)) {
          add(
            `lokasi/spbu/${province}/${city}`,
            "0.5",
            "monthly",
            `SPBU di ${humanizeSlug(city)}`,
            `Daftar SPBU di ${humanizeSlug(city)}, ${entry.name}, dari data MyPertamina. Alamat adalah tautan pencarian, bukan pin terverifikasi.`
          );
        }
      }

      for (const family of ["lpg", "ev"] as const) {
        const index = readJson<ProvinceIndex>(
          `public/lokasi/${family}-index.json`
        );
        const familyLabel = family === "lpg" ? "LPG" : "Stasiun EV";
        for (const [slug, entry] of Object.entries(index.provinces)) {
          const entryName =
            entry && typeof entry === "object" && "name" in entry
              ? String((entry as { name?: unknown }).name ?? humanizeSlug(slug))
              : humanizeSlug(slug);
          add(
            `lokasi/${family}/${slug}`,
            "0.5",
            "monthly",
            `${familyLabel} di ${entryName}`,
            `Daftar ${familyLabel} di ${entryName} dari data MyPertamina.`
          );
        }
      }

      const bright = readJson<BrightIndex>("public/lokasi/bright-index.json");
      for (const slug of Object.keys(bright.cities)) {
        add(
          `lokasi/bright/${slug}`,
          "0.5",
          "monthly",
          `Bright di ${humanizeSlug(slug)}`,
          `Daftar Bright Store dan Bright Cafe di ${humanizeSlug(slug)} dari data MyPertamina.`
        );
      }

      // Per-route head (S44): non-JS crawlers and social bots get this
      // route's title, description, canonical, OG/Twitter tags, and a
      // WebPage JSON-LD node instead of one shared static head.
      const shellForRoute = (
        route: string,
        title: string,
        description: string
      ): string => {
        const canonical = `${baseUrl}${route}/`;
        const fullTitle = `${title} — Pertamindex`;
        let html = shell.replace(
          /<title>[\s\S]*?<\/title>/,
          `<title>${escapeHtml(fullTitle)}</title>`
        );
        const setMeta = (
          attr: "name" | "property",
          name: string,
          value: string
        ) => {
          const pattern = new RegExp(
            `<meta\\s+${attr}="[^"]+"[^>]*?content="[^"]*"[^>]*?/?>`
          );
          const tag = `<meta ${attr}="${name}" content="${escapeHtml(value)}" />`;
          html = pattern.test(html)
            ? html.replace(pattern, tag)
            : html.replace("</head>", `    ${tag}\n  </head>`);
        };
        setMeta("name", "description", description);
        setMeta("property", "og:title", fullTitle);
        setMeta("property", "og:description", description);
        setMeta("property", "og:url", canonical);
        setMeta("name", "twitter:title", fullTitle);
        setMeta("name", "twitter:description", description);
        const jsonLd = JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: title,
          url: canonical,
          inLanguage: "id",
          description,
        }).replace(/</g, "\\u003c");
        html = html.replace(
          "</head>",
          `    <link rel="canonical" href="${canonical}" />\n    <script type="application/ld+json">${jsonLd}</script>\n  </head>`
        );
        return html;
      };

      for (const [route, meta] of routes) {
        const directory = resolve(dist, route);
        mkdirSync(directory, { recursive: true });
        writeFileSync(
          resolve(directory, "index.html"),
          shellForRoute(route, meta.title, meta.description)
        );
      }

      const snapshotAt = fuel.generated_at ?? fuel.synced_at ?? null;
      const snapshotDate =
        snapshotAt && /^\d{4}-\d{2}-\d{2}/.test(snapshotAt)
          ? snapshotAt.slice(0, 10)
          : null;
      const urls = [
        {
          loc: baseUrl,
          priority: "1.0",
          changefreq: "hourly",
          title: "",
          description: "",
        },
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
            `  <url>\n    <loc>${loc}</loc>${
              snapshotDate ? `\n    <lastmod>${snapshotDate}</lastmod>` : ""
            }\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`
        ),
        "</urlset>",
        "",
      ].join("\n");
      writeFileSync(resolve(dist, "sitemap.xml"), sitemap);

      // Build-time artefacts consumed by /data, /catatan-rilis, and /status.
      // Checksums are computed from the exact files being deployed.
      const manifestFiles = [
        "v1/index.json",
        "v1/nasional.json",
        "v1/history/index.json",
        "v1/history/feed.json",
        "lokasi/catalog.json",
        "lokasi/ringkasan.json",
        "lokasi/spbu-index.json",
        "lokasi/lpg-index.json",
        "lokasi/ev-index.json",
        "lokasi/bright-index.json",
      ]
        .map((relativePath) => {
          const filePath = resolve(dist, relativePath);
          if (!existsSync(filePath)) return null;
          const contents = readFileSync(filePath);
          return {
            path: relativePath,
            sizeBytes: contents.length,
            sha256: createHash("sha256").update(contents).digest("hex"),
          };
        })
        .filter((file) => file !== null);
      writeFileSync(
        resolve(dist, "data-manifest.json"),
        `${JSON.stringify({ generatedAt: snapshotAt, files: manifestFiles }, null, 2)}\n`
      );

      const pkg = readJson<{ version?: string }>("package.json");
      writeFileSync(
        resolve(dist, "changelog.json"),
        `${JSON.stringify(
          {
            appVersion: pkg.version ?? "unknown",
            apiVersion: fuel.version ?? fuel.versi ?? "v1",
            generatedAt: snapshotAt,
            sourceHash: fuel.source_hash ?? null,
            provinsiCount:
              fuel.provinsi_count ?? Object.keys(fuel.provinsi).length,
          },
          null,
          2
        )}\n`
      );

      const escapeXml = (value: string): string =>
        value
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&apos;");
      const pubDate = snapshotAt
        ? new Date(snapshotAt).toUTCString()
        : new Date(0).toUTCString();
      let historyPoints = 0;
      let locationTotal = 0;
      try {
        const summary = readJson<{
          prices?: { history_points?: number };
          totals?: { outlets?: number };
        }>("public/lokasi/ringkasan.json");
        historyPoints = summary.prices?.history_points ?? 0;
        locationTotal = summary.totals?.outlets ?? 0;
      } catch {
        // RSS falls back to index counts only.
      }
      const rssItems: Array<[string, string, string]> = [
        [
          "Harga BBM",
          `${fuel.provinsi_count ?? Object.keys(fuel.provinsi).length} provinsi, status sumber ${fuel.source_hash ? "tersedia" : "tidak diketahui"}.`,
          "harga/",
        ],
        [
          "Riwayat harga",
          `${historyPoints} titik perubahan tercatat di feed riwayat.`,
          "perubahan/",
        ],
        [
          "Direktori lokasi",
          `${locationTotal} outlet lokasi tercatat.`,
          "lokasi/",
        ],
      ];
      const statusFeed = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<rss version="2.0">',
        "  <channel>",
        "    <title>Status Data Pertamindex</title>",
        `    <link>${escapeXml(baseUrl)}status/</link>`,
        "    <description>Status snapshot harga, riwayat, dan direktori lokasi Pertamindex.</description>",
        "    <language>id</language>",
        `    <lastBuildDate>${escapeXml(pubDate)}</lastBuildDate>`,
        ...rssItems.map(
          ([title, description, path]) =>
            `    <item>\n      <title>${escapeXml(title)}</title>\n      <link>${escapeXml(`${baseUrl}${path}`)}</link>\n      <guid>${escapeXml(`${baseUrl}${path}`)}</guid>\n      <pubDate>${escapeXml(pubDate)}</pubDate>\n      <description>${escapeXml(description)}</description>\n    </item>`
        ),
        "  </channel>",
        "</rss>",
        "",
      ].join("\n");
      writeFileSync(resolve(dist, "status.xml"), statusFeed);

      console.log(
        `Generated ${routes.size} route shells and ${urls.length} sitemap URLs`
      );
    },
  };
}

/**
 * FNT-01: preload only the latin woff2 (latin-ext stays lazy via
 * unicode-range and is NOT fetched on an id/en first paint). The font
 * is emitted with a content hash, so the preload href can only be
 * known after bundling: this plugin runs in `closeBundle` BEFORE
 * routeShellsPlugin, patches `dist/index.html` in place, and the
 * generated route shells then copy the patched shell.
 */
function fontPreloadPlugin(): Plugin {
  let base = "/";

  return {
    name: "preload-latin-font",
    apply: "build",
    configResolved(config) {
      base = config.base;
    },
    closeBundle() {
      const dist = resolve(rootDir, "dist");
      const assetsDir = resolve(dist, "assets");
      const indexPath = resolve(dist, "index.html");
      if (!existsSync(assetsDir) || !existsSync(indexPath)) return;

      const latinFont = readdirSync(assetsDir).find((name) =>
        /^plus-jakarta-sans-latin-(?!ext-)[\w-]+\.woff2$/.test(name)
      );
      if (!latinFont) return;

      const html = readFileSync(indexPath, "utf8");
      if (html.includes("plus-jakarta-sans-latin")) return;

      const href = `${base}assets/${latinFont}`;
      const tag =
        `<link rel="preload" href="${href}" as="font" ` +
        `type="font/woff2" crossorigin="anonymous" fetchpriority="high" />`;
      const patched = html.replace(
        /(<meta charset="[^"]+"\s*\/?>)/i,
        `$1\n    ${tag}`
      );
      if (patched !== html) {
        writeFileSync(indexPath, patched);
      }
    },
  };
}

interface HistoryFeedFile {
  synced_at?: string;
  events?: Array<{
    date: string;
    province: string;
    province_slug: string;
    product: string;
    old_price: number;
    new_price: number;
    change_absolute: number;
    change_percent: number;
  }>;
}

/**
 * Regenerates `dist/v1/changes.json` + `dist/v1/changes.xml` (NEW-10) from
 * `v1/history/feed.json` at build time, after `staticApiPlugin` copies the
 * committed `v1/` tree. The committed copies under `v1/` are refreshed by
 * `node scripts/changes-feed.mjs` (and the 6-hour sync).
 */
function changesFeedPlugin(): Plugin {
  return {
    name: "generate-changes-feed",
    apply: "build",
    closeBundle() {
      const feedPath = resolve(rootDir, "v1/history/feed.json");
      const targetDir = resolve(rootDir, "dist", "v1");
      if (!existsSync(feedPath) || !existsSync(targetDir)) return;

      const feed = JSON.parse(
        readFileSync(feedPath, "utf8")
      ) as HistoryFeedFile;
      const { json, xml } = buildChangesFeed(feed.events ?? [], {
        syncedAt: feed.synced_at ?? new Date(0).toISOString(),
      });
      writeFileSync(
        resolve(targetDir, "changes.json"),
        `${JSON.stringify(json, null, 2)}\n`
      );
      writeFileSync(resolve(targetDir, "changes.xml"), xml);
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
      changesFeedPlugin(),
      fontPreloadPlugin(),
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
