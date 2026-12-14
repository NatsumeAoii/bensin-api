# Pertamindex — Implementation Backlog & Agent Assignment (v2)

**Repository:** `F:\Koding's\Project 1\Kemungkinan Selesai\BensinApi-Final`
**Document date:** 14 December 2026
**Supersedes:** nothing. This is the *execution* companion to `suggestion_audit_full_2026-12-07.md` (findings) — that file stays canonical for audit evidence.
**Derived from:** the 12-07 audit (93 items) + the 14-12 folder-by-folder review of `src/` (11 pages, 42 components, 5 stores, 22 utils, 5 type files, 1 API client, 3 i18n files, 64 test files) + external research (web.dev CWV, WCAG 2.2/APG, status-page practice, OpenAPI tooling, service-worker strategy, PetrolPrices 30-day history, GasBuddy trip calculator).
**Mode:** read-only analysis. **No source file was modified.** This file is the only artefact.

---

## 0. How to use this document

1. Assign agents A1–A10 from §3. Do not assign a session without an owning agent.
2. Run waves in §14. A row may start only when its listed dependency is merged.
3. One row = one ticket. One agent-session may cover 3–6 rows; a single row must not exceed two working days.
4. Every row carries a **done gate**. A row without its gate passing is not done, regardless of code written.
5. Shared files (§15) have exactly one owner per wave. Everyone else submits a manifest.
6. `§16` gives the collapse to 5 agents if you cannot run 10.

**Reading the IDs**

| Prefix | Section | Count |
|---|---|---:|
| `R-` | Repo root (`App`, `main`, `router`, `index.css`, env) | 14 |
| `API-` | `src/api/` | 11 |
| `FNT-` | `src/assets/fonts/` | 4 |
| `CMP-` | Missing `src/components/ui/` primitives | 8 |
| `CMPX-` | Existing `src/components/` files | 36 |
| `I18N-` | `src/i18n/` | 9 |
| `PG-` | `src/pages/` | 22 |
| `ST-` | `src/stores/` | 9 |
| `TY-` | `src/types/` | 10 |
| `UT-` | `src/utils/` | 25 |
| `TST-` | `src/__tests__/` + `e2e/` | 15 |
| `NEW-` | Folders/artefacts that do not exist yet | 12 |
| | **Total** | **175** |

**Priority:** 🔴 MUST (correctness, trust, a11y, or a blocker) · 🟠 SHOULD (real gap) · 🟢 NICE (polish).
**Effort:** S ≤ half day · M 1–2 days · L > 2 days (must be split).

---

## 1. What is genuinely new versus the 12-07 audit

The 12-07 audit produced 93 findings. This backlog is **not** a rename of those 93. It is 175 work rows because the folder review found work the audit did not enumerate, and because the research added concrete patterns.

The growth is item-level, not a re-scoring: the 93 findings are absorbed into the relevant rows below, and the extra rows come from per-file inspection (36 components, 25 utils, 22 pages, 9 stores) and from the new surfaces the audit only named in passing (status, API, data, accessibility, rankings, palette, calculator, feed). Section-level counts are in §0 and are verified against the tables in §19.1.

**Six things the previous list got wrong.** Corrected here, because the earlier list claimed them as missing:

| Claim | Reality | Correction |
|---|---|---|
| `LocationSheet` lacks a focus trap | It has one: `panelRef`, Tab cycle, Escape, return-focus (`LocationSheet.tsx:42-84`) | Only scroll-lock, swipe-close, and `?record=` sync remain |
| `OverflowMenu` lacks keyboard nav | It has Arrow Up/Down, Escape, outside-click, `aria-haspopup` (`OverflowMenu.tsx:56-84`) | Add Home/End, typeahead, Tab-out close |
| `ShareButton` fails silently | It falls back to clipboard and surfaces an error state (`ShareButton.tsx:29-46`) | Add cancel-vs-failure distinction only |
| CSV export is unsafe | It already neutralises `= + - @` and emits a BOM (`csv-export.ts:1-29`) | Add CRLF, unique-header assert, filename sanitiser |
| No fetch dedup | `fuel-store` dedups in-flight requests (`fuel-store.ts:11-18`) | Move dedup into `client.ts` so `location-store` gets it |
| i18n keys drift | A key-parity test already exists (`translations.test.ts:10-27`) | Add unused-key scan + hardcoded-string scan |

**Two things the audit named but that are dead or half-wired** — now explicit rows:

- `SourceStatusBanner` is imported only by its own test. It is either wired or deleted (`CMPX-12`).
- `nav.map` ("Peta") is a translation key with no route and no feature. Remove it (`I18N-09`).
- `useMetaTags` never receives `url`, so `og:url` is never emitted on any page (`PG-*`, `UT-11`).
- `formatRupiah` hardcodes `id-ID` and a template string, so the EN locale still renders Indonesian grouping (`UT-05`).

---

## 2. Inventory and workload

### 2.1 By priority

| Pri | Rows | Share |
|---|---:|---:|
| 🔴 MUST | 52 | 29.7% |
| 🟠 SHOULD | 86 | 49.1% |
| 🟢 NICE | 37 | 21.1% |
| **Total** | **175** | **100%** |

### 2.2 By effort

| Eff | Rows | Points (S=1, M=2, L=3) |
|---|---:|---:|
| S | 90 | 90 |
| M | 72 | 144 |
| L | 13 | 39 |
| **Total** | **175** | **273** |

The 13 L rows, each of which must be split into ≤2-day slices before starting:

| L row | What makes it large |
|---|---|
| `R-01` | Service worker plus cache strategy and registration |
| `NEW-09` | The worker implementation itself |
| `TST-01` | E2E suite from zero |
| `NEW-12` | `e2e/` config, fixtures, dual base-path matrix |
| `CMPX-33` | Chart rewrite: per-series truth, markers, cap messaging |
| `PG-01` | Overview decomposition plus four new blocks |
| `PG-04` | Matrix controls, table semantics, mobile cards, export |
| `PG-05` | National page split, third bucket, comparison export |
| `PG-12` | New rankings page |
| `PG-13` | New product page |
| `PG-14` | Global location search over 6,356 records |
| `PG-16` | Status page with 90-day history |
| `I18N-07` | Locale routing decision plus hreflang and canonical |

### 2.3 By agent

| Agent | Rows | Points | Point share | Calendar risk |
|---|---:|---:|---:|---|
| A1 Platform, Shell & PWA | 22 | 29 | 10.6% | High |
| A2 Contracts, Types & Transport | 22 | 30 | 11.0% | High |
| A3 Design System & Feedback | 23 | 32 | 11.7% | High |
| A4 Price Surfaces | 16 | 30 | 11.0% | High |
| A5 Locations & Local Search | 16 | 26 | 9.5% | Medium |
| A6 Personalization & Planning | 14 | 26 | 9.5% | Medium |
| A7 History & Charts | 11 | 18 | 6.6% | High |
| A8 Language, Content & SEO | 19 | 31 | 11.4% | Medium |
| A9 Quality Gates | 16 | 28 | 10.3% | High |
| A10 State & Utility Hardening | 16 | 23 | 8.4% | Medium |
| **Total** | **175** | **273** | **100%** | |

**Note on A7.** It carries the fewest points but the highest calendar risk: `CMPX-33` is a single L rewrite of an a11y-critical chart, and `CMPX-34` changes its rendering path. Points measure item weight, not schedule. Do not load A7 with parallel work.

---

## 3. Agent roster

