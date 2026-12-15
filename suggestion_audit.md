# Pertamindex Full-Project Improvement Audit

**Audit date:** 2026-12-07  
**Execution update:** 2026-12-14 - 175-row backlog split across 10 agents (see Section 6; full tables in `suggestion_audit_full_2026-12-14.md`)  
**Repository:** `NatsumeAoii/bensin-api` (public brand: Pertamindex)  
**Audited revision:** `b82dee35` — `chore: update price and location snapshots` (2026-12-05)  
**Scope:** tracked production tree only. Excluded: `node_modules/`, `dist/`, `build/`, `coverage/`, `.git/`, lockfiles, binaries, and the untracked `data-baru/`, `design-lab/`, `prototype/` directories. The gitignored `raw/` directory was not used as evidence.  
**Method:** static reading plus structural inspection of generated JSON. No tests, builds, typechecks, linters, generators, or verifiers were run.  
**Evidence labels:** **OBSERVED** = read directly in the tracked tree or generated payload; **INFERRED** = follows from a documented library/runtime contract but was not executed here; **ASSUMED** = needs confirmation; **EXTERNAL** = grounded in an opened benchmark source plus a local anchor.  
**Severity policy:** only OBSERVED findings may be Critical or High.  
**Relationship to prior audit:** this supersedes the 2026-12-05 audit at revision `5f695cc2`. The prior file was preserved as `suggestion_audit_2026-12-05.md` (46,630 bytes) before this rewrite.

---

## 1. Project Map

### 1.1 Top-Level Layout

