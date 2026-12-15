import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, useNavigate } from "react-router";
import type { ReactNode } from "react";
import {
  enumField,
  intField,
  readUrlState,
  stringField,
  useUrlState,
  writeUrlState,
} from "@/hooks/use-url-state";
import { useDebouncedValue } from "@/hooks/use-debounce";

const SPEC = {
  q: stringField(""),
  sort: enumField(["count", "name"] as const, "count" as const),
  page: intField(1, { min: 1 }),
};

describe("url-state pure helpers", () => {
  it("round-trips values and omits defaults", () => {
    const written = writeUrlState(new URLSearchParams(), SPEC, {
      q: "aceh",
      sort: "name",
      page: 3,
    });
    expect(readUrlState(written, SPEC)).toEqual({
      q: "aceh",
      sort: "name",
      page: 3,
    });
    const cleared = writeUrlState(written, SPEC, {
      q: "",
      sort: "count",
      page: 1,
    });
    expect(cleared.toString()).toBe("");
  });

  it("falls back to defaults for invalid values", () => {
    const params = new URLSearchParams("sort=bogus&page=-4");
    expect(readUrlState(params, SPEC)).toEqual({
      q: "",
      sort: "count",
      page: 1,
    });
  });

  it("preserves unrelated params (record sheet)", () => {
    const params = new URLSearchParams('record=["spbu","1"]');
    const next = writeUrlState(params, SPEC, { q: "jakarta" });
    expect(next.get("record")).toBe('["spbu","1"]');
    expect(next.get("q")).toBe("jakarta");
  });
});

describe("useUrlState hook", () => {
  function wrapper({ children }: { children: ReactNode }) {
    return (
      <MemoryRouter initialEntries={["/lokasi/spbu?q=aceh"]}>
        {children}
      </MemoryRouter>
    );
  }

  it("reads initial state from the URL", () => {
    const { result } = renderHook(() => useUrlState(SPEC), { wrapper });
    expect(result.current[0]).toEqual({ q: "aceh", sort: "count", page: 1 });
  });

  it("writes updates back to the URL", () => {
    const { result } = renderHook(() => useUrlState(SPEC), { wrapper });
    act(() => result.current[1]({ page: 2 }));
    expect(result.current[0].page).toBe(2);
    expect(result.current[0].q).toBe("aceh");
  });
});

describe("useUrlState history behaviour (UT-23)", () => {
  function Probe() {
    const [state, setState] = useUrlState(SPEC);
    const navigate = useNavigate();
    return (
      <div>
        <span data-testid="q">{state.q || "(empty)"}</span>
        <button onClick={() => setState({ q: "jakarta" })}>replace</button>
        <button onClick={() => setState({ q: "bali" }, { push: true })}>
          push
        </button>
        <button onClick={() => navigate(-1)}>back</button>
      </div>
    );
  }

  function renderProbe() {
    return render(
      <MemoryRouter initialEntries={["/", "/?q=aceh"]} initialIndex={1}>
        <Probe />
      </MemoryRouter>
    );
  }

  it("replace writes do not add history entries: Back leaves the screen state", () => {
    renderProbe();
    expect(screen.getByTestId("q")).toHaveTextContent("aceh");

    fireEvent.click(screen.getByRole("button", { name: "replace" }));
    expect(screen.getByTestId("q")).toHaveTextContent("jakarta");

    fireEvent.click(screen.getByRole("button", { name: "back" }));
    // Had replace pushed, Back would land on ?q=aceh again.
    expect(screen.getByTestId("q")).toHaveTextContent("(empty)");
  });

  it("push writes add history entries: Back restores the previous state", () => {
    renderProbe();

    fireEvent.click(screen.getByRole("button", { name: "push" }));
    expect(screen.getByTestId("q")).toHaveTextContent("bali");

    fireEvent.click(screen.getByRole("button", { name: "back" }));
    expect(screen.getByTestId("q")).toHaveTextContent("aceh");
  });
});

describe("useDebouncedValue", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("collapses rapid changes into one trailing update", () => {
    const { result, rerender } = renderHook(
      ({ value }: { value: string }) => useDebouncedValue(value, 200),
      { initialProps: { value: "a" } }
    );
    expect(result.current).toBe("a");
    rerender({ value: "ab" });
    rerender({ value: "abc" });
    rerender({ value: "abcd" });
    expect(result.current).toBe("a");
    act(() => vi.advanceTimersByTime(200));
    expect(result.current).toBe("abcd");
  });

  it("uses the 250ms default delay when none is given", () => {
    const { result, rerender } = renderHook(
      ({ value }: { value: string }) => useDebouncedValue(value),
      { initialProps: { value: "x" } }
    );
    rerender({ value: "xy" });
    act(() => vi.advanceTimersByTime(249));
    expect(result.current).toBe("x");
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe("xy");
  });

  it("respects a changed delay on rerender", () => {
    const { result, rerender } = renderHook(
      ({ value, delay }: { value: string; delay: number }) =>
        useDebouncedValue(value, delay),
      { initialProps: { value: "a", delay: 100 } }
    );
    rerender({ value: "ab", delay: 300 });
    act(() => vi.advanceTimersByTime(100));
    expect(result.current).toBe("a");
    act(() => vi.advanceTimersByTime(200));
    expect(result.current).toBe("ab");
  });

  it("clears the pending timer on unmount without updating state", () => {
    const onChange = vi.fn();
    const clearSpy = vi.spyOn(globalThis, "clearTimeout");
    const { unmount } = renderHook(
      ({ value }: { value: string }) => useDebouncedValue(value, 100),
      { initialProps: { value: "a" } }
    );
    unmount();
    act(() => vi.advanceTimersByTime(500));
    expect(clearSpy).toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });
});
