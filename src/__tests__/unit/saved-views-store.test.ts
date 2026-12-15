import { describe, it, expect, beforeEach } from "vitest";
import {
  isValidViewPath,
  isValidViewSearch,
  sanitizeSavedViews,
  sanitizeViewName,
  savedViewUrl,
  useSavedViewsStore,
} from "@/features/personal/saved-views/saved-views-store";

function reset() {
  useSavedViewsStore.setState({
    views: [],
    lastRemoved: null,
    persistError: false,
  });
  localStorage.clear();
}

describe("Saved Views Store (ST-08)", () => {
  beforeEach(reset);

  it("creates a view and restores the exact URL", () => {
    const created = useSavedViewsStore.getState().createView({
      name: "Harga Pertamax",
      path: "/perubahan",
      search: "?product=PERTAMAX&range=30d",
    });
    expect(created).not.toBeNull();
    expect(savedViewUrl(created!)).toBe(
      "/perubahan?product=PERTAMAX&range=30d"
    );
  });

  it("rejects invalid paths (external, protocol tricks, unknown shapes)", () => {
    expect(isValidViewPath("https://evil.example/x")).toBe(false);
    expect(isValidViewPath("//evil.example")).toBe(false);
    expect(isValidViewPath("/perubahan\\..\\admin")).toBe(false);
    expect(isValidViewPath("/perubahan?x=1")).toBe(false);
    expect(isValidViewPath("/a/b/c/d/e")).toBe(false);
    expect(isValidViewPath("perubahan")).toBe(false);
    expect(isValidViewPath("/perubahan")).toBe(true);
    expect(isValidViewPath("/provinsi/aceh")).toBe(true);
    expect(isValidViewPath("/lokasi/spbu/aceh/banda-aceh")).toBe(true);
    expect(isValidViewPath("/")).toBe(true);
  });

  it("rejects invalid search strings", () => {
    expect(isValidViewSearch("?q=<script>")).toBe(false);
    expect(isValidViewSearch('?q="x"')).toBe(false);
    expect(isValidViewSearch("q=aceh")).toBe(false);
    expect(isValidViewSearch("?q=aceh&sort=name")).toBe(true);
    expect(isValidViewSearch("")).toBe(true);
  });

  it("rejects invalid names", () => {
    expect(sanitizeViewName("")).toBeNull();
    expect(sanitizeViewName("   ")).toBeNull();
    expect(sanitizeViewName("x".repeat(61))).toBeNull();
    expect(sanitizeViewName("ok name")).toBe("ok name");
    expect(
      useSavedViewsStore.getState().createView({ name: "", path: "/perubahan" })
    ).toBeNull();
  });

  it("exact duplicate path+search returns the existing view", () => {
    const first = useSavedViewsStore.getState().createView({
      name: "One",
      path: "/provinsi",
      search: "?q=aceh",
    });
    const second = useSavedViewsStore.getState().createView({
      name: "Two",
      path: "/provinsi",
      search: "?q=aceh",
    });
    expect(second?.id).toBe(first?.id);
    expect(useSavedViewsStore.getState().views).toHaveLength(1);
  });

  it("rename validates and delete is undoable", () => {
    const view = useSavedViewsStore.getState().createView({
      name: "Before",
      path: "/nasional",
    })!;
    expect(useSavedViewsStore.getState().renameView(view.id, "  ")).toBe(false);
    expect(useSavedViewsStore.getState().renameView(view.id, "After")).toBe(
      true
    );
    expect(useSavedViewsStore.getState().views[0].name).toBe("After");

    useSavedViewsStore.getState().removeView(view.id);
    expect(useSavedViewsStore.getState().views).toHaveLength(0);
    useSavedViewsStore.getState().undoRemove();
    expect(useSavedViewsStore.getState().views).toHaveLength(1);
    expect(useSavedViewsStore.getState().views[0].name).toBe("After");
  });

  it("sanitizeSavedViews drops hostile entries at load", () => {
    const result = sanitizeSavedViews([
      {
        id: "a",
        name: "Ok",
        path: "/perubahan",
        search: "?x=1",
        createdAt: "t",
        updatedAt: "t",
      },
      { id: "b", name: "", path: "/perubahan", search: "" },
      { id: "c", name: "Bad", path: "https://evil", search: "" },
      null,
      42,
      { id: "a", name: "Dup id", path: "/harga", search: "" },
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("Ok");
  });

  it("persists as v1 envelope and rehydrates; corrupt falls back", async () => {
    useSavedViewsStore.getState().createView({ name: "V", path: "/harga" });
    const rawText = localStorage.getItem("bbm-saved-views-v1")!;
    const raw = JSON.parse(rawText);
    expect(raw.version).toBe(1);
    useSavedViewsStore.setState({ views: [] });
    localStorage.setItem("bbm-saved-views-v1", rawText);
    await useSavedViewsStore.persist.rehydrate();
    expect(useSavedViewsStore.getState().views).toHaveLength(1);

    useSavedViewsStore.setState({ views: [] });
    localStorage.setItem("bbm-saved-views-v1", "{broken");
    await useSavedViewsStore.persist.rehydrate();
    expect(useSavedViewsStore.getState().views).toEqual([]);
  });
});