| Path | Role | Tracked footprint |
| --- | --- | --- |
| `src/` | React 19 + Vite 8 dashboard | 157 TS/TSX files; 42 components, 11 pages, 5 stores |
| `pipeline/` | Python 3.12 generator, validators, tests | 22 Python files (8 production modules, 12 pytest modules, 2 package inits) |
| `v1/` | Committed static price API | 84 JSON files |
| `public/lokasi/` | Committed location directory | 437 JSON files |
| `.github/workflows/` | CI, 6-hour sync, Pages deployment | 3 workflows |
| `scripts/` | Relay, sync guard, Pages artifact check, bundle check, index-size repair | 5 scripts |
| `price.json` | Committed upstream price fallback | 33 KB |
| `index.html`, `vite.config.ts`, `vitest.config.ts`, `eslint.config.js`, `tsconfig*.json` | App shell, build, test, lint, typecheck | 8 root config files |
| `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `LICENSE` | Project documentation | 5 files |

**Tracked totals:** 745 files. **Tests:** 74 tracked test files (62 Vitest, 12 pytest). **Generated payloads:** `v1/nasional.json` is 90 KB; `public/lokasi/spbu-index.json` is 42 KB; the catalog is 1 KB.

### 1.2 Frontend Routes

| Route | Page | Primary data |
| --- | --- | --- |
| `/` | `OverviewPage` | `lokasi/catalog.json`, `lokasi/ringkasan.json` |
| `/harga` | `PriceMatrixPage` | `v1/nasional.json` |
| `/provinsi` | `ProvinceListPage` | `v1/index.json` |
| `/provinsi/:slug` | `ProvinceDetailPage` | `v1/provinsi/{slug}.json`, `v1/history/provinsi/{slug}.json` |
| `/nasional` | `NationalPage` | `v1/nasional.json` |
| `/perubahan` | `PriceChangePage` | `v1/history/feed.json` (fallback: index + 40 province files) |
| `/lokasi` | `LocationOverviewPage` | catalog + summary |
| `/lokasi/spbu/:province` | `LocationSpbuProvincePage` | SPBU index + province price file |
| `/lokasi/spbu/:province/:city` | `LocationRecordsPage` | SPBU city payload |
| `/lokasi/:family` | `LocationFamilyPage` | family index |
| `/lokasi/:family/:slug` | `LocationRecordsPage` | LPG/EV/Bright province or city payload |
| `*` | `NotFoundPage` | none |

### 1.3 Data And Deployment Flow

1. A MyPertamina price/location feed is fetched by the Python pipeline. Outside Indonesia the upstream CloudFront returns `403`; GitHub runners therefore use `scripts/location-relay.py` behind a Cloudflare Tunnel.
2. `pipeline/fetch_normalize.py` normalizes prices into `v1/index.json`, `v1/nasional.json`, and 40 province files. `pipeline/history.py` appends change-only history and builds `v1/history/feed.json`.
3. `pipeline/locations.py` stages and validates the SPBU, LPG, EV, and Bright tree under `public/lokasi/`.
4. `sync.yml` runs every 6 hours, validates with pytest, sanity checks, health checks, and a generated-tree check, then commits only `price.json`, `v1/`, and `public/lokasi/`.
5. `deploy-pages.yml` builds the Vite app, copies `index.html` to `404.html`, generates about 500 route shells plus a sitemap, validates required assets, and deploys to GitHub Pages.

### 1.4 Domain Fingerprint

| Dimension | Finding |
| --- | --- |
| Domain | Indonesian downstream fuel retail prices plus a text-first energy-outlet directory. |
| Primary users | Drivers and commuters checking prices; developers consuming static JSON; researchers/journalists comparing provinces; people looking for SPBU, LPG, EV, or Bright outlets. |
| Core jobs | Check the current price; compare provinces; inspect change history; find an outlet; export history; consume a versioned JSON API. |
| Geography and language | 40 province-level entries; Bahasa Indonesia primary, English secondary. Prices use IDR and Indonesian grouping. |
| Data scale | 9 products; 3,750 SPBU, 2,408 LPG, 54 EV, 144 Bright outlets; 18–22 history points per province in the committed index. |
| Cadence | Scheduled every 6 hours. `pertamina_updated_at` can lag by months because it is the upstream effective date, not the fetch date. |
| Hard constraints | No backend; GitHub Pages cannot set response headers; upstream feeds are geo-blocked; the site is a client-rendered SPA; CSP ships as a meta tag. |
| Quality bar | Pydantic and Zod boundaries; sanity, health, generated-tree, artifact, and bundle checks; 74 tests; Dependabot and dependency audits. |
| Differentiators | Honest provenance; no fabricated coordinates; explicit “not sold here” states; cross-checked location totals; bilingual UI; change-only history storage. |
| Fragilities | Relay is a single point of failure; location freshness is invisible; SPA route heads are duplicated before hydration; chart accessibility is incomplete; head-management hooks overlap; two Python modules are very large. |

---

## 2. Benchmark Cards

Research was performed after the local scan. Five search queries were used and six sources were opened; one Harvard accessibility page returned `403` and was replaced by the W3C WAI tutorial below. No repository was cloned and no external code was executed.

### BC-1 — OpenFuel: static fuel-price API on GitHub Actions

**Source:** https://github.com/SHN2004/OpenFuel (opened 2026-12-07)  
**Type:** Serverless, zero-cost fuel-price API for India, maintained as a static JSON file and refreshed by GitHub Actions.  
**Practices observed:** Daily scheduled scrape; validation fails the run when fewer than 600 districts return or when metro prices disagree with the official PPAC reference; a failed run leaves yesterday’s data in place; data is committed only when it changes; ISO-8601 timestamps; a short, documented response schema.  
**Local comparison:** Pertamindex has stronger typed validation, history, and a location directory, but it does not publish a machine-readable API schema, and its scheduled path depends on a single relay.  
**Used by:** S74 (API schema), S65 (failure alerting), S67 (drift alert).

### BC-2 — Zustand official TypeScript guide

**Source:** https://zustand.docs.pmnd.rs/learn/guides/beginner-typescript (opened 2026-12-07)  
**Type:** Official state-management guidance.  
**Practices observed:** Subscribe with narrow selectors; use `useShallow` when a selector returns several fields; keep derived values out of the store; use `persist` when state should survive reloads; split unrelated domains into stores or slices.  
**Local comparison:** Three pages call `useFuelStore()` with no selector, and the repository contains no `useShallow` usage. The in-memory cache is lost on a full reload.  
**Used by:** S10 (selectors), S30 (persistent cache).

### BC-3 — W3C WAI: complex images and charts

**Source:** https://www.w3.org/WAI/tutorials/images/complex/ (opened 2026-12-07)  
**Type:** W3C Web Accessibility Initiative tutorial.  
**Practices observed:** Complex images need a two-part text alternative: a short description plus a long description containing the essential values and structure; the long description can be a table or structured text; associate it with the graphic using a figure/figcaption structure or `aria-describedby`.  
**Local comparison:** The chart has a short `aria-label`, and a collapsible table exists, but the table is not programmatically associated with the chart and only renders the first selected series.  
**Used by:** S19 (chart long description).

### BC-4 — GitHub Actions `schedule` event reference

**Source:** https://docs.github.com/en/actions/reference/events-that-trigger-workflows#schedule (opened 2026-12-07)  
**Type:** Official GitHub Actions documentation.  
**Practices observed:** Scheduled runs can be delayed during high load, especially at the start of every hour; queued runs can be dropped; GitHub recommends scheduling at a different minute.  
**Local comparison:** `sync.yml` runs at `0 */6 * * *`, exactly at the busiest minute, and has no failure notification when a run is delayed, dropped, or fails.  
**Used by:** S64 (cron minute), S65 (alerting).

### BC-5 — MDN HTTP caching guide

**Source:** https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching (opened 2026-12-07)  
**Type:** MDN web-platform guide.  
**Practices observed:** Give responses explicit cache policy; use `no-cache` plus validators for changing documents; use cache busting or content hashes for immutable subresources; do not rely on heuristic caching.  
**Local comparison:** JSON payload URLs never change, GitHub Pages response headers are not controlled by the project, and the client has no versioned manifest or service-worker cache strategy.  
**Used by:** S30 (persistent cache), S45 (lastmod/versioning).

### BC-6 — Google Dataset structured data

**Source:** https://developers.google.com/search/docs/appearance/structured-data/dataset (opened 2026-12-07)  
**Type:** Google Search Central documentation.  
**Practices observed:** `Dataset` requires `name` and a `description` of 50–5000 characters; recommended properties include `distribution` with `contentUrl` and `encodingFormat`, `license`, `temporalCoverage`, `spatialCoverage`, `variableMeasured`, and `sameAs`; markup belongs on canonical pages and should be supported by a sitemap.  
**Local comparison:** The province schema is a minimal `Dataset` with a short Indonesian description, no distribution, license, or coverage, and it is injected only on province detail pages.  
**Used by:** S46 and S47 (dataset markup).

### 2.1 Cross-Benchmark Gap Summary

| Benchmark | Local anchor | Gap | Suggestions |
| --- | --- | --- | --- |
| BC-1 OpenFuel | `README.md:238-265`; `v1/index.json:2-13` | No OpenAPI/JSON Schema; no explicit failure-notification path. | S74, S65 |
| BC-2 Zustand | `NationalPage.tsx:40-47`; `PriceChangePage.tsx:45-54`; `ProvinceDetailPage.tsx:44-53` | Whole-store subscriptions; no `useShallow`; no persistent cache. | S10, S30 |
| BC-3 W3C WAI | `PriceHistoryChart.canvas.tsx:148-158`; `PriceHistoryChart.tsx:334-339` | Short label only; table not associated; table covers one series. | S19, S03 |
| BC-4 GitHub schedule | `.github/workflows/sync.yml:5` | Cron at minute 0; no alert on failure or drop. | S64, S65 |
| BC-5 MDN caching | `src/api/client.ts:143-145`; `v1/index.json:7` | No versioned data URL or persistent cache policy. | S30, S45 |
| BC-6 Google Dataset | `src/utils/structured-data.ts:31-44` | Description may be under 50 chars; no distribution/license/coverage. | S46, S47 |

---

## 3. Suggestion Tables

**Effort scale:** S = under 1 hour; M = 1–3 hours; L = 3–4 hours; Structural = requires more than 4 hours or an architecture decision.  
**Anchor convention:** line numbers refer to the audited revision `b82dee35`.

### 3.1 Correctness And Data Integrity

| ID | Suggestion | Anchor | Basis | Impact | Effort |
| --- | --- | --- | --- | --- | --- |
| S01 | Fix the duplicated CSV header and column: the header array repeats `history.price` while the rows contain date, raw integer, and formatted price. Name the third column explicitly or drop it. | `src/components/PriceHistoryChart.tsx:133-142` | OBSERVED | High | S |
| S02 | Export all selected products in one CSV with a product column, or zip the files, instead of triggering one download per selected product. | `src/components/PriceHistoryChart.tsx:126-144` | OBSERVED | Medium | M |
| S03 | Make the accessible history table cover every selected series. Today the chart can show three products but the table receives only `firstSeries` and `selectedProducts[0]`. | `src/components/PriceHistoryChart.tsx:334-339`; `src/components/HistoryDataTable.tsx:7-11,64-95` | OBSERVED | High | M |
| S04 | Stop re-appending the JSON-LD script on every render. The schema object is recreated inline, so the effect dependency changes each render and removes/re-adds the node. Memoize it or key the effect by serialized content. | `src/utils/structured-data.ts:6-16`; `src/pages/NationalPage.tsx:67`; `src/pages/PriceChangePage.tsx:66` | OBSERVED | High | S |
| S05 | Parse date-only history values as local dates (or format with `timeZone: "UTC"`). `new Date("YYYY-MM-DD")` is UTC midnight, so users west of Greenwich can see the previous day. | `src/components/HistoryDataTable.tsx:73`; `src/components/PriceHistoryChart.canvas.tsx:251,259` | OBSERVED code / INFERRED effect | Medium | S |
| S06 | Add `generated_at` and `source_snapshot_at` to the location catalog and show a location freshness banner. The price side has provenance fields; the location side has only a version. | `public/lokasi/catalog.json:1-54`; `src/types/location.ts:33-37`; `.github/workflows/sync.yml:56-76` | OBSERVED | High | M |
| S07 | Fix the visibility-refresh no-op on `/perubahan`: the hook calls `fetchHistoryFeed()` with the default cache flag, so an already-loaded feed is never refreshed. Pass `true` when stale or remove the hook from this page. | `src/pages/PriceChangePage.tsx:68-71`; `src/stores/fuel-store.ts:252-257` | OBSERVED | Medium | S |
| S08 | Guard future and invalid timestamps in `formatSyncTime`. A negative diff falls through the relative-time loop and renders “now”; invalid dates render an engine-dependent string. Return a localized unknown value instead. | `src/utils/date.ts:28-39,56-61` | OBSERVED | Low | S |
| S09 | Stop building `webPageSchema` from `window.location.href`. Query strings and hashes make the schema unstable and can create near-duplicate page entities; use the canonical route URL. | `src/utils/structured-data.ts:46-52`; `src/utils/use-document-title.ts:27-35` | OBSERVED | Medium | S |

### 3.2 Frontend Architecture And State

| ID | Suggestion | Anchor | Basis | Impact | Effort |
| --- | --- | --- | --- | --- | --- |
| S10 | Replace whole-store subscriptions with narrow selectors and `useShallow` where several fields are read. `NationalPage`, `PriceChangePage`, and `ProvinceDetailPage` currently re-render on every unrelated store update. | `src/pages/NationalPage.tsx:40-47`; `src/pages/PriceChangePage.tsx:45-54`; `src/pages/ProvinceDetailPage.tsx:44-53`; BC-2 | EXTERNAL (BC-2) | Medium | M |
| S11 | Move catalog, summary, and index fetches onto the existing `runLocationFetch` helper. They currently repeat the same cache/in-flight/loading logic that the family fetchers already share. | `src/stores/location-store.ts:45-75,138-227` | OBSERVED | Medium | M |
| S12 | Collapse `OverflowMenu` and `DesktopOverflowMenu` into one implementation with a variant prop. The keyboard, outside-click, and route-change logic is duplicated almost verbatim. | `src/components/OverflowMenu.tsx:26-135,140-248` | OBSERVED | Medium | M |
| S13 | Consolidate `useDocumentTitle`, `useMetaTags`, `useCanonicalUrl`, and `useJsonLd` into one page-metadata hook. Two hooks write `document.title`, so title ownership is ambiguous and route changes can briefly restore a stale value. | `src/utils/use-document-title.ts:9-21`; `src/utils/meta-tags.ts:43-82`; `src/utils/structured-data.ts:6-16` | OBSERVED | Medium | M |
| S14 | Add a cross-language fixture test that compares the TypeScript `buildChangeFeed` output with the Python `build_history_feed` output for the same province history. The two implementations can drift silently. | `src/utils/history-feed.ts:9-46`; `pipeline/history.py:182-230`; `src/stores/fuel-store.ts:301-306` | OBSERVED | Medium | S |
| S15 | Add a route-level error boundary with a reset key. The global boundary currently catches everything and offers a full reload, so one page crash takes down the whole shell. | `src/components/AppErrorBoundary.tsx:20-28`; `src/router.tsx:64-70` | OBSERVED | Medium | M |
| S16 | Centralize retry/backoff for transient failures. `fetchJson` has no retry, while the store retry counter is UI-driven and stops after three attempts. Honor `Retry-After` for 429/5xx. | `src/api/client.ts:147-153`; `src/utils/api-error.ts:31-50`; `src/stores/fuel-store.ts:321-342` | INFERRED | Medium | M |
| S17 | Replace the inline product slug expression with a shared product-slug helper or a generated mapping. The current expression only lowercases and replaces whitespace, while pipeline slugs may use other canonical rules. | `src/components/PriceHistoryChart.tsx:131`; `pipeline/config.py:28-42` | OBSERVED | Low | S |

### 3.3 Accessibility

| ID | Suggestion | Anchor | Basis | Impact | Effort |
| --- | --- | --- | --- | --- | --- |
| S18 | Replace per-point `tabIndex={0}` with one roving tab stop and arrow-key navigation. Every unique date in the selected series is currently a separate tab stop with `role="img"` and no action, which adds noise and non-standard semantics to the tab order. | `src/components/PriceHistoryChart.canvas.tsx:196-243` (especially `:228`) | OBSERVED | Medium | M |
| S19 | Give the chart a real long description and associate it programmatically. Use a `<figure>`/`<figcaption>` or `aria-describedby` pointing at the data table, and include values, units, and trend context. | `src/components/PriceHistoryChart.canvas.tsx:148-158`; `src/components/PriceHistoryChart.tsx:334-340`; `src/components/HistoryDataTable.tsx:27-49`; BC-3 | EXTERNAL (BC-3) | Medium | M |
| S20 | Add a non-color encoding for multi-series charts: dashed strokes, point markers, or direct labels. Series are currently distinguished only by `style={{ stroke: sd.color.from }}`. | `src/components/PriceHistoryChart.canvas.tsx:183-193` | OBSERVED | High | M |
| S21 | Localize chart and table formatting. The date formatter is fixed to `id-ID`, the y-axis uses `toLocaleString("id-ID")`, and the table uses a module-level `id-ID` formatter. | `src/components/PriceHistoryChart.canvas.tsx:9-13,155,177`; `src/components/HistoryDataTable.tsx:13-17` | OBSERVED | Medium | S |
| S22 | Replace `aria-label="Filter ketersediaan"` with a translation key. The English locale still announces an Indonesian group label. | `src/pages/NationalPage.tsx:517` | OBSERVED | Medium | S |
| S23 | Add `aria-controls` from the table toggle to the table container and announce the expanded table’s purpose. The toggle currently only exposes `aria-expanded`. | `src/components/HistoryDataTable.tsx:29-46` | OBSERVED | Low | S |
| S24 | Complete the menu keyboard contract: support Home/End, return focus when an outside click closes the menu, and keep focus inside the menu while it is open. | `src/components/OverflowMenu.tsx:44-54,56-84` | OBSERVED | Medium | S |
| S25 | Remove the redundant alert semantics. `role="alert"` already implies an assertive live region; adding `aria-live="assertive"` is unnecessary and can cause duplicate announcements in some screen readers. | `src/components/ErrorState.tsx:26-29` | OBSERVED | Low | S |
| S26 | Move focus to the main heading or `#main-content` after client-side route changes, and announce the new page title. `ScrollToTop` only scrolls; keyboard and screen-reader users can be left on a removed link. | `src/components/ScrollToTop.tsx:8-13`; `src/components/Layout.tsx:113-115` | OBSERVED | Medium | M |
| S27 | Measure and document contrast for the brand orange, muted stone text, chart series, and dark-mode pairs. The tokens exist, but no contrast check or axe test enforces the pairs. | `src/index.css:32-61`; `src/components/PriceHistoryChart.canvas.tsx:183-193` | ASSUMED | Medium | M |

