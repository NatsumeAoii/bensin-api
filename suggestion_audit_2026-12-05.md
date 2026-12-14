# Pertamindex Full-Project Improvement Audit

**Audit date:** 2026-12-05  
**Repository:** `NatsumeAoii/bensin-api` (public brand: Pertamindex)  
**Audited revision:** `5f695cc2` — `fix: clarify price effective date vs last checked`  
**Scope:** tracked production tree only. Excluded from inspection: `node_modules/`, `dist/`, `build/`, `coverage/`, `.git/`, lockfiles, binaries, and untracked `data-baru/`, `design-lab/`, `prototype/`. The gitignored `raw/` directory was not used as evidence.  
**Method:** static reading plus structural inspection of generated JSON. No tests, builds, typechecks, linters, generators, or verifiers were run.  
**Evidence labels:** **OBSERVED** = read directly in the tracked tree or generated payload; **INFERRED** = follows from a documented library/runtime contract but was not executed here; **ASSUMED** = needs confirmation.  
**Severity policy:** only OBSERVED findings may be Critical or High.

---

## 1. Project Map

### 1.1 Top-Level Layout

| Path | Role | Tracked footprint |
| --- | --- | --- |
| `src/` | React 19 + Vite 8 single-page dashboard | 150 TS/TSX files, 1 CSS file |
| `pipeline/` | Python 3.12 data generator, validators, tests | 24 Python files (10 production modules) |
| `v1/` | Committed static price API | 83 JSON files |
| `public/lokasi/` | Committed location directory | 437 JSON files, ~1.04 MB |
| `.github/workflows/` | CI, sync, and Pages deployment | 3 workflows |
| `scripts/` | Relay, artifact validation, bundle check, metadata repair | 4 scripts |
| `price.json` | Committed upstream price snapshot | 1 file |
| `index.html`, `vite.config.ts`, `vitest.config.ts`, `eslint.config.js`, `tsconfig*.json` | App shell, build, test, lint, typecheck config | 8 files |
| `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `LICENSE` | Project documentation | 5 files |

**Tracked totals:** 738 files. **Test inventory:** 73 tracked test files (Vitest unit/property tests plus pytest/Hypothesis tests).

### 1.2 Frontend Routes

| Route | Page | Primary data |
| --- | --- | --- |
| `/` | `OverviewPage` | `/lokasi/catalog.json`, `/lokasi/ringkasan.json` |
| `/harga` | `PriceMatrixPage` | `/v1/nasional.json` |
| `/provinsi` | `ProvinceListPage` | `/v1/index.json` |
| `/provinsi/:slug` | `ProvinceDetailPage` | `/v1/provinsi/{slug}.json`, `/v1/history/provinsi/{slug}.json` |
| `/nasional` | `NationalPage` | `/v1/nasional.json` |
| `/perubahan` | `PriceChangePage` | `/v1/history/index.json` + all province history files |
| `/lokasi` | `LocationOverviewPage` | location catalog + summary |
| `/lokasi/spbu/:province` | `LocationSpbuProvincePage` | SPBU index + province price file |
| `/lokasi/spbu/:province/:city` | `LocationRecordsPage` | SPBU city payload + province price file |
| `/lokasi/:family` | `LocationFamilyPage` | family index |
| `/lokasi/:family/:slug` | `LocationRecordsPage` | LPG/EV/Bright province or city payload |
| `*` | `NotFoundPage` | none |

### 1.3 State and Data Flow

- **Stores:** `fuel-store.ts` (price index, province, national, history feed), `location-store.ts` (catalog, summary, family indexes, family payloads), `bookmark-store.ts`, `theme-store.ts`, `locale-store.ts`.
- **Boundary validation:** every fetch goes through `src/api/client.ts`, which applies a 10-second `AbortController` timeout and a Zod schema before data reaches a store.
- **Rendering:** pages and components read from Zustand; no server backend.
- **Static API base:** same-origin `BASE_URL` by default, overridable with `VITE_API_BASE_URL` (`src/api/client.ts:62-66`).

### 1.4 Pipeline and Deployment Flow

```text
GitHub Actions (sync.yml, every 6h)
  -> Indonesian relay / MyPertamina upstream
  -> pipeline/fetch_normalize.py --fetch
       -> price.json
       -> v1/index.json, v1/nasional.json, v1/provinsi/*.json
       -> v1/history/index.json, v1/history/provinsi/*.json
  -> pipeline/locations.py --fetch
       -> public/lokasi/catalog.json, ringkasan.json, *-index.json, payloads
  -> pipeline.sanity_check
  -> pipeline.generated_tree_check
  -> pipeline.locations --check
  -> commit price.json, v1/, public/lokasi/

GitHub Actions (deploy-pages.yml)
  -> npm ci, lint, test, build
  -> Vite build: dist + route shells + sitemap + CSP meta
  -> staticApiPlugin copies v1; workflow also re-copies v1
  -> scripts/validate-pages-artifact.mjs
  -> upload + deploy to GitHub Pages
```

### 1.5 Generated Data (Structural Read)

| Dataset | Shape | Current values |
| --- | --- | --- |
| `v1/index.json` | index + 40 province entries | `provinsi_count: 40`, `source_status: fresh`, `synced_at: 2026-12-05T05:24:23Z`, `pertamina_updated_at: 2026-09-02T00:01:00Z` |
| `v1/nasional.json` | 40 provinces, 9 products each | top-level freshness metadata present in the payload |
| `v1/provinsi/*.json` | 40 files, 9 products each | 360 product rows total |
| `v1/history/index.json` | 40 entries | 696 history points total |
| `v1/history/provinsi/*.json` | 40 files | per-product change events |
| `public/lokasi/ringkasan.json` | catalog + summary | SPBU `3750`, LPG `2408`, EV `54`, Bright `144`, total `6356` |
| `public/lokasi/*-index.json` | 4 family indexes | SPBU 34 provinces, LPG 38, EV 4, Bright 40 cities |

### 1.6 Tests and Quality Gates

- **Frontend:** Vitest + jsdom + Testing Library, unit and property tests. Coverage thresholds: statements 60, branches 48, functions 48, lines 60 (`vitest.config.ts:29-34`).
- **Pipeline:** pytest + Hypothesis under `pipeline/tests/`.
- **CI:** `.github/workflows/ci.yml` has frontend, pipeline, and dependency-audit jobs.
- **Sync:** `.github/workflows/sync.yml` runs the generators, tests, sanity check, generated-tree check, and commits generated paths.
- **Deploy:** `.github/workflows/deploy-pages.yml` builds, validates the artifact, and deploys to GitHub Pages.

---

## 2. Executive Summary

**Finding counts:** 0 Critical, 1 High, 11 Medium, 16 Low. **Evidence:** 24 OBSERVED, 4 OBSERVED-with-INFERRED-effect, 0 ASSUMED-only.

The project is in good operational shape: the live site is fresh, the generated trees appear internally consistent from structural checks, the location directory matches its summary totals, and the frontend has a solid accessibility baseline (skip link, focus trap, `inert` background, reduced-motion handling for the sheet and fade-in). The most important risks are not in the visible UI; they are in the **pipeline's failure semantics** and in **quality gates that look active but are not**.

**Top priorities**

1. **H1 — a single per-province history failure aborts the entire sync.** The history module advertises fault isolation, but its partial index is later rejected by `generated_tree_check`, so one bad file blocks all price and location updates.
2. **M2 — a partial upstream feed can silently delete province history.** The upstream gate accepts as few as one province; `sanity_check` only requires 30, and publishing prunes history for provinces absent from the current payload.
3. **M3/M4/M5 — the CI safety net is weaker than it looks.** `npm run typecheck` is likely a no-op, coverage thresholds are never enforced, and the two strongest data checks run only in the scheduled sync, not on pull requests.
4. **M10/M6/M7/M8/M9 — five concrete frontend defects.** EV stations are labeled “SPBU”, direct province links lose the pager, global arrow keys hijack chart points and other focusable controls, the chunk-retry button cannot re-import, and CSV export is injectable and fragile.
5. **M1 — the national Zod schema silently drops documented freshness metadata**, including the field the price matrix reads for “Last checked”.

**What is already strong**

- Atomic tree replacement with validation before publish (`pipeline/fetch_normalize.py:553-588`, `pipeline/locations.py:947-952`).
- Strict Zod boundary validation and typed API errors (`src/api/client.ts:95-168`).
- CSP meta injection with hashed inline scripts (`vite.config.ts:24-63`).
- Location relay with path allowlist and constant-time token comparison (`scripts/location-relay.py:68-100`).
- No map embeds, geocoding, coordinates, or third-party map/route requests at page load; location JSON is fetched same-origin and Maps links are text search handoffs.
- Accessibility basics: skip link, `main` target, focus trap, `inert` background, `aria-live` announcements, reduced-motion handling for the location sheet and fade-in.
- Sync validates locations, runs pytest, and checks the generated tree before committing.

---

## 3. Category Tables

### 3.1 Data Contracts and Schema Drift

| ID | Severity | Evidence | Finding | Anchors | Recommended action |
| --- | --- | --- | --- | --- | --- |
| M1 | Medium | OBSERVED | `nationalResponseSchema` omits `generated_at`, `source_fetched_at`, and `source_hash`; Zod strips them at runtime, and `PriceMatrixPage` reads the missing field. | `src/types/schemas.ts:76-83`; `src/types/api.ts:54-63`; `pipeline/fetch_normalize.py:498-505`; `src/pages/PriceMatrixPage.tsx:118` | Add the three optional fields to the schema; add a payload/schema key-parity test. |
| L1 | Low | OBSERVED | Product-level `pertamina_updated_at` is generated but omitted from `productSchema`/`Product`, so it is silently dropped. | `pipeline/fetch_normalize.py:220-228`; `src/types/schemas.ts:29-33`; `src/types/api.ts:35-39` | Add the optional field, or document that only the province-level date is supported. |

### 3.2 Pipeline Integrity and Data Safety

| ID | Severity | Evidence | Finding | Anchors | Recommended action |
| --- | --- | --- | --- | --- | --- |
| H1 | High | OBSERVED | One failed province history update leaves an orphan file and drops its index entry; `generated_tree_check` then fails the whole sync. | `pipeline/history.py:173-201`; `pipeline/fetch_normalize.py:564-585`; `pipeline/generated_tree_check.py:48-52`; `.github/workflows/sync.yml:78-82` | Preserve prior index entries for failed provinces, or fail before staging with a clear message; add a failure-injection test. |
| M2 | Medium | OBSERVED code / INFERRED impact | The upstream gate accepts as few as one province; a 30-39 province response passes sanity and prunes history for missing provinces. | `pipeline/fetch_normalize.py:272-302`, `564-573`, `609`; `pipeline/sanity_check.py:20,39-41` | Require the province slug set to match the previous index (or a high threshold) before publishing; keep orphaned history until explicit pruning. |
| L2 | Low | OBSERVED | Slug-collision suffixing does not check whether the generated `-2` slug is already a real province; a later write can overwrite it. | `pipeline/fetch_normalize.py:456-469` | Loop until an unused slug is found; validate the final slug set; add a test. |
| L3 | Low | OBSERVED | `pipeline/health_check.py` exists and has tests, but no workflow or script invokes it. | `pipeline/health_check.py:29-79`; `pipeline/tests/test_health_check.py:9`; `.github/workflows/sync.yml:78-82` | Wire it into sync with old/new index files, or remove it. |
| L4 | Low | OBSERVED | `pipeline/generate_sitemap.py` is legacy: it hardcodes a base URL, includes a nonexistent `peta` route, and is only referenced by its tests; production sitemap generation lives in Vite. | `pipeline/generate_sitemap.py:8-14,50-59`; `vite.config.ts:103-198` | Delete it and its tests, or align it with the Vite generator and wire it in. |

### 3.3 CI/CD and Release Gates

| ID | Severity | Evidence | Finding | Anchors | Recommended action |
| --- | --- | --- | --- | --- | --- |
| M3 | Medium | OBSERVED config / INFERRED effect | `npm run typecheck` is `tsc --noEmit` against a solution-style `tsconfig.json` with `files: []` and references whose projects are not `composite`; plain `tsc` does not build references, so the command likely checks nothing. | `package.json:12`; `tsconfig.json:1-7`; `tsconfig.app.json:1-32`; `tsconfig.node.json:1-25`; `.github/workflows/ci.yml:38-39` | Use `tsc -b` with `composite: true`, or run each project explicitly; verify with `--listFiles`. |
| M4 | Medium | OBSERVED | Coverage thresholds are configured but CI and deploy run `npm run test`, not `test:coverage`. | `vitest.config.ts:18-35`; `package.json:14-16`; `.github/workflows/ci.yml:44-45`; `.github/workflows/deploy-pages.yml:46-47`; `README.md:288` | Run `npm run test:coverage` in CI and upload the report; keep plain `test` for local speed. |
| M5 | Medium | OBSERVED | CI does not run `pipeline.sanity_check` or `pipeline.generated_tree_check`; those checks only run in the scheduled sync. | `.github/workflows/ci.yml:68-72`; `.github/workflows/sync.yml:78-82`; `README.md:355-357` | Add both checks to the CI pipeline job; they read the committed `v1/` tree. |
| L5 | Low | OBSERVED | Deploy repeats lint/test/build already run by CI, then re-copies `v1` after the Vite plugin has already copied it. | `.github/workflows/deploy-pages.yml:43-56`; `vite.config.ts:65-79` | Keep one build/test path and one `v1` copy source. |
| L6 | Low | OBSERVED | `git status --porcelain` piped through `awk '{print $2}'` mishandles paths with spaces and rename records. | `.github/workflows/sync.yml:87` | Use NUL-separated output (`-z`) and parse it safely. |
| L7 | Low | OBSERVED | `validate-pages-artifact.mjs` checks v1 index/province files and location totals, but not history files or the CSP meta tag. | `scripts/validate-pages-artifact.mjs:6-18,57-72` | Add `v1/history/index.json` plus per-entry checks; assert the CSP meta exists and contains the expected policy. |
| L8 | Low | OBSERVED | ESLint is not type-aware and only covers `**/*.{ts,tsx}`; config and `.mjs` scripts are outside the lint graph. | `eslint.config.js:9-24` | Add `recommendedTypeChecked` with `projectService`, or rely on a working `tsc`; include config/scripts where practical. |

### 3.4 Frontend Correctness and Resilience

| ID | Severity | Evidence | Finding | Anchors | Recommended action |
| --- | --- | --- | --- | --- | --- |
| M6 | Medium | OBSERVED | Direct landing on `/provinsi/:slug` never fetches the province index, so the pager and arrow-key navigation are unavailable on a fresh session. | `src/pages/ProvinceDetailPage.tsx:43-51,64-72,108-112,321-323`; `src/pages/ProvinceListPage.tsx:62-64` | Fetch the index cache-aware when it is null, or load it in a shared route/layout. |
| M7 | Medium | OBSERVED | The global ArrowLeft/ArrowRight handler ignores only INPUT/TEXTAREA; it navigates away while a focusable chart point (or any other interactive element on the page) has focus. | `src/pages/ProvinceDetailPage.tsx:75-88`; `src/components/PriceHistoryChart.canvas.tsx:212-238` | Ignore SELECT, BUTTON, A, `[contenteditable]`, `[role="button"]`, and menu items; or scope the shortcut to body/main. |
| M8 | Medium | OBSERVED code / INFERRED behavior | The chunk-error boundary retry only resets state; `React.lazy` caches the rejected import, so the same error is thrown again. | `src/router.tsx:20-24,78-84`; `src/utils/retry-import.ts:14-21` | Reload the page on retry, or use a lazy wrapper that creates a fresh lazy component per attempt; add a rejection test. |
| M9 | Medium | OBSERVED code / INFERRED browser impact | CSV export does not neutralize formula-leading cells, and the download anchor is detached with an immediate object-URL revoke. | `src/utils/csv-export.ts:1-7,19-24`; `src/pages/NationalPage.tsx:381-399` | Prefix `= + - @` (and tab/CR) cells with `'`; append the anchor, click, remove, then revoke asynchronously. |
| M10 | Medium | OBSERVED | EV charging records are titled “SPBU {id}” in list titles, sheet titles, share text, and Maps queries. | `src/utils/location.ts:222,230`; `src/components/LocationRecordList.tsx:194-196` | Use `SPKLU`/`SPBKLU` based on the flags; update `mapsParts`; add a unit test. |
| L9 | Low | OBSERVED | `isTransientError` treats HTTP 429 and 408 as permanent because only `>= 500` is transient. | `src/utils/api-error.ts:31-44` | Treat 408, 425, 429, and 5xx as transient; honor `Retry-After` where possible. |
| L10 | Low | OBSERVED | `runFetch` has no in-flight guard; concurrent mount/visibility/retry calls can duplicate requests and race loading/error state. | `src/stores/fuel-store.ts:105-134,159-225,276-296` | Add a per-key in-flight map or abortable request registry; return the existing promise. |
| L11 | Low | OBSERVED | The location store repeats nearly identical fetch orchestration four times. | `src/stores/location-store.ts:189-283`; compare `src/stores/fuel-store.ts:105-134` | Extract a generic location `runFetch` helper. |

