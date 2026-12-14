# Pertamindex Competitor-Grounded Audit Addendum

**Audit date:** 2026-12-07  
**Baseline:** `suggestion_audit.md` — 79 suggestions at revision `b82dee35`  
**Repository:** `NatsumeAoii/bensin-api` (public brand: Pertamindex)  
**Purpose:** complete the competitor/OSS breadth, master feature list, feature matrix, and non-duplicate suggestions missing from the baseline audit. The baseline covered one OSS API and several documentation sources; it did not contain the eight-source competitor/OSS inventory or the feature matrix required for this pass. The prior 79 suggestions remain valid and are not repeated here.

**Scope:** tracked production tree only. Excluded: `node_modules/`, `dist/`, `build/`, `coverage/`, `.git/`, lockfiles, binaries, and untracked `data-baru/`, `design-lab/`, `prototype/`. The gitignored `raw/` directory was not used as evidence.  
**Method:** static reading plus structural inspection of generated JSON. No tests, builds, typechecks, linters, generators, browser sessions, or verifiers were run.  
**Evidence labels:** **OBSERVED** = read directly in the tracked tree or generated payload; **INFERRED** = follows from a documented browser/runtime contract but was not executed here; **ASSUMED** = needs confirmation; **EXTERNAL** = grounded in an opened competitor/OSS source plus a local anchor. Only OBSERVED findings may be Critical or High.

---

## 1. Project Map And Domain Fingerprint

The baseline map is unchanged at `b82dee35`. This section confirms the facts needed to read the competitor matrix; it does not repeat the full 79-suggestion inventory.

### 1.1 Confirmed Top-Level Layout

| Path | Role | Confirmed footprint |
| --- | --- | --- |
| `src/` | React 19 + Vite 8 SPA | 157 TS/TSX files; 11 pages, 42 components, 5 stores |
| `pipeline/` | Python 3.12 generator, validators, tests | 8 production modules, 12 pytest modules |
| `v1/` | Committed static price API | 84 JSON files; `nasional.json` 90,241 bytes |
| `public/lokasi/` | Committed location directory | 437 JSON files; `spbu-index.json` 42,079 bytes |
| `.github/workflows/` | CI, 6-hour sync, Pages deployment | 3 workflows |
| `scripts/` | Relay, sync guard, artifact/bundle checks, index repair | 5 scripts |
| `price.json` | Committed upstream price fallback | 33,579 bytes |
| Root config and docs | App shell, build, test, lint, typecheck, policies | 8 config files, 5 docs |

**Tracked totals:** 745 files. **Tests:** 74 files (62 Vitest, 12 pytest). **Data scale:** 40 price entries including FTZ Sabang and FTZ Batam; 9 products; 3,750 SPBU, 2,408 LPG, 54 EV, 144 Bright outlets.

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

### 1.3 Domain Fingerprint

| Dimension | Finding |
| --- | --- |
| Domain | Indonesian downstream fuel retail prices plus a text-first energy-outlet directory. |
| Primary users | Drivers and commuters checking prices; developers consuming static JSON; researchers/journalists comparing provinces; people looking for SPBU, LPG, EV, or Bright outlets. |
| Core jobs | Check the current price; compare provinces; inspect change history; find an outlet; export history; consume a versioned JSON API. |
| Geography and language | 40 price entries including FTZ Sabang and FTZ Batam; Bahasa Indonesia primary, English secondary; IDR and Indonesian grouping. |
| Data scale | 9 products; 3,750 SPBU, 2,408 LPG, 54 EV, 144 Bright outlets; 424 history events in the aggregate feed; 696 history points. |
| Cadence | Scheduled every 6 hours. `pertamina_updated_at` can lag by months because it is the upstream effective date, not the fetch date. |
| Hard constraints | No backend; GitHub Pages cannot set response headers; upstream feeds are geo-blocked; the site is a client-rendered SPA; CSP ships as a meta tag; location data has no coordinates by design. |
| Quality bar | Pydantic and Zod boundaries; sanity, health, generated-tree, artifact, and bundle checks; 74 tests; Dependabot and dependency audits. |
| Differentiators | Honest provenance; no fabricated coordinates; explicit “not sold here” states; cross-checked location totals; bilingual UI; change-only history storage; FTZ granularity. |
| Fragilities | Relay is a single point of failure; location freshness is invisible; SPA route heads are duplicated before hydration; chart accessibility is incomplete; head-management hooks overlap; two Python modules are very large; no offline cache despite an installable manifest. |

---

## 2. Source Inventory