### 3.4 Performance And Bundle

| ID | Suggestion | Anchor | Basis | Impact | Effort |
| --- | --- | --- | --- | --- | --- |
| S28 | Add a total gzipped asset budget in addition to per-file limits. Today every chunk can pass at 199 KB while the total payload grows without a gate. | `scripts/check-bundle-size.js:31-61` | OBSERVED | Medium | S |
| S29 | Preload the primary WOFF2 font in `index.html` and keep the existing `font-display: swap`. The font is self-hosted but not discovered until CSS is parsed. | `src/index.css:4-26`; `index.html:4-6` | OBSERVED | Medium | S |
| S30 | Add a small persistent cache for static JSON (sessionStorage or localStorage with a TTL and schema version), or adopt Zustand `persist`. Every full reload currently refetches the same snapshots. | `src/stores/fuel-store.ts:17-18`; `src/stores/location-store.ts:135-136`; BC-2 | INFERRED | Medium | M |
| S31 | Memoize the region average and avoid rebuilding the price array on every render. `RegionGroup` computes the same average from props on each render. | `src/components/RegionGroup.tsx:23-33` | OBSERVED | Low | S |
| S32 | Defer chart/table mounting until the history section approaches the viewport, or lazy-load the canvas chunk. The chart and its DOM are currently mounted with the page. | `src/components/PriceHistoryChart.tsx:277-340`; `src/pages/ProvinceDetailPage.tsx:101` | INFERRED | Low | M |
| S33 | Lazy-load the English dictionary or split translations per locale. Both locales ship in the main graph even when only one is used. | `src/i18n/translations.ts:5-862`; `src/i18n/context.tsx:34-38` | OBSERVED | Low | M |
| S34 | Bound or instrument the history-feed fallback. If `feed.json` is missing or invalid, the client fetches the index plus 40 province history files; there is no cap or visible warning. | `src/stores/fuel-store.ts:280-282`; `src/api/client.ts:241-253` | OBSERVED | Medium | M |

