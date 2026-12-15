import { describe, it, expect, beforeEach } from "vitest";
import {
  sanitizeShortlist,
  shortlistEntryId,
  useShortlistStore,
  type ShortlistInput,
} from "@/features/personal/shortlist/shortlist-store";
import { buildRouteText } from "@/features/personal/shortlist/export";

function reset() {
  useShortlistStore.setState({
    entries: [],
    lastRemoved: null,
    persistError: false,
  });
  localStorage.clear();
}

function input(overrides: Partial<ShortlistInput> = {}): ShortlistInput {
  return {
    shareKey: '["spbu","31.01"]',
    family: "spbu",
    title: "SPBU 31.01",
    kind: "SPBU",
    address: "Jl. Merdeka No. 1",
    city: "Banda Aceh",
    province: "Aceh",
    pagePath: "/lokasi/spbu/aceh/banda-aceh",
    ...overrides,
  };
}

describe("Shortlist Store (ST-07)", () => {
  beforeEach(reset);

  it("adds an entry and dedupes by page+shareKey", () => {
    const first = useShortlistStore.getState().addEntry(input());
    const again = useShortlistStore.getState().addEntry(input());
    expect(first?.id).toBe(
      shortlistEntryId("/lokasi/spbu/aceh/banda-aceh", '["spbu","31.01"]')
    );
    expect(again?.id).toBe(first?.id);
    expect(useShortlistStore.getState().entries).toHaveLength(1);
  });

  it("rejects entries without title/shareKey/page or with unknown family", () => {
    expect(
      useShortlistStore.getState().addEntry(input({ title: "  " }))
    ).toBeNull();
    expect(
      useShortlistStore.getState().addEntry(input({ shareKey: "" }))
    ).toBeNull();
    expect(
      useShortlistStore
        .getState()
        .addEntry(input({ family: "rocket" as never }))
    ).toBeNull();
    expect(useShortlistStore.getState().entries).toEqual([]);
  });

  it("order persists through reorder and undo restores position", () => {
    const a = useShortlistStore.getState().addEntry(input())!;
    const b = useShortlistStore
      .getState()
      .addEntry(input({ shareKey: '["spbu","31.02"]', title: "SPBU 31.02" }))!;
    useShortlistStore.getState().moveEntry(b.id, -1);
    expect(useShortlistStore.getState().entries.map((e) => e.id)).toEqual([
      b.id,
      a.id,
    ]);

    useShortlistStore.getState().removeEntry(b.id);
    expect(useShortlistStore.getState().entries).toHaveLength(1);
    useShortlistStore.getState().undoRemove();
    expect(useShortlistStore.getState().entries.map((e) => e.id)).toEqual([
      b.id,
      a.id,
    ]);
  });

  it("moveEntry is a no-op at the edges", () => {
    const a = useShortlistStore.getState().addEntry(input())!;
    useShortlistStore.getState().moveEntry(a.id, -1);
    expect(useShortlistStore.getState().entries[0].id).toBe(a.id);
  });

  it("setNote trims and caps notes", () => {
    const a = useShortlistStore.getState().addEntry(input())!;
    useShortlistStore.getState().setNote(a.id, `  ${"x".repeat(600)}  `);
    const note = useShortlistStore.getState().entries[0].note;
    expect(note.length).toBeLessThanOrEqual(500);
    expect(note.startsWith(" ")).toBe(false);
  });

  it("sanitizeShortlist drops hostile entries at load", () => {
    const hostile: unknown[] = [
      input(),
      { title: 42 },
      null,
      "junk",
      input({ family: "nope" as never }),
      input(), // duplicate
    ];
    expect(sanitizeShortlist(hostile)).toHaveLength(1);
    expect(sanitizeShortlist({})).toEqual([]);
  });

  it("persists as v1 envelope and rehydrates", async () => {
    useShortlistStore.getState().addEntry(input());
    const rawText = localStorage.getItem("bbm-shortlist-v1")!;
    const raw = JSON.parse(rawText);
    expect(raw.version).toBe(1);
    useShortlistStore.setState({ entries: [] });
    localStorage.setItem("bbm-shortlist-v1", rawText);
    await useShortlistStore.persist.rehydrate();
    expect(useShortlistStore.getState().entries).toHaveLength(1);
  });
});

describe("route-text export (NEW-05)", () => {
  it("uses text addresses only: no urls, no coordinates", () => {
    const entries = sanitizeShortlist([
      input(),
      input({
        shareKey: '["ev","E1"]',
        family: "ev",
        title: "SPKLU E1",
        kind: "EV Charging",
        address: null,
        city: null,
        province: null,
        note: "Buka 24 jam",
      }),
    ]);
    const text = buildRouteText(entries, "Tanpa alamat");
    expect(text).toContain("1. SPBU 31.01 (SPBU)");
    expect(text).toContain("Jl. Merdeka No. 1, Banda Aceh, Aceh");
    expect(text).toContain("2. SPKLU E1 (EV Charging)");
    expect(text).toContain("Tanpa alamat");
    expect(text).toContain("Buka 24 jam");
    expect(text).not.toMatch(/https?:\/\//);
    expect(text).not.toMatch(/-?\d{1,3}\.\d{4,}/);
    expect(text).not.toContain("google.com");
  });
});
