# Agent 2 (Contracts, Types & Transport) — Handoff, 2026-12-14

Scope: `suggestion_audit_full_2026-12-14.md` §5 — 22 rows, 30 points.
All rows implemented. Scoped gates green; global gates (full typecheck /
build / suite) are blocked by other agents' in-flight work in this shared
tree (details at the bottom). No backend, no coordinates, no UI surface
renders the new `brand` stub.

## Rows and done-gate evidence

| Row | Pri | Done gate evidence |
| --- | --- | --- |
| API-01 | MUST S | `CANCELLED` added to `ApiErrorCode` (`src/api/errors.ts`); caller abort (pre-aborted or mid-flight) rejects `CANCELLED`, never `TIMEOUT`. Tested in `api-client.test.ts` ("caller signal is already aborted", "aborts mid-flight"). |
| API-02 | MUST S | Every getter accepts `ApiRequestOptions` incl. `signal` — province, history, spbu-city, lpg/ev/bright. Tested: `getLocationCatalog`/`getSpbuCity` with aborted signal reject `CANCELLED` without fetching; slug getters thread the combined signal to `fetch`. |
| API-03 | MUST S | Transport throws only `code` + structured fields (`status`, `retryAfterMs`, `issues`, `cause`); no display-string literals remain in `src/api/`. Copy mapped in `src/utils/api-error.ts` (`error.cancelled` added both locales). `ApiError("NETWORK_ERROR")` / `ApiError("HTTP_ERROR", { status })` is the only constructor shape; all 47 legacy call sites updated. |
| API-04 | SHOULD M | In-flight dedup + short cache moved into the client (`src/api/cache.ts`, `transport.ts`): two simultaneous `getSpbuIndex()` calls produce one network request. Tested in `api-transport.test.ts`. |
| API-05 | SHOULD S | Bounded retry (default 1, max 3) for 429/503 only, honouring `Retry-After`, jittered backoff otherwise, abortable sleep (`src/api/retry.ts`). Tested: 503 + `Retry-After: 2` refetches at 2000 ms, not before; `retries: 0` disables. |
| API-06 | SHOULD M | `getAllHistory(slugs, concurrency?, options?)` (all forms) returns per-slug `HistorySettlement[]` with `ApiError` reasons and fires `onProgress {completed,total,failed,slug,ok}` (`src/api/bulk-history.ts`). Tested incl. dedupe + 404 reason codes. A10's fuel-store consumes `slug`/`reason.code` (`historyFeedFailureDetails`). |
| API-07 | NICE S | Per-call `timeoutMs` override, clamped > 0 else 10 s default; `Retry-After` HTTP-date parsing clamps past dates (clock skew) to 0. Unit-tested (`parseRetryAfter` suite + timeout test). |
| API-08 | SHOULD S | Zod issue paths formatted (`provinsi.aceh.products.0.price_rupiah: …`), stored on `ApiError.issues`, logged via `console.warn` in DEV only; production copy stays generic. |
| API-09 | SHOULD M | `CACHE_STALE_TIMES = { price: 60s, location: 5min }` in transport; endpoint getters supply the family default, stores pass `forceRefresh` on explicit retry/refresh. Tested: re-mount within staleTime issues no request; after 61 s it refetches; `forceRefresh` bypasses. |
| API-10 | NICE S | Split into `errors.ts` (63), `cache.ts` (61), `retry.ts` (67), `transport.ts` (171), `bulk-history.ts` (90), `endpoints.ts` (189); `client.ts` is a 22-line barrel preserving `@/api/client`. All files ≤ 200 lines, lint/format clean. |
| API-11 | NICE S | 200 + `text/html` SPA fallback fixture still rejects `HTTP_ERROR 404` (existing test, green); documented in OpenAPI 404 description. |
| TY-01 | MUST M | All wire types are `z.infer` of the schemas (`src/types/api.ts`, `location.ts`); schemas no longer annotate `z.ZodType<HandType>`. Removing a schema field now breaks `tsc` (verified by construction: no hand-written wire interfaces remain). |
| TY-02 | SHOULD S | `supportedVersionSchema`: only major 1 accepted (`v1`, `1`, `1.x`); `v2` fixture rejected with readable issue. Tested in `api-schemas.test.ts`. Applied to index/national/catalog/history-feed versions. |
| TY-03 | SHOULD S | Prices: safe-int checks, `min 0 / max 10_000_000`, cross-field rules (`available` ⇒ positive, `unavailable` ⇒ null, `unknown` ⇒ null-or-positive; `0` rejected everywhere with the documented rule). Negative/float fixtures fail. Objects are loose (strip unknowns) by recorded decision — generator-side Pydantic stays `extra="forbid"`. |
| TY-04 | SHOULD S | Shared `locationFreshnessShape/Schema` composed into catalog, summary, all indexes and payloads; shared `sourceMetaShape` for prices; ISO-datetime (`z.iso.datetime({offset:true})`) on all timestamps; history dates via `z.iso.date()` (rejects 2026-02-30). |
| TY-05 | MUST M | `Product.effective_from` / `observed_at` added (schema + Pydantic + `build_province_file` emitter); history payloads/feed gained `synced_at`/`generated_at`/`version` (history.py emitter + models). Fields optional → UI needs no casts when present. |
| TY-06 | MUST M | Location types expose per-family freshness: catalog top-level + per-family meta, `LocationSummaryResponse.families` partial record, and freshness on every index/payload. Pipeline: A5 built the `generated_at` plumbing in `locations.py`; A2 extended `_freshness()` with `synced_at` + `status: "fresh"` so all three TY-06 fields emit. |
| TY-07 | NICE S | `PRODUCT_ORDER` moved to `src/types/products.ts` (single source; `utils/products.ts` re-exports). `KnownProductName`, `ProductName = Known | (string & {})`, `isKnownProductName`. Unknown upstream names validate and render as plain strings (tested). |
| TY-08 | NICE S | `src/types/zod.ts` kept and documented as the single jitless-config entry point imported by both schema modules (it was referenced, not dead). Header now states the TY-08 contract. |
| TY-09 | SHOULD M | `npm run schema:generate` (`scripts/generate-api-schema.ts`, tsx) emits `v1/schema/*.json` (17 types, draft 2020-12; availability rule re-added as `allOf`, version as pattern) — `zod` → `z.toJSONSchema`. Contract test regenerates in memory and fails on drift, so the existing CI frontend job (`test:coverage`) gates it with no workflow change. |
| TY-10 | NICE S | Optional `brand` on Product (TS schema + Pydantic `ProductModel`), never emitted by `fetch_normalize`, never rendered (verified by grep: no component reads `brand`). Migration fixture in `api-schemas.test.ts`: with and without `brand` both validate. |
| NEW-11 | SHOULD M | `v1/openapi.json` (OpenAPI 3.1.0, 16 endpoints, slug pattern params, 404/429/503 responses) built by the same generator; `api-contract.test.ts` loads it, deep-compares to generator output, resolves every `$ref` to a real schema file, and validates committed payloads (ajv 2020 + ajv-formats) against the published schemas. API contract section + `CHANGELOG.md` entry added to README. |