### 3.5 UX, Content And Internationalization

| ID | Suggestion | Anchor | Basis | Impact | Effort |
| --- | --- | --- | --- | --- | --- |
| S35 | Make the English dictionary compile-time complete. `TranslationKey` is derived from `id`, but `en` is not constrained to the same keys, and `resolveTranslation` silently falls back to Indonesian. Add `satisfies Record<TranslationKey, string>` or a parity test. | `src/i18n/translations.ts:3,5,862,870-878` | OBSERVED | Medium | S |
| S36 | Represent locale in the URL (for example `?lang=en`) and initialize from URL, then storage, then `navigator.language`. Today English exists only in client state and cannot be linked or indexed. | `src/stores/locale-store.ts`; `src/i18n/context.tsx:24-32`; `src/components/LocaleToggle.tsx:7-9` | OBSERVED | Medium | M |
| S37 | Localize number grouping while keeping the IDR currency. `formatRupiah` always uses `id-ID`, and location counts use a fixed `id-ID` formatter, so English users see Indonesian separators. | `src/utils/format.ts:10-28`; `src/utils/location.ts:28-32` | OBSERVED | Low | S |
| S38 | Localize fallback titles and base descriptions. `useDocumentTitle` and `useMetaTags` still fall back to Indonesian strings in the English locale. | `src/utils/use-document-title.ts:14-18`; `src/utils/meta-tags.ts:3-5` | OBSERVED | Medium | S |
| S39 | Update the document and manifest language on locale change. `index.html` is hardcoded to `lang="id"`, and the manifest declares `"lang": "id"`; the runtime updates only `documentElement.lang`. | `index.html:2`; `public/manifest.webmanifest:12`; `src/i18n/context.tsx:30-32` | OBSERVED | Low | S |
| S40 | Normalize the catalog’s unit labels. The catalog mixes Indonesian display labels with English units (`station`, `outlet`) and one family-specific `provinces`/`cities` shape. | `public/lokasi/catalog.json:19-52` | OBSERVED | Low | S |
| S41 | Add a “copy API URL” or “download JSON” affordance on the price and province pages. The project is a public API, but the UI offers no direct handoff to the JSON payloads. | `README.md:238-265`; `v1/index.json:14-22` | INFERRED | Medium | M |
| S42 | Format negative deltas as `−Rp 300` rather than `Rp -300`. The table currently passes a negative number through `formatRupiah`. | `src/components/HistoryDataTable.tsx:88-90` | OBSERVED | Low | S |

### 3.6 SEO And Metadata

