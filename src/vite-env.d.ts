/// <reference types="vite/client" />

/**
 * Every `import.meta.env` key used by the app is declared here (R-13), so
 * `tsc` fails on an undeclared key instead of silently yielding `any`.
 * Vite built-ins (MODE/DEV/PROD/BASE_URL/SSR) are restated explicitly and
 * must stay type-identical to `vite/client`. App keys are documented in
 * README "Configuration" and `.env.example`.
 */
interface ImportMetaEnv {
  readonly MODE: string;
  readonly DEV: boolean;
  readonly PROD: boolean;
  readonly BASE_URL: string;
  readonly SSR: boolean;
  /**
   * Base URL for the static JSON API. Optional — defaults to the production
   * GitHub Pages deployment when unset. Override to point the dashboard at
   * locally generated `v1/` data during development.
   */
  readonly VITE_API_BASE_URL?: string;
  /**
   * Optional beacon endpoint for the flagged web-vitals self-report (R-12).
   * Sending is off unless the report itself is enabled via DEV mode,
   * `?webvitals=1`, or localStorage `pertamindex:webvitals=1`.
   */
  readonly VITE_WEB_VITALS_BEACON_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
