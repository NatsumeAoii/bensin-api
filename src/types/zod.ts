import { z } from "zod";

/**
 * The production build ships a Content Security Policy without
 * `'unsafe-eval'`. Zod's JIT compiler probes the Function constructor at load
 * time, which Chrome reports as a CSP violation even though Zod catches it and
 * falls back. Disable JIT up front so the console and Issues panel stay clean.
 */
z.config({ jitless: true });

export { z };