| ID | Suggestion | Anchor | Basis | Impact | Effort |
| --- | --- | --- | --- | --- | --- |
| S43 | Write the standard `<meta name="description">` per route. `useMetaTags` updates only OG/Twitter tags, while the only `name="description"` stays the static Indonesian index description. | `src/utils/meta-tags.ts:59-64`; `index.html:10-13`; `src/pages/NationalPage.tsx:63-66` | OBSERVED | High | S |
| S44 | Pre-render per-route title, description, canonical, and JSON-LD into the route shells. Every shell is currently a byte-for-byte copy of `index.html`, so non-JS crawlers and social bots see one head for hundreds of URLs. | `vite.config.ts:127-196`; `scripts/validate-pages-artifact.mjs:25-29` | OBSERVED | High | Structural |
| S45 | Add `<lastmod>` to sitemap entries using `generated_at` or the relevant snapshot timestamp, and keep `changefreq` values honest. | `vite.config.ts:198-216`; `v1/index.json:7` | OBSERVED | Medium | S |
| S46 | Enrich the `Dataset` description to at least 50 characters and make it locale-aware. The current template can fall below Google’s minimum for short province names. | `src/utils/structured-data.ts:31-44`; BC-6 | EXTERNAL (BC-6) | Medium | S |
| S47 | Add `distribution` (`contentUrl`, `encodingFormat`), `license`, `temporalCoverage`, `spatialCoverage`, and `variableMeasured` to the dataset schema, and emit a national dataset node as well as province nodes. | `src/utils/structured-data.ts:31-44`; `src/pages/ProvinceDetailPage.tsx:101`; BC-6 | EXTERNAL (BC-6) | Medium | M |
| S48 | Derive `og:url` from the canonical route. Deep pages currently leave the static base URL because callers do not pass `url`. | `src/utils/meta-tags.ts:66`; `src/pages/ProvinceDetailPage.tsx:95-100` | OBSERVED | Medium | S |
| S49 | Add `hreflang`/alternate handling or explicitly document that English is client-only and not separately indexable. The sitemap has no alternate links and the locale is not in the URL. | `vite.config.ts:198-216`; `src/stores/locale-store.ts` | OBSERVED | Medium | M |

### 3.7 Security And Privacy

| ID | Suggestion | Anchor | Basis | Impact | Effort |
| --- | --- | --- | --- | --- | --- |
| S50 | Cap the relay’s upstream response size before `response.read()`. A misbehaving or hostile upstream could otherwise exhaust memory on the relay host. | `scripts/location-relay.py:107-112` | OBSERVED | Medium | S |
| S51 | Add per-token or per-IP rate limiting and a small request budget to the relay. The handler authenticates but has no throttling. | `scripts/location-relay.py:68-100` | OBSERVED | Medium | M |
| S52 | Send `Cache-Control: no-store` and conservative security headers from the relay. Responses are proxied upstream data and should not be cached by intermediaries. | `scripts/location-relay.py:79-85` | OBSERVED | Low | S |
| S53 | Add a deployment-level clickjacking control. `frame-ancestors` is ignored in a meta CSP, so the current policy cannot prevent framing on GitHub Pages. | `vite.config.ts:44-61`; `SECURITY.md:10-12` | OBSERVED | Medium | M |
| S54 | Pin `pip-audit` in CI instead of installing the latest release during every audit run. The audit tool itself is an unpinned supply-chain input. | `.github/workflows/ci.yml:105-108` | OBSERVED | Low | S |
| S55 | Add a short privacy and data-source page covering localStorage keys, clipboard use, Maps handoff, and the absence of analytics. The repository documents security but not client-side data handling. | `src/stores/bookmark-store.ts:3`; `src/stores/theme-store.ts:12`; `README.md:14-19` | OBSERVED | Low | S |

### 3.8 Testing And Quality Gates

| ID | Suggestion | Anchor | Basis | Impact | Effort |
| --- | --- | --- | --- | --- | --- |
| S56 | Raise coverage thresholds incrementally (for example statements/lines to 70 and branches/functions to 60), then ratchet as tests are added. The current gate is 60/48. | `vitest.config.ts:29-34` | OBSERVED | Medium | S |
| S57 | Add a Python coverage gate with `pytest-cov` and `--cov-fail-under`, and upload the report alongside the Vitest coverage artifact. | `.github/workflows/ci.yml:76-86`; `requirements.txt:1-5` | OBSERVED | Medium | S |
| S58 | Add ruff and mypy or pyright to the pipeline CI job. The Python side currently has tests but no lint or static-type gate. | `.github/workflows/ci.yml:58-86`; `pipeline/locations.py` | OBSERVED | Medium | M |
| S59 | Add axe-core assertions to the page smoke tests for the main routes and the location sheet. There is no automated accessibility gate today. | `src/__tests__/unit/pages-smoke.test.tsx`; `src/components/LocationSheet.tsx:151-157` | OBSERVED | Medium | M |
| S60 | Add a small Playwright suite for deep-link route shells, locale switching, the CSV export, the 404 route, and the location sheet focus trap. | `package.json:8-27`; `src/router.tsx:84-150` | OBSERVED | Medium | L |
| S61 | Add a test that every generated sitemap URL has a matching route shell and that every index entry has a payload. The build currently validates only a sample of required files. | `vite.config.ts:165-196`; `scripts/validate-pages-artifact.mjs:6-23` | OBSERVED | Medium | S |
| S62 | Add an i18n test that fails on missing English keys, unused keys, and hardcoded Indonesian text in English-rendered pages. | `src/i18n/translations.ts:3,862`; `src/__tests__/unit/locale-toggle.test.tsx` | OBSERVED | Medium | S |
| S63 | Add timezone tests for date-only history values, including a UTC-negative environment, so the off-by-one date bug cannot regress. | `src/components/HistoryDataTable.tsx:73`; `src/components/PriceHistoryChart.canvas.tsx:251` | OBSERVED | Low | S |

### 3.9 CI/CD, Pipeline And Operations

