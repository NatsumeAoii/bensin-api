/**
 * Shared hooks (NEW-02): URL state, debouncing, and visibility refresh.
 * Import from the specific module or this barrel — one implementation each.
 */
export {
  useUrlState,
  readUrlState,
  writeUrlState,
  stringField,
  enumField,
  intField,
  type UrlStateField,
  type UrlStateSpec,
} from "./use-url-state";
export { useDebouncedValue } from "./use-debounce";
export { useDocumentTitle, useCanonicalUrl } from "./use-document-title";
export { useDataChangeAnnouncer } from "./use-data-change-announcer";
export {
  useVisibilityRefresh,
  type VisibilityRefreshState,
} from "./use-visibility-refresh";