### 3.5 Accessibility and Motion

| ID | Severity | Evidence | Finding | Anchors | Recommended action |
| --- | --- | --- | --- | --- | --- |
| L13 | Low | OBSERVED | `scroll-behavior: smooth` and the `.shimmer` animation are not disabled under `prefers-reduced-motion`; the reduced-motion block only covers fade-in and the location sheet. | `src/index.css:69-70,203-212,280-288` | Gate smooth scrolling behind `no-preference`; add `.shimmer { animation: none; }` under reduce. |
| L14 | Low | OBSERVED | Chart points are `role="button"` with `tabIndex=0` but no Enter/Space activation; list page changes are not announced. | `src/components/PriceHistoryChart.canvas.tsx:212-238`; `src/components/LocationRecordList.tsx:240-264` | Use a non-interactive graphic role with descriptive labels, or implement activation; add `aria-live` to the page status. |

### 3.6 Security and Configuration

| ID | Severity | Evidence | Finding | Anchors | Recommended action |
| --- | --- | --- | --- | --- | --- |
| M11 | Medium | OBSERVED | CSP `connect-src` is hardcoded to the production origin, while the client and `.env.example` support an external `VITE_API_BASE_URL`; the external host will be blocked. | `vite.config.ts:33`; `src/api/client.ts:62-66`; `.env.example:4-12` | Derive `connect-src` from the configured API base at build time, or validate/document the constraint. |
| L15 | Low | OBSERVED | CSP does not set `object-src 'none'`; `frame-ancestors` cannot be enforced through a meta tag on GitHub Pages. | `vite.config.ts:24-37` | Add `object-src 'none'`; document the clickjacking limitation or add a deployment-level control. |

