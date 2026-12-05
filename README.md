# Pertamindex

Pertamindex is a public Indonesian fuel-price and location data project with
two maintained parts:

- A static JSON API under `v1/`, generated from a MyPertamina price payload.
- A React dashboard that reads those static JSON files from GitHub Pages.
- A text-first location directory for SPBU, LPG, EV charging, and Bright
  Store/Cafe outlets under `public/lokasi/`.

The repository has no application backend server. The Python code is a data
generation pipeline, and the frontend is a Vite single-page app.

Pertamindex is an independent open-source project. It is not affiliated with,
endorsed by, or sponsored by PT Pertamina (Persero) or its subsidiaries. Product
names such as Pertalite, Pertamax, and Bright belong to their respective owners.

The repository and deployment path keep the `bensin-api` slug so existing API
URLs remain stable; the public brand is Pertamindex.

## Quick Start

```bash
npm ci
npm run dev
```

Open the Vite dev server URL shown in your terminal. The default Vite port is
`http://localhost:5173`.

The frontend API client fetches generated `v1/` JSON and the location directory
JSON from the same deployment by default. It can be overridden with the
`VITE_API_BASE_URL` environment variable (see `.env.example`) to point the
dashboard at another static API host.

## Requirements

- Node.js `^20.19.0 || >=22.12.0`, as declared in `package.json` and required
  by Vite 8.
- npm, because this repository includes `package-lock.json`.
- Python `3.12` for pipeline work; `requirements.lock` pins the CI/test
  environment.
- Python packages from `requirements.lock`: `httpx`, `pydantic`, `pytest`, and
  `hypothesis`.

## Install

Frontend dependencies:

```bash
npm ci
```

Pipeline dependencies:

```bash
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.lock
```

For Linux or macOS shells, activate the virtual environment with:

```bash
source .venv/bin/activate
```

## Usage

Run the dashboard locally:

```bash
npm run dev
```

Build the dashboard:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

Generate static API files from the committed `price.json` snapshot:

```bash
python pipeline/fetch_normalize.py
```

Fetch the upstream MyPertamina payload before generating:

```bash
python pipeline/fetch_normalize.py --fetch
```

Fetch and normalize the SPBU, LPG, EV, and Bright location feeds:

```bash
python -m pipeline.locations --fetch
```

The location command validates the upstream headline counts, writes a complete
staged tree, and swaps it into `public/lokasi/` only after validation passes.

MyPertamina serves its price and location feeds through a CloudFront
distribution that returns `403 Forbidden` outside Indonesia (verified:
Indonesian IPs get `200`, Singapore and every other tested country get `403`).
Run these commands from an Indonesian network. GitHub-hosted runners cannot
fetch the feeds directly.

For the scheduled workflow, `scripts/location-relay.py` runs on an Indonesian
machine and is exposed through a Cloudflare Tunnel. The workflow reads
`LOCATION_RELAY_URL` (repository variable) and `LOCATION_RELAY_TOKEN`
(repository secret), then uses them for both the price step
(`PERTAMINA_API_BASE` / `PERTAMINA_API_TOKEN`) and the location step
(`LOCATION_API_BASE` / `LOCATION_API_TOKEN`). Unset values fall back to the
direct API. If the relay is down, prices fall back to the last committed
snapshot, locations are skipped, and the job summary shows a warning.

```powershell
$env:LOCATION_RELAY_TOKEN = "<token>"
python scripts/location-relay.py
cloudflared tunnel --config "$env:USERPROFILE\.cloudflared\config.yml" run bensin-location
```

The relay binds to `127.0.0.1:8787`, only proxies the known price and location
paths, and requires the token header.

The generator writes `v1/index.json`, `v1/nasional.json`,
`v1/provinsi/*.json`, and `v1/history/` through a temporary staging tree. The
published tree is replaced only after schema, cross-file, history, and sanity
validation pass. With `--fetch`, it also writes a timestamped file under
`raw/` and overwrites `price.json` only after upstream validation succeeds.

The price refresh follows MyPertamina's `PRICING_SOURCE` flag: `NOPROFIT`
reads `/price`, while `PROFIT` reads `/v2/price`. If the flag probe fails, the
pipeline falls back to `/price` so a metadata outage does not stop the refresh.

## Public API

Production base URL:

```text
https://portfolio.whub.my.id/bensin-api
```