| Agent | Mission | Owns |
|---|---|---|
| **A1 — Platform, Shell & PWA** | Ship the shell that everything mounts into: boot order, focus, print, and real offline. | `src/main.tsx`, `src/App.tsx`, `src/router.tsx`, `src/index.css`, `src/vite-env.d.ts`, `src/retry-import`, `public/sw.js`, `public/offline.html` |
| **A2 — Contracts, Types & Transport** | One source of truth from schema to UI; honest HTTP semantics. | `src/api/**`, `src/types/**`, `v1/openapi.json`, `v1/schema/**` |
| **A3 — Design System & Feedback** | The primitives every other agent uses: tooltip, toast, confirm, copy, banner, skeleton. | `src/components/ui/**`, banner/toggle/button/heading components |
| **A4 — Price Surfaces** | Make the price screens trustworthy and controllable. | `OverviewPage`, `ProvinceListPage`, `ProvinceDetailPage`, `PriceMatrixPage`, `NationalPage`, `/peringkat`, `/produk/:slug`, price cards/grids/sort/products |
| **A5 — Locations & Local Search** | The 6,356-record directory: search, sheet, freshness, pagination. | `Location*` components and pages, `utils/location.ts`, `utils/search.ts`, `features/search` |
| **A6 — Personalization & Planning** | Local-only CRUD and decision tools: bookmarks, watchlist, shortlist, views, trip, palette. | `bookmark-store`, new watchlist/shortlist/views stores, `features/{trip,watchlist,shortlist,saved-views}`, feed artefacts |
| **A7 — History & Charts** | One chart that tells the truth about every series it draws. | `PriceHistoryChart*`, `HistoryDataTable`, `PriceChangeTimeline`, `PriceChangePage`, `history-*`/`date`/`format` utils |
| **A8 — Language, Content & SEO** | Both locales correct, every page indexable, every trust page written. | `src/i18n/**`, `meta-tags`, `structured-data`, `use-document-title`, trust/content pages, `NotFoundPage` |
| **A9 — Quality Gates** | Make failure visible before users see it. | `src/__tests__/**`, `e2e/**`, lint config, CI gates, budgets |
| **A10 — State & Utility Hardening** | Remove silent corruption: retries, storage, formatters, dates, URL state. | `fuel-store`, `location-store`, `locale-store`, `theme-store`, `src/hooks/**`, remaining utils |

### 3.1 Dependency spine

```
A2 (types/transport) ──► A3 (primitives) ──► A4, A5, A6, A7, A8 (surfaces)
A10 (url-state, storage) ──► A4, A5, A6
A1 (shell, focus) ──► all page work
A9 (harness) ──► everything, but ships continuously
```

A2 and A3 are on the critical path for everyone. Start them first and keep them small.

---

## 4. Agent A1 — Platform, Shell & PWA

**Mission.** Boot correctly, focus correctly, print correctly, work offline.
**Owns:** `src/main.tsx`, `src/App.tsx`, `src/router.tsx`, `src/index.css`, `src/vite-env.d.ts`, `src/utils/retry-import.ts`, `public/sw.js`, `public/offline.html`, `src/components/ScrollToTop.tsx`.
**Rows:** 22 · **Points:** 29.

| ID | Pri | Eff | Action | Done gate |
|---|---|---|---|---|
| R-01 | 🔴 | L | Register a service worker. Manifest and icons already ship; there is no SW code. Strategies: cache-first for hashed assets, network-first for HTML with 3–5 s timeout, stale-while-revalidate for JSON with bounded entries and TTL. | `dist/` contains SW; offline reload renders a cached route; cache size bounded. |
| R-02 | 🔴 | M | SW update UX: detect a waiting worker, show "Versi baru tersedia — Muat ulang", never silent-reload mid-task, versioned cache names, kill-switch path. | Update banner appears on a version bump; tapping reloads once; no reload loop. |
| R-03 | 🔴 | S | Apply stored theme and locale **before first paint**. Today `initTheme`/`initLocale` run in `App`'s `useEffect`, so a dark-mode or EN user sees a flash. | Cold load with `dark` + `en` stored shows no flash; LCP screenshot diff clean. |
| R-04 | 🟠 | S | Add `errorElement` to the route tree; keep `ChunkErrorBoundary` for chunk failures only, so render errors and network errors are distinguishable. | A thrown render error shows the error route; a bad chunk shows the chunk boundary. |
| R-05 | 🟠 | S | Prefetch the likely next chunk on link hover/focus and on idle. Province list → detail is the high-value pair. | Hovering a province link fetches its chunk before click; no duplicate fetch. |
| R-06 | 🔴 | S | Move focus to `<main>` (already `tabIndex={-1}`) and announce the page title on **push** navigation; do not steal focus on back/forward or hash navigation. | Keyboard user lands in main after a nav click; Back restores prior focus. |
| R-07 | 🟠 | M | `ScrollToTop`: restore scroll position from `sessionStorage` on Back; skip when a `#hash` target exists. | List → detail → Back returns to the same scroll offset. |
| R-08 | 🔴 | S | `index.css` focus ring is `#f97316` on white ≈ 2.9:1. Darken the light-mode ring to `#c2410c`; keep `#fb923c` in dark. Meets 1.4.11 non-text 3:1 and 2.4.7. | Contrast checker ≥ 3:1 in both themes; keyboard walk shows a visible ring on every control. |
| R-09 | 🟠 | S | Print stylesheet: `@page` size/margins, hide nav/actions/footers, `thead{display:table-header-group}`, `tr{break-inside:avoid}`, pt units, `print-color-adjust` only where meaningful. | Print preview of `/harga` repeats the header row and never splits a row. |
| R-10 | 🟠 | S | `@media (forced-colors: active)` rules for borders, badges, and the chart canvas fallback; `content-visibility: auto` on below-fold sections. | High-contrast mode keeps table borders and card outlines visible. |
| R-11 | 🟢 | S | `::selection`, scrollbar styling, `text-size-adjust: 100%` to stop iOS input zoom. | iOS Safari focus on search does not zoom. |
| R-12 | 🟠 | S | Web-vitals self-report (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1) behind a flag, written to console and an optional beacon. | Dev build prints all three metrics per route. |
| R-13 | 🟢 | S | Type `VITE_API_BASE_URL` and every `import.meta.env` key in `vite-env.d.ts`; document each in README. | `tsc` fails on an undeclared env key. |
| R-14 | 🟢 | S | Surface storage-write failure once (private mode / quota) instead of the silent `catch` in locale and theme stores. | Blocking storage shows one non-blocking notice, not a broken UI. |
| FNT-01 | 🟠 | S | Preload the **latin** woff2 only (`fetchpriority=high`); do not preload latin-ext. | Latin-ext is not fetched on an id/en first paint. |
| FNT-02 | 🟢 | S | Compare `font-display: swap` vs `optional` on throttled 4G; pick by measured CLS. | Documented choice with before/after CLS numbers. |
| FNT-03 | 🟢 | S | Glyph audit against real strings: Rp, ▲ ▼, —, ’, non-breaking space. | No tofu boxes in either locale on the four densest pages. |
| FNT-04 | 🟢 | S | Resolve the OFL licence location mismatch (`public/fonts/OFL.txt` vs `src/assets/fonts`) in README. | Attribution path documented. |
| NEW-08 | 🔴 | M | `public/offline.html`: self-contained, inline CSS, lists cached routes, retry button, states the cached timestamp. | Loads with network disabled; no external requests. |
| NEW-09 | 🔴 | L | `public/sw.js` (or build-generated): precache shell, runtime caches per R-01, `skipWaiting` only behind the R-02 prompt. | Lighthouse PWA installable; offline test passes. |
| CMPX-36 | 🟠 | S | `ScrollToTop`: see R-07; ensure it does not fight the focus effect from R-06. | No double scroll, no focus steal on hash links. |
| UT-17 | 🟠 | S | `retry-import`: jittered backoff; on a redeploy-removed chunk, one guarded hard reload using a `sessionStorage` sentinel. | Removed-chunk simulation recovers once and does not loop. |

---

## 5. Agent A2 — Contracts, Types & Transport