### 3.7 Performance and Caching

| ID | Severity | Evidence | Finding | Anchors | Recommended action |
| --- | --- | --- | --- | --- | --- |
| L12 | Low | OBSERVED | `/perubahan` loads every province history file (40 requests + index) on first visit, and bypasses cache on every visibility refresh. | `src/pages/PriceChangePage.tsx:68-76`; `src/stores/fuel-store.ts:227-274`; `src/api/client.ts:210-221`; `v1/history/index.json` | Add an aggregate feed or lazy per-province loading; do not force-bypass cache on visibility unless stale. |

### 3.8 Data Quality and Documentation

| ID | Severity | Evidence | Finding | Anchors | Recommended action |
| --- | --- | --- | --- | --- | --- |
| L16 | Low | OBSERVED | SPBU payloads publish only `id` and `address` (no station name); 35 of 3,750 SPBU records have `null` addresses, so the UI synthesizes “SPBU {id}”. | `pipeline/locations.py:408-414`; `src/utils/location.ts:150`; `public/lokasi/spbu/*` | Publish a station name if the upstream feed provides one; otherwise document the limitation and keep the synthetic title. |

---

## 4. Detailed Findings

### H1 — A single failed province history update aborts the entire sync

**Severity:** High · **Evidence:** OBSERVED · **Category:** Pipeline integrity