| Endpoint                           | Purpose                                                                |
| ---------------------------------- | ---------------------------------------------------------------------- |
| `/v1/index.json`                   | Lightweight index of provinces, paths, product counts, and file sizes. |
| `/v1/nasional.json`                | Full national payload containing all provinces.                        |
| `/v1/provinsi/{slug}.json`         | Fuel prices for one province slug.                                     |
| `/v1/history/index.json`           | Index of provinces that have recorded price history.                   |
| `/v1/history/feed.json`            | Aggregate change feed used by `/perubahan` in a single request.        |
| `/v1/history/provinsi/{slug}.json` | Change-based price history for one province slug.                      |

Example:

```js
const baseUrl = "https://portfolio.whub.my.id/bensin-api";
const response = await fetch(`${baseUrl}/v1/provinsi/dki-jakarta.json`);

if (!response.ok) {
  throw new Error(`HTTP ${response.status}`);
}

const province = await response.json();
console.log(province.province, province.products);
```

## Location Directory

The dashboard also publishes a text-first directory for four location families.
The files live under `public/lokasi/` and are copied unchanged to `dist/lokasi/`
during the Vite build:

| Family              | Partition       | Records |
| ------------------- | --------------- | ------- |
| SPBU                | province → city | 3,750   |
| LPG                 | province        | 2,408   |
| EV Charging         | province        | 54      |
| Bright Store & Cafe | city            | 144     |

### Upstream sources

Each family comes from its own MyPertamina JSON feed. The location pages are
Nuxt shells whose tables are populated on mount, so their server-rendered HTML
can show an empty table before the client request completes; that is not an
empty upstream feed.

| Family       | MyPertamina page                      | JSON feed                                |
| ------------ | ------------------------------------- | ---------------------------------------- |
| SPBU         | `/spbu-location/spbu-pertamina`       | `/spbu`                                  |
| EV / GES     | `/spbu-location/green-energy-station` | `/spbu/ges`, `/spbu/statistics`          |
| LPG          | `/spbu-location/lpg`                  | `/lpg-locations`, `/lpg-locations/stats` |
| Bright Store | `/spbu-location/bright-store`         | `/bright-store`                          |
| Bright Cafe  | `/spbu-location/bright-cafe`          | `/bright-cafe`                           |

`/channel` supplies the headline totals used to validate the SPBU, GES, Bright
Store, and Bright Cafe row counts. `/spbu/pertamax-green` is a filtered view of
SPBU availability, not a separate outlet family, so it is not published as its
own directory.

The directory root contains `catalog.json`, `ringkasan.json`, and one index per
family (`spbu-index.json`, `lpg-index.json`, `ev-index.json`,
`bright-index.json`). Record payloads are partitioned under `spbu/{province}/{city}.json`,
`lpg/{province}.json`, `ev/{province}.json`, and `bright/{city}.json`.

SPBU payloads expose the upstream station `id` and `address` only; the feed does
not provide a station name. The UI therefore shows “SPBU {id}” as the display
title, and a small number of records with a `null` upstream address show no
street line. This is an upstream data limitation, not a missing join.

Dashboard routes:

- `/lokasi` — overview of all four families.
- `/lokasi/{family}` — family index (`spbu`, `lpg`, `ev`, `bright`).
- `/lokasi/spbu/{province}` — SPBU cities in a province.
- `/lokasi/spbu/{province}/{city}` — SPBU records in a city.
- `/lokasi/{family}/{slug}` — LPG, EV, or Bright records for one province or
  city.

Location data has no coordinates. Address links open a Google Maps text search,
and `Buka rute` builds a destination-only route URL. There are no map embeds,
geocoding calls, or location network requests at page load. A record detail
sheet can be shared with `?record=` carrying a compact JSON key such as
`["spbu","14231450"]`.

The JSON deliberately lives under `public/lokasi/` rather than `v1/lokasi/`:
the price sync replaces the whole `v1/` tree, while the location refresh swaps
`public/lokasi/` separately and Vite copies it into the Pages artifact.
`scripts/validate-pages-artifact.mjs` checks the location catalog, summary,
family indexes, every family payload, and cross-file totals before deployment.

## Data Shape

Observed current generated data:

- `v1/index.json` reports `provinsi_count: 40`.
- `v1/provinsi/` contains 40 province JSON files.
- Each current province file contains 9 products.
- `v1/nasional.json` contains the same 40 provinces in one file.
- Product names in the committed snapshots are canonical (matching
  `PRODUCT_CANONICAL_MAP`), e.g. `BIOSOLAR` and `BIOSOLAR NON SUBSIDI`.

