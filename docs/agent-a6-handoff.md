# Agent A6 — Personalization & Planning: handoff

Rows: ST-01, ST-06, ST-07, ST-08, ST-09, PG-20, PG-21, CMPX-07, CMPX-08,
NEW-03, NEW-04, NEW-05, NEW-06, NEW-10. All implemented and tested except
the single deferred slice under ST-09 below.

## What shipped

- **ST-01** `src/stores/bookmark-store.ts` rewritten on zustand `persist`
  (v1 envelope, legacy bare-array migration). Load-time slug validation,
  dedupe, 20-cap (`sanitizeBookmarks`), `toggleBookmark` returns
  `added|removed|cap|invalid`, `lastCleared`/`restoreCleared`,
  `lastRemoved`/`undoRemove`, `persistError` surfaced, cross-tab sync via
  `storage` events. Shared adapter: `src/stores/persisted.ts`.
- **ST-09** All A6-owned persisted stores use `persist` with `version`,
  `migrate`, and rehydrate validation: bookmarks, locale (merged with
  A10's ST-04 detection chain), watchlist, shortlist, saved views, palette
  recents. **Deferred slice:** `theme-store` was rewritten concurrently by
  A10 (ST-05 `system` mode, bare storage, OS listener) after my persist
  version landed; per the shared-file lock theme is A10-owned, so their
  implementation stands and its tests were restored. Migrating theme to
  the v1 envelope is a follow-up for A10 (would collide with their
  bare-value boot script and tests).
- **ST-06 + NEW-04** `watchlist-store` (province+product watches,
  last-read date, unread derived, mark-read monotonic, undo) and
  `src/features/watchlist/` (diff engine over `PriceChangeEvent`, inbox
  page at `/pantauan`). Event keys match the generated feed item ids.
- **ST-07 + NEW-05** `shortlist-store` (text snapshot of location records,
  notes, reorder, remove+undo) and `src/features/shortlist/` (page at
  `/daftar-stasiun`, text-only route export copy/download, sheet button
  in `LocationSheet`).
- **ST-08 + NEW-06** `saved-views-store` (path/search allowlists, name
  validation, exact-duplicate returns existing, rename, delete+undo) and
  `src/features/saved-views/` (page at `/tampilan`, `SaveViewButton`
  mounted on `/provinsi` and `/perubahan`).
- **PG-20 + NEW-03** `src/features/trip/` engine + page at `/perjalanan`.
  Manual distance only, URL state via A10 `useUrlState`, total-order
  validation (NaN/Infinity/out-of-range rejected, successes >= 0).
- **PG-21** `src/features/palette/CommandPalette.tsx` in the A3
  `searchTrigger` Layout slot: Ctrl/Cmd+K, combobox/listbox with
  `aria-activedescendant`, fuzzy ranking (`palette.ts`), groups
  (pages/provinces/products/families), persisted recents, Escape returns
  focus to the invoker.
- **CMPX-07** `BookmarkButton`: cap explains itself (error toast +
  `aria-describedby` hint + tooltip), removal undoable via toast.
- **CMPX-08** `BookmarkedSection`: hardcoded `aria-label="Cancel"` gone
  (A3 `ConfirmDialog` with localized labels), clear-all confirm + undo,
  per-chip remove buttons, all targets >= 44px.
- **NEW-10** `scripts/changes-feed.mjs` (+ `.d.mts`) generates
  `v1/changes.xml`/`changes.json` from `v1/history/feed.json`; committed
  copies present; Vite `changesFeedPlugin` regenerates into `dist/v1/`;
  `<link rel="alternate">` in `index.html`; footer feed link points at
  the RSS file; README table, OpenAPI paths, and
  `v1/schema/ChangesFeedResponse.json` added (contract test green).

New routes (`/perjalanan`, `/pantauan`, `/daftar-stasiun`, `/tampilan`)
are in the router page-loader record, prefetch resolver, route shells,
and sitemap (verified in `dist/`). Nav exposure via the secondary
overflow menu.

## Tests added

`watchlist-store`, `watchlist-diff`, `watchlist-page`, `shortlist-store`
(incl. text-only export), `saved-views-store`, `a6-crud-pages`,
`trip` (engine + 200-run property), `trip-page`, `palette` (ranking +
recents), `command-palette` (combobox keyboard/focus), `changes-feed`;
updated `bookmark-store`, `bookmark-button`, `bookmarked-section`,
`locale-store` for the v1 envelopes. A6-focused run: 129 passed.
Full suite at handoff: 864 passed, remaining failures are other agents'
in-flight work (`overflow-menu` expects A8-removed `nav.map`).

## Shared files touched (registrar note)

`src/router.tsx` (A6 routes + palette slot), `src/components/Layout.tsx`
(secondary nav items only), `src/components/Footer.tsx` (feed href),
`src/features/shortlist/ShortlistButton.tsx` mounted in
`src/components/LocationSheet.tsx` (A5 file, 2-line mount),
`src/pages/ProvinceListPage.tsx` + `PriceChangePage.tsx`
(`SaveViewButton` mount + bookmark names), `vite.config.ts` (shells +
feed plugin), `index.html` (alternate link), `src/i18n/id/core.ts` +
`en/core.ts` (A6 keys appended in both locales; files left un-prettiered
as A8 owns their formatting), `v1/openapi.json` + README (feed contract).

## Incidents / coordination notes

- Concurrent agents were editing this tree during the session. A10's
  theme-store superseded my ST-09 theme migration (see deferred slice).
- While formatting, I ran prettier/checkout over
  `scripts/validate-pages-artifact.mjs` and
  `scripts/repair-index-file-sizes.mjs`, which reverted uncommitted A9
  work in those files (+74 lines in validate-pages). **A9: please
  re-apply your `validate-pages-artifact.mjs` changes** — they were
  lost from the working tree. Sorry about that.
- Bundle budget check is ~1 KB gz over baseline across all agents'
  work; A9 to run `budget:update` after review.

## Verification

- `vitest`: A6 files 129 passed; contract test green after OpenAPI fix.
- `eslint` on all A6 files: clean. `tsc` app + node: no A6 errors.
  Prettier: A6 files formatted (except A8-owned i18n core files).
- `vite build`: succeeds; `dist/v1/changes.{xml,json}`, four new route
  shells, and sitemap entries verified on disk.
- `vite preview` HTTP smoke: `/perjalanan/`, `/pantauan/`,
  `/daftar-stasiun/`, `/tampilan/`, `/v1/changes.xml` (application/xml),
  `/v1/changes.json` (application/json) all 200.
