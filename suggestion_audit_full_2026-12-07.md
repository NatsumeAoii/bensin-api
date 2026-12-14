# Pertamindex — Product Strategy & Software Architecture Audit

**Repository:** `F:\Koding's\Project 1\Kemungkinan Selesai\BensinApi-Final`
**Audit date:** 7 December 2026
**Mode:** read-only repository audit + competitor/OSS research
**Scope:** whole tracked repository and the committed generated snapshots. Excluded from inspection depth: `node_modules/`, `dist/`, `coverage/`, `.git/`, lockfile internals, and the untracked local artefacts (`design-lab/`, `prototype/`, `data-baru/`).
**Deliverable:** this file. No prior audit file was overwritten.

---

## 0. Executive verdict

Pertamindex is not a toy dashboard. It is a coherent static data product: a typed, Zod-validated React SPA over a generated JSON API, with a Python pipeline, 40 provinces, 9 products, 6,356 location records, 696 history points, 62 frontend test files, 13 pipeline test files, bilingual copy (338 keys in each locale), route shells for GitHub Pages, a sitemap, a manifest, a CSP meta tag, and unusually careful CSV-injection and focus-trap handling.

The audit found **93 actionable improvements**. **7 are High**, **47 Medium**, **39 Low**, and **0 Critical**. The High findings are not crashes; they are trust and data-truth failures:

1. The history chart can show two products but its statistics, data table, and accessible summary describe only the first.
2. The price matrix labels a missing product as “not sold,” which is a stronger claim than the data supports.
3. The publication sanity gate accepts a snapshot with only 50% concrete prices.
4. The health check does not check the upstream price age or `source_status`.
5. The health check has no price-delta/outlier guard despite the pipeline being the only barrier before publication.
6. The 6,356 location records have no generated/synced timestamp anywhere in the public catalog or family indexes.
7. A failed location refresh is only a CI warning; the deployed directory can silently remain stale with no machine-readable status.

The strategic gap is equally clear. Pertamindex already matches or beats most competitors on **breadth of official Pertamina data**, **static API simplicity**, **province comparison**, **bilingual UI**, and **text-first location coverage**. It is behind on **activation**: there is no watchlist, no price alert, no trip-cost calculator, no station shortlist, no global location search, no offline mode, and no public API explorer. The product is excellent at answering “what is the price?” and weak at answering “what should I do about it?”

The highest-leverage sequence is: fix the seven truth/trust issues, unify URL state, ship the provenance block, then ship watchlist + trip calculator + global location search as the first activation layer.

---

## 1. Project map and domain fingerprint

### 1.1 Domain fingerprint

> **Pertamindex is a static, client-rendered, text-first Indonesian energy-price registry whose core product is trustworthy provenance and shareable discovery, not live telemetry. It deliberately has no backend and no coordinates. Its architecture is a generated-data contract surrounded by a typed SPA and a scheduled Python pipeline.**

| Domain | Core artefacts | Invariants | Characteristic failure | Evidence |
|---|---|---|---|---|
| Fuel price snapshot | `pipeline/fetch_normalize.py`, `pipeline/schemas.py`, `v1/index.json`, `v1/provinsi/*.json`, `v1/nasional.json` | 40 provinces, 9 canonical products, `available` requires a price, `price_rupiah` ≥ 1 | Upstream payload partially empty but still passes the 50% gate | `pipeline/schemas.py:16-27`; `pipeline/sanity_check.py:20-36`; `v1/index.json:13-22` |
| Price history | `pipeline/history.py`, `v1/history/feed.json`, `v1/history/provinsi/*.json` | Change-only storage; one point when a price changes; unavailable gaps are not stored | A product that never changed has no baseline point; “when observed” is not recorded | `pipeline/history.py:12-20`; `v1/history/feed.json:2-13` |
| Location directory | `pipeline/locations.py`, `public/lokasi/catalog.json`, `public/lokasi/*-index.json`, `public/lokasi/**/*.json` | No coordinates; 3,750 SPBU, 2,408 LPG, 54 EV, 144 Bright; text/Maps handoff only | No public timestamp for the directory; refresh failure is invisible in the payload | `README.md:174-236`; `public/lokasi/ringkasan.json:11-17` |
| Discovery and comparison | `src/pages/*`, `src/utils/comparison.ts`, `src/utils/search.ts`, `src/utils/sort.ts` | One product at a time; up to 12 provinces; URL state on `/nasional` | Other list screens keep filters in component state and lose them on navigation | `README.md:306-313`; `src/pages/NationalPage.tsx:49-54`; `src/components/LocationRecordList.tsx:32-35` |
| API boundary and state | `src/api/client.ts`, `src/types/api.ts`, `src/types/schemas.ts`, `src/stores/fuel-store.ts`, `src/stores/location-store.ts` | 10s timeout, Zod validation, slug guard, retries on fuel fetches | Location fetches have no retry cap/backoff; caller aborts are labelled timeouts | `src/api/client.ts:120-194`; `src/stores/location-store.ts:45-75`; `src/stores/fuel-store.ts:11-18` |
| Presentation and i18n | `src/i18n/translations.ts`, `src/i18n/context.tsx`, `src/stores/theme-store.ts`, `src/index.css` | 338 `id` keys and 338 `en` keys; document `lang` follows locale; dark mode persisted | A few Indonesian aria labels remain hardcoded; locale is not in the URL | `src/i18n/translations.ts` (885 lines); `src/i18n/context.tsx:28-32`; `src/components/SkeletonLoader.tsx:14` |
| Delivery and operations | `vite.config.ts`, `.github/workflows/ci.yml`, `sync.yml`, `deploy-pages.yml`, `scripts/validate-pages-artifact.mjs` | Static GitHub Pages; route shells copied for deep links; 6-hour sync; non-fatal location refresh | Sitemap says `hourly` while sync is every 6 hours; location failure is only a workflow warning | `vite.config.ts:121-221`; `sync.yml:3-5`, `:56-76`; `deploy-pages.yml:49` |
| Trust and provenance | `source_status`, `pertamina_updated_at`, `synced_at`, `ringkasan.json` validation, `SourceStatusBanner` | `fresh` means the fetch succeeded, not that the price is new | “Fresh” pill next to a price effective 2 September 2026 can be read as “price is current” | `README.md:258-265`; `v1/index.json:6-12`; `SourceStatusBanner.tsx:11-45` |

### 1.2 Runtime topology

```text
MyPertamina CloudFront feeds
        │  (Indonesian relay; 403 outside Indonesia)
        ▼
Python pipeline ── price.json / raw snapshots
        │
        ├── v1/               price index, national, 40 province files, history
        └── public/lokasi/    catalog, summary, 4 indexes, 437 payload files
        │
        ▼
Vite build ── static assets + route shells + sitemap + CSP meta
        │
        ▼
GitHub Pages ── React 19 SPA + JSON endpoints (no application server)
```

**Hard constraints that shape every recommendation:**

- No coordinates, map embeds, geocoding, or distance calculation. Directions are text handoffs. `README.md:226-230`; `src/utils/location.ts:70-94`.
- GitHub Pages cannot set response headers or `frame-ancestors`; CSP ships as a meta tag. `README.md:460-467`; `vite.config.ts:224-234`.
- MyPertamina location feeds return 403 outside Indonesia; the relay is an Indonesian machine behind a Cloudflare Tunnel. `README.md:109-121`; `sync.yml:44-76`.
- No application backend. All user state is `localStorage`; all “alerts” must be local or static.
- Price history stores changes only, not daily observations. `pipeline/history.py:12-20`.
- The location directory is deliberately separate from `v1/` so a price sync cannot wipe it. `README.md:232-236`.

### 1.3 Route and screen map

| Route | Screen | Primary data | Main job |
|---|---|---|---|
| `/` | Overview | `public/lokasi/catalog.json`, `ringkasan.json` | Orientation, counts, validation signal |
| `/harga` | Price matrix | `v1/nasional.json` | Compare 40 provinces × 9 products |
| `/provinsi` | Province index | `v1/index.json` | Find and bookmark a province |
| `/provinsi/:slug` | Province detail | `v1/provinsi/:slug.json`, history | Price cards, share, history |
| `/nasional` | Comparison workspace | `v1/nasional.json` | Compare up to 12 provinces, export CSV |
| `/perubahan` | Change feed | `v1/history/feed.json` | Browse, filter, search price changes |
| `/lokasi` | Location overview | catalog + summary | Navigate four location families |
| `/lokasi/:family` | Family index | `*-index.json` | Province/city index and search |
| `/lokasi/spbu/:province` | SPBU province | `spbu-index.json` | City-level SPBU navigation |
| `/lokasi/spbu/:province/:city` | SPBU records | `spbu/{province}/{city}.json` | List, filter, open sheet |
| `/lokasi/:family/:slug` | LPG/EV/Bright records | family payload | List, filter, open sheet |
| `?record=` | Location sheet | current payload | Deep-linked detail overlay |

### 1.4 Repository counts (observed)

| Item | Count | Source |
|---|---:|---|
| TS/TSX files | 157 | recursive file count under `src/` |
| Frontend test files | 62 | `*.test.*` / `*.spec.*` under `src/` |
| Pipeline test files | 13 | `pipeline/tests/*.py` |
| Locale keys | 338 per language | `src/i18n/translations.ts` |
| Provinces | 40 | `v1/index.json`; `ringkasan.json` |
| Products | 9 | `v1/index.json`; `ringkasan.json` |
| History events / points | 424 / 696 | `v1/history/feed.json`; `ringkasan.json` |
| SPBU / LPG / EV / Bright | 3,750 / 2,408 / 54 / 144 | `ringkasan.json` |
| Total outlets | 6,356 | `ringkasan.json` |
| Sync cadence | every 6 hours | `sync.yml:5` |

**Snapshot caveat:** committed `v1/index.json` shows `synced_at` 2026-12-05 and `pertamina_updated_at` 2026-09-02. That is a real observation from this checkout, not a claim about the live site at audit time.

---

## 2. Phase 2.5 — Competitor and open-source research

### 2.1 Research method