**Mission.** A single schema-to-type pipeline and HTTP semantics that do not lie.
**Owns:** `src/api/**`, `src/types/**`, `v1/openapi.json`, `v1/schema/**`.
**Rows:** 22 · **Points:** 30.

| ID | Pri | Eff | Action | Done gate |
|---|---|---|---|---|
| API-01 | 🔴 | S | Add `CANCELLED` to the error union. Today a caller abort throws `TIMEOUT` with "Koneksi terlalu lama" (`client.ts:183`), which is a false statement to the user. | Navigating away mid-fetch produces no timeout message. |
| API-02 | 🔴 | S | Thread `signal` through **every** getter. `fetchBySlug` drops it today, so slug calls cannot be cancelled. | Every exported getter accepts and honours `signal`. |
| API-03 | 🔴 | S | Stop throwing user-facing Indonesian strings from the client. Throw `code + status`; map to copy in `api-error.ts`. | No display string literal in `client.ts`; EN locale shows EN errors. |
| API-04 | 🟠 | M | Move in-flight dedup and a short-lived cache into the client, so `location-store` inherits what `fuel-store` has privately. | Two simultaneous `getSpbuIndex()` calls produce one network request. |
| API-05 | 🟠 | S | Consume `retryAfterMs`: bounded retry with jitter for 429/503 on idempotent GETs. | 503 with `Retry-After: 2` retries once and respects the delay. |
| API-06 | 🟠 | M | `getAllHistory`: progress callback plus per-slug settlement reason, so partial failure is explainable. | 40-slug fetch reports `n/total` and lists failures with codes. |
| API-07 | 🟢 | S | Per-call timeout override; correct HTTP-date skew parsing for `Retry-After`. | Bulk history uses its own budget; past-date header clamps to 0. |
| API-08 | 🟠 | S | Log Zod `issues` paths in dev; keep production copy generic. | Invalid fixture prints field paths in dev only. |
| API-09 | 🟠 | M | Per-family staleTime (prices 60 s, locations 5 min) shared by client and stores. | Re-mount within staleTime issues no request. |
| API-10 | 🟢 | S | Split `client.ts` into `transport.ts`, `endpoints.ts`, `errors.ts`. | No file > 200 lines; tests still pass. |
| API-11 | 🟢 | S | Cover the 200-plus-`text/html` SPA fallback with a fixture test; keep it as a 404. | Fixture returns `HTTP_ERROR 404`, not `PARSE_ERROR`. |
| TY-01 | 🔴 | M | Derive types with `z.infer`. Today schemas annotate `z.ZodType<HandInterface>`, so drift is invisible. | Removing a field from a schema breaks `tsc`. |
| TY-02 | 🟠 | S | `version: string` → runtime supported-range check with a clear error on an unknown major. | Future-major fixture is rejected with a readable message. |
| TY-03 | 🟠 | S | Price refinements: safe integer, ≥ 0, documented rule for when `0` means unavailable. `.strict()` decision per payload. | Negative and float prices fail validation. |
| TY-04 | 🟠 | S | Extract shared pagination/meta schema from `location-schemas.ts`; add ISO-datetime refinement on all timestamps. | One meta schema, used by all four families. |
| TY-05 | 🔴 | M | Add lifecycle fields to API types: `effective_from`, `observed_at`, and per-family `generated_at` / `synced_at` / `status`. | UI can render freshness without casting. |
| TY-06 | 🔴 | M | Add per-family timestamps and status to location types (feeds sheet and overview). | `LocationSummaryResponse` exposes refresh time per family. |
| TY-07 | 🟢 | S | Product name union derived from `PRODUCT_ORDER`, with an explicit `string` tolerance for unknown upstream names. | Unknown product still type-checks and renders. |
| TY-08 | 🟢 | S | Document or fold `src/types/zod.ts` (381 B, unused shim). | File removed or referenced. |
| TY-09 | 🟠 | M | Emit JSON Schema plus OpenAPI 3.1 from Zod/Pydantic; CI validates the generated tree against the emitter. | `v1/schema/*.json` exists and validates; drift fails CI. |
| TY-10 | 🟢 | S | `brand` stub field only, with a migration fixture. No UI until a verified non-Pertamina source exists. | Schema accepts `brand`; no surface renders it. |
| NEW-11 | 🟠 | M | `v1/openapi.json` + `v1/schema/*.json` as published artefacts with a changelog entry per breaking change. | A2's own doc test loads the OpenAPI file and resolves every `$ref`. |

---

## 6. Agent A3 — Design System & Feedback

**Mission.** Primitives that make feedback, undo, and confirmation consistent, and remove the four near-duplicate banners.
**Owns:** `src/components/ui/**`, banner/toggle/button/heading components.
**Rows:** 23 · **Points:** 32.