Research was performed after the local scan. Five search queries were used. Eight competitor/OSS sources are cited below; each was opened on 2026-12-07. Two additional candidate fetches were rejected: direct GasBuddy pages returned `403`, and the `tankstellen` README returned `404`.

| ID | Source and opened URL | Type | Practices observed | Local comparison | Used by |
| --- | --- | --- | --- | --- | --- |
| SR1 | [PetaBBM](https://petabbm.id/en) | Live Indonesian price and station-finder site | 40 price regions including FTZ Sabang and FTZ Batam; island grouping; cheapest-province ranking; official source link, effective date, and “last checked”; station finder with directions; trip-cost calculator; “Report a price”; methodology, privacy, and data-source pages; EN/ID; OSM attribution. | Pertamindex matches FTZ granularity and provenance, but has no calculator, report flow, standalone methodology page, or in-app official-source links. | S82, S84, S92, S93, S103, S104 |
| SR2 | [Drivvo — fuel prices](https://drivvo.com/id/fuel-prices) | Live driver app | Per-station prices on a map, cheapest station highlighted, report date per price, gasoline/diesel/CNG/EV, fuel and fleet management, 5M+ downloads. | Pertamindex publishes province-level prices and a text outlet directory, but no station-level price or user report loop. | S93, S104 |
| SR3 | [GlobalPetrolPrices — data access](https://globalpetrolprices.com/data_access.php) | Live data provider | National and regional prices; historical data; API/XML feed; email updates; gasoline, diesel, LPG, heating oil, methane, and ethanol; broad country coverage. | Pertamindex has a static JSON API and per-province history, but no multi-province history overlay and no paid/enterprise feed. | S86, S94, S104 |
| SR4 | [1-2-3 Fuel](https://www.123fuel.app/) | Live five-country fuel app | Station-reported official prices; map of all stations; route search; list view grouped by distance; favorites; price alerts with push notifications; interactive price history per station; notification-center widget; Apple Watch app. | Pertamindex has province history and province bookmarks, but no map, route search, price alerts, station-level prices, widget, or native app. | S83, S84, S85, S89, S93, S94, S99, S104 |
| SR5 | [PetrolPrices.com](https://www.petrolprices.com/) | Live UK fuel app and data service | Map/list search; station brands and locations; data services; news; account or guest use; 6M+ UK drivers; savings statistics. | Pertamindex has a text directory and static API, but no brand pages, news, or route/price data service. | S97, S99, S104 |
| SR6 | [Pumperly README](https://raw.githubusercontent.com/GeiserX/Pumperly/main/README.md) (repo: [GeiserX/Pumperly](https://github.com/GeiserX/Pumperly)) | Open-source fuel and EV route planner | Map coloured by price; route search with detour minutes; cheapest refuel planning from tank size and consumption; EV chargers; 22 keyless countries and 39 supported countries with status; 37 currencies; 17 languages; shareable station/route links; self-hostable; no accounts, analytics, or tracking cookies. | Pertamindex has a static API, i18n, and shareable record links, but no map, routing, currency conversion, or self-hosted service. | S83, S84, S95, S97, S98, S104 |
| SR7 | [Drivstoffpriser README](https://raw.githubusercontent.com/Drivstoffpriser/Drivstoffpriser-App/main/README.md) (repo: [Drivstoffpriser/Drivstoffpriser-App](https://github.com/Drivstoffpriser/Drivstoffpriser-App)) | Open-source community fuel app | Nearby cheapest fuel; OCR of price signs; photo metadata matching; public station/price export every 12 hours; ODbL database; no paywall or premium; Flutter/Firebase. | Pertamindex has a public static API and pipeline, but no crowd reporting, OCR, or explicit data license. | S89, S103, S104 |
| SR8 | [OpenFuel README](https://raw.githubusercontent.com/SHN2004/OpenFuel/main/README.md) (repo: [SHN2004/OpenFuel](https://github.com/SHN2004/OpenFuel)) | Open-source static fuel-price API | Daily scrape; validation against official PPAC metro prices; run fails and leaves yesterday’s data intact; commits only on change; ISO-8601 timestamps; short documented JSON schema; MIT. | Pertamindex has static JSON and stricter typed validation, but no independent second-source price check and no published OpenAPI/JSON Schema. | S82, S92, S104 |

**Source count:** 8. **Search queries:** 5. **External code executed:** none. **Repositories cloned:** none.

---

## 3. Master Feature List

The list covers the jobs and capabilities that appear in at least one opened competitor or in the local product. It is the vocabulary for the matrix in §4.

| ID | Feature | Definition |
| --- | --- | --- |
| F1 | Province-level current prices | Current price per product for each province or equivalent pricing region. |
| F2 | National matrix or ranking | One view that ranks or tabulates all regions for a product. |
| F3 | Price history chart | A time series of past price points for a region/product. |
| F4 | Change feed or timeline | A reverse-chronological list of recorded price changes. |
| F5 | Multi-region comparison | Side-by-side comparison of selected regions, with summary statistics. |
| F6 | CSV or data export | Download of the current view or history as a file. |
| F7 | Multiple fuel types | More than one energy product, such as gasoline, diesel, LPG, or EV charging. |
| F8 | Price trend or delta indicator | A compact up/down/flat signal since the previous point or period. |
| F9 | Source, effective date, and last-checked provenance | Visible evidence of where a price came from, when it took effect, and when it was checked. |
| F10 | Price alerts or watchlist | A saved product/region or station that notifies the user about changes. |
| F11 | Station-level prices | A price attached to an individual outlet rather than a region. |
| F12 | Outlet directory | Searchable records for stations, LPG agents, EV chargers, or Bright outlets. |
| F13 | Search, filter, and sort | Client-side or server-side narrowing and ordering of records. |
| F14 | Location detail and share | A detail panel with an address, metadata, and a shareable link. |
| F15 | Maps or directions handoff | A link that opens an external map search or destination route. |
| F16 | Map view | An interactive map of outlets or prices. |
| F17 | Route or trip planner | A route search that lists stations or refuel stops along the way. |
| F18 | Trip-cost calculator | A calculator for fuel cost from distance and consumption. |
| F19 | Favorites or bookmarks | Saved regions, products, or stations. |
| F20 | Crowdsourced reporting | A user-facing path to submit or correct a price or location. |
| F21 | Static JSON API | Public, cacheable JSON endpoints for current data. |
| F22 | Historical data API | Public history endpoints or a downloadable historical dataset. |
| F23 | Open data license | Explicit reuse terms for the data, separate from the code license. |
| F24 | PWA or offline mode | Installable app shell with cached data available without a network. |
| F25 | Internationalization | A second UI language or locale-aware formatting. |
| F26 | Currency conversion | Display of prices in a currency other than the source currency. |
| F27 | Coverage or status dashboard | Visible counts, freshness, validation, and known gaps. |
| F28 | Native app or widget | A mobile app, home-screen widget, or wearable client. |
| F29 | Self-hostable | The product can be run from source or a container by a third party. |
| F30 | Shareable view URL | The current filters, comparison, or detail state is encoded in the URL. |

---

## 4. Feature Matrix

**Legend:** `●` = observed in the opened source or local tree; `◐` = partial or adjacent capability; `—` = not found in the opened source, which is not proof of absence. Local status is based on the tracked code, not on a browser session.

### 4.1 Price, History, And Comparison

| Feature | Pertamindex | PetaBBM | Drivvo | GlobalPetrolPrices | 1-2-3 Fuel | PetrolPrices | Pumperly | Drivstoffpriser | OpenFuel |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F1 Province-level current prices | ● | ● | ◐ | ● | ◐ | ◐ | ◐ | ◐ | ● |
| F2 National matrix or ranking | ● | ● | — | ● | ◐ | ◐ | ● | ◐ | ● |
| F3 Price history chart | ● | — | — | ● | ● | ◐ | — | — | — |
| F4 Change feed or timeline | ● | — | — | — | — | — | — | — | — |
| F5 Multi-region comparison | ● | — | — | ● | — | — | ● | — | — |
| F6 CSV or data export | ● | — | — | ● | — | — | — | — | ● |
| F7 Multiple fuel types | ● | ◐ | ● | ● | ● | ● | ● | ● | ◐ |
| F8 Price trend or delta | — | ◐ | — | ● | ● | ◐ | ● | — | — |
| F9 Source/effective/last checked | ● | ● | ● | ● | ● | ● | ● | ● | ● |
| F10 Price alerts or watchlist | — | — | — | — | ● | — | — | — | — |
| F11 Station-level prices | — | — | ● | — | ● | ● | ● | ● | ◐ |

### 4.2 Location, Planning, And Personalization

| Feature | Pertamindex | PetaBBM | Drivvo | GlobalPetrolPrices | 1-2-3 Fuel | PetrolPrices | Pumperly | Drivstoffpriser | OpenFuel |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F12 Outlet directory | ● | ● | ● | — | ● | ● | ● | ● | — |
| F13 Search/filter/sort | ● | ● | ● | ◐ | ● | ● | ● | ● | ◐ |
| F14 Location detail/share | ● | ◐ | ◐ | — | ● | ◐ | ● | ◐ | — |
| F15 Maps/directions handoff | ● | ● | ● | — | ● | ● | ● | ● | — |
| F16 Map view | — | ◐ | ● | — | ● | ● | ● | ● | — |
| F17 Route/trip planner | — | — | — | — | ● | — | ● | — | — |
| F18 Trip-cost calculator | — | ● | ◐ | — | ◐ | ◐ | ● | — | — |
| F19 Favorites/bookmarks | ● | — | — | — | ● | ◐ | — | — | — |
| F20 Crowdsourced reporting | — | ● | ● | — | ◐ | — | — | ● | — |
| F21 Static JSON API | ● | — | — | ● | — | — | ● | ● | ● |
| F22 Historical data API | ● | — | — | ● | ◐ | — | — | ◐ | — |
| F23 Open data license | ◐ | ◐ | — | ◐ | — | — | — | ● | ● |
| F24 PWA or offline mode | ◐ | — | ● | — | ● | ● | — | ● | — |
| F25 Internationalization | ● | ● | ● | ◐ | ◐ | ◐ | ● | ● | ◐ |
| F26 Currency conversion | — | — | — | — | — | — | ● | — | — |
| F27 Coverage/status dashboard | ● | ◐ | — | ● | ● | ● | ● | ◐ | ◐ |
| F28 Native app or widget | — | — | ● | — | ● | ● | — | ● | — |
| F29 Self-hostable | ● | — | — | — | — | — | ● | ◐ | ● |
| F30 Shareable view URL | ◐ | ◐ | — | — | ◐ | — | ● | — | — |

### 4.3 Cross-Source Gap Summary

| Gap | Competitor evidence | Local state | Suggestions |
| --- | --- | --- | --- |
| No trip-cost calculator | PetaBBM, 1-2-3 Fuel, Pumperly | No route or cost tool; deliberate no-distance stance | S84 |
| No price alerts or product-level watchlist | 1-2-3 Fuel | Province bookmarks only | S85 |
| No user report/correction loop | PetaBBM, Drivvo, 1-2-3 Fuel | Static pipeline and read-only directory | S93 |
| No multi-province history overlay | GlobalPetrolPrices | Current comparison plus per-province history | S86 |
| No offline cache despite installable manifest | 1-2-3 Fuel, Drivstoffpriser | Manifest only; no service worker | S89 |
| No route-specific social card | PetrolPrices, Pumperly | One static OG image for every route | S97 |
| No explicit data license | Drivstoffpriser, PetaBBM attribution | MIT code license; data terms unstated | S103 |
| No independent price cross-check | OpenFuel | Shape, count, and monotonicity checks only | S82 |
| No standalone methodology page | PetaBBM, OpenFuel | README and in-page notes only | S92 |
| Filtered location views are not shareable | Pumperly, 1-2-3 Fuel | Only the record detail is in the URL | S83, S95 |
| No Lighthouse/installability gate | 1-2-3 Fuel, PetrolPrices | Unit, bundle, and artifact gates only | S99 |
| SPBU price strip can vanish silently | Local defect | Conditional render with no error state | S81 |

---

## 5. Suggestion Tables

**Effort scale:** S = under 1 hour; M = 1–3 hours; L = 3–4 hours; Structural = requires more than 4 hours or an architecture decision.  
**Anchor convention:** line numbers refer to `b82dee35`.  
**External rows:** the `Sources` cell gives the count and IDs; each ID resolves to an opened URL in §2. A source count of `1` is deliberate where only one opened source demonstrated the feature.

### 5.1 Correctness And Data Integrity

| ID | Suggestion | Anchor | Basis | Sources | Impact | Effort |
| --- | --- | --- | --- | --- | --- | --- |
| S80 | Make the change-feed header totals follow the active product, date, and search filters, or label them explicitly as all-time totals. The header currently reads from the unfiltered feed while the list below is filtered, so a 7-day view can still show months of totals. | `src/pages/PriceChangePage.tsx:90-99`; `src/pages/PriceChangePage.tsx:101-112`; `src/pages/PriceChangePage.tsx:146-151` | OBSERVED | — | Medium | S |
| S81 | Do not silently drop the SPBU price strip when the province price request fails. The pages call `fetchProvince()` but only read `provinces`; on failure the strip disappears with no loading, error, or retry. Add a compact skeleton and inline retry, and reuse the existing error codes. | `src/pages/LocationRecordsPage.tsx:143-169`; `src/pages/LocationRecordsPage.tsx:362-370`; `src/pages/LocationSpbuProvincePage.tsx:48-53`; `src/pages/LocationSpbuProvincePage.tsx:134-139` | OBSERVED | — | Medium | S |
| S82 | Add an independent price check before publishing. At minimum, assert that government-set Pertalite and Biosolar are uniform across regions (or explain exceptions), and cross-check one metro benchmark against an official source. The current gate validates shape, province count, and non-null ratio, but never compares prices to a second source. | `pipeline/fetch_normalize.py:343-425`; `pipeline/sanity_check.py:49-88`; `v1/index.json:12` | EXTERNAL | SR1, SR8 (2) | Medium | M |

### 5.2 Frontend Architecture And State

| ID | Suggestion | Anchor | Basis | Sources | Impact | Effort |
| --- | --- | --- | --- | --- | --- | --- |
| S83 | Put the location-list query, address filter, sort, and page in the URL, then restore them on load. Today only `?record=` is URL state; reloading or sharing a filtered 3,750-record directory loses the user’s view. | `src/components/LocationRecordList.tsx:32-35`; `src/components/LocationRecordList.tsx:101-112`; `src/components/LocationRecordList.tsx:133-162`; `src/components/LocationRecordList.tsx:250-273`; `src/pages/LocationRecordsPage.tsx:105-117` | EXTERNAL | SR4, SR6 (2) | Medium | M |
| S84 | Add a trip-cost calculator that accepts distance and consumption from the user and multiplies by the selected province/product price. Do not geocode or estimate distance; keep the existing no-map, no-fabricated-coordinate constraint explicit in the copy. | `src/router.tsx:84-150`; `src/pages/OverviewPage.tsx:232-328`; `src/utils/format.ts:10-28` | EXTERNAL | SR1, SR4, SR6 (3) | Medium | M |
| S85 | Extend province bookmarks into a product/province watchlist with a “since your last visit” change digest and optional browser notifications while the tab is open. A static site cannot push when closed; say so in the UI rather than implying background alerts. | `src/stores/bookmark-store.ts:3-12`; `src/components/BookmarkedSection.tsx:72-90`; `src/stores/fuel-store.ts:259-270` | EXTERNAL | SR4 (1) | Medium | L |
| S86 | Let the comparison workspace overlay price history for the selected provinces, not just current prices. The data already exists per province; the chart currently supports multiple products but only one province. | `src/pages/NationalPage.tsx:90-110`; `src/components/PriceHistoryChart.tsx:109-122`; `src/stores/fuel-store.ts:259-270` | EXTERNAL | SR3 (1) | Medium | L |

### 5.3 Accessibility

| ID | Suggestion | Anchor | Basis | Sources | Impact | Effort |
| --- | --- | --- | --- | --- | --- | --- |
| S87 | Add `scope="col"` to the history table’s column headers. The table has a caption but no header scope, so screen readers must guess the column association for every price and delta cell. | `src/components/HistoryDataTable.tsx:50-61` | OBSERVED | — | Low | S |
| S88 | Replace the remaining hardcoded aria-labels with translation keys: `"Cancel"` in the bookmark clear confirmation and `"Memuat data harga"` in the skeleton loader. English users hear Indonesian loading text; Indonesian users hear an English cancel label. | `src/components/BookmarkedSection.tsx:56`; `src/components/SkeletonLoader.tsx:14` | OBSERVED | — | Low | S |

### 5.4 Performance And Bundle

| ID | Suggestion | Anchor | Basis | Sources | Impact | Effort |
| --- | --- | --- | --- | --- | --- | --- |
| S89 | Add a service worker for the app shell and the last committed JSON snapshot. The manifest makes the site installable, but there is no registration or cache, so an installed app has no guaranteed offline shell and no last-price view when the network is down. Use a versioned cache and stale-while-revalidate, and display the cached timestamp. | `public/manifest.webmanifest:1-41`; `index.html:15`; `src/main.tsx:8-16`; `scripts/validate-pages-artifact.mjs:6-14` | EXTERNAL | SR4, SR7 (2) | Medium | L |
| S90 | Add a first-load JSON transfer budget and a per-route payload budget to the build gate. The current bundle check only measures JS and CSS; `nasional.json` is 90 KB, `history/feed.json` is 114 KB, and `spbu-index.json` is 42 KB before compression. | `scripts/check-bundle-size.js:6-8`; `scripts/check-bundle-size.js:31-61`; `v1/nasional.json:1`; `v1/history/feed.json:1`; `public/lokasi/spbu-index.json:1` | OBSERVED | — | Medium | S |
| S91 | Paginate or virtualize the change feed. The page passes every filtered event to a component that maps the full array; the current feed has 424 events, and it is append-only. Add “load more” or windowing while preserving product/date/search filters. | `src/pages/PriceChangePage.tsx:236-241`; `src/components/PriceChangeTimeline.tsx:19-25`; `v1/history/feed.json:1` | OBSERVED | — | Medium | M |

### 5.5 UX, Content, And Internationalization

| ID | Suggestion | Anchor | Basis | Sources | Impact | Effort |
| --- | --- | --- | --- | --- | --- | --- |
| S92 | Add a standalone methodology and data-sources page: how prices are set, why Pertalite/Biosolar are uniform, what FTZ Sabang/Batam mean, effective date versus last checked, and known coverage gaps. Link it from the footer and every province page. | `src/components/Footer.tsx:24-36`; `README.md:187-205`; `src/router.tsx:84-150` | EXTERNAL | SR1, SR8 (2) | Medium | M |
| S93 | Add a “report a price or location problem” action with prefilled context: province, product, current price, date, and record ID. Use a GitHub issue URL or mailto so the static site needs no backend, and state what happens next. | `src/components/LocationSheet.tsx:224-277`; `src/components/Footer.tsx:24-36`; `README.md:456-458` | EXTERNAL | SR1, SR2, SR4 (3) | Medium | S |
| S94 | Show a compact price-trend delta on province price cards and the SPBU price strip. The history data already supports “▲ Rp 300 since 2 Sep”; today the trend is only visible after opening the chart. Handle change-only history and the no-previous-point case explicitly. | `src/components/PriceCard.tsx:13-56`; `src/components/LocationFuelPriceStrip.tsx:45-72`; `src/components/PriceHistoryChart.tsx:109-122` | EXTERNAL | SR3, SR4 (2) | Medium | M |
| S95 | Add a “share this view” action to the location list and comparison workspace. The existing `ShareButton` is only used on the national and province pages; after S83 the filtered location view will be URL-addressable and worth sharing. | `src/components/ShareButton.tsx:17-26`; `src/pages/NationalPage.tsx:373`; `src/pages/ProvinceDetailPage.tsx:273`; `src/components/LocationRecordList.tsx` | EXTERNAL | SR6 (1) | Medium | S |

### 5.6 SEO And Metadata

| ID | Suggestion | Anchor | Basis | Sources | Impact | Effort |
| --- | --- | --- | --- | --- | --- | --- |
| S96 | Add `BreadcrumbList` JSON-LD that mirrors the visible breadcrumb trail. Every page renders a breadcrumb nav, but the structured-data helpers only emit WebSite, Dataset, and WebPage nodes. | `src/components/PageHeader.tsx:55-83`; `src/utils/structured-data.ts:19-54`; `src/pages/ProvinceDetailPage.tsx:95-100` | OBSERVED | — | Medium | S |
| S97 | Generate route-specific Open Graph images for province, product, and comparison pages, and pass the URL through the existing `image` option in `useMetaTags`. Every route currently inherits the same static `og-image.png`. | `src/utils/meta-tags.ts:11`; `src/utils/meta-tags.ts:67-68`; `index.html:59-68`; `src/pages/ProvinceDetailPage.tsx:95-100` | EXTERNAL | SR5, SR6 (2) | Medium | L |

### 5.7 Security And Privacy

| ID | Suggestion | Anchor | Basis | Sources | Impact | Effort |
| --- | --- | --- | --- | --- | --- | --- |
| S98 | Add a one-line contextual privacy note at the Maps handoff: the address is sent to Google when the user opens the search or route link. The site is otherwise privacy-friendly and already uses `noopener noreferrer`; make the third-party handoff explicit near the buttons. | `src/components/LocationSheet.tsx:191-246`; `README.md:226-230` | EXTERNAL | SR6 (1) | Low | S |

### 5.8 Testing And Quality Gates

| ID | Suggestion | Anchor | Basis | Sources | Impact | Effort |
| --- | --- | --- | --- | --- | --- | --- |
| S99 | Add Lighthouse CI budgets for LCP, CLS, INP, accessibility, SEO, and best practices, plus a separate manifest/installability check. The current CI builds the app but does not measure runtime performance or PWA criteria; bundle size alone cannot catch a slow first paint or a broken manifest. | `.github/workflows/ci.yml:55-57`; `package.json:8-27`; `public/manifest.webmanifest:1-41` | EXTERNAL | SR4, SR5 (2) | Medium | M |
| S100 | Add tests for the new URL-state round-trip (S83), calculator arithmetic and invalid inputs (S84), and watchlist threshold/digest behavior (S85). The repository already has strong unit and property-test patterns; these features introduce parsing, arithmetic, and localStorage edge cases that need the same treatment. | `src/__tests__`; `vitest.config.ts:13-35` | OBSERVED | — | Medium | M |

### 5.9 CI/CD, Pipeline, And Operations

| ID | Suggestion | Anchor | Basis | Sources | Impact | Effort |
| --- | --- | --- | --- | --- | --- | --- |
| S101 | Publish a per-sync data coverage and freshness report artifact: counts by price province, SPBU/LPG/EV/Bright family, newest and oldest timestamps, and the delta from the previous run. The current health check covers `v1/index.json` only, while location refreshes can be skipped or partial. | `pipeline/health_check.py:29-79`; `.github/workflows/sync.yml:56-76`; `public/lokasi/ringkasan.json:1-31` | OBSERVED | — | Medium | M |
| S102 | Add a relay `/health` endpoint and a CI preflight that distinguishes “relay down,” “token expired,” and “upstream geo-blocked.” The workflow currently treats every location failure as a 403 geo-block warning, which can hide a broken relay. | `scripts/location-relay.py:31-35`; `scripts/location-relay.py:68-100`; `.github/workflows/sync.yml:34-52` | OBSERVED | — | Medium | S |

### 5.10 Documentation And Maintainability

| ID | Suggestion | Anchor | Basis | Sources | Impact | Effort |
| --- | --- | --- | --- | --- | --- | --- |
| S103 | Add an explicit data license and attribution block to the JSON API and location catalog. The repository is MIT for code and the font has its own license, but the reuse terms for the price/history/location data are unstated; add a `license` field and URL to `v1/index.json` and `catalog.json`, plus a README data-license section. | `README.md:469-474`; `v1/index.json:2-13`; `public/lokasi/catalog.json:1-3`; `LICENSE` | EXTERNAL | SR1, SR7 (2) | Medium | S |
| S104 | Record the competitor parity matrix and deliberate non-goals in the repository docs. The project intentionally has no coordinates, map, or station-level prices; documenting why prevents contributors from “fixing” those choices with fabricated data or misleading station prices. Keep the matrix next to the roadmap. | `README.md:3-19`; `README.md:226-230`; no `docs/` tree | EXTERNAL | SR1, SR2, SR3, SR4 (4) | Low | S |

---

## 6. Summary Statistics

### 6.1 New Suggestions

| Dimension | Count |
| --- | --- |
| Total new suggestions | 25 |
| Critical | 0 |
| High | 0 |
| Medium | 21 |
| Low | 4 |
| Effort S (<1 hour) | 12 |
| Effort M (1–3 hours) | 9 |
| Effort L (3–4 hours) | 4 |

### 6.2 By Category

| Category | New suggestions |
| --- | --- |
| Correctness and data integrity | 3 |
| Frontend architecture and state | 4 |
| Accessibility | 2 |
| Performance and bundle | 3 |
| UX, content, and i18n | 4 |
| SEO and metadata | 2 |
| Security and privacy | 1 |
| Testing and quality gates | 2 |
| CI/CD, pipeline, and operations | 2 |
| Documentation and maintainability | 2 |

### 6.3 By Evidence Label

| Label | New suggestions |
| --- | --- |
| OBSERVED | 10 |
| EXTERNAL | 15 |
| INFERRED | 0 |
| ASSUMED | 0 |

Two EXTERNAL rows, S85 and S89, also carry an INFERRED runtime effect: browser notifications while the tab is open, and offline behavior from a service worker. They are counted under EXTERNAL because the feature gap is grounded in an opened source.

### 6.4 Combined With The Baseline Audit

| Dimension | Baseline | Addendum | Combined |
| --- | --- | --- | --- |
| Suggestions | 79 | 25 | 104 |
| Critical | 0 | 0 | 0 |
| High | 8 | 0 | 8 |
| Medium | 52 | 21 | 73 |
| Low | 19 | 4 | 23 |
| OBSERVED (primary label) | 65 | 10 | 75 |
| INFERRED (primary label) | 7 | 0 | 7 |
| ASSUMED (primary label) | 1 | 0 | 1 |
| EXTERNAL (primary label) | 6 | 15 | 21 |

### 6.5 Source Usage

| Source | Suggestions citing it |
| --- | --- |
| SR4 — 1-2-3 Fuel | 8 |
| SR1 — PetaBBM | 6 |
| SR6 — Pumperly | 6 |
| SR3 — GlobalPetrolPrices | 3 |
| SR5 — PetrolPrices | 3 |
| SR7 — Drivstoffpriser | 3 |
| SR8 — OpenFuel | 3 |
| SR2 — Drivvo | 2 |

**Total source citations:** 34 across 25 suggestions. **Sources used:** 8.

### 6.6 Highest-Priority New Suggestions

1. **S81** — a core price strip can disappear without any error or retry.
2. **S80** — filtered views show unfiltered totals, which can mislead a reader.
3. **S89** — the site is installable but has no offline cache.
4. **S82** — no independent price cross-check despite a government-set price invariant.
5. **S83** — a 3,750-record directory cannot be shared or restored with its filters.
6. **S93** — there is no user feedback loop for wrong or missing data.
7. **S92** — the methodology and source policy live only in README and notes.
8. **S103** — the data reuse terms are not stated.

### 6.7 Strengths Worth Preserving

- **FTZ granularity is already competitive.** `v1/index.json:24-32` and `:69-77` include FTZ Sabang and FTZ Batam, matching PetaBBM’s region split. Do not “simplify” these away.
- **The location sheet is a strong pattern.** It already displays `record.source` (`LocationSheet.tsx:293`), traps focus, restores focus, makes the app root inert, and uses `rel="noopener noreferrer"` on Maps links (`:192-246`).
- **The location list already announces page changes.** `LocationRecordList.tsx:84-86` uses a polite live region; do not add a second competing announcement.
- **The history table already has a caption.** `HistoryDataTable.tsx:47-49` labels the table; only the column scope is missing.
- **The CSP already covers `base-uri` and `form-action`.** `vite.config.ts:59-60` handles the meta-enforceable directives; the remaining `frame-ancestors` gap is already covered by S53.
- **Workflow actions are pinned by commit SHA.** No new supply-chain finding was added.
- **The no-coordinate, text-first directory is a deliberate differentiator.** The competitor matrix shows maps and station-level prices, but adopting them would require real coordinates and per-station provenance, not a cosmetic map layer.

---

## 7. Recheck Notes

### 7.1 Verified Already Handled (Not Re-Reported)

The following were checked because they are common competitor-parity assumptions; they are already present and are intentionally not raised again:

- FTZ Sabang and FTZ Batam price regions exist in `v1/index.json:24-32,69-77`.
- The location sheet displays its source at `LocationSheet.tsx:293`.
- The Maps and route links use `target="_blank"` with `rel="noopener noreferrer"` at `LocationSheet.tsx:192-246`.
- The location list announces result/page changes at `LocationRecordList.tsx:84-86`.
- The history table has a `<caption>` at `HistoryDataTable.tsx:47-49`.
- The CSP includes `base-uri 'self'` and `form-action 'self'` at `vite.config.ts:59-60`.
- GitHub Actions are pinned by commit SHA in `ci.yml`, `sync.yml`, and `deploy-pages.yml`.
- The catalog and summary already expose family province counts (`public/lokasi/catalog.json:19-52`; `public/lokasi/ringkasan.json:23-30`), so a separate “show coverage” suggestion was not added.

### 7.2 What Was Not Verified

- No service worker, browser notification, offline, Lighthouse, or social-card rendering was executed.
- No competitor app was installed or logged into; feature claims come from the opened public pages and READMEs listed in §2.
- The feature matrix uses `—` for “not found in the opened source,” not for “proven absent.”
- The data-license suggestion (S103) needs a legal review before choosing MIT, ODbL, CC BY, or another term.
- No test, build, typecheck, lint, coverage run, browser session, or accessibility scan was executed.
- GitHub Pages response headers, CDN caching, and live crawl behavior were inferred from the deployment model, not observed live.

### 7.3 Research Ledger

- **Queries used:** 5.
  1. `Indonesia fuel price comparison website app`
  2. `GasBuddy features price alert station finder`
  3. `GlobalPetrolPrices fuel price API historical data`
  4. `open source fuel price tracker github`
  5. `fuel price app features price history chart route planner station map price alert`
- **Sources cited:** 8 (SR1–SR8), all opened 2026-12-07.
- **Additional candidate opened but not cited:** GasBuddy Help Center; it exposed reporting/travel categories but not enough feature detail without the app.
- **Failed fetches:** direct GasBuddy pages returned `403`; `tankstellen` README returned `404`.
- **External code executed:** none. **Repositories cloned:** none.

### 7.4 Scope And Revision

- Audited revision: `b82dee35` — `chore: update price and location snapshots` (2026-12-05).
- Tracked files: 745.
- Test files: 74 (62 Vitest, 12 pytest).
- Generated `v1` JSON: 84 files.
- Generated location JSON: 437 files.
- Baseline audit preserved at `suggestion_audit.md`; this addendum adds S80–S104 only.

---

*End of competitor-grounded addendum.*