**Anchors:** `pipeline/history.py:173-201`, `pipeline/history.py:203-211`, `pipeline/fetch_normalize.py:564-585`, `pipeline/generated_tree_check.py:48-52`, `.github/workflows/sync.yml:78-82`

**Observed:** `update_history` catches per-province exceptions and appends an index entry only for provinces that succeed. It then rewrites `history/index.json` from that partial list. `publish_outputs` first copies existing history for current provinces into the staging tree, calls `update_history`, and then calls `validate_generated_tree`. That validator requires the set of history files to equal the set of index entries. If one province fails, its copied file remains but its index entry is missing, so validation raises and `publish_outputs` aborts. The sync workflow then fails before the commit step.

**Why it matters:** The module docstring says history is fault-isolated and “never raises”, but in the full publish path one bad history file blocks all price and location updates. The failure mode is plausible: a corrupt or partially written history JSON, a disk error, or a schema-invalid legacy file.

**Recommendation:** Seed `index_entries` from the existing history index/files for provinces that fail, or preserve the old entry when a province is skipped. Alternatively, remove the per-province isolation claim and fail fast with an actionable message before staging. Add a test that injects a single-province failure and asserts either a successful publish with the old entry or a clear, non-silent failure.

**Verification:** Code-path reading only; no test or generator was run.

---

### M1 — National schema silently strips documented freshness metadata

**Severity:** Medium · **Evidence:** OBSERVED · **Category:** Data contract

**Anchors:** `src/types/schemas.ts:9-11`, `src/types/schemas.ts:76-83`, `src/types/api.ts:54-63`, `pipeline/fetch_normalize.py:498-505`, `src/pages/PriceMatrixPage.tsx:118`

**Observed:** `NationalResponse` declares `generated_at`, `source_fetched_at`, and `source_hash`, and the generator writes all three into `v1/nasional.json` at the top level. `nationalResponseSchema` includes only `source_status` and `source_snapshot_at`; Zod object schemas strip unknown keys by default. `PriceMatrixPage` reads `national.source_fetched_at` for the “Last checked” badge, so it always falls back to `synced_at`.

**Why it matters:** The UI displays a subtly different timestamp than intended, and any future consumer of the national payload cannot see the documented metadata. The comment at `src/types/schemas.ts:9-11` claims the `z.ZodType` annotation makes schema drift a compile error, but optional fields do not trigger that check; the drift is already present.

**Recommendation:** Add the three optional fields to `nationalResponseSchema`. Add a small test that parses a fixture containing every documented key and asserts the parsed object retains the expected keys, or compare the schema key set to the generated payload key set in CI.

**Verification:** Payload keys inspected structurally; no runtime parse was executed.

---

### M2 — Partial upstream feeds can silently prune province history

**Severity:** Medium · **Evidence:** OBSERVED code / INFERRED impact · **Category:** Pipeline integrity

**Anchors:** `pipeline/fetch_normalize.py:272-302`, `pipeline/fetch_normalize.py:564-573`, `pipeline/fetch_normalize.py:609`, `pipeline/sanity_check.py:20,39-41`

