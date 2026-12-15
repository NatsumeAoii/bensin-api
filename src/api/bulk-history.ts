/**
 * Bulk per-province history fetch with bounded concurrency (API-06).
 * Accepts the legacy `(slugs, concurrency)` form plus an options object;
 * every settlement carries its slug and error code, and `onProgress` fires
 * after each settlement so partial failure is explainable in the UI.
 */
import { ApiError, toApiError } from "./errors";
import type { ApiRequestOptions } from "./transport";
import type { HistoryResponse } from "../types/fuels/api";
import { isValidSlug } from "../utils/slug";

export interface HistoryProgress {
  /** Settled so far (successes + failures). */
  completed: number;
  total: number;
  failed: number;
  slug: string;
  ok: boolean;
}

export type HistorySettlement =
  | { slug: string; status: "fulfilled"; value: HistoryResponse }
  | { slug: string; status: "rejected"; reason: ApiError };

export interface GetAllHistoryOptions extends ApiRequestOptions {
  concurrency?: number;
  onProgress?: (progress: HistoryProgress) => void;
}

export type FetchHistory = (
  slug: string,
  options?: ApiRequestOptions
) => Promise<HistoryResponse>;

export async function getAllHistory(
  slugs: string[],
  fetchHistory: FetchHistory,
  optionsOrConcurrency?: GetAllHistoryOptions | number,
  maybeOptions?: GetAllHistoryOptions
): Promise<HistorySettlement[]> {
  const options: GetAllHistoryOptions = {
    ...(typeof optionsOrConcurrency === "number"
      ? { concurrency: optionsOrConcurrency }
      : optionsOrConcurrency),
    ...maybeOptions,
  };
  const concurrency = Math.min(
    10,
    Math.max(1, Math.trunc(options.concurrency ?? 5))
  );
  const validSlugs = [...new Set(slugs)].filter(isValidSlug);
  const results: HistorySettlement[] = new Array(validSlugs.length);
  let completed = 0;
  let failed = 0;
  let nextIndex = 0;

  const worker = async (): Promise<void> => {
    while (nextIndex < validSlugs.length) {
      const index = nextIndex;
      nextIndex += 1;
      const slug = validSlugs[index];
      try {
        const value = await fetchHistory(slug, options);
        results[index] = { slug, status: "fulfilled", value };
      } catch (error) {
        failed += 1;
        results[index] = {
          slug,
          status: "rejected",
          reason: toApiError(error),
        };
      }
      completed += 1;
      options.onProgress?.({
        completed,
        total: validSlugs.length,
        failed,
        slug,
        ok: results[index].status === "fulfilled",
      });
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, validSlugs.length) }, () =>
      worker()
    )
  );
  return results;
}
