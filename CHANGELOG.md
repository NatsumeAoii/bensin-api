# Changelog

Notable changes to the published data contract. The dashboard version lives
in `package.json`; this file tracks API/data-schema changes consumers may
depend on.

## Unreleased

### Added

- Published API contract: `v1/openapi.json` (OpenAPI 3.1, 16 endpoints) and
  `v1/schema/<Type>.json` (JSON Schema draft 2020-12 per wire type),
  generated from the dashboard's Zod schemas via `npm run schema:generate`.
  A contract test fails CI on drift and validates committed payloads.

### Changed (additive, non-breaking)

- Products may carry `effective_from` and `observed_at` lifecycle fields.
- History and location payloads may carry `generated_at` / `synced_at` /
  `status` freshness fields.
- Client transport now dedups in-flight requests, caches briefly per family
  (prices 60 s, locations 5 min) with explicit-refresh bypass, retries
  `429`/`503` once honouring `Retry-After`, and reports typed error codes
  (`CANCELLED` is now distinct from `TIMEOUT`) instead of display strings.
- Payload `version` values other than major `1` are now rejected by the
  dashboard client instead of being silently trusted.

### Reserved

- `Product.brand` is accepted by the schemas as a stub for a future verified
  non-Pertamina source. The pipeline does not emit it and no UI renders it.