Product availability values are defined by both the Python schema and the
TypeScript API types:

| Value         | Meaning                                                            |
| ------------- | ------------------------------------------------------------------ |
| `available`   | `price_rupiah` contains an integer price.                          |
| `unavailable` | The upstream value is empty, null, zero, or otherwise unavailable. |
| `unknown`     | The parser cannot determine availability from the upstream value.  |

Generated index and national responses may include optional freshness metadata:
`source_status` (`fresh` or `fallback`), `source_snapshot_at`,
`source_fetched_at`, `generated_at`, and `source_hash`. Older snapshots without
these fields remain valid. The dashboard displays fallback status explicitly
and retains the legacy `synced_at` stale-time check. `fresh` means the price
fetch succeeded; `fallback` means it failed and the last committed `price.json`
was used. `pertamina_updated_at` is the date published by MyPertamina and can
remain unchanged across fresh fetches.

## Configuration

No `.env` file is required. The frontend reads one optional environment
variable, `VITE_API_BASE_URL` (see `.env.example`); when unset it uses the
same deployment base path as the dashboard.

Observed configuration values:

| Location                                                  | Value                                                                                                        |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `src/api/client.ts`                                       | Fetch base URL, overridable via `VITE_API_BASE_URL`; defaults to the dashboard's same-origin Vite base path. |
| `src/api/client.ts`                                       | Fetch timeout is 10 seconds; responses are validated against Zod schemas.                                    |
| `pipeline/config.py`                                      | Price endpoint follows `PRICING_SOURCE`: `/price` for `NOPROFIT`, `/v2/price` for `PROFIT`; probe uses `/v2/price/check-source`. |
| `pipeline/fetch_normalize.py`                             | Upstream fetch timeout is 15 seconds with 3 attempts; source probe failure falls back to `/price`.          |
| `scripts/check-bundle-size.js`                            | JS chunk limit is 200 KB gzipped; CSS limit is 75 KB gzipped.                                                |
| `vite.config.ts`, `vitest.config.ts`, `tsconfig.app.json` | `@/` resolves to `src/`.                                                                                     |

## Scripts

| Command                  | What it does                                                  |
| ------------------------ | ------------------------------------------------------------- |
| `npm run dev`            | Starts the Vite dev server.                                   |
| `npm run build`          | Runs TypeScript typecheck, Vite build, and bundle-size check. |
| `npm run preview`        | Serves the production build locally.                          |
| `npm run typecheck`      | Type-checks the app and Node config projects separately.      |
| `npm run lint`           | Runs ESLint.                                                  |
| `npm run test`           | Runs Vitest once.                                             |
| `npm run test:watch`     | Runs Vitest in watch mode.                                    |
| `npm run test:coverage`  | Runs Vitest with V8 coverage and thresholds.                  |
| `npm run test:all`       | Runs Vitest and then `python -m pytest pipeline/tests/`.      |
| `npm run format`         | Formats `src/` with Prettier.                                 |
| `npm run format:check`   | Checks `src/` formatting without writing.                     |
| `npm run clean`          | Removes `dist/`.                                              |
| `npm run ci`             | Runs lint, typecheck, format check, Vitest, and build.        |
| `npm run audit`          | Runs the high-severity npm dependency audit.                  |
| `npm run pipeline`       | Runs the Python generator against local `price.json`.         |
| `npm run pipeline:fetch` | Fetches upstream data, then runs the generator.               |
| `npm run pipeline:test`  | Runs pipeline pytest tests.                                   |

## Comparison Workspace

The `/nasional` page supports selecting up to 12 provinces for one fuel product.
The comparison URL preserves product, province selection, sort, availability,
and region grouping state. It displays minimum, maximum, average, spread,
differences from average, and percentage differences. The visible result can be
exported as CSV. Unavailable and missing products remain explicit and are
excluded from numeric statistics.

## Testing

Frontend tests use Vitest with jsdom and `@testing-library/jest-dom` setup from
`src/__tests__/setup.ts`.

```bash
npm run test
```

Pipeline tests use pytest and Hypothesis.

```bash
python -m pytest pipeline/tests/
```

Combined test command:

```bash
npm run test:all
```

Test counts change as coverage evolves. Use the commands above rather than
relying on hardcoded counts. CI also runs `npm audit --audit-level=high` and
`pip-audit -r requirements.lock`.

## CI And Deployment

Three GitHub Actions workflows are present:

`.github/workflows/sync.yml` regenerates all public data. It runs every 6 hours
(cron `0 */6 * * *`) and on manual dispatch. The job:

1. Checks out the repository.
2. Sets up Python `3.12` with pip caching.
3. Installs the pinned `requirements.lock` dependencies.
4. Runs `python pipeline/fetch_normalize.py --fetch` (validates the upstream
   payload before overwriting `price.json`).
5. Runs `python -m pipeline.locations --fetch` to fetch and normalize SPBU,
   LPG, EV, and Bright Store/Cafe feeds into `public/lokasi/`.
6. Validates both generated trees and runs `python -m pytest pipeline/tests/`.
7. Runs the shared data sanity check via `python -m pipeline.sanity_check`:
   - `v1/index.json` must contain at least 38 provinces.
   - No previously published province may disappear without an explicit
     `--allow-province-drop` run.
   - At least 50% of product entries must have non-null `price_rupiah`.
   - `v1/nasional.json` must be between 10 KB and 10 MB.
8. Compares the new index with the previous snapshot via
   `python -m pipeline.health_check` and runs
   `python -m pipeline.generated_tree_check` (including the history feed).
9. Verifies that only `price.json`, `v1/`, and `public/lokasi/` changed using
   NUL-delimited `git status -z` parsing, then commits and pushes those
   generated paths directly to `main`.

`.github/workflows/ci.yml` enforces code quality on push and pull request: a
frontend job (`npm ci`, lint, real project typecheck, format check,
`test:coverage`, build, coverage upload), a pipeline job (pytest, location
check, sanity check, generated-tree check), and a dependency audit job.

`.github/workflows/deploy-pages.yml` builds the dashboard and deploys it to
GitHub Pages on push to `main`, after a successful sync run, or on manual
dispatch. Lint, typecheck, tests, and coverage stay in CI; the deploy job runs
the production build, copies `index.html` to `404.html`, and validates the
required metadata assets, history feed, CSP meta tag, and every location
payload. GitHub Pages retains prior deployments, so rollback is a `git revert`
on `main` (or re-running the last successful deploy workflow); there is no
database or server-side state to migrate.

Because GitHub Pages cannot rewrite deep links to `index.html`, the build also
writes a static shell for every known province, SPBU, LPG, EV, and Bright route
and regenerates `dist/sitemap.xml` from the committed data. Direct visits and
crawlers therefore receive a 200 for known routes instead of the 404 document;
unknown routes still fall back to `404.html` and render the in-app not-found
page.

## Project Structure

```text
bensin-api/
  .github/workflows/sync.yml       Data sync workflow (every 6 hours)
  .github/workflows/ci.yml         Frontend + pipeline CI on push/PR
  .github/workflows/deploy-pages.yml  GitHub Pages deploy
  pipeline/                        Python data generator and schemas
  pipeline/fetch_normalize.py      Price fetch, normalize, history, and atomic publish
  pipeline/locations.py            Location feed fetch, normalize, and atomic publish
  pipeline/tests/                  pytest and Hypothesis tests
  public/                          Static browser assets
  public/fonts/OFL.txt             Plus Jakarta Sans license text
  public/icons/                    PWA install icons (192, 512, maskable)
  public/og-image.png              Social preview card
  public/lokasi/                   Location directory JSON (SPBU, LPG, EV, Bright)
  raw/                             Ignored upstream payload output directory
  scripts/check-bundle-size.js     Post-build JS gzip size check
  scripts/validate-pages-artifact.mjs  Pages artifact integrity check
  scripts/repair-index-file-sizes.mjs  Generated metadata repair helper
  src/                             React dashboard source
  src/__tests__/                   Vitest unit and property tests
  src/api/client.ts                Fixed-base-url JSON client
  src/assets/fonts/                Self-hosted Plus Jakarta Sans (SIL OFL)
  src/components/                  Reusable UI components
  src/components/Location*.tsx     Location list, sheet, badges, and empty state
  src/pages/                       Route pages
  src/pages/Location*.tsx          Location overview, family, province, and records
  src/stores/                      Zustand stores
  src/stores/location-store.ts     Location fetch, cache, and retry state
  src/types/                       TypeScript API response types
  src/types/location*.ts           Location types and Zod boundary schemas
  src/utils/                       Format, search, sort, slug, and hook utilities
  src/utils/location.ts            Location normalization, filters, and Maps links
  v1/                              Committed generated static JSON API snapshots
  index.html                       Vite HTML entry
  package.json                     Node dependencies and scripts
  price.json                       Local upstream snapshot used by the pipeline
  requirements.txt                 Python dependency specification
  requirements.lock                 Pinned CI/test Python dependencies
  vite.config.ts                   Vite config
  vitest.config.ts                 Vitest config
```