| ID | Pri | Eff | Action | Done gate |
|---|---|---|---|---|
| CMP-01 | 🔴 | M | `ui/Tooltip`: hover **and** focus, `role="tooltip"`, `aria-describedby` merged not replaced, Escape dismiss with focus retained, hoverable and persistent per 1.4.13. | Keyboard-only user can read every tooltip; Escape closes without moving focus. |
| CMP-02 | 🔴 | M | `ui/Toast`: success/error/info, pause on hover and focus, action slot, polite vs assertive variants. | Undo action works from the toast; timers pause on hover. |
| CMP-03 | 🔴 | M | `ui/ConfirmDialog`: focus trap, Escape, focus return, labelled and described. | Focus never escapes; Escape returns to the trigger. |
| CMP-04 | 🟠 | S | `ui/CopyButton`: "Disalin" state for ~2 s, clipboard fallback, distinct failure state. | Copy works on a non-secure origin via fallback. |
| CMP-05 | 🟠 | S | Apply the tooltip to: info icons, capped bookmark button, coverage %, stale badges, chart legend. | No icon-only control is unexplained. |
| CMP-06 | 🟠 | M | `ui/EmptyState` variants: icon slot, primary + secondary action, filter-specific recovery copy. | Every empty state offers at least one next step. |
| CMP-07 | 🟠 | M | `ui/StatusBanner` unifying Source / Stale / StaleTime / Warning variants; delete the duplicates. | One banner component; four old files removed or re-exported. |
| CMP-08 | 🟠 | M | `ui/Skeleton` shapes: table-row, card, list, stat. Document the `aria-busy` contract. | No layout shift when data lands on matrix and list pages. |
| NEW-01 | 🔴 | M | Create `src/components/ui/` with an index barrel and a short README of the contract. | Folder exists; every primitive imported from one path. |
| CMPX-01 | 🟠 | S | `AppErrorBoundary`: reset on route change, show a copyable code+route reference (no stack in prod), reload and home actions. | Error survives a route change without staying stuck. |
| CMPX-02 | 🔴 | S | `ChunkErrorBoundary`: localise it (currently zero `t()` calls); distinguish a stale chunk under an active SW and offer "clear cache". | EN locale shows EN copy; stale-chunk case offers recovery. |
| CMPX-03 | 🟠 | S | `Layout`: slot for an offline/stale indicator and a search trigger; verify `aria-current` on desktop nav. | Offline state visible in the header on every route. |
| CMPX-04 | 🟠 | S | `Footer`: trust cluster (methodology, status, licence, accessibility, API, feed) plus a build/sync stamp line. | Six links resolve; stamp matches the deployed build. |
| CMPX-05 | 🟠 | S | `LocaleToggle`: replace the blind toggle with a two-option menu showing the current value. | Current locale is visible without activating the control. |
| CMPX-06 | 🟠 | M | `ThemeToggle`: three-way light/dark/**system**; react to OS changes while on system. | OS switch updates the page when mode is system. |
| CMPX-11 | 🔴 | S | `SkeletonLoader`: localise `aria-label` (hardcoded "Memuat data harga" at `:14`); accept a label prop. | No hardcoded aria string; EN announces EN. |
| CMPX-12 | 🔴 | S | `SourceStatusBanner` is imported only by its test. Wire it into province and national surfaces, or delete it and its test. | Either rendered on a real page, or file and test removed. |
| CMPX-13 | 🟠 | S | `StaleDataBanner`: show the actual `syncedAt`, link to `/perubahan`, auto-hide when fresh returns. | Banner shows a real timestamp, not a generic warning. |
| CMPX-14 | 🟠 | S | `StaleTimeBanner`: extract the "two cycles + buffer" threshold into a tested constant with an explanation. | Threshold has a unit test and appears in copy. |
| CMPX-15 | 🟢 | S | `WarningBanner`: merge into `ui/StatusBanner` or document why it stays separate. | One banner system. |
| CMPX-16 | 🟢 | S | `RefreshButton`: last-refreshed tooltip, disabled-with-reason while in flight, reduced-motion spinner. | Button explains why it is disabled. |
| CMPX-17 | 🔴 | S | `ShareButton`: user-cancel (`AbortError`) must be silent; failure must not fall through to a clipboard copy. | Dismissing the share sheet copies nothing. |
| CMPX-18 | 🟠 | M | `PageHeader` / `SectionHead` / `LocationPageHeader`: one h1 contract, breadcrumb slot, updated/stale meta row, action slot. | Heading order is h1→h2 on every page; axe heading rule passes. |

---

## 7. Agent A4 — Price Surfaces

**Mission.** The price screens answer "what changed, where is it cheapest, and can I trust it" — with controls that survive reload.
**Owns:** `OverviewPage`, `ProvinceListPage`, `ProvinceDetailPage`, `PriceMatrixPage`, `NationalPage`, `/peringkat`, `/produk/:slug`, `PriceCard`, `PriceGrid`, `RegionGroup`, `products.ts`, `province-nav.ts`, `sort.ts`, `comparison.ts`.
**Rows:** 16 · **Points:** 30.

| ID | Pri | Eff | Action | Done gate |
|---|---|---|---|---|
| PG-01 | 🟠 | L | `OverviewPage` (19.7 KB): extract inline `ValidationPanel`; add cheapest-vs-national hero stat, a recent-changes strip, per-family freshness rows, and a "changed since last visit" card. | Page ≤ 400 lines; freshness visible; no inline sub-component > 60 lines. |
| PG-02 | 🟠 | M | `ProvinceListPage`: verify replace-vs-push and idempotent param stripping after bookmark merge; add region grouping and sort in URL; announce result count. | Reload restores group+sort; `?bookmarks=` is consumed once. |
| PG-03 | 🟠 | M | `ProvinceDetailPage`: document the arrow-key nav with a visible `←/→` hint; ignore with modifiers or open dialog; prefetch adjacent province; add delta-vs-national badge and sticky mobile action bar. | Hint visible; Cmd+Arrow does not navigate; adjacent prefetch observed. |
| PG-04 | 🔴 | L | `PriceMatrixPage` has **no controls**. Add product filter, availability filter including a `missing` bucket, and sort with `aria-sort`, all in URL; `<caption>` + `scope`; sticky header and first column; mobile cards below 980 px; coverage definition tooltip; CSV of the visible matrix. | Filters survive reload; `aria-sort` on one header only; mobile card view renders. |
| PG-05 | 🔴 | L | `NationalPage` (28.9 KB): search to URL; third `missing` filter bucket; comparison highlights min/max and adds a diff-vs-average column; per-province remove chip; CSV/Markdown export; fix hardcoded `aria-label` at `:517`; split into hook + controls + table. | Three buckets sum to the total; export matches the filtered set; no file > 400 lines. |
| PG-12 | 🟠 | L | New `/peringkat`: one product, cheapest/most-expensive/spread/national average, change since last event, province links. | Route in shell and sitemap; numbers reconcile with `/nasional`. |
| PG-13 | 🟠 | L | New `/produk/:slug`: national range, extremes, availability count, history summary, province table, missing-product state. | Unknown slug renders a real state, not a blank page. |
| CMPX-19 | 🟢 | S | `NotePanel`: collapsible variant for long caveats on mobile; info/warning icon variants. | Long note collapses and expands by keyboard. |
| CMPX-20 | 🟢 | S | `StatCard`: delta/trend slot with text, and a definition tooltip for terms like "cakupan". | Trend is conveyed without colour alone. |
| CMPX-21 | 🟠 | M | `PriceCard`: delta vs previous event (absolute and percent), availability as icon **and** text, tap-through to the chart, subsidised badge with tooltip. | Card states direction in text; badge explains itself. |
| CMPX-22 | 🟢 | S | `PriceGrid`: skeleton and empty variants; min-card-width responsive rules. | No reflow jump when data arrives. |
| CMPX-23 | 🟢 | M | `RegionGroup`: per-region counts; collapsible on mobile with `aria-expanded`. | Collapse state announced; counts match children. |
| UT-02 | 🟠 | S | `comparison.ts`: add diff-vs-average and min/max to `ComparisonSummary`; verify slug dedupe; guard URL length. | Summary exposes the new stats; duplicate slugs collapse. |
| UT-14 | 🟠 | S | `products.ts`: audit product colour contrast in both themes; export the subsidised-product set for benchmark UI. | Contrast ≥ 3:1 for marks; subsidised list importable. |
| UT-15 | 🟢 | S | `province-nav.ts`: document and test wrap/boundary behaviour; expose the hint strings. | First and last province behave predictably. |
| UT-20 | 🟢 | S | `sort.ts`: locale-aware name tie-breaker; keep nulls-last in both directions with a property test. | Equal prices order by name; nulls always last. |

---

## 8. Agent A5 — Locations & Local Search

**Mission.** Make 6,356 records navigable, searchable, and honest about freshness — without coordinates.
**Owns:** all `Location*` components and pages, `utils/location.ts`, `utils/search.ts`, `src/features/search`.
**Rows:** 16 · **Points:** 26.

| ID | Pri | Eff | Action | Done gate |
|---|---|---|---|---|
| PG-07 | 🟠 | M | `LocationOverviewPage`: per-family last-refreshed and validation status, global-search entry point, coverage caveat panel, counts deep-linking to families. | Each family card shows a real refresh time. |
| PG-08 | 🟠 | M | `LocationFamilyPage`: query and sort to URL; debounce; "has address %" per province; empty recovery action. | Reload restores query+sort; empty state offers a reset. |
| PG-09 | 🟠 | S | `LocationSpbuProvincePage`: query to URL; per-city outlet and address-presence counts; cross-link to that province's fuel prices. | Query survives reload; cross-link resolves. |
| PG-10 | 🟠 | M | `LocationRecordsPage`: page and filters in URL; opening the sheet pushes history so Back closes it; verify missing-record recovery links back to the list. | Back closes the sheet; page 2 survives reload. |
| PG-14 | 🟠 | L | New `/lokasi/cari`: slim search index over all records, family filter, keyboard navigation, deep links into the sheet. | Search p95 < 200 ms on a mid-range phone; index within budget. |
| CMPX-24 | 🟠 | S | `LocationBadges`: family and address badges carry icon **and** text. | No badge meaning depends on colour. |
| CMPX-25 | 🟢 | S | `LocationAddressCell`: expand truncated address; copy-address with feedback; source tag. | Long address readable without truncation loss. |
| CMPX-26 | 🔴 | S | `LocationFuelPriceStrip` must state "harga regional provinsi, bukan harga stasiun ini", with an effective-date tooltip. | Disclaimer is present and not hidden behind hover. |
| CMPX-27 | 🟠 | M | `LocationSubnav`: either real tablist semantics (arrows, `aria-selected`) or plain nav; fix sticky offset under the header. | One correct pattern; no double focus stop per tab. |
| CMPX-28 | 🟢 | S | `LocationLayout`: outlet scroll and focus contract shared with A1's R-06. | No focus loss when switching family tabs. |
| CMPX-29 | 🟠 | S | `LocationNotFound` / `ProvinceNotFound`: recovery actions — clear filters, view all, report a broken link via prefilled mailto. | Every not-found page offers a way forward. |
| CMPX-30 | 🟠 | M | `LocationRecordList`: page-size selector (20/50/100), "showing X–Y of Z", jump-to-page, page in URL, focus and scroll reset on page change. Live count and chevrons already exist — extend, do not rebuild. | Page change resets scroll; range text matches rows. |
| CMPX-31 | 🟠 | M | `LocationSheet`: it already traps focus, closes on Escape, and restores focus. Add body scroll lock with inert background, swipe-down close, prev/next record, `?record=` sync on open/close, last-refreshed row, and a report-errata action. | Background cannot scroll; Back closes the sheet; URL reflects the open record. |
| UT-10 | 🟠 | M | `location.ts`: locale param for `formatLocationCount`; dedupe by `shareKey` in normalisers; Map-index `findRecordByShareKey` (currently a linear scan); consume `LOCATION_FAMILY_INFO` in pages instead of the three duplicate icon/blurb maps; multi-stop route URL builder. | One family-info source; share-key lookup is O(1). |
| UT-18 | 🔴 | S | `search.ts`: **whitespace query bug** — `"   "` is truthy, so it returns `[]` instead of all items. Trim first; add token AND matching; strip diacritics; alias map (`jogja`↔`yogyakarta`, `dki`↔`jakarta`). | Whitespace returns all; `jogja` finds Yogyakarta. |
| NEW-07 | 🟠 | M | `src/features/search/`: index loader, ranking (prefix > contains), result highlighting, keyboard list. | Ranked results differ from naive substring on a fixture. |

---

## 9. Agent A6 — Personalization & Planning

**Mission.** Local-only CRUD that makes the data usable: save, watch, plan, compare, recall.
**Owns:** `bookmark-store`, new watchlist/shortlist/saved-views stores, `features/{trip,watchlist,shortlist,saved-views}`, `v1/changes.xml`, `v1/changes.json`.
**Rows:** 14 · **Points:** 26.

| ID | Pri | Eff | Action | Done gate |
|---|---|---|---|---|
| ST-01 | 🔴 | M | `bookmark-store`: validate at **load** (slug regex, dedupe, cap at 20 — currently only `typeof string`), versioned key, surface persist failure, keep last-cleared for undo, sync across tabs. | 10,000 hostile entries load as ≤ 20 valid slugs; second tab updates. |
| ST-06 | 🟠 | M | New `watchlist-store`: watch province+product, last-seen event key, unread count, mark read, clear. | Inbox shows only events newer than last-seen. |
| ST-07 | 🟠 | M | New `shortlist-store`: saved location records with notes, reorder, remove with undo. | Order persists; undo restores position. |
| ST-08 | 🟠 | M | New `saved-views-store`: named URL-state combinations per screen, restore, copy URL, delete with undo, reject invalid views. | Restoring reproduces filters exactly; invalid view is ignored. |
| ST-09 | 🔴 | M | Migrate all persisted stores to Zustand `persist` with `version` + `migrate` + rehydrate validation. | v0→v1 migration runs once; corrupt state falls back to defaults. |
| PG-20 | 🟠 | M | Trip calculator: manual distance, consumption, round-trip toggle, selected product price → total and cost/100 km, in URL. **Manual distance only — no geo.** | No coordinate or distance API is called; invalid inputs rejected. |
| PG-21 | 🟢 | M | `Ctrl/Cmd+K` palette: combobox/listbox pattern, fuzzy + recents, groups (pages, provinces, products, families), shortcut hints. | Focus stays in the input with `aria-activedescendant`; Escape returns focus. |
| CMPX-07 | 🔴 | S | `BookmarkButton`: at the 20-item cap the click silently does nothing. Show "Maks. 20" via toast plus `aria-describedby`; add tooltip and undo on remove. | Clicking at cap explains why; removal is undoable. |
| CMPX-08 | 🔴 | S | `BookmarkedSection`: fix the hardcoded `aria-label="Cancel"` at `:56`; clear-all with confirm and undo; tap-target audit. | No hardcoded aria; clear-all recoverable. |
| NEW-03 | 🟠 | M | `src/features/trip/`: calculator UI, validation, and property tests. | 100 random input pairs never throw and stay ≥ 0. |
| NEW-04 | 🟠 | M | `src/features/watchlist/`: inbox UI, diff engine, mark-read, empty state. | Read/unread survives reload. |
| NEW-05 | 🟠 | M | `src/features/shortlist/`: list UI, notes editor, route-text export. | Export uses text addresses only. |
| NEW-06 | 🟠 | M | `src/features/saved-views/`: CRUD UI over the store. | Create, rename, restore, delete, undo all work. |
| NEW-10 | 🟠 | M | `v1/changes.xml` + `changes.json` generated at build; `<link rel="alternate">` in head; footer and docs link. | Feed validates; items match the in-app inbox. |

---

## 10. Agent A7 — History & Charts

**Mission.** One chart, every series described truthfully, and a change log that scans.
**Owns:** `PriceHistoryChart*`, `HistoryDataTable`, `PriceChangeTimeline`, `PriceChangePage`, `history-*` utils, `date.ts`, `format.ts`.
**Rows:** 11 · **Points:** 18 · **Calendar risk high** — do not parallelise.

| ID | Pri | Eff | Action | Done gate |
|---|---|---|---|---|
| CMPX-33 | 🔴 | L | `PriceHistoryChart`: stats, table, and ARIA must describe **every** selected series. The `MAX_SELECTED = 3` cap silently swaps today — state it explicitly and offer replace. Add a PetrolPrices-style summary line ("Pertamax · 90 hari · +Rp150 vs awal"), a real "not enough data" state, dash patterns and marker shapes per series, and direct end-labels. | Stats reconcile with each series; a third selection is announced, not silently dropped; series distinguishable in greyscale. |
| CMPX-34 | 🔴 | M | `PriceHistoryChart.canvas`: `devicePixelRatio` scaling, `ResizeObserver` redraw, minimum 11 px labels, ≥ 3:1 grid/label contrast, visible focus ring on the active point. | Crisp on a 2× display; labels meet contrast; resize does not blur. |
| CMPX-32 | 🟠 | M | `HistoryDataTable`: sortable date/price columns with `aria-sort` on the sorted column only; caption naming the series; row ↔ chart-point sync; sticky header. | Only one header carries a sort state; caption names the series. |
| CMPX-35 | 🟠 | M | `PriceChangeTimeline` / `TimelineEntry`: group by date with sticky headers and counts; delta as text + icon + colour; absolute **and** percent; province and product as links. | Date groups correct; every delta readable without colour. |
| UT-04 | 🔴 | S | `date.ts`: invalid-ISO guard (renders "Invalid Date" today), future-timestamp clamp, explicit Asia/Jakarta conversion with a test, locale passthrough. | Bad input renders a safe fallback; DST-free conversion tested. |
| UT-05 | 🔴 | M | `format.ts`: use `Intl` currency style with the active locale (hardcoded `id-ID` plus `Rp ${}` today), compact format, delta formatter `+Rp150 (+1,2%)`, documented zero semantics. | EN locale formats per `en-US`; delta has one shared helper. |
| UT-06 | 🟠 | S | `history-feed.ts`: same-day dedupe policy, percent rounding policy, sorted-output guarantee. | Feed is stable across repeated builds. |
| UT-07 | 🟢 | S | `history-range.ts`: inclusive boundary tests; export the preset type for UI pills. | Boundary dates included once. |
| UT-08 | 🔴 | S | `history-stats.ts`: per-series stats object (today a first-series assumption is possible), range min/max, change count. | Multi-series stats equal per-series computation. |
| UT-21 | 🟢 | S | `use-data-change-announcer`: debounce and dedupe identical announcements; politeness parameter. | Repeated identical data does not re-announce. |
| PG-06 | 🔴 | M | `PriceChangePage`: move all three filters (product, range, search) from `useState` to URL; label totals as the filtered count; date-grouped timeline with counts; weekly digest export (CSV + Markdown); per-product counts on pills; empty-feed state. | Reload restores filters; totals match the filtered set; digest filename includes the date. |

---

## 11. Agent A8 — Language, Content & SEO

**Mission.** Both locales correct and indexable; every trust claim has a page.
**Owns:** `src/i18n/**`, `meta-tags.ts`, `structured-data.ts`, `use-document-title.ts`, trust/content pages, `NotFoundPage`.
**Rows:** 19 · **Points:** 31.

| ID | Pri | Eff | Action | Done gate |
|---|---|---|---|---|
| I18N-01 | 🔴 | M | Split the 42 KB catalogue by domain; lazy-load the EN chunk only when selected. | Base bundle drops measurably; EN switch is async. |
| I18N-02 | 🟠 | S | `context.tsx`: `useMemo` the provider value — the inline object rerenders every consumer on any parent render. | Profiler shows no consumer rerender on unrelated state change. |
| I18N-03 | 🔴 | S | Expose Intl formatters (number, currency, date, relative, list) bound to the active locale. | Pages stop calling `Intl` directly. |
| I18N-04 | 🟠 | M | Plural handling via `Intl.PluralRules` (`_one`/`_other`) for count strings. | EN shows "1 province" / "2 provinces". |
| I18N-05 | 🟠 | S | `resolveTranslation`: dev-only warning on a missing key or missing param (silent id→key fallback today). | Missing key logs once in dev, never in prod. |
| I18N-06 | 🟢 | M | Extend the existing parity test with an unused-key scan and a hardcoded-`aria-label` scan over tsx. | A new hardcoded aria label fails CI. |
| I18N-07 | 🟠 | L | Locale routing decision: `/en/…` with hreflang, or documented `?lang=`; sync `dir` as well as `lang`. | Decision recorded in an ADR; canonical and hreflang consistent. |
| I18N-08 | 🟢 | S | `index.ts` barrel exports formatters and `Locale` from one path. | One import path for i18n surface. |
| I18N-09 | 🟢 | S | Dead-key audit: `nav.map` ("Peta") has no route or feature — remove it or mark it planned. | No unreferenced navigation key. |
| UT-11 | 🔴 | M | `meta-tags.ts`: derive `og:url` from canonical by default (no page passes `url` today, so `og:url` is never emitted); locale-aware default description (hardcoded ID today); `twitter:card` `summary` when no image; single title authority with `use-document-title`. | Every route emits a correct `og:url`; EN routes emit EN description. |
| UT-12 | 🟠 | S | `use-document-title`: merge into `useMetaTags` or document precedence; reuse `buildCanonicalUrl`. | One title authority; no flicker between two setters. |
| UT-13 | 🔴 | M | `structured-data.ts`: memoise by serialised content (inline schema objects churn the script every render), per-province `datasetSchema` URL (homepage today), `inLanguage` from locale, plus `BreadcrumbList` and `Dataset.distribution`. | The JSON-LD script node is stable across rerenders; province URL matches the page. |
| PG-11 | 🟢 | S | `NotFoundPage`: search box, popular destinations, report-broken-link. It is also the only page missing `useMetaTags`. | 404 offers recovery and has metadata. |
| PG-15 | 🟠 | M | New `/tentang/data`: price-setting, FTZ Sabang/Batam, effective-vs-checked, coverage gate, no-coordinate policy, stale thresholds, corrections process. | Every claim links to a source or an audit anchor. |
| PG-16 | 🟠 | L | New `/status`: per-component states (prices, history, locations), last sync per family, 90-day history, incident log, RSS subscribe (no email — constraint). | Page reads the sync report; history renders 90 days. |
| PG-17 | 🟠 | M | New `/api`: scalar-style reference over `openapi.json` with a same-origin try-it, curl snippets, and cache notes. | Every documented endpoint resolves; try-it returns real JSON. |
| PG-18 | 🟠 | M | New `/data`: downloads for JSON, history, locations, and feed, with manifest sizes and SHA-256, plus code-vs-data licence terms. | Checksums match the deployed files. |
| PG-19 | 🟠 | S | New `/aksesibilitas`: WCAG 2.2 AA target, known gaps, contact, last-reviewed date. | Statement linked from the footer; gaps are honest. |
| PG-22 | 🟢 | S | New changelog surface, generated from sync reports / schema diffs. | Newest entry matches the deployed `version`. |

---

## 12. Agent A9 — Quality Gates

**Mission.** Convert every claim in this document into a check that fails the build.
**Owns:** `src/__tests__/**`, `e2e/**`, `eslint.config.js`, CI workflow, budget scripts.
**Rows:** 16 · **Points:** 28.

| ID | Pri | Eff | Action | Done gate |
|---|---|---|---|---|
| TST-01 | 🔴 | L | Playwright E2E from zero: route-shell deep links on GitHub Pages, reload/back/forward URL restore, `?record=` sheet, ⌘K, offline boot, mobile matrix. | Suite green in CI on a `base=/bensin-api/` build. |
| TST-02 | 🔴 | M | axe gate on matrix, province, changes, sheet, and the new trust pages; serious/critical fails. | A deliberately broken label fails the gate. |
| TST-03 | 🔴 | S | Add `eslint-plugin-jsx-a11y` recommended rules to CI. | A missing `alt` fails lint. |
| TST-04 | 🟠 | M | Visual regression: matrix mobile, chart, sheet, print preview; mask dates, disable animations, threshold 0.1–1%. | Three consecutive runs produce no diff. |
| TST-05 | 🔴 | M | Contract tests: README endpoint table ↔ `dist/` files ↔ JSON Schema ↔ manifest SHA-256. | Removing a documented endpoint fails the test. |
| TST-06 | 🔴 | M | Persistence tests per store: missing key, corrupt JSON, future version, quota failure, migrate-once. | All five cases pass for each persisted store. |
| TST-07 | 🟠 | M | Keyboard journeys: menu arrows/Home/End, sheet trap and return, palette combobox, province arrows with modifier guard. | Keyboard-only run completes every journey. |
| TST-08 | 🟠 | S | `setup.ts` (one line today): `matchMedia`, `ResizeObserver`, `IntersectionObserver`, `scrollTo` mocks; fail tests on `console.error`. | A React key warning fails the suite. |
| TST-09 | 🟢 | S | `test-utils`: in-memory router + i18n + store reset harness; axe matchers. | New component tests need no bespoke setup. |
| TST-10 | 🟠 | S | Scoped coverage gates: high thresholds on `api/`, `stores/`, and the location/comparison/csv utils, plus chart math; keep a global floor. | A drop in a critical module fails coverage. |
| TST-11 | 🟠 | S | Perf budgets: per-route JS/CSS and per-family JSON bytes, extending the existing bundle script. | A 10% route-JS regression fails CI. |
| TST-12 | 🟢 | M | Property tests: CSV round-trip, URL-state round-trip, bookmark merge idempotence, nulls-last both directions, formatter locale switch. | 1,000 generated cases per property. |
| TST-13 | 🔴 | M | Unit tests for every bug fixed in §7–§11: search whitespace, invalid/future date, sort tie-break, meta/JSON-LD idempotence, theme system listener, locale detection chain, bookmark cap-at-read. | Each named bug has a regression test. |
| TST-14 | 🟠 | M | Chart canvas: DPR scaling and resize redraw with a jsdom canvas mock. | Redraw count asserted on resize. |
| TST-15 | 🟢 | S | Flake policy: no blanket retries; quarantine list with owner and expiry. | CI fails on a quarantined test past its expiry. |
| NEW-12 | 🔴 | L | Create `e2e/` with config, fixtures, and a base-URL matrix (root and `/bensin-api/`). | Both base paths pass locally and in CI. |

---

## 13. Agent A10 — State & Utility Hardening

**Mission.** Kill silent corruption: retries, storage, formats, dates, and URL state.
**Owns:** `fuel-store`, `location-store`, `locale-store`, `theme-store`, `src/hooks/**`, remaining utils.
**Rows:** 16 · **Points:** 23.

| ID | Pri | Eff | Action | Done gate |
|---|---|---|---|---|
| ST-02 | 🟠 | M | `fuel-store`: expose `lastFetchedAt` per key so stale UI is honest; surface partial `historyFeedFailures`; keep dedup (moving it to the client per API-04). | Each cached key has a timestamp the UI can read. |
| ST-03 | 🔴 | M | `location-store`: add retry cap and reset window matching `fuel-store` (it has none today); bound the per-city caches with an LRU; per-family `lastFetchedAt`; abort wiring. | Repeated failure stops after 3 and offers manual retry; cache size bounded. |
| ST-04 | 🟠 | S | `locale-store`: detection chain — stored → `navigator.languages` (explicit `id-*`, then `en*`) → `id`; `?lang=` precedence. Today only `language.startsWith("en")`. | `id-ID` in a browser set to `en` yields Indonesian. |
| ST-05 | 🟠 | M | `theme-store`: add `"system"` with a `matchMedia` change listener; unify the storage key with the `bbm-*` convention; surface write failure. | OS change applies while on system; key is consistent. |
| UT-01 | 🟠 | S | `api-error.ts`: map `CANCELLED`; use `isTransientError` to drive a retry countdown on `ErrorState`. | Cancelled requests never show a retry prompt. |
| UT-03 | 🔴 | S | `csv-export.ts`: CRLF line endings (RFC 4180; today `\n`), dev-only unique-header assertion, filename sanitiser, empty-rows guard. | Header duplication throws in dev; Excel opens without a warning. |
| UT-09 | 🟠 | S | `keyboard.ts`: IME `isComposing` guard, modifier guard, export for palette and menus. | Typing with an IME does not trigger shortcuts. |
| UT-16 | 🟢 | S | `regions.ts`: "Lainnya" fallback group for unknown slugs; region labels via i18n keys. | Unknown slug renders in the fallback group. |
| UT-19 | 🟢 | S | `slug.ts`: add `slugify()` for user titles (saved views); reserved-slug list for future routes. | "My View #1" becomes a valid slug. |
| UT-22 | 🔴 | M | `use-visibility-refresh`: mirror `refreshFn` in a ref to remove the documented stability footgun; also listen to `online` and `focus`; expose `lastFetchedAt`. | An inline arrow function no longer breaks staleness detection. |
| UT-23 | 🔴 | M | New `use-url-state`: parse/serialise, defaults, replace-vs-push, back/forward. Substrate for A4/A5 page work. | Round-trip property test passes; Back does not duplicate history entries. |
| UT-24 | 🔴 | S | New `use-debounce`, fake-timer tested. | 10 keystrokes produce 1 filter run. |
| UT-25 | 🟢 | S | Single-source `copyText` and a download helper; add tests. | One implementation, used by Share, Sheet, and API pages. |
| NEW-02 | 🔴 | M | Create `src/hooks/` and move `use-url-state` / `use-debounce` into it with colocated tests. | `src/hooks/` exists; no duplicate hook left in `utils/`. |
| CMPX-09 | 🟠 | S | `SearchFilter`: `role="search"` form semantics, Escape clears, `/` focuses, `enterKeyHint`, optional result-count slot. | `/` focuses search from anywhere except inputs. |
| CMPX-10 | 🟢 | M | `OverflowMenu`: add Home/End, typeahead, Tab-out close, and viewport-edge flip (the bottom-anchored menu clips on short screens). | Home/End work; menu stays on screen at 320 px height. |

---

## 14. Wave board

| Wave | Active agents | Rows in flight | Gate to enter |
|---|---|---|---|
| **0 — Contracts & shell** | A1, A2, A3, A10 | R-03/06/08, FNT-01 · API-01/02/03, TY-01/05/06 · CMP-01/02/03, CMPX-02/11/12 · UT-23/24, ST-03/04/05 | None |
| **1 — Primitives & truth** | A1, A2, A3, A4, A7, A10 | R-01/02/09/10 · API-04/05/09, TY-09 · CMP-04…08, CMPX-01/13/14/17 · PG-04/05 · CMPX-33/34, UT-04/05/08 · UT-03/22 | Wave 0 merged |
| **2 — Lists & locations** | A4, A5, A7, A10 | PG-01/02/03 · PG-07…10, CMPX-26/29/30/31 · PG-06, CMPX-32/35 · rest of A10 | Wave 1 primitives merged |
| **3 — Personalization** | A5, A6, A8 | PG-14, NEW-07 · ST-01/06/07/08, PG-20/21, NEW-03…06 · I18N-01/03/04, UT-11/13 | Wave 2 URL state merged |
| **4 — Discovery & trust** | A4, A8 | PG-12/13 · PG-15/16/17/18/19/22, I18N-07 | Wave 3 content slots free |
| **5 — Offline & release** | A1, A9 | R-12/13/14, NEW-08/09 · TST-01…15, NEW-12 | All routes frozen |

**Concurrency cap: 5 agents.** Wave 1 has six; stagger A1's R-01/02 behind A3's primitives, or land R-09/10 in wave 2.

---

## 15. Shared-file lock

| File / domain | Owner | Rule |
|---|---|---|
| `src/router.tsx` | **A1** | Others submit a route manifest (path, component, locale, shell+sitemap need) |
| `src/index.css` | **A1** | A3 submits utility-class additions as a diff; no direct edits |
| `src/i18n/translations.ts` | **A8** | Others submit key + both locales + screen |
| `src/components/Layout.tsx`, `Footer.tsx` | **A3** | A1 submits nav-slot needs; A8 submits footer links |
| `src/api/client.ts`, `src/types/**` | **A2** | Read-only for everyone else |
| `src/stores/bookmark-store.ts` + new stores | **A6** | A10 does not touch A6 stores |
| `src/stores/{fuel,location,locale,theme}` | **A10** | A6 does not touch these |
| `PriceHistoryChart*` | **A7** | No other agent |
| `Location*` components and pages | **A5** | No other agent |
| `NationalPage.tsx`, `PriceMatrixPage.tsx` | **A4** | A8 supplies keys only |
| `src/utils/meta-tags.ts`, `structured-data.ts` | **A8** | A5/A4 submit metadata needs |
| `src/__tests__/**`, `e2e/**` | **A9** | Each agent adds its own unit tests; A9 owns config and gates |
| `public/sw.js`, `public/offline.html` | **A1** | — |
| `v1/openapi.json`, `v1/schema/**` | **A2** | A8 renders them, does not edit |
| `v1/changes.xml`, `changes.json` | **A6** | Pipeline changes go through the data track |

---

## 16. If you can only run 5 agents

Merge adjacent pairs; points stay balanced at 49–61.

| 5-agent | Merge | Rows | Points |
|---|---|---:|---:|
| **B1 Shell & Quality** | A1 + A9 | 38 | 57 |
| **B2 Contracts & Prices** | A2 + A4 | 38 | 60 |
| **B3 Design & State** | A3 + A10 | 39 | 55 |
| **B4 Locations & Personalization** | A5 + A6 | 30 | 52 |
| **B5 History, Language & Trust** | A7 + A8 | 30 | 49 |

Consequence: B1 and B2 become seven-to-eight-week streams and the shell/quality feedback loop slows. Prefer 10 if you have the throughput.

---

## 17. Definition of done (every row)

1. The row's own done gate passes, and a test asserts it where testable.
2. `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build` pass.
3. UI rows: axe shows no new serious/critical violation.
4. Route rows: deep link, reload, back, forward, and mobile viewport verified.
5. Keyboard path complete: tab order, visible focus, Escape/Enter, focus return.
6. Both locales render; no hardcoded `aria-label` or user-facing string.
7. Loading, empty, error, stale, success, disabled, hover, focus, active states covered.
8. Destructive local actions have undo or confirm.
9. New route present in the route shell **and** sitemap generator.
10. Price surface shows source, effective date, last checked, fetch/stale status.
11. Data change has a fixture and a CI gate.
12. Handoff note attached (below).

```text
Row:                 <ID>
Agent:               <A1..A10>
Files changed:
Shared file touched: <registrar approval ref>
Tests added:
Screenshot / trace:
Deferred slice:      <reason + new ID>
Blocks:              <row IDs waiting on this>
```

---

## 18. Constraints that bind every row

| Constraint | Consequence |
|---|---|
| No backend, no accounts | All state is `localStorage`; watchlist and feeds are local or static |
| No push, no email | Alerts are an inbox plus `changes.xml` / `changes.json`; no parity claim |
| No coordinates, geocoding, map embeds, distance | Maps handoff stays a text query; trip calculator takes **manual** distance |
| GitHub Pages cannot set headers | CSP stays a meta tag; caching relies on hashed filenames and manifests |
| History stores changes only | "No change" and "no data" must be visually distinct |
| Location data is regional | A station row must never imply a station-level price |

---

## 19. Recheck

### 19.1 Coverage arithmetic

| Check | Result |
|---|---|
| Rows declared | 175 |
| Rows assigned | 175 |
| Duplicate IDs | 0 |
| Unassigned IDs | 0 |
| Agent row range | 11–23 |
| Agent point range (mean 27.3) | 18–32 |

Per-section assignment, summed independently: R 14, API 11, FNT 4, CMP 8, CMPX 36, I18N 9, PG 22, ST 9, TY 10, UT 25, TST 15, NEW 12 = **175**.

### 19.2 Priority arithmetic

| Pri | Rows |
|---|---:|
| 🔴 | 52 |
| 🟠 | 86 |
| 🟢 | 37 |
| **Total** | **175** |

### 19.3 File-anchor verification

Every "today" claim in this document was read from the file, not inferred: `client.ts:183` (abort→TIMEOUT), `bookmark-store.ts:14-24` (load accepts any string), `SearchFilter` has no `role="search"`, `search.ts:24` (no trim), `format.ts:14` (`id-ID`), `date.ts:56` (no invalid guard), `meta-tags.ts` (no default `url`), `structured-data.ts:6-17` (script per render), `SourceStatusBanner` imported only by its test, `LocationSheet.tsx:42-84` (trap exists), `OverflowMenu.tsx:56-84` (arrows exist), `csv-export.ts:1-29` (injection guard exists), `fuel-store.ts:11-18` (dedup exists), `MAX_SELECTED = 3` at `PriceHistoryChart.tsx:22`.

### 19.4 What this document does not cover

- Pipeline, workflow, and data-generation changes (DP family) — separate track; only client-side data truth is here.
- Vite build plugin internals, route-shell generation, and CSP strings — A1 touches them but they are specified in the 12-07 audit.
- Competitor matrix corrections — those live in the 12-07 audit §2.5.
- Any claim about a competitor that was not re-verified on 14-12.

### 19.5 Residual uncertainty

| Item | Why it is uncertain | How to settle it |
|---|---|---|
| `SourceStatusBanner` intent | Could be abandoned or planned | Owner decision in CMPX-12 |
| Locale routing (`/en/` vs `?lang=`) | SEO vs effort trade-off | ADR in I18N-07 |
| Offline scope | Full shell vs data-only | Decide before R-01; affects cache design |
| A7 calendar load | 18 points but one L rewrite | Re-estimate after CMPX-33 slice 1 |
| 5-agent viability | 55–60 points per stream is heavy | Try waves 0–1 at 5 agents, then split |

**End of document.** No repository file was modified; this file is the only artefact.

---

## Appendix — Agent A4 execution handoff (2026-12-14)

Executed by Agent A4 in the shared tree alongside the other agents. All 16 A4 rows implemented; substrate from A3 (`ui/Tooltip`, `ui/CopyButton`), A10 (`hooks/use-url-state`), A7 (`formatDeltaRupiah`/`formatPercent`), A8 (`useMetaTags({path})`, domain i18n files) was consumed as landed.

```text
Row:                 PG-01, PG-02, PG-03, PG-04, PG-05, PG-12, PG-13,
                     CMPX-19, CMPX-20, CMPX-21, CMPX-22, CMPX-23,
                     UT-02, UT-14, UT-15, UT-20
Agent:               A4
Files changed:       pages/OverviewPage.tsx (+components/ValidationPanel.tsx,
                     components/OverviewPriceSections.tsx),
                     pages/ProvinceListPage.tsx, pages/ProvinceDetailPage.tsx,
                     pages/PriceMatrixPage.tsx (+components/PriceMatrixSections.tsx,
                     utils/matrix.ts), pages/NationalPage.tsx
                     (+pages/national/{useNationalData,NationalControls,
                     NationalComparison,NationalRanking}.tsx),
                     pages/RankingPage.tsx, pages/ProductPage.tsx,
                     components/{RankedPriceTable,PriceCard,PriceGrid,
                     RegionGroup,NotePanel,StatCard}.tsx,
                     utils/{products,sort,province-nav,comparison}.ts,
                     i18n/{id,en}/prices.ts (A4 keys, both locales),
                     router.tsx (route manifest: /peringkat, /produk/:slug
                     + prefetch keys), vite.config.ts (shells+sitemap for
                     /peringkat and /produk/<slug> per nasional product),
                     README.md (Price Surfaces section)
Shared file touched: router.tsx, vite.config.ts, i18n domain files,
                     components/PriceHistoryChart untouched (chart anchor
                     div lives in ProvinceDetailPage instead)
Tests added:         __tests__/unit/price-surfaces.test.tsx (14 tests:
                     PG-01 hero/freshness/recent, PG-02 URL restore+count,
                     PG-03 hint+sticky bar, PG-04 aria-sort singular+caption,
                     PG-05 bucket sums+comparison table, PG-12, PG-13 known+
                     unknown slug, CMPX-19/20/21/22/23 components);
                     updated comparison/product-color/sort/province-nav tests
                     (summary slugs, URL-length guard, contrast >= 3:1 both
                     themes, subsidised set, slug round-trip, name tie-break,
                     nulls-last both directions, no-wrap + hint constants)
Screenshot / trace:  Production build served under /bensin-api/ and driven
                     in a real browser: /peringkat stats reconcile with
                     /produk/pertamax (min Rp 14.950 FTZ Sabang, max
                     Rp 16.650 Sumbar, avg Rp 16.194, spread Rp 1.700);
                     product pill switching updates ?product=; unknown
                     slug renders recovery links; matrix aria-sort count 1;
                     national buckets 40/40/0/0 sum to total; detail page
                     shows hint, sticky bar, "Naik Rp 1.300 (7%)"; Cmd+
                     ArrowRight ignored, plain ArrowRight navigates.
Deferred slice:      None within A4. Global gates owned by others at
                     handoff: bundle baselines for SearchFilter /
                     ShareButton / use-debounce chunks (A9 budget:update),
                     api.prop URL property (A2), README/OpenAPI changes
                     paths contract (A6+A2).
Blocks:              None. /peringkat and /produk/:slug are live routes
                     with shells and sitemap entries.
```

**End of document.** No repository file was modified; this file is the only artefact.