| ID | Suggestion | Anchor | Basis | Impact | Effort |
| --- | --- | --- | --- | --- | --- |
| S64 | Move the sync cron off minute 0 (for example `17 */6 * * *`) and document the acceptable delay. GitHub explicitly warns about load at the top of the hour. | `.github/workflows/sync.yml:5`; BC-4 | EXTERNAL (BC-4) | Medium | S |
| S65 | Add failure alerting. A failed sync, a dropped schedule, or a relay outage currently produces no notification beyond the Actions UI. Open an issue, call a webhook, or use a heartbeat service. | `.github/workflows/sync.yml:56-76`; `.github/workflows/deploy-pages.yml:9-12` | OBSERVED | High | M |
| S66 | Check out the exact successful sync commit in the `workflow_run` deployment (`github.event.workflow_run.head_sha`) instead of relying on the default-branch tip. | `.github/workflows/deploy-pages.yml:28-33` | INFERRED | Medium | S |
| S67 | Alert when `pertamina_updated_at` or `source_hash` has not changed for an unusually long period. The current health check compares province counts and prices, not upstream staleness. | `v1/index.json:11-12`; `pipeline/health_check.py:29-79` | INFERRED | Medium | M |
| S68 | Add a post-deploy smoke check for the live base URL, sitemap, CSP meta, and one JSON payload. Artifact validation happens before deployment only. | `.github/workflows/deploy-pages.yml:62-72`; `scripts/validate-pages-artifact.mjs` | OBSERVED | Medium | M |
| S69 | Split `pipeline/locations.py` into fetch, normalize, publish, and validate modules. At 1,025 lines it is the largest production module and mixes I/O, normalization, staging, and CLI concerns. | `pipeline/locations.py:1-1025` | OBSERVED | Medium | Structural |
| S70 | Split `pipeline/fetch_normalize.py` into payload extraction, price normalization, history side effects, and output writers. At 754 lines it is hard to test in isolation. | `pipeline/fetch_normalize.py:1-754` | OBSERVED | Medium | Structural |
| S71 | Add explicit `workflow_dispatch` inputs for dry-run and `--allow-province-drop` instead of relying on ad hoc local runs. Document who may use them. | `.github/workflows/sync.yml:14`; `README.md:357-358` | OBSERVED | Medium | S |
| S72 | Monitor generated-repository growth and define a history compaction or archival policy. The history feed and per-province files are append-only and committed forever. | `pipeline/history.py:1-21`; `v1/history/index.json:1-9` | INFERRED | Low | M |

### 3.10 Documentation And Maintainability

| ID | Suggestion | Anchor | Basis | Impact | Effort |
| --- | --- | --- | --- | --- | --- |
| S73 | Add architecture decision records for the static-API contract, the relay, the CSP-as-meta choice, the history storage model, and the location partitioning. The repository has no `docs/` tree. | `README.md:3-19`; `vite.config.ts:18-23`; `pipeline/history.py:1-21` | OBSERVED | Medium | M |
| S74 | Publish an OpenAPI or JSON Schema document and example responses for the `v1/` endpoints and the location catalog. The README describes endpoints in prose only. | `README.md:238-265`; `v1/index.json:2-13`; BC-1 | EXTERNAL (BC-1) | Medium | M |
| S75 | Use the semantic tokens defined in `@theme` (`brand-*`, `surface-*`, `dark-surface-*`) instead of raw `orange-*` and `stone-*` classes, or alias the raw palette to the tokens. The tokens currently have no consumers. | `src/index.css:30-61`; `src/components/Layout.tsx:67-75`; `src/components/PriceHistoryChart.tsx:199-217` | OBSERVED | Medium | L |
| S76 | Add a changelog or release note for API/data-schema changes, including new fields and canonical product-name changes. | `package.json:4`; `README.md:238-265` | OBSERVED | Low | S |
| S77 | Expand the relay runbook: token rotation, tunnel recovery, expected 403 behavior, how to verify the relay from an Indonesian network, and what to do when location refresh is skipped. | `README.md:115-125`; `SECURITY.md:10-12`; `scripts/location-relay.py:126-144` | OBSERVED | Medium | S |
| S78 | Add a data dictionary for `availability`, `source_status`, `pertamina_updated_at`, history point semantics, and location fields. The README explains some values but not the full contract. | `README.md:249-265`; `src/types/api.ts:18-25`; `src/types/location.ts:39-60` | OBSERVED | Low | S |
| S79 | Normalize module hygiene: replace broad `except Exception` in relay/pipeline boundaries with narrow catches where possible, and add return-type annotations to the remaining public functions. | `scripts/location-relay.py:119-123`; `pipeline/locations.py:169-179` | OBSERVED | Low | M |

---

## 4. Summary Statistics

### 4.1 Counts

| Dimension | Count |
| --- | --- |
| Total suggestions | 79 |
| Critical | 0 |
| High | 8 |
| Medium | 52 |
| Low | 19 |
| Structural (>4 hours) | 3 |

### 4.2 By Category

| Category | Suggestions |
| --- | --- |
| Correctness and data integrity | 9 |
| Frontend architecture and state | 8 |
| Accessibility | 10 |
| Performance and bundle | 7 |
| UX, content, and i18n | 8 |
| SEO and metadata | 7 |
| Security and privacy | 6 |
| Testing and quality gates | 8 |
| CI/CD, pipeline, and operations | 9 |
| Documentation and maintainability | 7 |

### 4.3 By Evidence Label

| Label | Count |
| --- | --- |
| OBSERVED | 65 |
| INFERRED | 7 |
| ASSUMED | 1 |
| EXTERNAL | 6 |

### 4.4 Highest-Priority Order

1. **S01** — CSV export is visibly wrong today.
2. **S03** — the accessible table omits two of up to three selected series.
3. **S04** — JSON-LD churn causes duplicate DOM work and unstable structured data.
4. **S06** — location freshness is invisible even when the directory is weeks old.
5. **S20** — multi-series charts rely on color alone.
6. **S43** — per-route descriptions never reach the standard meta tag.
7. **S44** — every deep route shares the same static head before hydration.
8. **S65** — a failed or dropped sync has no alert.
9. **S18** — every chart date is a separate tab stop with no action.
10. **S10** — whole-store subscriptions amplify every unrelated update.
11. **S35** — missing English keys fail silently.
12. **S64** — the cron is scheduled at the busiest minute.

### 4.5 Strengths Worth Preserving

- The data boundary is unusually disciplined for a static project: Pydantic models, Zod schemas, `safeParse`, and typed `ApiError` codes.
- The pipeline has real failure containment: location staging, sanity checks, generated-tree checks, health checks, and a sync guard that rejects writes outside generated paths.
- The location sheet is a strong accessibility pattern: `role="dialog"`, `aria-modal`, focus trap, `inert` app root, Escape handling, focus restoration, and 44 px targets.
- Route-level code splitting, retryable dynamic imports, a chunk boundary, a global error boundary, and a skip link are all present.
- The CSV formula-injection guard, async object-URL revocation, and `rel="noopener noreferrer"` on external links are already handled.