**Observed:** `is_valid_upstream_payload` defaults `minimum_provinces` to `1`, and the call site passes no override. After a successful fetch, `publish_outputs` copies existing history only for provinces present in the current payload and then swaps the entire `v1/` tree. `sanity_check` only requires 30 provinces. A response with 30-39 provinces therefore passes every gate and permanently removes history files for the missing provinces; a response with one province overwrites the local `price.json` and `v1/` before the CI sanity check fails.

**Why it matters:** History is the only record of past price changes. A transient partial feed can erase months of events for several provinces, and the generated tree will still look internally consistent. The local clobbering is less severe on GitHub-hosted runners (fresh checkout), but it is a real hazard for local runs.

**Recommendation:** Compare the incoming province slug set with the previous `v1/index.json`. Reject unexpected drops (for example, any missing province) or require a much higher threshold than 30. Keep orphaned history files until an explicit prune step. Validate the payload against the previous index before overwriting `price.json`.

**Verification:** Code-path reading; no fetch or generation was run.

---

### M3 — `npm run typecheck` is likely a no-op

**Severity:** Medium · **Evidence:** OBSERVED config / INFERRED effect · **Category:** CI/CD

**Anchors:** `package.json:12`, `tsconfig.json:1-7`, `tsconfig.app.json:1-32`, `tsconfig.node.json:1-25`, `.github/workflows/ci.yml:38-39`

**Observed:** The script is `tsc --noEmit`. The root `tsconfig.json` is a solution file with `"files": []` and references to `tsconfig.app.json` and `tsconfig.node.json`. Neither referenced project sets `"composite": true`. Plain `tsc` does not build project references; it compiles the root project, which has no files. `npm run build` and CI both depend on this command.

**Why it matters (INFERRED):** Type errors may reach `vite build` (which transpiles without typechecking) and production. The `z.ZodType` schema-drift guard in `src/types/schemas.ts` may also never run, which helps explain M1. The README describes CI as enforcing typecheck, so the documented gate would be misleading.

**Recommendation:** Use `tsc -b` with `composite: true` and `tsBuildInfoFile` in both referenced projects, or run `tsc -p tsconfig.app.json --noEmit && tsc -p tsconfig.node.json --noEmit`. Verify the file list with `tsc --listFiles` (not run during this audit).

**Verification:** Config shape read directly; TypeScript behavior inferred from project-reference semantics.

---

### M4 — Coverage thresholds are configured but never enforced

**Severity:** Medium · **Evidence:** OBSERVED · **Category:** CI/CD

**Anchors:** `vitest.config.ts:18-35`, `package.json:14-16`, `.github/workflows/ci.yml:44-45`, `.github/workflows/deploy-pages.yml:46-47`, `README.md:288`

**Observed:** `vitest.config.ts` sets thresholds (statements 60, branches 48, functions 48, lines 60). `package.json` has both `test` (`vitest run`) and `test:coverage` (`vitest run --coverage`). CI and deploy run `npm run test`, so the thresholds never execute. The README documents `npm run test:coverage` as the coverage command.

**Why it matters:** Coverage can fall below the declared bar without any failing check. The thresholds create a false sense of enforcement.

**Recommendation:** Run `npm run test:coverage` in CI (and optionally deploy), upload the report, and keep plain `test` for fast local loops. If coverage is intentionally advisory, remove the thresholds or document that they are local-only.

**Verification:** Workflow and config reading; no test run.

---

### M5 — CI omits the two strongest data-integrity checks

**Severity:** Medium · **Evidence:** OBSERVED · **Category:** CI/CD

**Anchors:** `.github/workflows/ci.yml:68-72`, `.github/workflows/sync.yml:78-82`, `README.md:355-357`

**Observed:** The CI pipeline job runs pytest and `python -m pipeline.locations --check`. The scheduled sync runs `python -m pipeline.sanity_check` and `python -m pipeline.generated_tree_check` after generation. CI never runs either check against the committed `v1/` tree.

**Why it matters:** A pull request that edits `v1/` data, history, or the generator can pass CI even when the committed tree is inconsistent. The checks only run in the scheduled sync, which commits generated data rather than reviewing a PR. Deploy validates some v1 and location totals, but not history or all cross-file invariants.

**Recommendation:** Add `python -m pipeline.sanity_check` and `python -m pipeline.generated_tree_check` to the CI pipeline job. They read the committed tree and are cheap. Also consider adding `python -m pipeline.health_check old/index.json v1/index.json` once L3 is addressed.

**Verification:** Workflow reading; no check run.

---

### M6 — Direct province links lose the pager and arrow navigation

**Severity:** Medium · **Evidence:** OBSERVED · **Category:** Frontend correctness

**Anchors:** `src/pages/ProvinceDetailPage.tsx:43-51`, `src/pages/ProvinceDetailPage.tsx:64-72`, `src/pages/ProvinceDetailPage.tsx:108-112`, `src/pages/ProvinceDetailPage.tsx:321-323`, `src/pages/ProvinceListPage.tsx:62-64`

**Observed:** `ProvinceDetailPage` selects `index` from the fuel store but never selects or calls `fetchIndex`; its mount effect only calls `fetchProvince(slug)`. `provinceList` is derived from `index`, `adjacent` from `provinceList`, and `ProvincePager` returns `null` when `adjacent` or `total` is missing. Only `ProvinceListPage` calls `fetchIndex()` on mount.

**Why it matters:** A shared or bookmarked `/provinsi/:slug` URL opened in a fresh session shows the province data but no previous/next pager and no ArrowLeft/ArrowRight navigation. The user must visit `/provinsi` first, which defeats deep linking.

**Recommendation:** Call `fetchIndex()` cache-aware when `index` is null in `ProvinceDetailPage`, or move the index fetch into a shared layout/route loader. Add a test that mounts the detail page with an empty store and asserts the pager appears after the index resolves.