Generated or installed directories present in this workspace include
`node_modules/`, `dist/`, `coverage/`, `.pytest_cache/`, `.hypothesis/`,
and Python `__pycache__/` directories. They are not maintained source files.

## Contributing

See `CONTRIBUTING.md`.

Before opening a pull request, run the checks that match your change:

```bash
  npm run ci
  python -m pytest pipeline/tests/
```

If you only changed frontend code, run `npm run ci`. If you changed pipeline
code or generated data, also run the pipeline tests and
`python -m pipeline.generated_tree_check`.

## Security

See `SECURITY.md`.

Do not open a public issue for suspected vulnerabilities. Use the repository's
GitHub Security Advisories page or contact the maintainer via the visible
GitHub profile `@NatsumeAoii`.

The production build injects a Content-Security-Policy meta tag with
`script-src 'self'` and a SHA-256 hash for the inline theme bootstrap. Plus
Jakarta Sans is self-hosted, and Zod's eval-based JIT compilation is disabled,
so the policy does not need `'unsafe-eval'`. `object-src` is `'none'`, and
`connect-src` automatically includes the origin of an absolute
`VITE_API_BASE_URL` at build time. GitHub Pages cannot send response headers,
so `frame-ancestors` is not enforceable from the meta tag; clickjacking
protection would need a hosting-layer control.

## License

MIT. See `LICENSE`.

Plus Jakarta Sans is distributed under the SIL Open Font License 1.1; the
license text ships at `public/fonts/OFL.txt`.

## Q&A

<details><summary><strong>Do I need to run a backend server for the dashboard?</strong></summary>

No. The React app is a static Vite app. It fetches generated JSON from the same
deployment by default, or from `VITE_API_BASE_URL` when that override is set.

</details>

<details><summary><strong>How do I make the frontend use local `v1/` JSON files?</strong></summary>

For `npm run dev`, leaving `VITE_API_BASE_URL` unset fetches `/v1/` from the
Vite dev origin. To serve `v1/` from another local static server, set
`VITE_API_BASE_URL` in a `.env.local` file (see `.env.example`) to that host,
e.g. `http://localhost:3000`.

</details>

<details><summary><strong>Are there environment variables I must set?</strong></summary>

None are required. The frontend reads one optional variable,
`VITE_API_BASE_URL` (see `.env.example`). The sync workflow uses GitHub's
built-in `GITHUB_TOKEN`.

</details>

<details><summary><strong>Which files are generated and safe to regenerate?</strong></summary>

The pipeline writes `v1/index.json`, `v1/nasional.json`, `v1/provinsi/*.json`,
`v1/history/`, and `public/lokasi/`. With `--fetch`, it also writes
`raw/raw-*.json` and overwrites `price.json`. `dist/` and `coverage/` are
generated by build/test.

</details>

<details><summary><strong>Are the committed `v1/` product names canonical?</strong></summary>

Yes. The committed snapshots use the canonical names from
`PRODUCT_CANONICAL_MAP` (e.g. `BIOSOLAR`, `BIOSOLAR NON SUBSIDI`). Regeneration
may also update `generated_at`, freshness metadata, source hashes, and history.

</details>

<details><summary><strong>What should I run before changing pipeline code?</strong></summary>

Install Python dependencies with `python -m pip install -r requirements.lock`, then run
`python -m pytest pipeline/tests/`. If you intentionally regenerate data, review
the `v1/` diff because timestamps and product names can change.

</details>

<details><summary><strong>What should I run before changing frontend code?</strong></summary>

Run `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build`.
The shorthand command `npm run ci` runs those frontend checks in sequence.

</details>

<details><summary><strong>Why can `npm run build` fail after tests pass?</strong></summary>

The build runs `scripts/check-bundle-size.js` after Vite finishes. Any generated
JS chunk over 200 KB gzipped causes a build failure.

</details>

<details><summary><strong>What does the scheduled sync workflow validate?</strong></summary>

It validates generated data with pytest, the generated-tree validator, and the
sanity check. The workflow rejects unexpected source/config changes and stages
only `price.json`, `v1/`, and `public/lokasi/`.

</details>

<details><summary><strong>Is `v1/` source or build output?</strong></summary>

It is generated output, but it is also committed and served as the public static
API. Treat it as generated data that must be reviewed when regenerated.

</details>
