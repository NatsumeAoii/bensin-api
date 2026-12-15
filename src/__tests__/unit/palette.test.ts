import { describe, it, expect, beforeEach } from "vitest";
import {
  rankPaletteItems,
  scorePaletteItem,
  type PaletteItem,
} from "@/features/palette/palette";
import {
  sanitizeRecents,
  usePaletteStore,
  MAX_RECENTS,
} from "@/features/palette/palette-store";

const items: PaletteItem[] = [
  { id: "a", title: "Harga BBM", group: "Pages", path: "/harga" },
  { id: "b", title: "Perubahan harga", group: "Pages", path: "/perubahan" },
  {
    id: "c",
    title: "DKI Jakarta",
    group: "Provinces",
    path: "/provinsi/dki-jakarta",
  },
  {
    id: "d",
    title: "Jawa Barat",
    group: "Provinces",
    path: "/provinsi/jawa-barat",
    keywords: "bandung",
  },
];

describe("Palette ranking (PG-21)", () => {
  it("prefix matches beat substring and subsequence matches", () => {
    const ranked = rankPaletteItems(items, "harga");
    expect(ranked[0].id).toBe("a");
    const scores = ranked.map((i) => scorePaletteItem(i, "harga"));
    expect(scores).toEqual([...scores].sort((x, y) => y - x));
  });

  it("finds an item by keyword", () => {
    expect(rankPaletteItems(items, "bandung").map((i) => i.id)).toContain("d");
  });

  it("matches subsequences (h...a...) but rejects non-matches", () => {
    expect(rankPaletteItems(items, "jbr").map((i) => i.id)).toContain("d");
    expect(rankPaletteItems(items, "zzzz")).toEqual([]);
  });

  it("empty query returns input order untouched", () => {
    expect(rankPaletteItems(items, "  ").map((i) => i.id)).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
  });

  it("is case-insensitive and strips diacritics", () => {
    const accented: PaletteItem[] = [
      { id: "x", title: "Café Résumé", group: "G", path: "/x" },
    ];
    expect(scorePaletteItem(accented[0], "CAFE")).toBeGreaterThanOrEqual(0);
    expect(rankPaletteItems(accented, "cafe")).toHaveLength(1);
  });
});

describe("Palette recents store", () => {
  beforeEach(() => {
    usePaletteStore.setState({ recents: [], persistError: false });
    localStorage.clear();
  });

  it("records newest first, dedupes, and caps", () => {
    for (let i = 0; i < MAX_RECENTS + 4; i += 1) {
      usePaletteStore.getState().recordRecent(`item-${i}`);
    }
    const recents = usePaletteStore.getState().recents;
    expect(recents).toHaveLength(MAX_RECENTS);
    expect(recents[0]).toBe(`item-${MAX_RECENTS + 3}`);

    usePaletteStore.getState().recordRecent(recents[3]);
    expect(usePaletteStore.getState().recents[0]).toBe(recents[3]);
    expect(new Set(usePaletteStore.getState().recents).size).toBe(MAX_RECENTS);
  });

  it("sanitizeRecents drops hostile values", () => {
    expect(sanitizeRecents([42, null, "", " ok ", "ok"])).toEqual(["ok"]);
    expect(sanitizeRecents("nope")).toEqual([]);
  });

  it("persists and rehydrates; corrupt falls back to empty", async () => {
    usePaletteStore.getState().recordRecent("page:/harga");
    const rawText = localStorage.getItem("bbm-palette-recents-v1")!;
    const raw = JSON.parse(rawText);
    expect(raw.version).toBe(1);
    usePaletteStore.setState({ recents: [] });
    localStorage.setItem("bbm-palette-recents-v1", rawText);
    await usePaletteStore.persist.rehydrate();
    expect(usePaletteStore.getState().recents).toEqual(["page:/harga"]);

    usePaletteStore.setState({ recents: [] });
    localStorage.setItem("bbm-palette-recents-v1", "{broken");
    await usePaletteStore.persist.rehydrate();
    expect(usePaletteStore.getState().recents).toEqual([]);
  });
});
