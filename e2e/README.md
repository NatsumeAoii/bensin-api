# E2E tests (Playwright)

Browser-level gates for Pertamindex: route deep links, history
navigation, the location sheet, the command palette, locale
persistence, offline boot, keyboard journeys, the axe accessibility
gate, and visual regression.

## Run

```bash
npm run build          # production base /bensin-api/
npm run test:e2e       # chromium + mobile projects against /bensin-api/

npm run test:e2e:root  # rebuilds with --base=/ and runs the same suites
```

Both base paths are part of the gate (NEW-12): the production Pages
base and the root base must both pass. Extra Playwright args pass
through the root script, for example:

```bash
npm run test:e2e:root -- --grep "palette"
npx playwright test --config e2e/playwright.config.ts e2e/routes.spec.ts --project=chromium
```

The suite serves `dist/` through `e2e/serve-dist.mjs`, which mimics
GitHub Pages (real route shells per path, SPA fallback for unknown
routes). It does not use `vite preview`, whose base handling differs
from the production build.

## Visual regression policy (TST-04)

`visual.spec.ts` (tag `@visual`) captures the mobile price matrix,
the history chart, the location sheet, and print layout. Captures
freeze the clock, disable animations, and wait for network idle and
fonts, with a 1% differing-pixel threshold.

Baselines are OS-specific rasterisations. They are generated and
committed with the suite, and CI runs the visual suite as a separate
non-blocking step that uploads diffs for review; the functional and
axe suites are the blocking gates. Regenerate baselines only for an
intentional visual change, and review the PNG diff like code:

```bash
npx playwright test --config e2e/playwright.config.ts e2e/visual.spec.ts --update-snapshots
```

## Flake policy (TST-15)

Retries are disabled everywhere (`retries: 0`). A flaky test is
quarantined explicitly in `quarantine.json` with Pattern, Owner,
Reason, and Expiry fields. An expired entry fails both
`scripts/check-flake-policy.mjs` (run in CI) and Playwright config
load, so quarantine always demands a fix or a re-justified expiry.
There are currently no quarantined tests.
