# Agent 1 (Platform, Shell & PWA) — Handoff, 2026-12-14

Scope: `suggestion_audit_full_2026-12-14.md` §4 — 22 rows, 29 points.
All rows implemented. Scoped gates green; global gates blocked by other
agents' in-flight work in this shared tree (details at the bottom).

## Rows and done-gate evidence

| Row | Pri | Done gate evidence |
| --- | --- | --- |
| R-01 | MUST L | `public/sw.js` registered from `main.tsx` (`src/utils/service-worker.ts`, production only); strategies: navigation network-first 4 s → cache → shell → offline, assets cache-first, JSON stale-while-revalidate bounded (90 entries). `node --check public/sw.js` passes. Registration unit-tested (`service-worker.test.ts`). |
| R-02 | MUST M | `SwUpdatePrompt`: waiting worker → "Versi baru tersedia" + reload button; SKIP_WAITING only on tap; one reload per session (sessionStorage sentinel); `KILL_SWITCH`/KILL message path in `sw.js` unregisters + clears caches + reloads clients; hourly/focus update checks. |
| R-03 | MUST S | `index.html` inline script now applies theme **and** locale pre-paint; `main.tsx` calls `initTheme()`/`initLocale()` synchronously before first render (removed from `App` `useEffect`). |
| R-04 | SHOULD S | Root route `errorElement: <RouteErrorPage/>`; chunk failures still go through `ChunkErrorBoundary`. Gate tested in `route-error.test.tsx`. |
| R-05 | SHOULD S | Named loaders in `router.tsx`; document-level hover/focus prefetch + idle prefetch (skips `Save-Data`), deduped. Mapping tested in `router-prefetch.test.ts`. |
| R-06 | MUST S | `NavigationAnnouncer`: PUSH-only focus to `#main-content` (`preventScroll`), title announced via polite live region + title MutationObserver; skipped on POP/hash/first load. |
| R-07 | SHOULD M | `ScrollToTop` + `src/utils/scroll-position.ts`: sessionStorage restore on POP, top on PUSH, hash scrollIntoView, rAF-throttled saves. Helpers tested. |
| R-08 | MUST S | Light focus ring `#f97316` (2.80:1, fails) → `#c2410c` (5.18:1); dark `#fb923c` kept (8.73:1). Asserted by computed ratios in `shell-css.test.ts`. |
| R-09 | SHOULD S | `@media print`: `@page A4/12mm`, chrome + `[data-print="hide"]` hidden, `thead` repeats, rows unsplit, pt body text, `.print-exact` opt-in. CSS-tested. |
| R-10 | SHOULD S | `@media (forced-colors: active)` for focus/tables/cards; `.content-visibility-auto` utility. CSS-tested. |
| R-11 | NICE S | `::selection` (both themes), thin scrollbars, `text-size-adjust: 100%`. CSS-tested. |
| R-12 | SHOULD S | `src/utils/web-vitals.ts`: LCP/CLS(session windows)/INP-estimate via PerformanceObserver, console in DEV, `?webvitals=1`/localStorage opt-in in prod, optional `VITE_WEB_VITALS_BEACON_URL` beacon. Pure helpers tested. |
| R-13 | NICE S | All `import.meta.env` keys declared in `vite-env.d.ts` (built-ins + `VITE_API_BASE_URL` + `VITE_WEB_VITALS_BEACON_URL`), documented in README Configuration + `.env.example`. Zero type errors in A1 paths. |
| R-14 | NICE S | `src/utils/storage-notice.ts` one-per-session event → `StorageWriteNotice` banner; hooked into theme-store `persistMode` catch and locale-store `reportWriteError` (re-applied onto A10's rewrites). Tested in `storage-notice.test.ts`. |
| FNT-01 | SHOULD S | `fontPreloadPlugin` in `vite.config.ts` injects latin-only woff2 preload (`fetchpriority=high`) after hashing, before route-shell copy. Verified in real `dist/`: preload present in `index.html` and route shells, latin-ext file emitted but never preloaded. |
| FNT-02 | NICE S | Decision documented in README "Fonts": keep `swap`, reject `optional`, revisit via R-12 field CLS. CSS test asserts `font-display: swap`. |
| FNT-03 | NICE S | Glyph audit vs subset cmaps (fontTools): Rp/—/’/NBSP/↑/↓/− present; ▲▼ absent from both subsets → `TimelineEntry` aria-label switched to ↑↓; ranges not falsely claimed. Asserted in `shell-css.test.ts`. |
| FNT-04 | NICE S | README "Fonts" explains `src/assets/fonts/` (bundled/hashed) vs `public/fonts/OFL.txt` (stable served URL) split. |
| NEW-08 | MUST M | `public/offline.html`: self-contained inline CSS/JS, route list, retry + auto-reload on `online`, SW-injected cached-at timestamp (Asia/Jakarta), no external requests. |
| NEW-09 | MUST L | `public/sw.js` (see R-01/R-02). No `skipWaiting` at install; activation only via prompt. |
| CMPX-36 | SHOULD S | Focus uses `preventScroll`; `ScrollToTop` solely owns scrolling (see R-06/R-07). |
| UT-17 | SHOULD S | `retry-import.ts`: exponential backoff + equal jitter (default 2 retries), one guarded hard reload for chunk-load errors with sessionStorage sentinel. Rewritten tests pass. |

## Files changed (A1-owned)

`index.html`, `src/main.tsx`, `src/App.tsx`, `src/router.tsx`,
`src/index.css`, `src/vite-env.d.ts`, `src/utils/retry-import.ts`,
`src/components/ScrollToTop.tsx`, `vite.config.ts` (font plugin);
new: `public/sw.js`, `public/offline.html`,
`src/utils/{service-worker,web-vitals,storage-notice,scroll-position}.ts`,
`src/components/{RouteErrorPage,StorageWriteNotice,SwUpdatePrompt}.tsx`,
tests `shell-css`, `scroll-to-top`, `storage-notice`, `web-vitals`,
`service-worker`, `router-prefetch`, `route-error` (+ rewrote
`retry-import.test.ts`). README + `.env.example` docs.

## Shared-file touches (manifest)

- `src/i18n/translations.ts` (A8): added `shell.newVersion`,
  `shell.reloadToUpdate`, `shell.storageUnavailable`, `shell.dismiss`
  in both locales; removed two adjacent exact-duplicate
  `error.cancelled` lines (id+en) that failed `tsc` TS1117.
- `src/stores/theme-store.ts`, `src/stores/locale-store.ts` (A10):
  one-line `notifyStorageWriteFailure()` hooks for R-14, re-applied
  after A10's rewrites.
- `src/components/TimelineEntry.tsx` (A7): `▲▼` → `↑↓` (FNT-03, one line).
- `src/stores/bookmark-store.ts` (A6): fixed `export export` typo that
  broke every transform/build (one token).

## Verification (this session)

- Scoped Vitest (A1 files + theme/locale/chunk/pages-smoke): **83 passed**.
  Full suite: 510 passed / 25 failed — all 25 in other agents' domains
  (A2 transport/contracts, A5/A10 location-store, A8 locale/meta-tags).
- ESLint on all A1 files: clean. Prettier applied to A1 files.
- `npm run typecheck`: **zero errors in A1-owned paths** (grep-filtered).
- `node --check public/sw.js`: OK.
- `npx vite build`: **passes** (514 route shells). Verified in `dist/`:
  `sw.js` + `offline.html` copied; latin-only font preload
  (`fetchpriority="high"`, absolute `/bensin-api/assets/...`) present in
  `index.html` **and** route shells (e.g. `dist/provinsi/aceh/index.html`);
  latin-ext emitted but not preloaded (FNT-01 gate).
- `node scripts/check-bundle-size.js`: OK (246.70 KB gzipped total).
- `node scripts/validate-pages-artifact.mjs dist` (after copying
  `index.html` → `404.html` as the deploy workflow does): **validated
  1,115 files**.

## Blocked by concurrent agents (not A1)

`npm run build`'s typecheck step and 25 full-suite tests still fail on
other agents' in-flight refactors in this shared tree (A5
`src/utils/location.ts` family-typing errors, A2 ApiErrorCode/API
refactor, A8 translations export shape, A10 store test expectations).
`vite build` itself is green. Re-run the full gate when those land:

```bash
npm run ci   # lint + typecheck + format:check + test:coverage + build
```