**Verification:** Code-path reading; no browser run.

---

### M7 — Global arrow keys hijack selects and chart points

**Severity:** Medium · **Evidence:** OBSERVED · **Category:** Frontend correctness / accessibility

**Anchors:** `src/pages/ProvinceDetailPage.tsx:75-88`, `src/components/PriceHistoryChart.canvas.tsx:212-238`

**Observed:** The document-level `keydown` handler ignores only `INPUT` and `TEXTAREA`. It navigates on ArrowLeft/ArrowRight for any other target. The price chart renders focusable `<rect role="button" tabIndex={0}>` points; the page also has buttons and links.

**Why it matters:** Pressing ArrowLeft/ArrowRight while a chart point is focused navigates to another province instead of interacting with the chart. Any future `<select>`, contenteditable, or custom arrow-key widget on this page would be hijacked the same way. Keyboard users can trigger unexpected route changes.

**Recommendation:** Ignore events from `SELECT`, `BUTTON`, `A`, `[contenteditable]`, `[role="button"]`, `[role="menuitem"]`, and any element with a non-negative tabindex; or scope the shortcut to when the target is `body`/the main container. Consider `Alt+Arrow` or relying on the visible pager buttons.

**Verification:** Code reading; no keyboard interaction run.

---

### M8 — The chunk-error retry button cannot re-attempt the import

**Severity:** Medium · **Evidence:** OBSERVED code / INFERRED behavior · **Category:** Frontend resilience

**Anchors:** `src/router.tsx:20-24`, `src/router.tsx:78-84`, `src/utils/retry-import.ts:14-21`

**Observed:** `lazyWithRetry` wraps `React.lazy(() => retryDynamicImport(importFn))`. `retryDynamicImport` retries the import once after a delay, then rejects. `ChunkErrorBoundary.handleRetry` only calls `this.setState({ hasError: false })`.

**Why it matters (INFERRED):** `React.lazy` caches the promise and its rejected result. Resetting the boundary re-renders the same lazy component, which throws the cached error again. The retry button therefore cannot recover from a chunk load failure; the user must reload the page. The UI presents a retry affordance that does not retry.

**Recommendation:** On retry, call `window.location.reload()` (optionally with a cache-busting query), or implement a wrapper that creates a fresh lazy component per attempt (for example, a keyed remount with a new loader). Add a test that simulates a rejected import and asserts the retry path actually invokes the loader again or reloads.

**Verification:** Code reading; React.lazy caching behavior inferred, not executed.

---

### M9 — CSV export is injectable and has a fragile download lifecycle

**Severity:** Medium · **Evidence:** OBSERVED code / INFERRED browser impact · **Category:** Frontend security / correctness

**Anchors:** `src/utils/csv-export.ts:1-7`, `src/utils/csv-export.ts:19-24`, `src/pages/NationalPage.tsx:381-399`

**Observed:** `escapeCell` quotes only values containing a comma, quote, or newline. It does not neutralize cells beginning with `=`, `+`, `-`, `@`, tab, or carriage return. `NationalPage` exports upstream province names and prices. `exportToCsv` creates an anchor, sets `href`/`download`, calls `click()` without appending the anchor to the document, and immediately calls `URL.revokeObjectURL(url)`.

**Why it matters (INFERRED):** A province or product name beginning with `=` can execute a formula in Excel/Sheets (CSV formula injection). Detached anchors and immediate revocation are known to fail in some browsers, producing no download or a canceled download. Quoting alone does not prevent formula evaluation.

**Recommendation:** Prefix dangerous cells with a single quote (or a tab) before quoting; treat `=`, `+`, `-`, `@`, `\t`, and `\r` as dangerous. Append the anchor to `document.body`, click, remove it, and revoke the object URL in `setTimeout(..., 0)` or `requestAnimationFrame`. Add unit tests for both behaviors.

**Verification:** Code reading; browser download behavior inferred.

---

### M10 — EV charging stations are labeled “SPBU”

**Severity:** Medium · **Evidence:** OBSERVED · **Category:** Frontend correctness

**Anchors:** `src/utils/location.ts:222`, `src/utils/location.ts:230`, `src/components/LocationRecordList.tsx:194-196`

**Observed:** `normalizeEvRecords` sets `title: \`SPBU ${outlet.id}\`` and `mapsParts: mapsParts(\`SPBU ${outlet.id}\`, ...)`. EV records represent SPKLU/SPBKLU charging locations, not SPBU fuel stations. Because the list hides the ID badge when the title already contains the ID, the visible title is simply “SPBU {id}”.

**Why it matters:** EV stations are mislabeled in list rows, the detail sheet, share text, and Google Maps search queries. Users may search for the wrong facility type and get poor directions. This is a user-facing data-presentation bug, not a cosmetic issue.

**Recommendation:** Choose the title from the flags: `SPKLU {id}`, `SPBKLU {id}`, or `SPKLU/SPBKLU {id}`. Update `mapsParts` to use the same label. Add a unit test for a record with `spklu: true`, one with `spbklu: true`, and one with both.

**Verification:** Code and generated EV payload shape read; no browser run.

---

### M11 — CSP blocks a configured external API base

**Severity:** Medium · **Evidence:** OBSERVED · **Category:** Security / configuration

**Anchors:** `vite.config.ts:33`, `src/api/client.ts:62-66`, `.env.example:4-12`

**Observed:** The client resolves the API base from `VITE_API_BASE_URL` when set, otherwise from `BASE_URL`. `.env.example` documents pointing the dashboard at another static host (for example, a local server). The production CSP hardcodes `connect-src 'self' https://portfolio.whub.my.id`. The CSP is injected only in build mode.

**Why it matters:** A production build configured with an external `VITE_API_BASE_URL` will have its API requests blocked by CSP. The documented configuration path is therefore broken for external hosts. Same-origin forks are unaffected because `'self'` covers their own origin.

