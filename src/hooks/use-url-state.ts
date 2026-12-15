import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";

/**
 * Minimal URL-state substrate for list pages: typed values live in the query
 * string so reloads restore them and links stay shareable. Values equal to
 * their default are omitted from the URL. Writes merge into the current
 * search params, so coexisting params (e.g. `?record=`) are preserved.
 */
export interface UrlStateField<T> {
  defaultValue: T;
  parse: (raw: string) => T;
  serialize: (value: T) => string;
}

export type UrlStateSpec<T> = Record<string, UrlStateField<T>>;

interface UrlStateOptions {
  /** Push a history entry instead of replacing (default: replace). */
  push?: boolean;
}

export function stringField(defaultValue = ""): UrlStateField<string> {
  return { defaultValue, parse: (raw) => raw, serialize: (v) => v };
}

export function enumField<T extends string>(
  values: readonly T[],
  defaultValue: T
): UrlStateField<T> {
  return {
    defaultValue,
    parse: (raw) => (values.includes(raw as T) ? (raw as T) : defaultValue),
    serialize: (v) => v,
  };
}

export function intField(
  defaultValue: number,
  options: { min?: number; max?: number } = {}
): UrlStateField<number> {
  const min = options.min ?? Number.MIN_SAFE_INTEGER;
  const max = options.max ?? Number.MAX_SAFE_INTEGER;
  return {
    defaultValue,
    parse: (raw) => {
      const n = Number.parseInt(raw, 10);
      if (!Number.isFinite(n)) return defaultValue;
      return Math.min(max, Math.max(min, Math.floor(n)));
    },
    serialize: (v) => String(Math.floor(v)),
  };
}

type UrlStateValues<S extends Record<string, UrlStateField<unknown>>> = {
  [K in keyof S]: S[K] extends UrlStateField<infer V> ? V : never;
};

/** Pure read: build a typed state object from params and a spec. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- spec-generic plumbing; values stay typed at call sites
export function readUrlState<S extends Record<string, UrlStateField<any>>>(
  params: URLSearchParams,
  spec: S
): UrlStateValues<S> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(spec)) {
    const field = spec[key];
    const raw = params.get(key);
    out[key] = raw === null ? field.defaultValue : field.parse(raw);
  }
  return out as UrlStateValues<S>;
}

/** Pure write: apply updates to a copy, deleting values equal to defaults. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- spec-generic plumbing; values stay typed at call sites
export function writeUrlState<S extends Record<string, UrlStateField<any>>>(
  params: URLSearchParams,
  spec: S,
  updates: Partial<UrlStateValues<S>>
): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const key of Object.keys(updates)) {
    const field = spec[key];
    const value = (updates as Record<string, unknown>)[key];
    if (value === undefined || !field) continue;
    if (Object.is(value, field.defaultValue)) {
      next.delete(key);
    } else {
      next.set(key, field.serialize(value));
    }
  }
  return next;
}

/**
 * Hook form of the helpers above. `setState` merges a partial update into
 * the current URL (replace by default, push when `{ push: true }`).
 */
export function useUrlState<T extends Record<string, unknown>>(spec: {
  [K in keyof T]: UrlStateField<T[K]>;
}): [T, (updates: Partial<T>, options?: UrlStateOptions) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const state = useMemo(
    () => readUrlState(searchParams, spec) as T,
    // spec objects are module-level constants in every call site.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [searchParams]
  );
  const setState = useCallback(
    (updates: Partial<T>, options?: UrlStateOptions) => {
      setSearchParams((prev) => writeUrlState(prev, spec, updates as never), {
        replace: !options?.push,
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setSearchParams]
  );
  return [state, setState];
}
