import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Flake policy gate (TST-15): blanket retries are forbidden (Playwright
 * config sets retries: 0). The only allowed escape hatch is a quarantined
 * test in e2e/quarantine.json with an owner, a reason, and an expiry
 * date. An expired entry fails CI until it is fixed or re-justified
 * with a new expiry, so quarantine can never become permanent silence.
 *
 * Entry shape: { "pattern": "<test title/file glob>",
 *                "owner": "<name>", "reason": "<why>",
 *                "expires": "YYYY-MM-DD" }
 */

const path = join(import.meta.dirname, "..", "e2e", "quarantine.json");
const entries = JSON.parse(readFileSync(path, "utf8"));

if (!Array.isArray(entries)) {
  console.error("e2e/quarantine.json must be a JSON array.");
  process.exit(1);
}

const today = new Date();
today.setHours(0, 0, 0, 0);
let failures = 0;

for (const [index, entry] of entries.entries()) {
  const label = entry?.pattern ?? `entry ${index}`;
  for (const field of ["pattern", "owner", "reason", "expires"]) {
    if (typeof entry?.[field] !== "string" || entry[field].trim() === "") {
      console.error(`Quarantine ${label}: missing or empty "${field}".`);
      failures += 1;
    }
  }
  const expires = new Date(entry?.expires ?? "");
  if (Number.isNaN(expires.getTime())) {
    console.error(`Quarantine ${label}: expires is not a valid date.`);
    failures += 1;
    continue;
  }
  if (expires < today) {
    console.error(
      `Quarantine ${label} expired on ${entry.expires} (owner: ${entry.owner}). Fix the flake or set a new expiry with a reason.`
    );
    failures += 1;
  }
}

if (failures > 0) process.exit(1);
console.log(
  `Flake policy OK: ${entries.length} quarantined test(s), none expired, no blanket retries.`
);