**Recommendation:** Derive `connect-src` from the configured API base at build time (include `'self'` and the external origin), or explicitly document that external API hosts require editing `vite.config.ts`. Add a build-time assertion that the configured base is covered by the policy.

**Verification:** Config and client reading; no build or browser run.

---

## 5. Low-Severity Notes

- **L1 — product date dropped.** The generator writes per-product `pertamina_updated_at` (`pipeline/fetch_normalize.py:220-228`), but `productSchema`/`Product` omit it (`src/types/schemas.ts:29-33`, `src/types/api.ts:35-39`). Currently the UI only uses the province-level date, so the impact is low; add the field if per-product dates may diverge.
- **L2 — slug collision overwrite.** `pipeline/fetch_normalize.py:456-469` appends `-2` without checking whether that slug is already a real province. A feed containing both `X` and `X-2` plus a duplicate `X` can overwrite the real `X-2` file/index entry. Loop until an unused slug is found.
- **L3 — `health_check` unused.** `pipeline/health_check.py` implements province-delta, zero-product, and stale-`synced_at` checks, but only its test imports it. Wire it into sync with old/new index files, or delete it.
- **L4 — legacy sitemap generator.** `pipeline/generate_sitemap.py` hardcodes `BASE_URL`, includes a `peta` route that no longer exists, and writes `public/sitemap.xml`; production uses `vite.config.ts:103-198`. Delete it and its tests or align it.
- **L5 — deploy duplication.** `deploy-pages.yml` repeats lint/test/build and re-copies `v1` after `staticApiPlugin` already copied it. Pick one path to avoid drift and wasted minutes.
- **L6 — `awk` path parsing.** `sync.yml:87` uses `git status --porcelain | awk '{print $2}'`, which breaks on spaces and renames. Use `-z` and NUL-separated parsing.
- **L7 — artifact validation gaps.** `scripts/validate-pages-artifact.mjs` does not check `v1/history/*` or the CSP meta. Add both; the sync check covers history before commit, but manual commits and artifact regressions remain.
- **L8 — ESLint scope.** `eslint.config.js` uses the non-type-aware `recommended` config and only `**/*.{ts,tsx}`. Config files and `.mjs` scripts are outside the lint graph.
- **L9 — 429/408.** `isTransientError` treats only 5xx as transient. 408 and 429 should be retryable; honor `Retry-After` if available.
- **L10 — no in-flight guard.** `runFetch` checks cache and retry count but not an in-flight request. Concurrent mount/visibility/retry calls can duplicate network work and race state.
- **L11 — location store duplication.** The four family fetchers are near-identical; extract a helper like `fuel-store`'s `runFetch`.
- **L12 — history feed cost.** `/perubahan` fetches the index plus 40 province files (concurrency 5) on first visit and on every visibility refresh with `bypassCache=true`. Add an aggregate feed or lazy loading.
- **L13 — reduced motion.** `scroll-behavior: smooth` and `.shimmer` are not disabled under `prefers-reduced-motion`; the existing block covers only fade-in and the sheet.
- **L14 — chart semantics.** Focusable chart points use `role="button"` but have no Enter/Space activation; list page changes are not announced. Use a non-interactive graphic role or implement activation, and add an `aria-live` page status.
- **L15 — CSP hardening.** Add `object-src 'none'`; note that `frame-ancestors` cannot be enforced through a meta tag on GitHub Pages, so clickjacking protection needs a deployment-level control or is a documented limitation.
- **L16 — SPBU data quality.** SPBU payloads contain only `id` and `address`; 35 of 3,750 records have `null` addresses, and the UI synthesizes “SPBU {id}”. If upstream exposes a station name, publish it; otherwise document the limitation.

---

## 6. Summary Statistics

### 6.1 Findings by Severity

| Severity | Count |
| --- | ---: |
| Critical | 0 |
| High | 1 |
| Medium | 11 |
| Low | 16 |
| **Total** | **28** |

### 6.2 Findings by Category

| Category | High | Medium | Low | Total |
| --- | ---: | ---: | ---: | ---: |
| Data contracts and schema drift | 0 | 1 | 1 | 2 |
| Pipeline integrity and data safety | 1 | 1 | 3 | 5 |
| CI/CD and release gates | 0 | 3 | 4 | 7 |
| Frontend correctness and resilience | 0 | 5 | 3 | 8 |
| Accessibility and motion | 0 | 0 | 2 | 2 |
| Security and configuration | 0 | 1 | 1 | 2 |
| Performance and caching | 0 | 0 | 1 | 1 |
| Data quality and documentation | 0 | 0 | 1 | 1 |
| **Total** | **1** | **11** | **16** | **28** |

### 6.3 Evidence Labels

| Label | Count |
| --- | ---: |
| OBSERVED | 24 |
| OBSERVED code / INFERRED effect | 4 |
| ASSUMED only | 0 |
| **Total** | **28** |

### 6.4 Inspection Coverage

| Metric | Value |
| --- | ---: |
| Tracked files in repository | 738 |
| TS/TSX source files | 150 |
| Pipeline Python files (including tests) | 24 |
| Workflows | 3 |
| Scripts | 4 |
| `v1/` JSON files | 83 |
| `public/lokasi/` JSON files | 437 |
| Generated provinces | 40 |
| Products per province | 9 |
| History files / points | 40 / 696 |
| Location outlets | 6,356 |
| Tracked test files | 73 |

### 6.5 Generated Data Consistency Checks Performed (Structural Only)

- `v1/index.json` `provinsi_count` equals the number of province entries (40).
- `v1/provinsi/` contains 40 files; every file has 9 products.
- `v1/nasional.json` contains 40 provinces and the same province shape.
- `v1/history/index.json` has 40 entries; 40 history files exist; the summary reports 696 points.
- Location catalog/summary totals agree: SPBU 3,750; LPG 2,408; EV 54; Bright 144; total 6,356.
- Location family indexes agree with the catalog/summary totals and with sampled payload shapes; the full per-payload cross-check was not run.
- All location province slugs are present in `v1/index.json`; no location-to-price slug mismatch was observed.
- `v1/index.json` file sizes and the generated tree were not re-validated by running the validators; only counts and shapes were inspected structurally.