---

## 5. Recheck Notes

### 5.1 Verified Fixed Since The 2026-12-05 Audit

The current revision has addressed several prior findings and they are intentionally not re-reported:

- `npm run typecheck` now runs both project configs explicitly (`package.json:12`).
- CI now runs `test:coverage` and uploads the report (`.github/workflows/ci.yml:44-53`).
- CI now runs location validation, sanity checks, and the generated-tree check (`.github/workflows/ci.yml:79-86`).
- CSP now derives `connect-src` from the configured API base and includes `object-src 'none'` (`vite.config.ts:24-61`).
- EV records now use SPKLU/SPBKLU labels instead of “SPBU” (`src/utils/location.ts:196-245`).
- The province arrow-key handler now ignores interactive targets (`src/pages/ProvinceDetailPage.tsx:76-88`).
- CSV export now neutralizes formula-leading cells and revokes the object URL asynchronously (`src/utils/csv-export.ts:1-45`).
- The chunk boundary now reloads instead of resetting a cached rejected import (`src/components/ChunkErrorBoundary.tsx:14-20`).
- Reduced-motion rules now cover fade-in, the location sheet, and the shimmer (`src/index.css:285-297`).
- `/perubahan` now prefers the aggregate history feed (`src/stores/fuel-store.ts:259-270`).
- The fuel store now has an in-flight request map (`src/stores/fuel-store.ts:17-18`).

### 5.2 What Was Not Verified

- No test, build, typecheck, lint, coverage run, browser session, or accessibility scan was executed. Findings are static.
- Contrast ratios in S27 were not measured; the row is deliberately labeled ASSUMED.
- Actual search-engine indexing, crawl behavior, and social-card rendering were not tested.
- GitHub Pages response headers and CDN caching behavior were inferred from the deployment model, not observed live.
- The exact completeness of the English dictionary was not proven; S35 concerns the missing compile-time guarantee, not a demonstrated missing key.
- Relay throughput, rate-limit behavior, and memory ceilings were not load-tested.
- The untracked `data-baru/`, `design-lab/`, and `prototype/` directories were excluded, as was the gitignored `raw/` directory.

### 5.3 Research Ledger

- Queries used: 5.
- Sources opened: 6 successful (OpenFuel, Zustand, W3C WAI, GitHub Actions, MDN, Google Dataset); 1 attempt returned `403` (Harvard data-viz page) and was replaced.
- No repository was cloned; no external code was executed.
- All external rows cite a Benchmark Card and a local anchor.

### 5.4 Scope And Revision

- Revision audited: `b82dee35`.
- Tracked files: 745.
- Test files: 74 (62 Vitest, 12 pytest).
- Generated location JSON: 437 files.
- Generated `v1` JSON: 84 files.
- Prior audit preserved at `suggestion_audit_2026-12-05.md`.

---

## 6. Execution Handoff (2026-12-14)

This section does not rewrite the 7 December findings above. It records what came after them: a file-by-file pass over `src/` plus external research turned the 79 suggestions here and the 93-item 7 December architecture audit into a **175-row implementation backlog**, assigned once each across **10 agents**.

### 6.1 Why the dates differ

| Date | Artefact | Role |
| --- | --- | --- |
| 2026-12-05 | `suggestion_audit_2026-12-05.md` | Superseded audit snapshot |
| 2026-12-07 | `suggestion_audit.md` (this file) | 79 findings, revision `b82dee35` |
| 2026-12-07 | `suggestion_audit_full_2026-12-07.md` | 93-finding strategy and architecture audit |
| 2026-12-14 | `suggestion_audit_full_2026-12-14.md` | 175-row backlog, agent split, waves, done gates |

The 7 December date is the date these findings were read from the tree. The backlog below was produced on 14 December against the same tree plus the newer folder review, so it carries the current date instead of being back-dated into the audit body.

### 6.2 The 10-agent split

| Agent | Mission | Rows | Points |
| --- | --- | ---: | ---: |
| A1 | Platform, shell and PWA | 22 | 29 |
| A2 | Contracts, types and transport | 22 | 30 |
| A3 | Design system and feedback | 23 | 32 |
| A4 | Price surfaces | 16 | 30 |
| A5 | Locations and local search | 16 | 26 |
| A6 | Personalization and planning | 14 | 26 |
| A7 | History and charts | 11 | 18 |
| A8 | Language, content and SEO | 19 | 31 |
| A9 | Quality gates | 16 | 28 |
| A10 | State and utility hardening | 16 | 23 |
| **Total** | | **175** | **273** |

Point weight: S = 1, M = 2, L = 3. Spread is 11-23 rows and 18-32 points per agent (mean 27.3), so no single stream is the bottleneck by size.

### 6.3 Execution waves

| Wave | Agents | Focus | Entry gate |
| --- | --- | --- | --- |
| 0 | A1, A2, A3, A10 | Contracts, primitives, no-flash boot, URL-state hook | None |
| 1 | A1, A2, A3, A4, A7, A10 | Feedback primitives, matrix and national truth, chart rewrite | Wave 0 merged |
| 2 | A4, A5, A7, A10 | Price and location lists, change log | Primitives merged |
| 3 | A5, A6, A8 | Search, watchlist, shortlist, saved views, i18n split | URL state merged |
| 4 | A4, A8 | Rankings, product pages, status, API, data, accessibility | Content slots free |
| 5 | A1, A9 | Service worker, E2E, visual and contract gates | Routes frozen |

Wave 1 names six agents against a five-agent concurrency cap; stagger A1's service-worker rows behind A3's primitives or move them to wave 2.

### 6.4 Verification of the split

| Check | Result |
| --- | ---: |
| Rows declared | 175 |
| Rows assigned | 175 |
| Duplicate IDs | 0 |
| Unassigned IDs | 0 |
| MUST / SHOULD / NICE | 52 / 86 / 37 |
| L / M / S rows | 13 / 72 / 90 |

### 6.5 Where the detail lives

- Full row text, owner paths, done gates: `suggestion_audit_full_2026-12-14.md` Sections 4-13.
- Shared-file ownership (one owner per file per wave): Section 15 of that file.
- Collapse to 5 agents: Section 16 of that file.
- Definition of done for every row: Section 17 of that file.