Five waves, **21 searches**, **14 sources**, **31 usable source pages** of 32 opened (one empty shell), and **4 failed/replaced fetch attempts** overall, comprising that empty page plus three direct attempts. Searches were partly in Indonesian. No documentation sites or tutorials were used as feature sources; repository READMEs were used only as evidence for the open-source product they describe. App-store review pages were used only for pain-point themes, not as feature proof.

| Wave | Focus | Representative queries | Searches |
|---|---|---|---:|
| 1 | Indonesian market and official data | `harga BBM hari ini`, `aplikasi cek harga BBM SPBU`, `peta SPBU harga BBM`, `PetaBBM sumber data`, `MyPertamina harga BBM` | 5 |
| 2 | Global fuel apps | `fuel price app price alerts`, `GasBuddy features`, `PetrolPrices app alerts`, `1-2-3 Fuel app` | 4 |
| 3 | APIs and open source | `open source fuel price API github`, `static JSON fuel prices API`, `fuel price API historical data`, `bensin-api github` | 4 |
| 4 | User voice | `MyPertamina app review`, `GasBuddy app review`, `PetrolPrices review`, `aplikasi harga BBM masalah` | 4 |
| 5 | Trust, provenance, operations | `fuel price data methodology last checked`, `PetaBBM metodologi`, `fuel price API license OpenStreetMap`, `GitHub Actions static API sync` | 4 |

**Depth rule:** each of the six primary sources was opened on at least three distinct pages. The secondary sources were opened on one or two pages and are used only for a specific feature or market signal.

### 2.2 Source inventory

