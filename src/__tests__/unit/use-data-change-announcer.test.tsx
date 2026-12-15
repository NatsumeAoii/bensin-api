import { describe, it, expect, vi, afterEach } from "vitest";
import { render, act } from "@testing-library/react";
import { useRef } from "react";
import { useDataChangeAnnouncer } from "@/utils/use-data-change-announcer";

function Harness({
  fingerprint,
  message,
  politeness,
  debounceMs = 0,
}: {
  fingerprint: string | null;
  message: string;
  politeness?: "polite" | "assertive";
  debounceMs?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDataChangeAnnouncer(fingerprint, ref, message, {
    politeness,
    debounceMs,
  });
  return <div data-testid="live" ref={ref} aria-live="polite" />;
}

describe("useDataChangeAnnouncer", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not announce on the first observed fingerprint", () => {
    const { getByTestId } = render(
      <Harness fingerprint="a" message="updated" />
    );
    expect(getByTestId("live").textContent).toBe("");
  });

  it("announces when the fingerprint changes from a seen value", () => {
    const { getByTestId, rerender } = render(
      <Harness fingerprint="a" message="updated" />
    );
    rerender(<Harness fingerprint="b" message="updated" />);
    expect(getByTestId("live").textContent).toBe("updated");
  });

  it("does not announce when the fingerprint is unchanged", () => {
    const { getByTestId, rerender } = render(
      <Harness fingerprint="a" message="updated" />
    );
    rerender(<Harness fingerprint="a" message="updated" />);
    expect(getByTestId("live").textContent).toBe("");
  });

  it("ignores a null fingerprint", () => {
    const { getByTestId, rerender } = render(
      <Harness fingerprint={null} message="updated" />
    );
    rerender(<Harness fingerprint={null} message="updated" />);
    expect(getByTestId("live").textContent).toBe("");
  });

  it("does not re-announce an identical message (UT-21 dedupe)", () => {
    const { getByTestId, rerender } = render(
      <Harness fingerprint="a" message="updated" />
    );
    rerender(<Harness fingerprint="b" message="updated" />);
    expect(getByTestId("live").textContent).toBe("updated");
    // Clear the region as a screen reader would consume it, then change the
    // fingerprint again with the same message: nothing new is announced.
    getByTestId("live").textContent = "";
    rerender(<Harness fingerprint="c" message="updated" />);
    expect(getByTestId("live").textContent).toBe("");
    rerender(<Harness fingerprint="d" message="updated again" />);
    expect(getByTestId("live").textContent).toBe("updated again");
  });

  it("debounces rapid fingerprint changes into one announcement (UT-21)", () => {
    vi.useFakeTimers();
    const { getByTestId, rerender } = render(
      <Harness fingerprint="a" message="first" debounceMs={150} />
    );
    rerender(<Harness fingerprint="b" message="second" debounceMs={150} />);
    rerender(<Harness fingerprint="c" message="third" debounceMs={150} />);
    expect(getByTestId("live").textContent).toBe("");
    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(getByTestId("live").textContent).toBe("third");
  });

  it("cancels a pending announcement on unmount", () => {
    vi.useFakeTimers();
    const { unmount } = render(
      <Harness fingerprint="a" message="x" debounceMs={150} />
    );
    unmount();
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("applies the politeness parameter to the live region", () => {
    const { getByTestId, rerender } = render(
      <Harness fingerprint="a" message="updated" politeness="assertive" />
    );
    rerender(
      <Harness fingerprint="b" message="updated" politeness="assertive" />
    );
    expect(getByTestId("live").getAttribute("aria-live")).toBe("assertive");
  });
});
