/**
 * Sync-staleness threshold (CMPX-14). The pipeline runs every 6 hours; the
 * banner warns only after two full cycles plus a one-hour buffer, so a
 * single missed run does not trigger a false alarm.
 */
export const SYNC_INTERVAL_HOURS = 6;
export const STALE_BUFFER_HOURS = 1;
/** Total age at which the banner appears: 6h x 2 cycles + 1h buffer = 13h. */
export const STALE_THRESHOLD_HOURS =
  SYNC_INTERVAL_HOURS * 2 + STALE_BUFFER_HOURS;
export const STALE_THRESHOLD_MS = STALE_THRESHOLD_HOURS * 60 * 60 * 1000;

/** True when `syncedAt` is older than the stale threshold relative to `now`. */
export function isSyncStale(syncedAt: string, now: Date = new Date()): boolean {
  const diffMs = now.getTime() - new Date(syncedAt).getTime();
  return !Number.isNaN(diffMs) && diffMs >= STALE_THRESHOLD_MS;
}
