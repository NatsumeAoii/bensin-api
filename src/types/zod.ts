import { z } from "zod";

/**
 * Single Zod entry point for the whole app (TY-08): both schema modules
 * (`./schemas`, `./location-schemas`) import `z` from here so this
 * configuration runs exactly once, before any schema is constructed.
 *
 * The production build ships a Content Security Policy without
 * `'unsafe-eval'`. Zod's JIT compiler probes the Function constructor at load
 * time, which Chrome reports as a CSP violation even though Zod catches it and
 * falls back. Disable JIT up front so the console and Issues panel stay clean.
 */
z.config({ jitless: true });

export { z };
