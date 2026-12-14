import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router";
import { ScrollToTop } from "@/components/ScrollToTop";
import {
  readScrollPosition,
  writeScrollPosition,
  scrollStorageKey,
} from "@/utils/scroll-position";

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe("scroll position storage (R-07)", () => {
  it("round-trips a saved offset under the location key", () => {
    const storage = fakeStorage();
    writeScrollPosition("abc123", 640, storage);
    expect(storage.map.get(scrollStorageKey("abc123"))).toBe("640");
    expect(readScrollPosition("abc123", storage)).toBe(640);
  });

  it("returns 0 for missing, malformed, or negative values", () => {
    expect(readScrollPosition("nope", fakeStorage())).toBe(0);
    expect(
      readScrollPosition("k", fakeStorage({ [scrollStorageKey("k")]: "x" }))
    ).toBe(0);
    expect(
      readScrollPosition("k", fakeStorage({ [scrollStorageKey("k")]: "-5" }))
    ).toBe(0);
  });

  it("survives a throwing storage backend", () => {
    const hostile = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(() => writeScrollPosition("k", 10, hostile)).not.toThrow();
    expect(readScrollPosition("k", hostile)).toBe(0);
  });
});

describe("ScrollToTop component", () => {
  const scrollTo = vi.fn();

  beforeEach(() => {
    scrollTo.mockClear();
    Object.defineProperty(window, "scrollTo", {
      value: scrollTo,
      configurable: true,
    });
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("scrolls to the saved offset (0 when none) on mount", () => {
    render(
      <MemoryRouter>
        <ScrollToTop />
      </MemoryRouter>
    );
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0 });
  });

  function NavProbe() {
    const navigate = useNavigate();
    return (
      <div>
        <button
          type="button"
          onClick={() => navigate("?distance=100", { replace: true })}
        >
          typing
        </button>
        <button type="button" onClick={() => navigate("/lainnya")}>
          other page
        </button>
        <button type="button" onClick={() => navigate(-1)}>
          back
        </button>
      </div>
    );
  }

  it("does not scroll when only search params change (URL-synced typing)", () => {
    render(
      <MemoryRouter initialEntries={["/perjalanan"]}>
        <ScrollToTop />
        <NavProbe />
      </MemoryRouter>
    );
    scrollTo.mockClear();

    // Each keystroke in a URL-state input is a same-pathname REPLACE
    // with a fresh location key — the page must stay where it is.
    fireEvent.click(screen.getByText("typing"));
    fireEvent.click(screen.getByText("typing"));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("scrolls to top when the pathname changes", () => {
    render(
      <MemoryRouter initialEntries={["/perjalanan"]}>
        <ScrollToTop />
        <NavProbe />
      </MemoryRouter>
    );
    scrollTo.mockClear();

    fireEvent.click(screen.getByText("other page"));
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0 });
  });

  it("restores the saved offset on Back between same-page search entries", () => {
    render(
      <MemoryRouter
        initialEntries={["/perjalanan?distance=1", "/perjalanan?distance=2"]}
        initialIndex={1}
      >
        <ScrollToTop />
        <NavProbe />
      </MemoryRouter>
    );
    scrollTo.mockClear();

    fireEvent.click(screen.getByText("back"));
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo.mock.calls[0][0]).toMatchObject({ left: 0 });
    expect(typeof scrollTo.mock.calls[0][0].top).toBe("number");
  });
});
