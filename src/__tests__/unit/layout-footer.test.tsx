import { describe, it, expect, vi, afterEach } from "vitest";
import { screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router";
import { Layout } from "@/components/Layout";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { renderWithI18n } from "@/__tests__/test-utils";

describe("Layout (CMPX-03)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sets aria-current on the active desktop nav link", () => {
    renderWithI18n(
      <MemoryRouter initialEntries={["/harga"]}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/harga" element={<div>halaman harga</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    const headerNav = screen.getByRole("navigation", {
      name: "Navigasi utama",
    });
    const prices = within(headerNav).getByRole("link", { name: "BBM" });
    expect(prices).toHaveAttribute("aria-current", "page");
    expect(prices).toHaveAttribute("href", "/bahan-bakar");
    const overview = within(headerNav).getByRole("link", { name: "Ringkasan" });
    expect(overview).not.toHaveAttribute("aria-current");
  });

  it("keeps a section tab lit on sibling routes in that section", () => {
    const fuels = renderWithI18n(
      <MemoryRouter initialEntries={["/peringkat"]}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/peringkat" element={<div>peringkat</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );
    const headerNav = screen.getByRole("navigation", {
      name: "Navigasi utama",
    });
    expect(
      within(headerNav).getByRole("link", { name: "BBM" })
    ).toHaveAttribute("aria-current", "page");
    expect(
      within(headerNav).getByRole("link", { name: "Stasiun" })
    ).not.toHaveAttribute("aria-current");
    fuels.unmount();

    renderWithI18n(
      <MemoryRouter initialEntries={["/lokasi/spbu/aceh"]}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/lokasi/spbu/aceh" element={<div>spbu</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );
    const stationsNav = screen.getByRole("navigation", {
      name: "Navigasi utama",
    });
    expect(
      within(stationsNav).getByRole("link", { name: "Stasiun" })
    ).toHaveAttribute("aria-current", "page");
    expect(
      within(stationsNav).getByRole("link", { name: "BBM" })
    ).not.toHaveAttribute("aria-current");
  });

  it("shows the offline indicator when the device goes offline", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    renderWithI18n(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<div>beranda</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );
    expect(screen.queryByText(/Tidak ada koneksi/)).not.toBeInTheDocument();

    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    fireEvent(window, new Event("offline"));

    expect(screen.getByText(/Tidak ada koneksi internet/)).toBeInTheDocument();
  });
});

describe("Footer (CMPX-04)", () => {
  it("renders the trust cluster pointing at resolvable destinations", () => {
    renderWithI18n(<Footer />);

    const hrefs = screen
      .getAllByRole("link")
      .map((link) => link.getAttribute("href") ?? "");
    // Methodology/data, status, downloads, API, accessibility, changelog,
    // licence, and the change feed (A8 expanded the original six links).
    for (const hrefPart of [
      "tentang/data/",
      "status/",
      "data/",
      "api/",
      "aksesibilitas/",
      "catatan-rilis/",
      "LICENSE",
      "v1/changes.xml",
    ]) {
      expect(hrefs.some((href) => href.includes(hrefPart))).toBe(true);
    }
  });
});

describe("PageHeader (CMPX-18)", () => {
  it("renders one h1, marks the current crumb, meta row, and badge tooltip", () => {
    renderWithI18n(
      <MemoryRouter>
        <PageHeader
          crumbs={[{ label: "Ringkasan", to: "/" }, { label: "Aceh" }]}
          title="Harga Aceh"
          lede="Lede halaman"
          meta={<span>Diperbarui baru saja</span>}
          badges={[
            { label: "Sumber: fresh", tooltip: "Data dari sumber langsung" },
          ]}
        />
      </MemoryRouter>
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Harga Aceh" })
    ).toBeInTheDocument();
    expect(screen.getByText("Diperbarui baru saja")).toBeInTheDocument();
    expect(screen.getByText("Aceh")).toHaveAttribute("aria-current", "page");

    fireEvent.focus(screen.getByText("Sumber: fresh"));
    expect(screen.getByRole("tooltip")).toHaveTextContent(
      "Data dari sumber langsung"
    );
  });
});