## Files changed (A2-owned)

`src/api/{errors,cache,retry,transport,bulk-history,endpoints,client}.ts` (rewritten/split);
`src/types/{products,api,schemas,location,location-schemas,zod}.ts`;
new `scripts/generate-api-schema.ts`, `v1/openapi.json`, `v1/schema/*.json` (17),
`CHANGELOG.md`; `package.json` (devDeps `tsx`, `ajv`, `ajv-formats`; `schema:generate` script);
pipeline: `pipeline/schemas.py` (lifecycle + brand fields, wider timestamp validators),
`pipeline/fetch_normalize.py` (`observed_at`/`effective_from` emission),
`pipeline/history.py` (history/feed lifecycle stamps),
`pipeline/locations.py` (`_freshness()` synced_at/status extension onto A5's plumbing);
tests: new `api-transport`, `api-schemas`, `api-contract`; updated `api-client`,
`api-error`, `fuel-store` (settlement slug mock), `cache.prop`, `error.prop`, `api.prop`.

## Shared-file touches (manifest)

- `src/utils/api-error.ts` (A7/A10): `CANCELLED` → `error.cancelled` key; non-transient.
- `src/utils/products.ts` (A4): `PRODUCT_ORDER` now re-exported from `@/types/products` (values unchanged).
- `src/stores/fuel-store.ts` / `location-store.ts` (A10): replaced local `toApiError`
  copies with the shared export; fetchers pass `{ forceRefresh: bypassCache }`
  (combined with A10's signal threading) so client cache never swallows an
  explicit refresh; `getAllHistory(slugs, 5, options)` 3-arg form supported.
- `src/components/PriceHistoryChart.tsx` (A7): one `ApiError` construction updated to the new signature.
- `src/i18n/*` (A8): no edits needed at merge time — `error.cancelled` already
  existed in the split `id/core.ts` / `en/core.ts` catalogs (landed by A10/A8).
- `public/lokasi/*`, `v1/*.json` committed payloads: **not regenerated**.
  New lifecycle fields are optional, so committed snapshots stay valid;
  they appear on the next 6-hour sync (regenerating locally would have
  flipped `source_status` to `fallback` and rewritten provenance).

## Verification (scoped, this session)

- `npx vitest run` on all A2-touched files: **108 passed** (api-client,
  api-error, api-transport, api-schemas, api-contract, fuel-store,
  location-store, api/cache/error/retry props).
- `python -m pytest pipeline/tests/` — **103 passed**;
  `generated_tree_check`, `sanity_check`, `locations --check` all pass on the
  committed tree.
- `tsc` filtered to `src/api/**`, `src/types/**`, stores, api-error/products,
  chart, and A2 tests: **zero errors**. ESLint + Prettier clean on A2 files.
- Schema generation is deterministic: re-running `schema:generate` produces
  no diff; every committed payload validates against its published schema.
- `vite build` fails mid-bundle on A4's `PriceMatrixSections` missing export
  (`matrixCell`) — unrelated to A2; `dist/v1/openapi.json` + `dist/v1/schema/*`
  copy was still verified present via the recursive `copy-static-api` plugin.

## Global-gate blockers (other agents' in-flight work, observed 2026-12-14)

Full `npm run ci` cannot go green until, at least: A8's
`translations.test.ts` (stale `translations.id` import after the i18n split)
and `en/prices.ts` syntax, A5's `utils/location.ts` family typing, A6's
bookmark/watchlist/shortlist/saved-views store failures, A3's ui/toast/
tooltip/menu suites, A4's missing `matrixCell` export. None of these touch
A2-owned surfaces; re-run the full suite once lanes converge.

## Deferred slices

- Cross-reload persistent JSON cache (S30/R-01) belongs to A1's service
  worker; A2's cache is session-memory only by design.
- Store-level retry countdown honouring `Retry-After` (UT-01) remains A10's;
  the client now supplies `retryAfterMs` on every `HTTP_ERROR`.
