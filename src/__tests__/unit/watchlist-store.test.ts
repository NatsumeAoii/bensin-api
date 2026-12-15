import { describe, it, expect, beforeEach } from "vitest";
import {
  MAX_WATCHES,
  sanitizeWatches,
  useWatchlistStore,
  watchId,
} from "@/features/personal/watchlist/watchlist-store";

function reset() {
  useWatchlistStore.setState({
    watches: [],
    lastRemoved: null,
    persistError: false,
  });
  localStorage.clear();
}

describe("Watchlist Store (ST-06)", () => {
  beforeEach(reset);

  it("adds a watch with a stable id and baseline date", () => {
    const created = useWatchlistStore.getState().addWatch({
      provinceSlug: "aceh",
      provinceName: "Aceh",
      product: "PERTAMAX",
      baselineDate: "2026-01-01",
    });
    expect(created?.id).toBe(watchId("aceh", "PERTAMAX"));
    expect(created?.lastReadDate).toBe("2026-01-01");
    expect(useWatchlistStore.getState().watches).toHaveLength(1);
  });

  it("returns the existing entry instead of duplicating", () => {
    const first = useWatchlistStore.getState().addWatch({
      provinceSlug: "aceh",
      provinceName: "Aceh",
      product: "PERTAMAX",
    });
    const second = useWatchlistStore.getState().addWatch({
      provinceSlug: "aceh",
      provinceName: "Aceh",
      product: "PERTAMAX",
    });
    expect(second?.id).toBe(first?.id);
    expect(useWatchlistStore.getState().watches).toHaveLength(1);
  });

  it("rejects invalid province slugs and empty products", () => {
    expect(
      useWatchlistStore.getState().addWatch({
        provinceSlug: "Bad Slug",
        provinceName: "X",
        product: "PERTAMAX",
      })
    ).toBeNull();
    expect(
      useWatchlistStore.getState().addWatch({
        provinceSlug: "aceh",
        provinceName: "Aceh",
        product: "  ",
      })
    ).toBeNull();
    expect(useWatchlistStore.getState().watches).toEqual([]);
  });

  it("caps at MAX_WATCHES", () => {
    for (let i = 0; i < MAX_WATCHES + 5; i += 1) {
      useWatchlistStore.getState().addWatch({
        provinceSlug: `slug-${i}`,
        provinceName: `P${i}`,
        product: "PERTAMAX",
      });
    }
    expect(useWatchlistStore.getState().watches).toHaveLength(MAX_WATCHES);
  });

  it("markRead only moves forward and ignores bad dates", () => {
    const created = useWatchlistStore.getState().addWatch({
      provinceSlug: "aceh",
      provinceName: "Aceh",
      product: "PERTAMAX",
      baselineDate: "2026-02-01",
    });
    useWatchlistStore.getState().markRead(created!.id, "2026-01-01");
    expect(useWatchlistStore.getState().watches[0].lastReadDate).toBe(
      "2026-02-01"
    );
    useWatchlistStore.getState().markRead(created!.id, "not-a-date");
    expect(useWatchlistStore.getState().watches[0].lastReadDate).toBe(
      "2026-02-01"
    );
    useWatchlistStore.getState().markRead(created!.id, "2026-03-01");
    expect(useWatchlistStore.getState().watches[0].lastReadDate).toBe(
      "2026-03-01"
    );
  });

  it("remove + undo restores the watch at its index", () => {
    useWatchlistStore.getState().addWatch({
      provinceSlug: "aceh",
      provinceName: "Aceh",
      product: "PERTAMAX",
    });
    useWatchlistStore.getState().addWatch({
      provinceSlug: "bali",
      provinceName: "Bali",
      product: "PERTALITE",
    });
    const id = watchId("aceh", "PERTAMAX");
    useWatchlistStore.getState().removeWatch(id);
    expect(useWatchlistStore.getState().watches).toHaveLength(1);
    useWatchlistStore.getState().undoRemove();
    expect(useWatchlistStore.getState().watches[0].id).toBe(id);
  });

  it("sanitizeWatches drops hostile entries and caps at load", () => {
    const hostile = Array.from({ length: 500 }, (_, i) => ({
      provinceSlug: `slug-${i}`,
      provinceName: `P${i}`,
      product: "PERTAMAX",
      lastReadDate: "2026-01-01",
      createdAt: "2026-01-01T00:00:00.000Z",
    }));
    hostile.push({
      provinceSlug: "Bad",
      provinceName: "x",
      product: "",
      lastReadDate: "junk",
      createdAt: "",
    } as never);
    hostile.push(null as never, 42 as never, "junk" as never);
    const result = sanitizeWatches(hostile);
    expect(result).toHaveLength(MAX_WATCHES);
    expect(sanitizeWatches("nope")).toEqual([]);
    expect(sanitizeWatches(null)).toEqual([]);
  });

  it("persists watches as a v1 envelope and survives reload rehydrate", async () => {
    useWatchlistStore.getState().addWatch({
      provinceSlug: "aceh",
      provinceName: "Aceh",
      product: "PERTAMAX",
      baselineDate: "2026-01-01",
    });
    const rawText = localStorage.getItem("bbm-watchlist-v1")!;
    const raw = JSON.parse(rawText);
    expect(raw.version).toBe(1);
    useWatchlistStore.setState({ watches: [] });
    localStorage.setItem("bbm-watchlist-v1", rawText);
    await useWatchlistStore.persist.rehydrate();
    expect(useWatchlistStore.getState().watches).toHaveLength(1);
  });

  it("falls back to empty watches on corrupt storage", async () => {
    localStorage.setItem("bbm-watchlist-v1", "{broken");
    await useWatchlistStore.persist.rehydrate();
    expect(useWatchlistStore.getState().watches).toEqual([]);
  });
});
