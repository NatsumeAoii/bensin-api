# Quality gates (Agent 9)

Every claim in the improvement backlog that A9 owns is a check that
fails the build. This page maps each row to its gate so changes to a
gate are reviewed with the same care as a threshold change: lowering
a budget, threshold, or tolerance here is a product decision, not a
test fix.

## Row map

| Row | Gate | Where |
| --- | --- | --- |
| TST-01 Playwright journeys | Route deep links, reload/back/forward, `?record=` sheet, Cmd+K palette, offline boot, mobile matrix | `e2e/routes.spec.ts`, `e2e/serve-dist.mjs` |
| TST-02 axe gate | serious/critical = 0 on matrix, province, changes, sheet, trust pages; deliberately broken label fails | `e2e/a11y.spec.ts`, `src/__tests__/unit/a11y-pages.test.tsx` (`toHaveNoAxeViolations`, self-test) |
| TST-03 jsx-a11y lint | `eslint-plugin-jsx-a11y` recommended in CI lint | `eslint.config.js` |
| TST-04 visual regression | Mobile matrix, chart, sheet, print; frozen clock, animations off, 1% pixels | `e2e/visual.spec.ts` (see `e2e/README.md` for OS policy) |
| TST-05 contract tests | README table <-> OpenAPI <-> payload files <-> JSON Schema; dist paths, sitemap<->shells, SHA-256 manifest | `src/__tests__/unit/contract.test.ts`, `scripts/check-api-contract.mjs` |
| TST-06 persistence tests | Missing/corrupt/future-version/quota/migrate-once per persisted store | `src/__tests__/unit/persistence.test.ts` |
| TST-07 keyboard journeys | Menu arrows/Home/End/Escape, sheet trap + focus return, province arrows + modifier guard, palette combobox | `e2e/keyboard.spec.ts`, `src/__tests__/unit/keyboard-journeys.test.tsx` |
| TST-08 setup hardening | `matchMedia`/`ResizeObserver`/`IntersectionObserver`/`scrollTo` mocks; `console.error` fails the test | `src/__tests__/setup.ts` |
| TST-09 test harness | Router+i18n render helper, store reset, axe matcher | `src/__tests__/test-utils.tsx` |
| TST-10 scoped coverage | Global floor 70/60 plus per-glob gates on `api/`, `stores/`, location/comparison/csv utils, `hooks/`, `features/` | `vitest.config.ts` |
| TST-11 perf budgets | Per-chunk + total JS/CSS + per-family JSON within +10% of `scripts/bundle-baseline.json` | `scripts/check-bundle-size.js` (`npm run budget:update` to re-baseline) |
| TST-12 property tests | CSV round-trip, URL-state round-trip, bookmark merge idempotence, nulls-last both directions, formatter locale; 1,000 runs each | `src/__tests__/properties/quality.prop.test.ts` |
| TST-13 regression tests | Search whitespace/aliases, invalid/future dates, date-only TZ safety, sort tie-break, JSON-LD idempotence, locale chain, theme OS listener | `src/__tests__/unit/regression-bugs.test.ts` |
| TST-14 chart canvas | SVG geometry: step path, roving tab stop, arrow/Home/End movement, DPR/resize independence | `src/__tests__/unit/chart-canvas.test.tsx` |
| TST-15 flake policy | `retries: 0`; quarantine entries need owner/reason/expiry or CI fails | `e2e/quarantine.json`, `scripts/check-flake-policy.mjs`, `e2e/playwright.config.ts` |
| NEW-12 e2e/ from zero | Config, fixtures, base-path matrix (`/bensin-api/` and `/`) green locally and in CI | `e2e/`, `scripts/build-for-e2e.mjs` |

Adjacent audit items folded into the same pass: S28 (total bundle
budget), S54 (pinned `pip-audit`), S56 (coverage floor raised),
S57 (Python coverage gate, 75% production floor in `.coveragerc`),
S61 (sitemap<->shell contract), S64 (sync cron at minute 17),
S65 (sync failure opens an issue), S66 (deploy checks out the exact
sync SHA), S68 (post-deploy live smoke check).

## Commands

```bash
npm run lint && npm run typecheck && npm test
npm run test:coverage        # thresholds enforced here
npm run build                # typecheck + vite build + bundle budget
npm run check:contract       # dist contract after a build
npm run test:e2e             # production base
npm run test:e2e:root        # root base matrix
npm run pipeline:test        # Python suite (coverage in CI)
```

## Findings handed to owning agents (not hidden)

These were discovered by the new gates and are recorded here instead
of being silently absorbed. Severity is the gate impact, not a
judgement on the owning stream's sequencing.

1. **Service worker first-visit offline reload is blank.** The SW
   precaches only the shell; hashed assets enter the runtime cache on
   the first SW-controlled load, so "first visit, then offline" has
   no executable scripts. Returning visits work perfectly (gated in
   `e2e/routes.spec.ts`). Fix belongs to A1: have the build emit a
   precache manifest of hashed assets into the worker (R-01/NEW-09).
2. **CSP inline-script console errors on SW-served shells.** Two
   `Executing inline script violates...` errors appear when the SW
   serves a navigation. The committed `dist/index.html` hash verifies
   correctly, so the mismatch appears only on the cache-served copy.
   Owner: A1 (worker response handling).
3. **Palette Escape only works from the input.** There is no
   document-level Escape handler, so pressing Escape in the brief
   window before the input autofocus (or if focus is moved) does
   nothing. Owner: A6 (PG-21).
4. **Moderate axe findings remain** (not gated): heading-order on
   `/perubahan` (h3 timeline groups after h1), and dark-mode contrast
   is not covered by the E2E axe runs (light only). Owner: A7/A8.

## Bugs the gates caught during this pass

Fixed at the root while wiring the gates (each with a regression
test): JSON-LD script churn on every render, `datasetSchema`
description under Google's 50-character minimum and homepage URL on
province pages, `webPageSchema` leaking query strings, impossible
dates (`2026-02-31`) rolling over to March, locale detection ignoring
`navigator.languages` order and `?lang=`, focus being stolen to
`<main>` when a `?record=` sheet closes, color-contrast failures
(brand orange-600 wordmark, emerald-600 deltas, stone-400/500 small
text, translucent count badges), label-in-name mismatches (palette
trigger, locale toggle, product pills, price cards), 20px and
flex-shrunk 24px touch targets, and `<dl>` elements used as plain
lists on the status page.