---

## 7. Recheck Notes

### 7.1 Preliminary Findings Confirmed

- National schema omission and the `source_fetched_at` fallback: confirmed at `src/types/schemas.ts:76-83`, `src/pages/PriceMatrixPage.tsx:118`, with payload evidence from `v1/nasional.json` and generator evidence at `pipeline/fetch_normalize.py:498-505`.
- Fuel-store in-flight gap: confirmed at `src/stores/fuel-store.ts:105-134`; cache and retry-count checks exist, but no loading/in-flight guard.
- Location-store duplication: confirmed at `src/stores/location-store.ts:189-283`.
- CSV export issues: confirmed at `src/utils/csv-export.ts:1-7,19-24`; no formula guard, detached anchor, immediate revoke.
- 429/408 classification: confirmed at `src/utils/api-error.ts:31-44`.
- Chunk retry: confirmed at `src/router.tsx:20-24,78-84` and `src/utils/retry-import.ts:14-21`; the retry only resets boundary state.
- Province-detail index gap: confirmed at `src/pages/ProvinceDetailPage.tsx:43-51,108-112,321-323`; only `ProvinceListPage` calls `fetchIndex`.
- Reduced-motion gaps: confirmed at `src/index.css:69-70,203-212,280-288`.
- CSP/base coupling: confirmed at `vite.config.ts:33`, `src/api/client.ts:62-66`, `.env.example:4-12`.
- CI coverage gap: confirmed at `vitest.config.ts:18-35`, `package.json:14-16`, `.github/workflows/ci.yml:44-45`.
- CI data-check gap: confirmed at `.github/workflows/ci.yml:68-72` versus `.github/workflows/sync.yml:78-82`.
- Deploy duplication: confirmed at `.github/workflows/deploy-pages.yml:43-56` and `vite.config.ts:65-79`.
- Sync `awk` parsing: confirmed at `.github/workflows/sync.yml:87`.
- Artifact validation gaps: confirmed at `scripts/validate-pages-artifact.mjs:6-18,57-72`; no history or CSP checks.
- History index behavior: confirmed at `pipeline/history.py:173-201,203-211`, `pipeline/fetch_normalize.py:564-585`, `pipeline/generated_tree_check.py:48-52`.
- Legacy sitemap and unused health check: confirmed by reference search; only tests import them.

### 7.2 Preliminary Findings Dismissed or Narrowed

- **`pipeline/locations.py::_replace_tree` EXDEV concern — dismissed.** `publish()` stages inside the target's parent directory (`pipeline/locations.py:947-952`), so `os.replace` is a same-device rename. The cross-device fallback in `fetch_normalize._replace_tree` is needed because that staging directory comes from the system temp directory, which may be a different filesystem.
- **Same-name province collision history mismatch — narrowed.** The staged history copy uses the original slug set, and `update_history` writes renamed slugs. For two provinces with the same name, the file/index sets still match. The remaining edge case is a real province whose slug already ends in `-2` (L2).
- **Location province slugs versus v1 slugs — dismissed.** All 34 SPBU, 38 LPG, and 4 EV province slugs exist in `v1/index.json`; no 404 mismatch was observed.
- **`v1/index.json` file-size drift — not established.** Counts and shapes are consistent; file sizes were not recomputed, and the validator was not run.
- **`_build_spbu` missing name — narrowed to a data-quality note (L16).** The payload shape is internally consistent; whether upstream exposes a name is not established from tracked evidence.

### 7.3 Not Verified / Limitations

- **M3 (`tsc` no-op)** is inferred from project-reference semantics; no `tsc` command was run.
- **M8 (React.lazy retry)** is inferred from React's lazy caching behavior; no browser test was run.
- **M9 (browser download behavior)** is inferred; no browser test was run.
- **M11 (CSP blocking)** is inferred from the policy and client configuration; no production build with an external base was made.
- **M2 (history pruning impact)** is inferred from the code path; no partial-feed simulation was run.
- **No tests, builds, typechecks, linters, generators, or verifiers were run.** The audit used reading, grep, and structural PowerShell inspection of JSON only.
- **Live production state** (sync #657, deploy #535, live “Prices effective since” and “Last checked” labels) comes from earlier verification in this session; it was not re-fetched during the audit.
- **Excluded paths** were not inspected: `node_modules/`, `dist/`, `build/`, `coverage/`, `.git/`, lockfiles, binaries, `data-baru/`, `design-lab/`, `prototype/`, and the gitignored `raw/`.

---

## 8. Suggested Order of Work

1. **Fix H1 first.** Preserve history index entries for failed provinces or fail fast before staging. Add a single-province failure test. This removes the highest-risk production blocker.
2. **Add the province-set guard (M2).** Compare the incoming slug set to the previous index and refuse unexpected drops; keep orphan history until explicit pruning.
3. **Repair the quality gates (M3, M4, M5).** Make typecheck real, run coverage, and add sanity/generated-tree checks to CI. These are cheap changes with broad payoff.
4. **Fix the schema drift (M1, L1).** Add the missing optional fields and a key-parity test so the documented metadata is actually available.
5. **Fix the user-facing frontend defects (M10, M6, M7, M8, M9).** EV labeling, direct-link pager, keyboard scoping, chunk retry, and CSV export.
6. **Align the CSP with configuration (M11, L15).** Derive `connect-src` from the build-time API base; add `object-src 'none'`; document the `frame-ancestors` limitation.
7. **Clear the low-severity backlog (L2-L16).** Prioritize L2 (slug collision), L3/L4 (dead code), L5/L6/L7 (CI hygiene), and L12/L13 (performance and motion).

---

*End of audit.*
