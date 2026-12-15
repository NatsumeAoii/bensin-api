# ADR 0001: Locale routing — `?lang=` instead of `/en/…`

- Status: Accepted
- Date: 2026-12-14
- Owner: Agent A8 (Language, Content & SEO)

## Context

The dashboard ships two locales (`id` canonical, `en` secondary) but the
locale lived only in client state (`zustand` + `localStorage`). That meant
English could not be linked, shared, or detected from a URL, and audit
rows S36/S49 and backlog row I18N-07 asked for a decision: either a real
`/en/…` route tree with `hreflang`, or a documented `?lang=` parameter.

Constraints that shape the choice:

- GitHub Pages hosting: no server rewrites; every indexable route needs a
  generated shell in `dist/` and a sitemap entry (see
  `routeShellsPlugin` in `vite.config.ts`).
- The English catalogue is lazy-loaded (I18N-01); the initial HTML shell is
  Indonesian by design.
- Canonical URLs must stay stable: query strings are stripped when the
  canonical is built (`buildCanonicalUrl`).

## Decision

Use `?lang=en` as the only shareable English URL form.

- Precedence on load: `?lang=` (valid values only) → stored explicit
  choice → `navigator.languages` detection (explicit `id-*` wins over
  `en*`) → `id`. Implemented in `src/stores/locale-store.ts`
  (`getUrlLocale`, `initLocale`).
- Switching locale rewrites the query parameter with
  `history.replaceState` (no extra history entry) via `syncUrlLocale`.
- `document.documentElement.lang` and `dir` are synced in
  `src/i18n/context.tsx` (`dir` is `ltr` for both locales today).
- Canonical tags, the sitemap, and the generated route shells stay
  Indonesian and parameter-free. English is therefore **not separately
  indexable** and no `hreflang` alternates are emitted: there is exactly
  one canonical URL per route, and `?lang=en` is a presentation variant
  of it.

## Consequences

Positive:

- One canonical surface; no duplicated route shells, sitemap entries, or
  `og:url` variants to keep in sync.
- English links are shareable and survive reloads; the stored preference
  still applies when no parameter is present.
- The lazy English chunk only loads for visitors who actually use English.

Negative / accepted trade-offs:

- Search engines index the Indonesian shell only; English content is not
  crawled as a separate document (documented on `/aksesibilitas` as a
  known gap).
- Screen readers in English hear the Indonesian static shell briefly
  before hydration.
- Query parameters from other features could theoretically collide with
  `lang`; only `en`/`id` values are honoured and other parameters are
  preserved untouched.

## Revisit if

- Search demand for English Pertamindex pages becomes measurable, or a
  future prerendering step can emit real `/en/…` shells cheaply. Moving
  to `/en/…` later is compatible: `?lang=` handling can remain as a
  redirect-to-preference convenience.