Constraints unchanged from the audit: no backend, no accounts, no coordinates, geocoding, map embeds or distance calculation, no push or email, and local CRUD only for bookmarks, watchlist, station shortlist and saved views.

---

## 7. Execution Handoff — Agent A7 (History & Charts), 2026-12-14

All 11 A7 rows implemented and verified in the working tree (uncommitted, shared with the other agents' streams).

| Row | Done gate | Evidence |
| --- | --- | --- |
| CMPX-33 | Stats/table/ARIA describe every selected series; cap announced; summary line; not-enough-data; dash+marker per series; end labels | `computePerSeriesStats` per series; `history.maxSelected` live status naming replaced product; per-series `history.summary` lines ("PERTAMAX · 1 Tahun · +Rp 200 (+1,6%) vs awal"); figure/figcaption long description (`aria-describedby`) + multi-series table; greyscale styles exported/tested; fix for S01/S02 single-file CSV with product column |
| CMPX-34 | Crisp rendering, ResizeObserver redraw, ≥11px labels, ≥3:1 label/grid contrast, focus ring | Chart is SVG (inherently DPR-crisp — no raster to blur); measured-width explicit sizing + RO redraw test; labels 11px (13px <480px container); stone-500/600 label+grid tokens; orange focus ring circles on active point; roving tab stop with ←/→/Home/End (S18) |
| CMPX-32 | `aria-sort` on sorted column only; caption names series; row↔chart sync; sticky header | Sortable date/price headers; sr-only caption with all series + province; hover/click row → chart active date and vice versa; `max-h` scroll container with sticky `thead` |
| CMPX-35 | Date groups with sticky headers+counts; delta text+icon+colour, abs+percent; province/product links | `PriceChangeTimeline` groups by date (sticky `top-[68px]` headers with counts); `TimelineEntry` product→`/perubahan?product=…`, province→detail; `formatDeltaRupiah` signed text |
| UT-04 | Invalid guard, future clamp, Asia/Jakarta, locale passthrough | `formatSyncTime` unknown-date fallback + clamp; `parseDateOnly`/`formatDateOnly` UTC calendar dates (S05); `jakartaDateString`/`addDaysToDateString`; tested incl. midnight-boundary |
| UT-05 | Intl currency per locale, compact, shared delta formatter, zero semantics | `formatRupiah(price, locale)` (id→`Rp 12.600`, en→`IDR 12,600`), `formatRupiahCompact`, `formatDeltaRupiah`/`formatPercent`; zero unsigned; neg. `-Rp 300` never `Rp -300` (S42) |
| UT-06 | Same-day dedupe, percent rounding, sorted guarantee | `dedupePointsByDate` (last wins, ascending); 2-dp rounding matching Python; total order (date, slug, product) desc mirroring `pipeline/history.py` exactly — cross-language fixture (S14) verified byte-identical events from the Python builder |
| UT-07 | Inclusive boundaries, preset type exported | Day-granular inclusive cutoff regardless of time-of-day; `HistoryRangeKey` + `HISTORY_RANGE_DAYS` exported |
| UT-08 | Per-series stats object, range min/max, change count | `computePerSeriesStats`; `minPrice`/`maxPrice`/`changeCount`/dates added to `HistoryStats` |
| UT-21 | Debounce + dedupe identical announcements; politeness param | `useDataChangeAnnouncer(…, {politeness, debounceMs})`, default 150 ms debounce, identical-message suppression, timer cleanup |
| PG-06 | URL filters, filtered totals, grouped timeline, digest export, pill counts, empty states | `useUrlState` (`?product=&range=&q=` via A10 substrate); header badges + showing-count label the filtered set; CSV/Markdown digest (`ringkasan-perubahan-<Jakarta date>.*`) from pure `history-digest` builders; per-product pill counts; distinct empty-feed vs empty-filter states; visibility refresh now forces stale fetch (S07) |

Also covers original-audit S01, S02, S03, S05, S08, S17 (`productSlug` in `slug.ts`, re-exported by A2 in `products.ts`), S18, S19, S20, S21, S23, S42.

```text
Row:                 CMPX-32/33/34/35, UT-04/05/06/07/08/21, PG-06 (11 rows, 18 pts)
Agent:               A7
Files changed:       PriceHistoryChart.tsx, PriceHistoryChart.canvas.tsx, HistoryDataTable.tsx,
                     PriceChangeTimeline.tsx, TimelineEntry.tsx, PriceChangePage.tsx,
                     utils/{date,format,history-feed,history-range,history-stats,slug,
                     use-data-change-announcer}.ts, new utils/history-digest.ts,
                     i18n/{id,en}/history.ts (keys for A8-owned dictionaries, both locales)
Shared file touched: src/i18n/{id,en}/history.ts (A8-owned; key additions only, both locales,
                     parity test green). src/hooks/use-url-state.ts consumed read-only (A10).
                     One-line repair of a duplicated tail in src/i18n/en/prices.ts (A8 mid-edit
                     syntax error) to unblock typecheck.
Tests added:         New: history-data-table, price-history-chart-canvas, price-change-timeline,
                     price-change-page, history-digest. Extended: price-history-chart (cap,
                     multi-series, CSV, not-enough), date-formatter, currency-formatter,
                     history-feed/range/stats, slug, use-data-change-announcer. Axe assertions
                     on chart canvas + data table (no serious/critical).
Verification:        A7-scoped suite 185/185 (incl. pages-smoke, translations parity, date/format/
                     slug property tests). Full suite 867/869 — remaining failures are other
                     streams (filter.prop A5/A9, contract README/OpenAPI A2/A9 at time of run).
                     eslint + prettier clean on all A7 files; `vite build` succeeds (535 shells).
                     Visual check via dev server: /perubahan grouped+sticky, URL filters, digest
                     buttons; /provinsi/aceh 3-series chart (dash/marker/end-labels, no clipping).
Deferred slice:      None within A7. Repo-wide gates (typecheck/format/lint/full suite) were
                     still red in other agents' in-flight files at handoff time (e.g.
                     quality.prop, scripts/changes-feed, 28 unformatted files) — owners A9/A6/A5
                     respectively; A7 files are clean under all four gates.
Blocks:              A4 chart-adjacent surfaces (PriceCard "View history" already links in);
                     A9 visual-regression baselines can now capture chart + perubahan states.
```

---

*End of audit.*