| ID | Source | Type / market | Pages opened | What it evidenced | Used for |
|---|---|---|---|---|---|
| SR1 | [MyPertamina](https://mypertamina.id/) | Official Indonesian app/site | 3: home, `about/product-price`, app-store listing | Province-level real-time price promise; loyalty, QR, EV, delivery; app distribution | Baseline parity; F17, F18, F22 |
| SR2 | [PetaBBM](https://petabbm.id/) | Independent Indonesian price/station site | 7: home, `tentang`, `sumber-data`, `metodologi`, `harga-bbm/jawa-timur`, `bbm/pertalite`, `bbm/pertamax` | 40 regions incl. FTZ; effective date + last checked; source links; 5,696 OSM stations; trip calculator; stock reports; licence page | F13, F18, F19, F21, F24, F27, F28, F29 |
| SR3 | [PetrolPrices.com](https://www.petrolprices.com/) | UK fuel app/data service | 3: home, data services, help/FAQ | Price alerts, favourites, guest mode, saved filters, station facilities/reviews, data services | F17, F19, F20, F24, F25 |
| SR4 | [GasBuddy Help Center](https://help.gasbuddy.com/) | US fuel app | 4: Help Center home, Reporting Prices, Finding Prices, Play listing; direct site attempt (403) recorded separately | Crowdsourced reporting rules; search by city/ZIP; price-hike email alerts; app distribution | F17, F18, F19, F20, F21 |
| SR5 | [BBM Today](https://bbm.today/) | Indonesian multi-brand price/stock site | 3: `/pertamina`, `/shell`, `/bp` | Multi-brand price comparison; station stock/location pages; last-updated timestamps | F21, F22, F30 |
| SR6 | [nasgunawann/bensin-api](https://github.com/nasgunawann/bensin-api) | Open-source static fuel API | 3: repo, README, generated tree | Hourly updates, normalized static JSON, documented endpoints, typed schemas | F24, F25, F26 |
| SR7 | [Drivvo](https://drivvo.com/id/fuel-prices) | Indonesian driver app | 1 | Per-station price, cheapest highlight, report date, fleet/consumption | F18, F19, F21 |
| SR8 | [1-2-3 Fuel](https://www.123fuel.app/) | Five-country fuel app | 1 | Price alerts, favourites, route search, station history, widgets | F17, F18, F19 |
| SR9 | [Pumperly](https://github.com/GeiserX/Pumperly) | Open-source route/fuel planner | 1 | Route detour, cheapest refuel, EV chargers, shareable links, self-hostable | F18, F30 |
| SR10 | [OpenFuel](https://github.com/SHN2004/OpenFuel) | Open-source static fuel API | 1 | Daily scrape, independent benchmark, fail-and-keep-yesterday, ISO timestamps, short schema | F24, F25 |
| SR11 | [Drivstoffpriser](https://github.com/Drivstoffpriser/Drivstoffpriser-App) | Open-source community fuel app | 1 | Crowd reporting, OCR, public export, ODbL, no paywall | F20, F21 |
| SR12 | PetaBBM community stock reports | Indonesian user-generated reports | 1 (home section) | “Ada/Habis” reports, recency, moderation | F20, F21 |
| SR13 | App-store review corpus | MyPertamina, GasBuddy, PetrolPrices reviews | 2 listing pages | Recurring themes: price freshness, station accuracy, alert reliability | F13, F14, F17 |
| SR14 | [CNBC Indonesia, 4 Dec 2026](https://www.cnbcindonesia.com/news/20261204072353-4-791029/resmi-harga-bbmdispbu-pertamina-shell-bp-berlaku-4-desember-2026) | Indonesian news benchmark | 1 | Independent price baseline; Pertamina/Shell/BP values; “no change” context | Data sanity cross-check |

**Source math:** 14 sources; 7 local-market (SR1, SR2, SR5, SR7, SR12, SR13, SR14); 4 open-source (SR6, SR9, SR10, SR11); 2 user-voice (SR12, SR13); 6 primary sources with ≥3 pages opened each.

### 2.3 Failed fetches and replacements

| Attempt | Result | Replacement | Effect on conclusions |
|---|---|---|---|
| GasBuddy main site | HTTP 403 | GasBuddy Help Center (home, Reporting Prices, Finding Prices) + Play listing | Feature claims limited to publicly described app capabilities; no station-level UI claims |
| `fuelsaver.app/sources` | 404 | PetrolPrices + OpenFuel | No FuelSaver-specific claims retained |
| `tankstellen` README | 404 | Pumperly + Drivstoffpriser | No tankstellen-specific claims retained |
| MyPertamina `/about/product-price` | Page shell returned “Tidak ada data harga BBM ditemukan” in fetched HTML | PetaBBM + CNBC + MyPertamina app listing | Treated as client-rendered UI evidence, not as “no prices exist” |

### 2.4 Master feature list

Legend: **F** = feature observed somewhere in the source set, not a claim that every source has it.

| ID | Feature | Why it matters |
|---|---|---|
| F01 | National price matrix | Fast cross-province comparison |
| F02 | Province price cards | Readable per-province detail |
| F03 | Price-change feed | Narrative of what moved |
| F04 | Change-based history chart with ranges | Trend without daily noise |
| F05 | CSV export | Analysis and reporting |
| F06 | Province search and bookmarks | Return visits |
| F07 | Multi-province comparison | Decision support |
| F08 | Sort/filter/region grouping | Large-list control |
| F09 | Four-family location directory | Beyond fuel |
| F10 | Location search/filter/sort/pagination | Usable 6,356-record directory |
| F11 | Location sheet and share link | Detail without leaving context |
| F12 | Maps search/directions handoff | Action without coordinates |
| F13 | Source, effective date, last checked | Trust |
| F14 | Freshness/stale/fallback banners | Trust |
| F15 | Bilingual UI and dark mode | Reach and comfort |
| F16 | PWA/offline/install | Forecourt connectivity |
| F17 | Watchlist and price alerts | Retention |
| F18 | Trip fuel-cost calculator | Decision support |
| F19 | Station shortlist/favourites | Repeat trips |
| F20 | Community price/stock reports | Coverage where official data is thin |
| F21 | Multi-brand prices | Market completeness |
| F22 | Product landing pages | SEO and explainers |
| F23 | Province/price rankings | “Cheapest/most expensive” answers |
| F24 | Public API docs | Developer adoption |
| F25 | OpenAPI/JSON Schema and changelog | Contract stability |
| F26 | API status/health page | Operational trust |
| F27 | Bulk download and data licence | Reuse and legal clarity |
| F28 | Methodology/sources page | Credibility |
| F29 | Cross-province history overlay | Comparative trend |
| F30 | Station permalink pages | Shareable/SEO station detail |

### 2.5 Completeness matrix

`●` = observed in the opened source or local tree; `◐` = partial/adjacent; `—` = not found (not proof of absence).
Columns: **P** Pertamindex, **M** MyPertamina, **PB** PetaBBM, **PP** PetrolPrices, **GB** GasBuddy, **BT** BBM Today, **BA** bensin-api OSS.

| Feature | P | M | PB | PP | GB | BT | BA |
|---|:--:|:--:|:--:|:--:|:--:|:--:|:--:|
| F01 National matrix | ● | ◐ | ● | ◐ | ◐ | ● | — |
| F02 Province cards | ● | ● | ● | ● | ● | ● | ● |
| F03 Change feed | ● | ◐ | ● | ◐ | ◐ | ◐ | ◐ |
| F04 History chart | ● | ◐ | ● | ● | ● | ◐ | ◐ |
| F05 CSV export | ● | — | ◐ | ◐ | — | — | ● |
| F06 Province search/bookmarks | ● | ● | ● | ● | ● | ● | — |
| F07 Multi-province comparison | ● | ◐ | ● | ◐ | ◐ | ● | — |
| F08 Sort/filter/group | ● | ◐ | ● | ● | ● | ● | — |
| F09 Four-family directory | ● | ● | ● | — | — | ● | — |
| F10 Location controls | ● | ● | ● | ● | ● | ● | — |
| F11 Sheet/share | ● | ◐ | ● | ● | ● | ● | — |
| F12 Maps handoff | ● | ● | ● | ● | ● | ● | — |
| F13 Provenance block | ◐ | ◐ | ● | ● | ◐ | ● | ● |
| F14 Freshness banners | ◐ | ● | ● | ● | ● | ● | ● |
| F15 Bilingual/dark | ● | ◐ | ● | ◐ | ◐ | ● | — |
| F16 PWA/offline | ◐ | ● | ◐ | ● | ● | ◐ | — |
| F17 Watchlist/alerts | — | ● | ◐ | ● | ● | ◐ | — |
| F18 Trip calculator | — | — | ● | ◐ | ● | — | — |
| F19 Station shortlist | — | ● | ◐ | ● | ● | ◐ | — |
| F20 Community reports | — | ◐ | ● | ◐ | ● | ◐ | — |
| F21 Multi-brand | — | ◐ | ● | ● | ● | ● | — |
| F22 Product pages | — | ● | ● | ● | ◐ | ● | — |
| F23 Rankings | ◐ | ◐ | ● | ● | ◐ | ● | — |
| F24 API docs | ● | — | ◐ | ◐ | — | — | ● |
| F25 Schema/changelog | — | — | — | — | — | — | ◐ |
| F26 Status/health | — | — | ◐ | ◐ | ◐ | ◐ | ● |
| F27 Download/licence | ◐ | — | ● | ◐ | — | — | ● |
| F28 Methodology | — | ◐ | ● | ◐ | ◐ | ◐ | ● |
| F29 Cross-province history | — | — | ◐ | ◐ | — | — | — |
| F30 Station permalinks | ◐ | ● | ● | ● | ● | ● | — |

**Matrix reading:** Pertamindex is strongest on F01-F12 (the core price/location product) and weakest on F17-F30 (activation, contract, trust, and reuse). It is not behind on data breadth; it is behind on the layer that turns data into a recurring job.

### 2.6 Gap ledger

| Gap | Local state | Evidence | Competitor signal | Mapped suggestions |
|---|---|---|---|---|
| G01 No watchlist or price alert | Province bookmarks only; change feed is passive | `src/stores/bookmark-store.ts:3-12`; `PriceChangePage.tsx:56-58` | PetrolPrices, GasBuddy, 1-2-3 Fuel | FE-01, FE-13 |
| G02 No trip-cost tool | Price and address only | `PriceCard.tsx`; `LocationSheet.tsx:236-246` | PetaBBM, GasBuddy, Pumperly | FE-02 |
| G03 No station shortlist | Province bookmark store only | `bookmark-store.ts:3-12`; `LocationSheet.tsx:224-277` | PetrolPrices, GasBuddy, 1-2-3 Fuel | FE-03, FE-21 |
| G04 No digest export | History CSV only | `PriceHistoryChart.tsx:126-145` | PetrolPrices, PetaBBM | FE-04 |
| G05 No global location search | Search is per city/province | `LocationRecordList.tsx:32-35`; `LocationSpbuProvincePage.tsx:21` | PetaBBM, BBM Today | FE-05 |
| G06 No API explorer/schema | README table only | `README.md:143-172`; `pipeline/schemas.py` | bensin-api, OpenFuel | FE-06, FE-07, DP-09 |
| G07 No offline/install flow | Manifest only, no service worker | `public/manifest.webmanifest`; no SW under `public/` | PetrolPrices, GasBuddy | FE-08 |
| G08 No community report intake | Read-only directory | `LocationSheet.tsx:224-277` | PetaBBM, GasBuddy, Drivstoffpriser | FE-09 |
| G09 No multi-brand prices | Pertamina only | `pipeline/config.py:21-24`; `PRODUCT_CANONICAL_MAP` | PetaBBM, BBM Today, PetrolPrices | FE-10 |
| G10 No ranking surface | Lowest/highest only inside national comparison | `NationalPage.tsx:200-226` | PetaBBM | FE-11 |
| G11 No product landing pages | Province pages only | `src/router.tsx:84-150` | PetaBBM, BBM Today | FE-12 |
| G12 No change subscription | Feed is browse-only | `v1/history/feed.json`; `PriceChangePage.tsx` | PetrolPrices, PetaBBM | FE-13 |
| G13 Provenance is split and partial | Matrix has dates; province page has sync time only | `PriceMatrixPage.tsx:112-158`; `ProvinceDetailPage.tsx:220-249` | PetaBBM, OpenFuel | FE-14, DP-03 |
| G14 No methodology page | README notes only | `README.md:187-236`; `Footer.tsx:24-36` | PetaBBM, OpenFuel | FE-15 |
| G15 No status page | Validation JSON exists but no UI | `ringkasan.json:31-82` | bensin-api, PetaBBM | FE-16, DP-14 |
| G16 No embeddable badge | Static OG image only | `index.html:47-68` | None strongly observed | FE-17 |
| G17 No province-vs-average | Comparison exists only on `/nasional` | `comparison.ts:30-68` | PetaBBM | FE-18 |
| G18 No cross-province history | Per-province chart only | `PriceHistoryChart.tsx:34-35` | PetaBBM, PetrolPrices | FE-28 |
| G19 No station permalinks | Sheet only, query-param share | `LocationSheet.tsx:96-100`; `LocationRecordsPage.tsx:105-117` | PetaBBM, GasBuddy | FE-29 |
| G20 No data licence/download page | MIT code, upstream data terms unstated | `README.md:469-474`; `LICENSE` | PetaBBM, bensin-api | FE-23, DP-10 |

---

## 3. Phase 2.6 — Per-screen baseline checklist

**Baseline criteria:** B1 source/provenance; B2 loading; B3 empty; B4 error/retry; B5 stale/fallback; B6 URL/share; B7 search/filter/sort; B8 export; B9 keyboard/screen reader; B10 i18n/mobile. `✓` pass, `◐` partial, `✗` fail, `—` not applicable.

| Screen | B1 | B2 | B3 | B4 | B5 | B6 | B7 | B8 | B9 | B10 | Key exception |
|---|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|---|
| `/` Overview | ◐ | ✓ | — | ✓ | ◐ | ✓ | — | — | ◐ | ✓ | Counts show validation, but no explicit “location data as of” line |
| `/harga` Matrix | ✓ | ✓ | ◐ | ✓ | ◐ | ✗ | ✗ | ✗ | ◐ | ◐ | No controls, no export, no caption; 980px table |
| `/provinsi` List | ✓ | ✓ | ✓ | ✓ | ✓ | ◐ | ◐ | — | ◐ | ✓ | Search local; bookmark import effect has empty deps |
| `/provinsi/:slug` Detail | ◐ | ✓ | ✓ | ✓ | ✓ | ◐ | — | — | ◐ | ✓ | Shows sync time, not price effective date |
| `/nasional` Comparison | ◐ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ◐ | ✓ | Strongest URL state; source date not adjacent to every row |
| `/perubahan` Changes | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✓ | ✗ | ◐ | ✓ | Filters local; header totals ignore filters |
| `/lokasi` Overview | ✗ | ✓ | — | ✓ | ✗ | ✓ | — | — | ◐ | ✓ | No directory timestamp |
| `/lokasi/:family` | ✗ | ✓ | ✓ | ✓ | ✗ | ✗ | ✓ | — | ◐ | ✓ | Search/sort local |
| `/lokasi/spbu/:province` | ✗ | ✓ | ✓ | ✓ | ✗ | ✗ | ✓ | — | ◐ | ✓ | City search local |
| Location records | ✗ | ✓ | ✓ | ✓ | ✗ | ◐ | ✓ | — | ◐ | ✓ | `record` is in URL; filters are not |
| Location sheet | ◐ | — | — | ✓ | — | ✓ | — | — | ✓ | ✓ | Source name only; no timestamp |

**Baseline conclusion:** the price/location surfaces are operationally solid. The systematic failures are **B1** on location surfaces, **B5** on stale directories, **B6** on five list screens, and **B8** outside history/comparison.

---

## 4. Phase 2.7 — Internal parity matrix

**P1** contract/validation; **P2** loading/empty/error; **P3** provenance/freshness; **P4** URL/share; **P5** search/filter/sort; **P6** export; **P7** keyboard/SR; **P8** mobile; **P9** i18n; **P10** tests.

| Surface | P1 | P2 | P3 | P4 | P5 | P6 | P7 | P8 | P9 | P10 |
|---|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|
| Price matrix | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ◐ | ◐ | ◐ | ◐ |
| Province list | ✓ | ✓ | ✓ | ◐ | ◐ | — | ◐ | ✓ | ✓ | ✓ |
| Province detail | ✓ | ✓ | ◐ | ◐ | — | — | ◐ | ✓ | ✓ | ✓ |
| National comparison | ✓ | ✓ | ◐ | ✓ | ✓ | ✓ | ◐ | ✓ | ✓ | ✓ |
| Change feed | ✓ | ✓ | ✓ | ✗ | ✓ | ✗ | ◐ | ✓ | ✓ | ✓ |
| Location overview | ✓ | ✓ | ✗ | ✓ | — | — | ◐ | ✓ | ✓ | ✓ |
| Location family | ✓ | ✓ | ✗ | ✗ | ✓ | — | ◐ | ✓ | ✓ | ✓ |
| Location records | ✓ | ✓ | ✗ | ◐ | ✓ | — | ◐ | ✓ | ✓ | ✓ |
| Location sheet | ✓ | — | ◐ | ✓ | — | — | ✓ | ✓ | ✓ | ✓ |

**Parity findings:**

1. **URL state is not a system property.** `/nasional` is the gold standard (`NationalPage.tsx:50-58`; `comparison.ts:70-85`), while `/perubahan`, `/provinsi`, `/harga`, `/lokasi/:family`, and location records use local `useState` (`PriceChangePage.tsx:56-58`; `ProvinceListPage.tsx:34`; `LocationRecordList.tsx:32-35`; `LocationFamilyPage.tsx:39-40`; `LocationSpbuProvincePage.tsx:21`).
2. **Provenance is strongest where the table is densest.** The matrix shows source, effective date, and checked date (`PriceMatrixPage.tsx:112-158`), but the province detail shows only `synced_at` (`ProvinceDetailPage.tsx:220-249`) and location surfaces show nothing.
3. **Export is inconsistent.** Comparison and history export CSV; matrix, change feed, and location lists do not.
4. **Accessibility is better than average but uneven.** Skip link, focus trap, 44px targets, live regions, and reduced-motion handling are present (`Layout.tsx:49-54`; `LocationSheet.tsx`; `index.css:285-295`), but route changes do not move focus (`ScrollToTop.tsx:8-14`) and chart point labels omit dates (`PriceHistoryChart.canvas.tsx:230-238`).
5. **i18n is 338/338 complete but not total.** Hardcoded `Cancel`, `Filter ketersediaan`, and `Memuat data harga` remain (`BookmarkedSection.tsx:56`; `NationalPage.tsx:517`; `SkeletonLoader.tsx:14`).
6. **Tests are broad but not aligned to the riskiest behavior.** There are 62 frontend test files, yet the multi-series chart, bookmark-import effect, and location retry path have no regression coverage in the observed suite.
7. **Mobile parity is good outside the matrix.** The 980px table (`PriceMatrixPage.tsx:224`) is the only surface that requires horizontal precision on a phone.

---

## 5. Phase 3 — Suggestions

**Reading the tables.** Every row has a file:line or module anchor, an evidence label, a severity, and either one slice of ≤4h or an explicit sequence of ≤4h slices. “L” is never a single sitting; it is a numbered sequence. Effort is a planning estimate, not a measured build time. No suggestion depends on an unbuilt backend.

**Label discipline:** only **OBSERVED** findings may be High. **EXTERNAL** means competitor/OSS evidence plus a local anchor. **INFERRED** means the behavior follows from the code or hosting contract but was not executed. **ASSUMED** means owner intent or source availability needs confirmation.

### 5.0 Ideation seeds carried into Feature Expansion

Six user-job ideas were generated before the competitor matrix was frozen. Each is implementable without a backend, coordinates, or response headers, and each is converted into at least one FE row below.

| Idea | User job | Converted to |
|---|---|---|
| “What changed while I was away?” | Return to a short, personal change inbox instead of re-reading the whole feed | FE-01, FE-13 |
| “What will this trip cost?” | Turn a price into a budget without pretending to know distance | FE-02 |
| “Keep the stations I actually use.” | Build a shortlist and hand a multi-stop route to Maps | FE-03, FE-21 |
| “Can I trust this number?” | See source, effective date, last check, and directory age in one place | FE-14, FE-16, FE-22 |
| “Show the price on my site.” | Copy a small static SVG badge | FE-17 |
| “Get me there in two keystrokes.” | Jump to any province, product, or family from a command palette | FE-26 |

These six ideas map to 10 of the 30 FE rows; the other 20 convert the gap ledger and competitor matrix. The ideation layer is not a substitute for that conversion.

**Route-shell rule:** every new static route below (`/api`, `/peringkat`, `/produk/:product`, `/tentang/data`, `/status`, `/data`, `/lokasi/cari`, `/lokasi/rekaman`, and any `/en/...` variant) must also be added to the route-shell and sitemap generator in `vite.config.ts:121-221`; otherwise a direct visit will 404 on GitHub Pages. The slices assume that step is included.

### 5.1 Category 5 — Feature Expansion (30 suggestions, 32.3% of the audit)

| ID | Suggestion and ≤4h slices | Anchor | Label | Severity | Effort |
|---|---|---|---|---|---|
| FE-01 | **Local price watchlist + change inbox.** Watch province + product; compare feed events with the last-seen event key; unread badge in nav. No push, no account. Slices: (1) store + tests; (2) diff engine + inbox UI; (3) empty/clear/a11y. | `src/utils/history-feed.ts:9-40`; `src/pages/PriceChangePage.tsx:56-58`; `src/stores/bookmark-store.ts:14-32` | EXTERNAL | Medium | L (3) |
| FE-02 | **Trip fuel-cost calculator.** Manual distance, consumption, round-trip toggle, selected product price; output total cost and cost/100 km. No geocoding or distance claim; deep-link to the Maps handoff. Slices: (1) pure calculator + property tests; (2) UI on province detail; (3) URL state + share. | `src/components/PriceCard.tsx:31-37`; `src/pages/ProvinceDetailPage.tsx:296`; `src/utils/location.ts:89-94` | EXTERNAL | Medium | L (3) |
| FE-03 | **Station shortlist with notes and export.** Separate `station-bookmarks` store keyed by `shareKey`; add action in the location sheet; show a shortlist on `/lokasi`; export CSV. Do not overload province bookmarks. Slices: (1) store + tests; (2) sheet action + shortlist UI; (3) export + empty state. | `src/stores/bookmark-store.ts:3-12`; `src/utils/location.ts:96-100`; `src/components/LocationSheet.tsx:224-277` | EXTERNAL | Medium | L (3) |
| FE-04 | **Weekly price digest export.** Let the user pick 7/30/all, filter by product/province, then export CSV and a Markdown digest with date, province, product, old price, new price, absolute and percent change. Slices: (1) digest builder + tests; (2) buttons + filename/date context. | `src/utils/csv-export.ts:21-45`; `src/pages/PriceChangePage.tsx:90-99`; `pipeline/history.py:14-20` | EXTERNAL | Low | M (2) |
| FE-05 | **Global location search.** Generate a slim `public/lokasi/search-index.json` (family, id, title, city, province, path, share key; no addresses beyond what is already public) and add `/lokasi/cari` with family filter and deep links. 6,356 records stay text-only. Slices: (1) generator + size check; (2) route + search UI; (3) keyboard/deep-link tests. | `src/utils/location.ts:323-344`; `public/lokasi/catalog.json:1-54`; `vite.config.ts:170-190` | EXTERNAL | Medium | L (3) |
| FE-06 | **Public API explorer.** Static `/api` route listing each endpoint from `README.md`, sample response, copyable `curl`, and an in-browser “try” that calls the same JSON. Slices: (1) endpoint registry + tests; (2) explorer UI; (3) error/empty/copy states. | `README.md:143-172`; `src/api/client.ts:214-317`; `src/router.tsx:84-150` | EXTERNAL | Medium | L (3) |
| FE-07 | **OpenAPI 3.1 + JSON Schema + API changelog.** Emit schemas from the Pydantic models during the pipeline, publish `openapi.json` and a human changelog page; add a CI check that documented endpoints exist. Slices: (1) schema exporter; (2) endpoint spec; (3) docs route; (4) contract test. | `pipeline/schemas.py:1-177`; `README.md:143-172`; `v1/index.json:2-3` | EXTERNAL | Medium | L (4) |
| FE-08 | **Offline-ready PWA + install flow.** Add a service worker that caches the app shell and the last successful price/location responses; show an offline banner with the cached timestamp; add an install prompt. Slices: (1) SW + cache policy; (2) offline banner/install UI; (3) tests + cache-version rollout note. | `public/manifest.webmanifest:1-40`; `index.html:15`; no service worker under `public/` | EXTERNAL | Medium | L (3) |
| FE-09 | **Community price/stock report intake.** Add a “Laporkan harga/stok” action with prefilled record, province, product, observed price/status, and timestamp; submit through a GitHub issue URL or `mailto:` so the site stays static. State moderation and what happens next. Slices: (1) URL builder + tests; (2) sheet/footer actions + policy copy. | `src/components/LocationSheet.tsx:224-277`; `README.md:456-458`; `src/components/Footer.tsx:24-36` | ASSUMED | Medium | M (2) |
| FE-10 | **Multi-brand price dimension.** Add `brand` to the price contract; ingest one non-Pertamina brand first; filter the matrix and product pages by brand; keep canonical product names separate from brand. Slices: (1) schema + migration fixture; (2) one-brand ingestion; (3) UI filter; (4) docs/contract tests. | `pipeline/config.py:21-24`; `pipeline/fetch_normalize.py:329-428`; `src/pages/PriceMatrixPage.tsx:45-86` | ASSUMED | Medium | L (4) |
| FE-11 | **Province price-ranking page.** `/peringkat` for one product: cheapest, most expensive, spread, national average, and change since the last event. Reuse the existing national payload; no new data. Slices: (1) ranking selector + tests; (2) page + links + share metadata. | `src/pages/NationalPage.tsx:200-226`; `src/pages/PriceMatrixPage.tsx:53-86`; `src/utils/comparison.ts:30-68` | EXTERNAL | Low | M (2) |
| FE-12 | **Product landing pages.** `/produk/:product`: national range, cheapest/most expensive province, availability count, history summary, and links to the matrix. Add route shells and sitemap entries. Slices: (1) route + data selector; (2) SEO/canonical/sitemap; (3) tests. | `src/utils/products.ts:7-29`; `vite.config.ts:156-168`; `src/router.tsx:84-150` | EXTERNAL | Medium | L (3) |
| FE-13 | **Price-change RSS/JSON subscription.** Generate `changes.xml` and `changes.json` at build from the committed feed; add `<link rel="alternate">` and a footer link. This gives “alerts” without a backend. Slices: (1) feed generator + tests; (2) discovery link + docs. | `v1/history/feed.json:1-40`; `vite.config.ts:192-216`; `index.html:47-68` | EXTERNAL | Low | M (2) |
| FE-14 | **Provenance block on every price surface.** One component showing “price effective from”, “last checked”, “source”, and “fetch status”, with plain-language explanations. Use on province, national, matrix, and change surfaces. Slices: (1) component + copy/tests; (2) page adoption. | `src/pages/ProvinceDetailPage.tsx:220-249`; `src/pages/NationalPage.tsx:743-755`; `v1/index.json:6-12`; `README.md:258-265` | EXTERNAL | Medium | M (2) |
| FE-15 | **Methodology and sources page.** `/tentang/data`: how prices are set, FTZ Sabang/Batam, effective date vs last checked, 50% sanity gate, no-coordinate policy, source links, correction policy. Slices: (1) content + route; (2) footer/context links + tests. | `README.md:187-236`; `src/components/Footer.tsx:24-36`; `src/router.tsx:84-150` | EXTERNAL | Low | M (2) |
| FE-16 | **Data status/health page.** `/status` showing province/product counts, last sync, upstream age, validation checks, history points, location counts, and any partial-feed failures. Slices: (1) status JSON contract; (2) page + stale/unknown states. | `public/lokasi/ringkasan.json:31-82`; `pipeline/health_check.py:29-88`; `v1/index.json:6-12` | EXTERNAL | Low | M (2) |
| FE-17 | **Embeddable SVG price badge.** Build-time badges for each province/product, served as static SVG, with a copyable `<img>` snippet. Avoid iframes because GitHub Pages cannot set framing headers. Slices: (1) generator + cache headers note; (2) route + copy UI; (3) embed docs/tests. | `README.md:143-172`; `src/utils/format.ts:27-29`; `vite.config.ts:121-221` | INFERRED | Low | L (3) |
| FE-18 | **Province vs national average.** On each province page, show “Rp X below/above the national average” per product, with availability caveats. Reuse `calculateComparison`; no new endpoint. Slices: (1) selector + tests; (2) badge/card + empty/unknown handling. | `src/utils/comparison.ts:30-68`; `src/pages/ProvinceDetailPage.tsx:296`; `src/pages/NationalPage.tsx:200-226` | EXTERNAL | Low | M (2) |
| FE-19 | **History annotations.** A small committed `annotations.json` for dated policy/price events; render markers and accessible notes on the chart. No invented events: only maintainer-approved entries. Slices: (1) schema + loader; (2) marker rendering + tests. | `pipeline/history.py:12-20`; `src/components/PriceHistoryChart.canvas.tsx:212-240`; `v1/history/feed.json:1-40` | INFERRED | Low | M (2) |
| FE-20 | **Matrix and location CSV export.** Export the visible matrix (province × product) and the filtered location list with source/effective-date columns. Slices: (1) matrix export + tests; (2) location export + filename/context. | `src/utils/csv-export.ts:21-45`; `src/pages/PriceMatrixPage.tsx:224-297`; `src/components/LocationRecordList.tsx:32-49` | EXTERNAL | Low | M (2) |
| FE-21 | **Multi-stop route handoff.** From the station shortlist, copy selected addresses or build a Google Maps directions URL with destination/waypoints from text addresses. No coordinates, no distance, no route claim. Slices: (1) URL builder + tests; (2) selection UI; (3) share/copy state. | `src/utils/location.ts:89-94`; `src/components/LocationSheet.tsx:236-246`; `src/stores/bookmark-store.ts:3-12` | EXTERNAL | Low | L (3) |
| FE-22 | **Location freshness and coverage panel.** Show per-family last refresh, record count, validation result, and coverage caveats on `/lokasi` and family pages. Depends on DP-05/DP-06. Slices: (1) summary contract/adapter; (2) panel + tests. | `public/lokasi/ringkasan.json:1-30`; `public/lokasi/catalog.json:1-54`; `public/lokasi/spbu-index.json:1-5`; `sync.yml:56-76` | EXTERNAL | Medium | M (2) |
| FE-23 | **Public dataset download and licence page.** `/data`: links to price, history, and family JSON, a manifest with sizes/checksums, attribution, and explicit terms for code vs upstream data. Slices: (1) licence/attribution copy; (2) manifest generator; (3) page + tests. | `README.md:469-474`; `LICENSE`; `v1/index.json:6-12`; `public/lokasi/ringkasan.json:31-82` | EXTERNAL | Medium | L (3) |
| FE-24 | **Locale-prefixed routes and hreflang.** Serve `/en/...` (or a stable `?lang=en` fallback), set canonical/hreflang, preserve locale across navigation, and add both variants to the sitemap. Slices: (1) route strategy + store; (2) canonical/hreflang; (3) sitemap; (4) tests. | `src/stores/locale-store.ts:47-62`; `src/i18n/context.tsx:28-32`; `src/utils/meta-tags.ts:43-82` | EXTERNAL | Medium | L (4) |
| FE-25 | **Accessibility statement page.** State the WCAG 2.2 AA target, known gaps (chart labels, route focus, matrix mobile), contact route, and last review date. Slices: (1) content + route; (2) footer link + test. | `src/components/Footer.tsx:24-36`; `src/router.tsx:84-150`; `src/components/PriceHistoryChart.canvas.tsx:230-238` | INFERRED | Low | M (2) |
| FE-26 | **Quick-jump command palette.** `Ctrl/Cmd+K` search over routes, 40 provinces, 9 products, and 4 families; keyboard-first, no network. Slices: (1) index + ranking + tests; (2) dialog + shortcuts. | `src/components/Layout.tsx:26-36`; `src/router.tsx:84-150`; `src/utils/search.ts:19-29` | INFERRED | Low | M (2) |
| FE-27 | **Month-over-month overview card.** On `/`, show 30-day up/down counts, biggest absolute change, and a link to the change feed. Reuse the committed feed. Slices: (1) selector + tests; (2) card + empty state. | `src/pages/OverviewPage.tsx:121-188`; `src/utils/history-stats.ts:11-27`; `v1/history/feed.json:1-40` | EXTERNAL | Low | M (2) |
| FE-28 | **Cross-province history overlay.** Compare one product across up to four provinces, with a legend, stats per series, and an accessible data table. Slices: (1) fetch/cache + selection; (2) chart multi-series; (3) stats/table; (4) tests. | `src/components/PriceHistoryChart.tsx:34-35`, `:109-118`; `src/api/client.ts:241-253` | EXTERNAL | Medium | L (4) |
| FE-29 | **Station permalink metadata for shared records.** Add a canonical `/lokasi/rekaman` route (or stable slug) for `?record=` so shared station links have route-level title, canonical, and social metadata without generating 6,356 shells. Slices: (1) route + resolver; (2) canonical/OG + tests. | `src/pages/LocationRecordsPage.tsx:105-117`; `src/utils/location.ts:96-100`; `src/utils/meta-tags.ts:66-68` | EXTERNAL | Medium | L (3) |
| FE-30 | **Saved views.** Name and store a matrix/national/location filter combination locally; restore from a “Views” menu; optionally copy the equivalent URL. Slices: (1) store + schema; (2) menu + tests. | `src/pages/NationalPage.tsx:50-58`; `src/pages/PriceMatrixPage.tsx:28-39`; `src/components/LocationRecordList.tsx:32-35` | EXTERNAL | Low | M (2) |

### 5.2 Category 1 — Correctness and reliability (19 suggestions)

| ID | Suggestion and ≤4h slices | Anchor | Label | Severity | Effort |
|---|---|---|---|---|---|
| CR-01 | **Make the chart's stats, table, and accessible summary describe all selected series.** Today `firstSeries` drives stats, `HistoryDataTable`, and the aria min/max/latest labels while the chart can show two products. Either compute per-series stats and render one table row group per series, or constrain the UI to one series and remove multi-select. Slices: (1) data model + stats; (2) table/aria + tests. | `src/components/PriceHistoryChart.tsx:120-124`, `:277-299`, `:303-340` | OBSERVED | High | M (2) |
| CR-02 | **Fix the chart's “min/max” label.** The aria label passes the first and last observed prices, not the minimum and maximum. Compute `Math.min`/`Math.max` over the selected range and label them explicitly. Slices: (1) helper + test; (2) wiring. | `src/components/PriceHistoryChart.tsx:283-290`; `src/components/PriceHistoryChart.canvas.tsx:29-37` | OBSERVED | Medium | S (1) |
| CR-03 | **Fix duplicate CSV header.** Headers are `[date, price, price]` while rows contain raw price and formatted Rupiah. Change the third header to a distinct “formatted price” key (or drop the column) and add a header regression test. | `src/components/PriceHistoryChart.tsx:133-142`; `src/utils/csv-export.ts:21-29` | OBSERVED | Medium | S (1) |
| CR-04 | **Give each focusable chart point a date.** The rect's aria-label contains series and price but not the point date, so a screen reader user cannot tell which revision they are on. Add the date and “point N of M”. | `src/components/PriceHistoryChart.canvas.tsx:212-240` | OBSERVED | Medium | S (1) |
| CR-05 | **Make the two-series cap explicit.** `prev.slice(1)` silently drops the oldest selected product when a third is chosen. Show “maximum 2 products” and a visible replacement message, or raise the cap with a performance test. | `src/components/PriceHistoryChart.tsx:95-105` | OBSERVED | Medium | S (1) |
| CR-06 | **Set `og:url` per route.** Pages call `useMetaTags` without `url`, so the static root `og:url` survives on every route while canonical is route-specific. Pass the canonical URL or have `useMetaTags` derive it from `useCanonicalUrl`. Slices: (1) URL helper + test; (2) page adoption. | `src/utils/meta-tags.ts:66-68`; `src/pages/PriceMatrixPage.tsx:39`; `index.html:54-57` | OBSERVED | Medium | M (2) |
| CR-07 | **Fix the bookmark import effect.** The effect runs once with an empty dependency array and captures the initial `searchParams`; a client-side navigation to `?bookmarks=...` after mount is not consumed and the parameter is not removed. Depend on the parameter value and make removal idempotent. | `src/pages/ProvinceListPage.tsx:66-79` | OBSERVED | Medium | S (1) |
| CR-08 | **Label or recompute filtered totals.** The change header totals are computed from the full feed (`historyFeed`) while the timeline uses `filteredEvents`. Either label them “all events” or compute them from the filtered set. Slices: (1) decision + copy; (2) tests. | `src/pages/PriceChangePage.tsx:101-112`, `:146-151`, `:278-300` | OBSERVED | Medium | S (1) |
| CR-09 | **Do not label a missing product as “not sold.”** The matrix sets `unavailable` when `item?.availability === "unavailable"` **or** when `item === undefined`, so a product absent from the payload is rendered as “not sold.” Use `unknown` for missing data and reserve “not sold” for an explicit upstream `unavailable`. | `src/pages/PriceMatrixPage.tsx:261-275` | OBSERVED | High | S (1) |
| CR-10 | **Do not treat “missing” as “unavailable” in the national filter.** The availability filter's predicate is false for missing products, so they fall into the “unavailable” bucket. Add a third `missing` bucket or exclude missing products from both counts. | `src/pages/NationalPage.tsx:169-196` | OBSERVED | Medium | S (1) |
| CR-11 | **Stabilize JSON-LD injection.** Pages call `useJsonLd(webPageSchema(...))` with a new object every render, so the effect removes and re-appends the script on every render. Memoize the schema or key the effect by a stable serialized value. | `src/utils/structured-data.ts:6-17`; `src/pages/PriceChangePage.tsx:66`; `src/pages/ProvinceListPage.tsx:52` | OBSERVED | Medium | S (1) |
| CR-12 | **Resolve the dead `SourceStatusBanner`.** It is implemented and tested but rendered nowhere; the status is shown as pills instead. Either use only its fallback branch on price pages or delete the component and test to avoid false confidence. | `src/components/SourceStatusBanner.tsx:11-45`; `src/__tests__/unit/source-status-banner.test.tsx:4-27` | OBSERVED | Low | S (1) |
| CR-13 | **Localize the availability filter label.** `aria-label="Filter ketersediaan"` is Indonesian in the English UI. Use a translation key and add an i18n test. | `src/pages/NationalPage.tsx:517` | OBSERVED | Low | S (1) |
| CR-14 | **Localize the bookmark cancel label.** `aria-label="Cancel"` is English in the Indonesian UI. Use a translation key. | `src/components/BookmarkedSection.tsx:56` | OBSERVED | Low | S (1) |
| CR-15 | **Localize the skeleton label.** `aria-label="Memuat data harga"` is Indonesian in the English UI. Pass a label or use `t("loading...")`. | `src/components/SkeletonLoader.tsx:14` | OBSERVED | Low | S (1) |
| CR-16 | **Cap and validate stored bookmarks on load.** `loadBookmarks` accepts any string array without the `MAX_BOOKMARKS` cap or slug validation. A corrupted or hostile localStorage value can create a 10,000-item UI. Cap and filter with `isValidSlug`. | `src/stores/bookmark-store.ts:14-24`; `src/utils/slug.ts` | OBSERVED | Low | S (1) |
| CR-17 | **Do not report caller cancellation as a timeout.** When the caller's `AbortSignal` fires, `fetchJson` throws `TIMEOUT`; add a `CANCELLED` code or preserve the abort reason so the UI does not show “connection too slow” after navigation. | `src/api/client.ts:178-187` | OBSERVED | Low | S (1) |
| CR-18 | **Do not turn every HTML response into a 404.** The client maps any `text/html` success response to HTTP 404, which also masks a proxy error page. Keep the SPA-fallback detection for known routes but preserve the actual status/content type in the error. | `src/api/client.ts:156-163` | OBSERVED | Low | S (1) |
| CR-19 | **Add retry gating to location fetches.** `runLocationFetch` catches once and clears loading; unlike `fuel-store`, it has no retry cap, backoff, or reset window. Add the same retry policy and a test for repeated failure. Slices: (1) policy + tests; (2) store wiring + repeated-failure test. | `src/stores/location-store.ts:45-75`; `src/stores/fuel-store.ts:11-18`, `:113-160` | OBSERVED | Medium | M (2) |

### 5.3 Category 2 — Data and pipeline integrity (16 suggestions)

| ID | Suggestion and ≤4h slices | Anchor | Label | Severity | Effort |
|---|---|---|---|---|---|
| DP-01 | **Raise the price-coverage gate.** `MIN_NON_NULL_RATIO` is 0.5 and the upstream guard uses the same 0.5. A feed with half the prices missing can publish. Add a per-province floor, a per-product floor, and a comparison to the previous snapshot. Slices: (1) thresholds + fixtures; (2) wire into sanity and upstream guard; (3) tests. | `pipeline/sanity_check.py:20-36`; `pipeline/fetch_normalize.py:343-428` | OBSERVED | High | M (2) |
| DP-02 | **Make the all-zero check real or remove the claim.** The health check says it detects all-zero prices, but it only sums `products_count`; the comment admits it is a proxy. Read the province/national products and assert concrete prices, or rename the check. | `pipeline/health_check.py:66-75` | OBSERVED | Medium | S (1) |
| DP-03 | **Check upstream age and `source_status`.** The health check only checks `synced_at` older than 24h. Add a separate upstream-age flag for `pertamina_updated_at` and fail/warn on `source_status: fallback`; surface the same age in the UI. Slices: (1) age policy + fixtures; (2) workflow behavior; (3) docs. | `pipeline/health_check.py:77-86`; `v1/index.json:6-12`; `README.md:258-265` | OBSERVED | High | M (2) |
| DP-04 | **Add a price-delta/outlier guard.** Compare the new snapshot with the previous one per province/product; hold changes above a configurable threshold (for example 25%) unless a broad regional move explains them. Slices: (1) diff model + tests; (2) workflow/manual review path. | `pipeline/health_check.py:41-88`; `sync.yml:88-94`; `pipeline/fetch_normalize.py:343-428` | OBSERVED | High | M (2) |
| DP-05 | **Add timestamps to the location directory.** `catalog.json`, each family index, and `ringkasan.json` have no `generated_at`/`synced_at` per family. Add them and validate them in the artifact check. Slices: (1) schema + generator; (2) artifact validator + tests. | `public/lokasi/catalog.json:1-54`; `public/lokasi/spbu-index.json:1-5`; `public/lokasi/ringkasan.json:1-10` | OBSERVED | High | M (2) |
| DP-06 | **Record location refresh failure in the payload.** The workflow only prints a warning and step summary when the relay/upstream fails; the deployed directory has no status. Add a machine-readable `status`/`last_attempt_at`/`last_success_at` per family and show it. Slices: (1) generator status; (2) workflow write + validator; (3) UI consumer. | `sync.yml:56-76`; `public/lokasi/ringkasan.json:1-30`; `ci.yml:79-80` | OBSERVED | High | M (2) |
| DP-07 | **Record a baseline observation per product.** Change-only storage means a product with no recorded change has no series and the chart says “not available.” On first observation, store a baseline point (or a separate `baseline` field) so "no change" is distinguishable from "no data." Slices: (1) schema/backfill policy; (2) generator + chart fallback test. | `pipeline/history.py:12-20`; `src/components/PriceHistoryChart.tsx:182-190`; `v1/history/index.json:1-10` | OBSERVED | Medium | M (2) |
| DP-08 | **Add effective/observed timestamps to history points.** Points currently contain `date` and `price_rupiah` only. Add `effective_from` and `observed_at` so a reader can distinguish “price changed on” from “we first saw it on.” Slices: (1) schema/backfill policy; (2) types/UI; (3) tests. | `pipeline/history.py:16-20`; `src/types/api.ts:67-70`; `v1/history/feed.json:5-13` | OBSERVED | Medium | M (2) |
| DP-09 | **Publish JSON Schema from the Pydantic models.** Generate `v1/schema/*.json` in the pipeline and validate the generated tree against it; this becomes the contract for FE-07. Slices: (1) exporter; (2) CI check. | `pipeline/schemas.py:16-177`; `pipeline/generated_tree_check.py:23-64` | OBSERVED | Low | M (2) |
| DP-10 | **Add an explicit data licence/attribution file.** The MIT licence covers code, not the upstream price/location data. Add `DATA_LICENSE.md` or a “Data terms” section stating source attribution, permitted reuse, and what is not granted. | `LICENSE`; `README.md:469-474`; `package.json:6` | OBSERVED | Medium | S (1) |
| DP-11 | **Align sitemap cadence with reality.** Route shells advertise `changefreq: hourly` for `/harga`, `/provinsi`, and `/perubahan` while the sync runs every six hours. Change to `daily` or make the cadence configurable from the workflow. | `vite.config.ts:156-160`; `sync.yml:5` | OBSERVED | Low | S (1) |
| DP-12 | **Add a location freshness gate to CI.** `--check` validates structure/counts but not age. Fail the deploy if a family timestamp is missing or older than a documented threshold, or explicitly mark it stale. | `ci.yml:79-80`; `sync.yml:77-79`; `pipeline/locations.py` | OBSERVED | Medium | S (1) |
| DP-13 | **Add an independent benchmark check for subsidized prices.** Pertalite and Biosolar are government-set and should be uniform; compare them to a pinned benchmark/config and flag exceptions. Do not scrape a source at build time; use a reviewed fixture with a date. Slices: (1) reviewed fixture + comparator; (2) sanity integration + failure output. | `pipeline/fetch_normalize.py:343-428`; `pipeline/sanity_check.py:49-88`; `v1/index.json:12` | EXTERNAL | Medium | M (2) |
| DP-14 | **Emit a machine-readable sync report.** Write `v1/sync-report.json` (or extend `ringkasan.json`) with fetch outcome, upstream age, counts, validation flags, and location status; use it by FE-16 and by the workflow summary. | `sync.yml:66-76`; `pipeline/health_check.py:29-88`; `public/lokasi/ringkasan.json:31-82` | OBSERVED | Low | S (1) |
| DP-15 | **Add a checksum manifest for published data.** Generate `v1/manifest.json` and `public/lokasi/manifest.json` with path, bytes, and SHA-256; validate it in `validate-pages-artifact.mjs` and expose it on FE-23. Slices: (1) generator; (2) artifact validator + link. | `scripts/validate-pages-artifact.mjs`; `v1/index.json:11`; `vite.config.ts:192-216` | OBSERVED | Low | M (2) |
| DP-16 | **Retain a minimal raw audit trail.** `raw/` is gitignored, so a published snapshot cannot be tied to the exact upstream bytes beyond `source_hash`. Store a compressed redacted sample or attach the raw payload to the workflow run, with a retention policy. | `.gitignore:69-70`; `pipeline/config.py:4-5`; `v1/index.json:11` | OBSERVED | Medium | S (1) |

### 5.4 Category 3 — Architecture and maintainability (14 suggestions)

| ID | Suggestion and ≤4h slices | Anchor | Label | Severity | Effort |
|---|---|---|---|---|---|
| AR-01 | **Split `PriceHistoryChart` by responsibility.** The 343-line component currently fetches, owns product/range state, builds series, exports CSV, computes stats, and renders the table. Extract `usePriceHistory`, `useHistoryExport`, and presentational controls. Slices: (1) data hook; (2) controls; (3) export/stats/table; keep tests green each slice. | `src/components/PriceHistoryChart.tsx:25-145`, `:277-340` | OBSERVED | Medium | L (3) |
| AR-02 | **Split `NationalPage`.** The page is 771 lines and mixes URL parsing, ranking math, header, controls, comparison table, and region grouping. Extract `useNationalComparison`, `NationalControls`, and `ComparisonTable`. Slices: (1) state/selector hook; (2) controls/header; (3) table/region section. | `src/pages/NationalPage.tsx:49-196`, `:272-771` | OBSERVED | Medium | L (3) |
| AR-03 | **Split the 885-line translation catalogue.** Keep one type-level `TranslationKey` union but group keys by domain (`common`, `prices`, `history`, `locations`, `trust`, `a11y`) and compose them. This reduces merge conflicts and makes missing-key review possible. Slices: (1) split common/prices; (2) split locations/history; (3) split trust/a11y + type test. | `src/i18n/translations.ts:1-827`; `src/i18n/context.tsx:10-14` | OBSERVED | Medium | L (3) |
| AR-04 | **Derive API types from Zod where possible.** The hand-written interfaces in `api.ts` and the schemas in `schemas.ts` are kept in sync by `z.ZodType<T>` annotations. Infer the types from the schemas (or generate them) to remove duplicate definitions and make drift impossible. Slices: (1) infer/export types; (2) update imports/tests. | `src/types/api.ts:6-90`; `src/types/schemas.ts:30-100` | OBSERVED | Medium | M (2) |
| AR-05 | **Consolidate location adapters.** `normalizeSpbuRecords`, `normalizeLpgRecords`, `normalizeEvRecords`, and `normalizeBrightRecords` repeat share-key, title, badge, source, and Maps-field construction. Extract a shared adapter helper and table-driven per-family fields. Slices: (1) helper + tests; (2) migrate four adapters. | `src/utils/location.ts:140-312` | OBSERVED | Medium | M (2) |
| AR-06 | **Extract Vite plugins.** `vite.config.ts` contains CSP, static-API copy, and route-shell/sitemap generation inline. Move them to `build/plugins/` with focused tests; the route-shell/sitemap logic is the highest-risk piece. Slices: (1) extract CSP/static API; (2) extract route shells; (3) config cleanup. | `vite.config.ts:1-268` | OBSERVED | Low | S (1) |
| AR-07 | **Add `eslint-plugin-jsx-a11y`.** The current config has React Hooks and Refresh but no JSX accessibility rules. Add the recommended set and fix the first wave (labels, roles, focusable semantics). | `eslint.config.js:18-30` | OBSERVED | Low | S (1) |
| AR-08 | **Add axe checks to the highest-risk pages.** Run `vitest-axe` or `axe-core` against matrix, province detail, changes, and location sheet. Assert no serious/critical violations; snapshot the known exceptions. Slices: (1) harness + matrix; (2) sheet + province; (3) CI gate. | `src/__tests__/setup.ts`; `src/pages/PriceMatrixPage.tsx`; `src/components/LocationSheet.tsx` | OBSERVED | Medium | M (2) |
| AR-09 | **Add a Playwright smoke suite.** Cover: deep-link route shell, matrix render, province search, `?record=` sheet open/close, and `/nasional` URL state. Slices: (1) setup + one route; (2) five flows; (3) CI job. | `vite.config.ts:121-221`; `src/router.tsx:84-150`; `deploy-pages.yml:49` | OBSERVED | Medium | L (3) |
| AR-10 | **Scope coverage thresholds to critical modules.** The global thresholds are 60/48/48/60. Add per-file or per-directory thresholds for `src/api`, `src/stores`, `src/utils/location.ts`, `src/utils/comparison.ts`, and chart math; do not raise the global number blindly. | `vitest.config.ts:29-34` | OBSERVED | Low | S (1) |
| AR-11 | **Add an API contract test from the README table.** Assert every documented endpoint exists in `dist/` and validates against its schema; this catches a docs/deploy drift that unit tests miss. | `README.md:151-158`; `scripts/validate-pages-artifact.mjs`; `pipeline/generated_tree_check.py:23-64` | OBSERVED | Low | S (1) |
| AR-12 | **Ignore local-only artefacts.** `design-lab/` (233 files, 28.1 MB), `prototype/` (542 files, 3 MB), and `data-baru/` (16 files, 1.5 MB) are untracked and not ignored, so `git status` is permanently noisy. Add them to `.gitignore` after owner confirmation; do not delete. | `.gitignore:1-81`; `git status --short` (observed) | OBSERVED | Low | S (1) |
| AR-13 | **Write three ADRs for the hard constraints.** Record: (1) no coordinates/text-only Maps handoff; (2) static GitHub Pages with CSP meta and route shells; (3) change-only history and upstream fetch semantics. This prevents future contributors from “fixing” deliberate constraints. Slices: one ADR each. | `README.md:226-230`, `:460-467`; `pipeline/history.py:12-20` | OBSERVED | Low | M (2) |
| AR-14 | **Add a data-payload budget.** The bundle check watches JS/CSS only. Add total JSON bytes per route/family and a warning threshold; the 6,356-record directory and future search index need a guardrail. Slices: (1) measure/emit sizes; (2) threshold + CI warning. | `scripts/check-bundle-size.js:5-7`; `vite.config.ts:238-260`; `public/lokasi/catalog.json` | OBSERVED | Low | M (2) |

### 5.5 Category 4 — UX, accessibility, and performance (14 suggestions)

| ID | Suggestion and ≤4h slices | Anchor | Label | Severity | Effort |
|---|---|---|---|---|---|
| UX-01 | **Make discovery state URL-addressable across screens.** `/nasional` is the model. Add a shared `useUrlState` contract and adopt it on: national search; province-list search; change product/date/search; location list query/address/sort/page; family query/sort; SPBU city search. Slices: (1) hook + tests; (2) national/province; (3) changes; (4) location list; (5) family/SPBU; (6) back/forward tests. | `src/pages/NationalPage.tsx:50-58`; `src/pages/ProvinceListPage.tsx:33-34`; `src/pages/PriceChangePage.tsx:56-58`; `src/components/LocationRecordList.tsx:32-35`; `src/pages/LocationFamilyPage.tsx:39-40`; `src/pages/LocationSpbuProvincePage.tsx:21` | OBSERVED | Medium | L (6) |
| UX-02 | **Add matrix search/filter/sort.** Filter by province, product availability, or “only price changes”; sort by province or price; keep the URL in sync. The 40×9 table is the densest surface and currently has no controls. Slices: (1) filter/sort state + tests; (2) controls + empty state. | `src/pages/PriceMatrixPage.tsx:28-86`, `:224-297` | OBSERVED | Medium | M (2) |
| UX-03 | **Give the matrix semantics and a mobile affordance.** Add a `<caption>` (or `aria-labelledby`), a sticky `thead`, and a visible scroll hint/fade on narrow screens. Keep the first column sticky. | `src/pages/PriceMatrixPage.tsx:223-242` | OBSERVED | Low | S (1) |
| UX-04 | **Move focus on route change.** `ScrollToTop` resets scroll but leaves focus on the old link/body. After navigation, focus the `<main>` or the `<h1>` and announce the new page. Slices: (1) `useRouteFocus` + test; (2) layout wiring. | `src/components/ScrollToTop.tsx:8-14`; `src/components/PageHeader.tsx:93-95`; `src/components/Layout.tsx:49-54` | OBSERVED | Medium | M (2) |
| UX-05 | **Do not rely on colour alone in the history chart.** Two series are distinguished only by stroke colour (orange/teal/etc.). Add dash patterns and point markers, and keep the text legend. Slices: (1) series style map + test; (2) chart rendering. | `src/components/PriceHistoryChart.canvas.tsx:23-37`, `:170-240`; `src/utils/products.ts:58-70` | OBSERVED | Medium | M (2) |
| UX-06 | **Keep an accessible data table available.** The chart is an SVG with focusable rects; the table is collapsed and only gets the first series. Add a visible “View data table” equivalent for every selected series, or make the table the primary accessible view. Slices: (1) table data contract; (2) disclosure + tests. | `src/components/HistoryDataTable.tsx:19-40`; `src/components/PriceHistoryChart.tsx:303-340` | OBSERVED | Medium | M (2) |
| UX-07 | **Summarize active location filters.** Show chips (“address: with”, “sort: city”, “page 2”) and a single “Reset” action; today only the empty state mentions filters. Slices: (1) chips + reset; (2) tests. | `src/components/LocationRecordList.tsx:50-60`, `:166-176` | OBSERVED | Low | S (1) |
| UX-08 | **Give every empty state a recovery action.** `EmptyState` supports an action, but the matrix/change/location empties do not all use it. Add “Clear filters”, “View all products”, or “Reset search” as appropriate. | `src/components/EmptyState.tsx:29-40`; `src/pages/PriceChangePage.tsx:237-238`; `src/pages/PriceMatrixPage.tsx:176` | OBSERVED | Low | S (1) |
| UX-09 | **Announce result counts after search/filter changes.** The location list announces page status, but the national/province searches do not expose a live result count. Add a polite live region (“12 provinces match”). | `src/pages/NationalPage.tsx:49`; `src/pages/ProvinceListPage.tsx:34`; `src/components/LocationRecordList.tsx:75-85` | OBSERVED | Low | S (1) |
| UX-10 | **Put trust pages in the footer.** Methodology, data status, licence, accessibility, and API links should be discoverable from every page, not only from README or route guesses. | `src/components/Footer.tsx:24-36`; `src/router.tsx:84-150` | OBSERVED | Low | S (1) |
| UX-11 | **Add a print stylesheet for price tables.** Users print the matrix/province cards. Hide navigation and actions, preserve table borders, and avoid cutting rows. | `src/index.css`; `src/pages/PriceMatrixPage.tsx:223-297` | OBSERVED | Low | S (1) |
| UX-12 | **Show location provenance in the sheet.** The sheet says `source: MyPertamina` but not when the directory was refreshed or whether the record is current. Use the new DP-05/DP-06 timestamps. Slices: (1) summary adapter; (2) sheet line + test. | `src/components/LocationSheet.tsx:292-293`; `src/pages/LocationRecordsPage.tsx:105-117` | OBSERVED | Medium | M (2) |
| UX-13 | **Group the change timeline by date.** A long feed is easier to scan with sticky date headers and an event count per day; keep the product/province chips on each event. | `src/components/PriceChangeTimeline.tsx`; `src/pages/PriceChangePage.tsx:236-242` | OBSERVED | Low | S (1) |
| UX-14 | **Add a mobile card fallback for the matrix.** On screens below the 980px table breakpoint, render province cards with the selected product price and a “compare all” link, rather than requiring precision scrolling. Slices: (1) breakpoint/card component; (2) test + links. | `src/pages/PriceMatrixPage.tsx:224-297`; `src/components/PriceCard.tsx:34-57` | OBSERVED | Medium | M (2) |

---

## 6. Summary statistics

### 6.1 Counts by category

| Category | Suggestions | Share | High | Medium | Low |
|---|---:|---:|---:|---:|---:|
| 5 — Feature Expansion | 30 | 32.3% | 0 | 16 | 14 |
| 1 — Correctness and reliability | 19 | 20.4% | 2 | 10 | 7 |
| 2 — Data and pipeline integrity | 16 | 17.2% | 5 | 7 | 4 |
| 3 — Architecture and maintainability | 14 | 15.1% | 0 | 7 | 7 |
| 4 — UX, accessibility, performance | 14 | 15.1% | 0 | 7 | 7 |
| **Total** | **93** | **100%** | **7** | **47** | **39** |

*Percentages sum to 100.1% because of rounding.*

### 6.2 Counts by evidence label

| Label | Count | Share | Rule applied |
|---|---:|---:|---|
| OBSERVED | 62 | 66.7% | Read directly in the tracked tree or committed payload |
| EXTERNAL | 25 | 26.9% | Competitor/OSS evidence plus a local anchor |
| INFERRED | 4 | 4.3% | Follows from code/hosting contract, not executed |
| ASSUMED | 2 | 2.2% | Owner intent/source availability needs confirmation |
| **Total** | **93** | **100%** | |

*Percentages sum to 100.1% because of rounding.*

### 6.3 Counts by effort shape

| Effort | Count | Meaning |
|---|---:|---|
| S (1 slice) | 34 | One sitting, usually ≤1–2h |
| M (2 slices) | 39 | Two sittings, each ≤4h |
| L (3–6 slices) | 20 | A short sequence; every individual slice ≤4h |
| **Total** | **93** | No suggestion requires an unbroken multi-day build |

### 6.4 High findings (all OBSERVED)

| ID | Finding | Why it is High |
|---|---|---|
| CR-01 | Chart stats/table/aria use only the first selected series | Two products can be visible while the numbers describe one; a user can make a wrong comparison |
| CR-09 | Matrix renders missing product as “not sold” | Converts absence of data into a factual market claim |
| DP-01 | Price-coverage gate allows 50% nulls | A partially broken feed can publish as healthy |
| DP-03 | Health check ignores upstream age and fallback status | A successful fetch of old prices looks healthy |
| DP-04 | No price-delta/outlier guard | A bad upstream jump can publish without review |
| DP-05 | Location directory has no timestamp | 6,356 records can be arbitrarily old with no signal |
| DP-06 | Location refresh failure is only a CI warning | The deployed directory can silently stay stale |

### 6.5 Top 10 recommended order

1. **CR-09** — stop calling missing data “not sold” (1 slice).
2. **CR-01** — make the chart's numbers match the visible series (2 slices).
3. **DP-01** — raise and scope the coverage gate (2 slices).
4. **DP-03 / DP-04** — upstream age + delta guard (4 slices total).
5. **DP-05 / DP-06** — location timestamps + failure status (4 slices total).
6. **CR-02 / CR-03 / CR-04 / CR-05** — chart correctness bundle (4 slices total).
7. **FE-14** — provenance block on every price surface (2 slices).
8. **UX-01** — URL state across the six discovery screens (6 slices).
9. **FE-01** — watchlist + change inbox (3 slices).
10. **FE-02 / FE-05** — trip calculator + global location search (6 slices total).

### 6.6 Suggested delivery waves

| Wave | Theme | Contents | Exit criterion |
|---|---|---|---|
| 0 | Truth | CR-01, CR-02, CR-03, CR-04, CR-05, CR-09, CR-07, CR-08; DP-01, DP-03, DP-04 | No known misleading number or label ships |
| 1 | Trust | DP-05, DP-06, DP-10, DP-15; FE-14, FE-15, FE-16, FE-23; UX-12 | Every surface states source/effective/checked; location age is visible |
| 2 | Activation | FE-01, FE-02, FE-03, FE-05, FE-08; UX-01, UX-02 | A returning user can watch, calculate, find, and keep working offline |
| 3 | Contract and reach | FE-06, FE-07, FE-12, FE-24, FE-28; AR-08, AR-09 | Public contract, API docs, product pages, and locale routes are testable |

---

## 7. Recheck notes

### 7.1 Count and label math

- **Total:** 30 + 19 + 16 + 14 + 14 = **93**.
- **Feature Expansion share:** 30 / 93 = **32.258%**, rounded to **32.3%**; it is the largest category.
- **Labels:** 62 OBSERVED + 25 EXTERNAL + 4 INFERRED + 2 ASSUMED = **93**.
- **Severity:** 7 High + 47 Medium + 39 Low = **93**.
- **Effort:** 34 S + 39 M + 20 L = **93**.
- **High-label rule:** all seven High findings are OBSERVED. No Critical finding was raised.
- **External linkage:** 25 suggestions cite at least one competitor/OSS source or a direct external benchmark; 68 are repository-grounded.

### 7.2 Duplicate and dependency check

- No two rows prescribe the same remediation. The closest pairs are deliberately separated:
  - **DP-05** adds the missing location timestamps; **FE-22/UX-12** consume them.
  - **FE-07** ships the public API contract; **DP-09** generates the schema artifact it publishes.
  - **FE-01** is a watchlist/inbox; **FE-13** is a machine-readable RSS/JSON subscription, not a duplicate alert UI.
  - **FE-03** is a station shortlist; **FE-21** is the route handoff built on that shortlist.
  - **UX-01** unifies URL state; **FE-30** adds named saved views on top of it.
- Dependencies are explicit: FE-21 depends on FE-03; FE-22 depends on DP-05/DP-06; FE-16 depends on DP-14; FE-23 depends on DP-10/DP-15.

### 7.3 Anchor verification

- All 93 suggestion rows have at least one file:line or module anchor.
- Anchors were read directly in this checkout. Exact line numbers can drift after edits; the cited functions and components are stable identifiers.
- Large-file sizes were rechecked as total lines: `NationalPage.tsx` 771; `PriceHistoryChart.tsx` 343; `PriceMatrixPage.tsx` 316; `translations.ts` 885; `LocationRecordList.tsx` 277; `vite.config.ts` 268.
- Repository counts were rechecked: 157 TS/TSX files, 62 frontend test files, 13 pipeline test files, 338 keys per locale.
- Generated counts were rechecked: 40 provinces, 9 products, 424 history events, 696 history points, 3,750 SPBU, 2,408 LPG, 54 EV, 144 Bright.

### 7.4 Source and research checks

- **Searches:** 21 across five waves (5 + 4 + 4 + 4 + 4).
- **Sources:** 14; **7 local-market**, **4 open-source**, **2 user-voice**, **6 top sources with ≥3 pages opened**.
- **Source pages:** 32 opened; 31 usable (MyPertamina product-price returned an empty shell). **Failed/replaced fetch attempts:** 4 overall, including that empty page and three direct attempts replaced before the source set was frozen.
- **Failures recorded:** GasBuddy direct 403; `fuelsaver.app/sources` 404; `tankstellen` README 404; MyPertamina product-price shell empty in fetched HTML.
- **Not used as feature evidence:** documentation sites, tutorials, search snippets without an opened page, and unverified app-store claims.
- **Competitor matrix caveat:** `—` means “not found in the opened pages,” not “proven absent.” The matrix is evidence of breadth, not a certification of every competitor.

### 7.5 Constraint compliance

- No suggestion adds coordinates, geocoding, distance calculation, or a map embed. Trip calculator uses manual distance; route handoff uses text addresses.
- No suggestion requires an application backend. Watchlist, saved views, profiles, and reports use `localStorage`, static JSON, GitHub issues, or `mailto:`.
- No suggestion requires GitHub Pages response headers. The embeddable badge uses `<img>`/SVG, not an iframe; the API explorer is a static route.
- No suggestion overwrites the generated tree during a price sync; location data stays under `public/lokasi/`.
- No suggestion deletes user work. AR-12 only adds ignore rules after owner confirmation.

### 7.6 What was not done

- No build, test, lint, typecheck, or verifier was run; this was a reading audit.
- No browser session, screen reader, or assistive-technology test was performed. Accessibility findings are code- and markup-based.
- No live production fetch was used to assert current prices; the committed snapshot is dated 5 December 2026.
- No performance profile was captured. Performance suggestions are structural and budget-based, not measured claims.
- No competitor was tested end-to-end. Competitor rows are based on opened public pages and listings.

### 7.7 Residual uncertainties

- **`source_status: fresh` is documented as “fetch succeeded,” not “price is new”** (`README.md:258-265`). The High finding is therefore about the absence of an adjacent “price effective from” signal on province/national surfaces, not a claim that the field is implemented incorrectly.
- **Missing product semantics** may be upstream-specific. If the upstream omits a product because it is genuinely not sold, CR-09 still needs an explicit `unavailable` value; the UI should not infer it from absence.
- **Multi-brand feasibility** is assumed. Shell/BP/Vivo may not expose stable machine-readable feeds; FE-10 must not ship until source terms and parsers are confirmed.
- **Community report triage capacity** is assumed. FE-09 should stay a prefilled issue/mailto flow until a moderation owner exists.
- **Location refresh status** depends on the relay workflow. DP-06 is implementable with a status file even if the relay remains a single point of failure.
- **User-voice themes** are treated as directional, not statistically representative.

### 7.8 Recheck verdict

**Pass with caveats.** The audit is internally consistent on counts, labels, severity, anchors, and constraints. The seven High findings are repository-grounded. The main external uncertainty is competitor completeness and multi-brand feasibility; both are labelled rather than presented as fact.

