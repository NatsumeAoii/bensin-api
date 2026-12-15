import { useEffect } from "react";
import { act, render } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  useVisibilityRefresh,
  type VisibilityRefreshState,
} from "@/hooks/use-visibility-refresh";

function RefreshHarness({
  refreshFn,
  staleAfterMs,
  stateRef,
}: {
  refreshFn: () => void;
  staleAfterMs?: number;
  stateRef?: { current: VisibilityRefreshState | null };
}) {
  const state = useVisibilityRefresh(refreshFn, staleAfterMs);
  useEffect(() => {
    if (stateRef) stateRef.current = state;
  });
  return null;
}

/** Sets document.visibilityState and dispatches the visibilitychange event. */
function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, "visibilityState", {
    value: state,
    configurable: true,
  });
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

function fireWindowEvent(type: string) {
  act(() => {
    window.dispatchEvent(new Event(type));
  });
}

describe("useVisibilityRefresh", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    setVisibility("visible");
  });

  it("does not refresh when the tab becomes visible before data is stale", () => {
    const refreshFn = vi.fn();
    render(<RefreshHarness refreshFn={refreshFn} staleAfterMs={5000} />);

    vi.advanceTimersByTime(1000);
    setVisibility("hidden");
    setVisibility("visible");

    expect(refreshFn).not.toHaveBeenCalled();
  });

  it("refreshes when the tab becomes visible after data is stale", () => {
    const refreshFn = vi.fn();
    render(<RefreshHarness refreshFn={refreshFn} staleAfterMs={5000} />);

    vi.advanceTimersByTime(6000);
    setVisibility("hidden");
    setVisibility("visible");

    expect(refreshFn).toHaveBeenCalledTimes(1);
  });

  it("does not refresh when the tab becomes hidden", () => {
    const refreshFn = vi.fn();
    render(<RefreshHarness refreshFn={refreshFn} staleAfterMs={5000} />);

    vi.advanceTimersByTime(6000);
    setVisibility("hidden");

    expect(refreshFn).not.toHaveBeenCalled();
  });

  it("refreshes on window online and focus events once stale (UT-22)", () => {
    const refreshFn = vi.fn();
    render(<RefreshHarness refreshFn={refreshFn} staleAfterMs={5000} />);

    vi.advanceTimersByTime(6000);
    fireWindowEvent("online");
    expect(refreshFn).toHaveBeenCalledTimes(1);

    // Immediately stale again? No: the online refresh restamped the clock,
    // so a focus event right after must not double-refresh.
    fireWindowEvent("focus");
    expect(refreshFn).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(6000);
    fireWindowEvent("focus");
    expect(refreshFn).toHaveBeenCalledTimes(2);
  });

  it("an inline (unstable) refreshFn cannot reset the staleness clock", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(
      <RefreshHarness refreshFn={first} staleAfterMs={5000} />
    );

    vi.advanceTimersByTime(4000);
    // A brand-new callback identity (inline arrow in a real component).
    rerender(<RefreshHarness refreshFn={second} staleAfterMs={5000} />);
    vi.advanceTimersByTime(2000);
    setVisibility("visible");

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("exposes lastFetchedAt and updates it when a refresh fires", () => {
    const refreshFn = vi.fn();
    const stateRef: { current: VisibilityRefreshState | null } = {
      current: null,
    };
    render(
      <RefreshHarness
        refreshFn={refreshFn}
        staleAfterMs={5000}
        stateRef={stateRef}
      />
    );

    const mountedAt = stateRef.current?.lastFetchedAt;
    expect(mountedAt).toBeTypeOf("number");

    vi.advanceTimersByTime(6000);
    setVisibility("visible");

    expect(stateRef.current?.lastFetchedAt).toBeGreaterThan(mountedAt!);
  });

  it("removes the event listeners on unmount", () => {
    const refreshFn = vi.fn();
    const docRemove = vi.spyOn(document, "removeEventListener");
    const winRemove = vi.spyOn(window, "removeEventListener");
    const { unmount } = render(<RefreshHarness refreshFn={refreshFn} />);

    unmount();
    expect(docRemove).toHaveBeenCalledWith(
      "visibilitychange",
      expect.any(Function)
    );
    expect(winRemove).toHaveBeenCalledWith("online", expect.any(Function));
    expect(winRemove).toHaveBeenCalledWith("focus", expect.any(Function));
  });
});
