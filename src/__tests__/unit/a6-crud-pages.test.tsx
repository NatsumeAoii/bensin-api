import { describe, it, expect, beforeEach } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import SavedViewsPage from "@/features/personal/saved-views/SavedViewsPage";
import ShortlistPage from "@/features/personal/shortlist/ShortlistPage";
import { useSavedViewsStore } from "@/features/personal/saved-views/saved-views-store";
import { useShortlistStore } from "@/features/personal/shortlist/shortlist-store";
import { renderWithI18n } from "@/__tests__/test-utils";

function resetStores() {
  localStorage.clear();
  useSavedViewsStore.setState({
    views: [],
    lastRemoved: null,
    persistError: false,
  });
  useShortlistStore.setState({
    entries: [],
    lastRemoved: null,
    persistError: false,
  });
}

describe("SavedViewsPage (NEW-06)", () => {
  beforeEach(resetStores);

  it("creates a view through the form", () => {
    renderWithI18n(
      <MemoryRouter>
        <SavedViewsPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText("Nama tampilan"), {
      target: { value: "Harga naik" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Buat tampilan" }));

    expect(useSavedViewsStore.getState().views).toHaveLength(1);
    expect(useSavedViewsStore.getState().views[0].name).toBe("Harga naik");
    expect(
      screen.getByRole("link", { name: "Buka tampilan Harga naik" })
    ).toBeInTheDocument();
  });

  it("rejects an invalid query with an inline error", () => {
    renderWithI18n(
      <MemoryRouter>
        <SavedViewsPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText("Nama tampilan"), {
      target: { value: "Jahat" },
    });
    fireEvent.change(screen.getByLabelText(/Parameter URL/), {
      target: { value: "<script>alert(1)</script>" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Buat tampilan" }));

    expect(screen.getByText(/Tampilan tidak valid/)).toBeInTheDocument();
    expect(useSavedViewsStore.getState().views).toHaveLength(0);
  });
});

describe("ShortlistPage (NEW-05)", () => {
  beforeEach(resetStores);

  it("reorders entries with the move buttons", () => {
    useShortlistStore.getState().addEntry({
      shareKey: '["spbu","1"]',
      family: "spbu",
      title: "SPBU Satu",
      kind: "SPBU",
      address: "Jl. Satu",
      city: "Kota Satu",
      province: "Aceh",
      pagePath: "/lokasi/spbu/aceh/kota-satu",
    });
    useShortlistStore.getState().addEntry({
      shareKey: '["spbu","2"]',
      family: "spbu",
      title: "SPBU Dua",
      kind: "SPBU",
      address: "Jl. Dua",
      city: "Kota Dua",
      province: "Aceh",
      pagePath: "/lokasi/spbu/aceh/kota-dua",
    });

    renderWithI18n(
      <MemoryRouter>
        <ShortlistPage />
      </MemoryRouter>
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Pindahkan SPBU Satu ke bawah" })
    );
    expect(useShortlistStore.getState().entries[0].title).toBe("SPBU Dua");
  });

  it("shows the empty state with no entries", () => {
    renderWithI18n(
      <MemoryRouter>
        <ShortlistPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/Belum ada lokasi tersimpan/)).toBeInTheDocument();
  });
});
