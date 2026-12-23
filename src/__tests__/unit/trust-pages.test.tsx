import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { I18nProvider } from "@/i18n";
import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/pages/ApiReferencePage";
import AboutDataPage from "@/pages/AboutDataPage";
import AccessibilityPage from "@/pages/AccessibilityPage";
import StatusPage from "@/pages/StatusPage";
import ApiReferencePage from "@/pages/ApiReferencePage";
import DataDownloadsPage from "@/pages/DataDownloadsPage";
import ChangelogPage from "@/pages/ChangelogPage";
import NotFoundPage from "@/pages/NotFoundPage";

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(resolve(process.cwd(), path), "utf8")) as T;
}

const index = readJson("v1/index.json");
const historyIndex = readJson("v1/history/index.json");
const feed = readJson("v1/history/feed.json");
const summary = readJson("public/lokasi/ringkasan.json");

function renderPage(element: ReactElement) {
  return render(
    <I18nProvider>
      <MemoryRouter>{element}</MemoryRouter>
    </I18nProvider>
  );
}

interface FetchStubResponse {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
  text: () => Promise<string>;
}

function stubFetch(handler: (url: string) => FetchStubResponse) {
  const fetchMock = vi.fn(async (input: unknown) => {
    const url = String(input);
    return handler(url) as unknown as Response;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => {
  vi.spyOn(apiClient, "getIndex").mockResolvedValue(index as never);
  vi.spyOn(apiClient, "getHistoryIndex").mockResolvedValue(
    historyIndex as never
  );
  vi.spyOn(apiClient, "getHistoryFeed").mockResolvedValue(feed as never);
  vi.spyOn(apiClient, "getLocationSummary").mockResolvedValue(summary as never);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("trust pages (A8)", () => {
  it("renders the about-data page with provenance claims", async () => {
    const { container } = renderPage(<AboutDataPage />);
    await waitFor(() =>
      expect(container.textContent).toContain("Tentang data kami")
    );
    expect(container.textContent).toContain("FTZ Sabang");
    expect(container.textContent).toContain("pertamina_updated_at");
    expect(screen.getAllByRole("link", { name: /README/i }).length).toBe(2);
  });

  it("renders the accessibility statement with honest gaps", async () => {
    const { container } = renderPage(<AccessibilityPage />);
    await waitFor(() =>
      expect(container.textContent).toContain("Aksesibilitas")
    );
    expect(container.textContent).toContain("WCAG 2.2 AA");
    expect(container.textContent).toContain("tab stop");
  });

  it("renders status from the deployed snapshot", async () => {
    const { container } = renderPage(<StatusPage />);
    await waitFor(() => expect(container.textContent).toContain("Status data"));
    await waitFor(() => {
      const statusText = container.textContent ?? "";
      expect(
        statusText.includes("Semua komponen operasional") ||
          statusText.includes("Sebagian komponen terbatas")
      ).toBe(true);
    });
    expect(container.textContent).toContain("3.750");
    expect(container.textContent).toMatch(/Perubahan tercatat.*90 hari/);
    expect(screen.getByRole("link", { name: /RSS/ })).toBeTruthy();
  });

  it("documents endpoints that all resolve to real files", async () => {
    for (const endpoint of API_ENDPOINTS) {
      const repoPath = endpoint.example.startsWith("/lokasi/")
        ? `public${endpoint.example}`
        : endpoint.example.replace(/^\//, "");
      expect(
        existsSync(resolve(process.cwd(), repoPath)),
        `Example file missing for ${endpoint.id}: ${repoPath}`
      ).toBe(true);
    }
  });

  it("try-it fetches and renders real JSON", async () => {
    stubFetch(() => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
      text: async () => JSON.stringify({ ok: true }),
    }));
    const { container } = renderPage(<ApiReferencePage />);
    await waitFor(() =>
      expect(container.textContent).toContain("Dokumentasi API")
    );

    fireEvent.click(screen.getByRole("button", { name: /Kirim permintaan/ }));
    await waitFor(() => expect(container.textContent).toContain('"ok": true'));
  });

  it("renders download rows with checksums from the manifest", async () => {
    stubFetch((url) => {
      void url;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          generatedAt: "2026-12-05T09:34:14Z",
          files: [
            {
              path: "v1/index.json",
              sizeBytes: 13233,
              sha256:
                "a3d2e66003d977de734657a26df099628687c36d52b7d74623d632c967000451",
            },
          ],
        }),
        text: async () => "",
      };
    });
    const { container } = renderPage(<DataDownloadsPage />);
    await waitFor(() =>
      expect(container.textContent).toContain("v1/index.json")
    );
    expect(container.textContent).toContain("a3d2e66003d977de");
    const downloads = screen.getAllByRole("link", { name: /Unduh/ });
    const manifestDownload = downloads.find((link) =>
      link.getAttribute("href")?.includes("v1/index.json")
    );
    expect(manifestDownload).toBeTruthy();
  });

  it("renders the deployed release from the changelog manifest", async () => {
    stubFetch(() => ({
      ok: true,
      status: 200,
      json: async () => ({
        appVersion: "1.0.0",
        apiVersion: "v1",
        generatedAt: "2026-12-05T09:34:14Z",
        sourceHash:
          "a3d2e66003d977de734657a26df099628687c36d52b7d74623d632c967000451",
        provinsiCount: 40,
      }),
      text: async () => "",
    }));
    const { container } = renderPage(<ChangelogPage />);
    await waitFor(() =>
      expect(container.textContent).toContain("Versi aplikasi 1.0.0")
    );
    expect(container.textContent).toContain("Merek menjadi Pertamindex");
  });

  it("404 page searches provinces and offers recovery links", async () => {
    const { container } = renderPage(<NotFoundPage />);
    await waitFor(() =>
      expect(screen.getByLabelText("Cari provinsi")).toBeTruthy()
    );

    const input = screen.getByLabelText("Cari provinsi");
    fireEvent.change(input, { target: { value: "aceh" } });
    await waitFor(() => expect(container.textContent).toContain("Prov. Aceh"));

    expect(screen.getByText("Tujuan populer")).toBeTruthy();
    const report = screen.getByRole("link", { name: /Laporkan tautan rusak/ });
    expect(report.getAttribute("href")).toContain("github.com");
    expect(document.title).toContain("Halaman Tidak Ditemukan");
  });
});
