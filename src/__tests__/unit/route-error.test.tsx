import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { RouterProvider, createMemoryRouter, Outlet } from "react-router";
import { I18nProvider } from "@/i18n";
import { RouteErrorPage } from "@/components/RouteErrorPage";

function Boom(): never {
  throw new Error("render exploded");
}

describe("RouteErrorPage as root errorElement (R-04)", () => {
  it("renders the route error surface instead of crashing the shell", async () => {
    // The thrown render error is intentional; keep it out of the
    // console.error gate in setup.ts.
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const router = createMemoryRouter(
      [
        {
          element: <Outlet />,
          errorElement: <RouteErrorPage />,
          children: [{ path: "/", element: <Boom /> }],
        },
      ],
      { initialEntries: ["/"] }
    );

    render(
      <I18nProvider>
        <RouterProvider router={router} />
      </I18nProvider>
    );

    // Indonesian default copy from the existing error keys.
    expect(await screen.findByText("Aplikasi mengalami masalah")).toBeDefined();
    expect(screen.getByText("Beranda")).toBeDefined();
    expect(screen.getByText("Muat Ulang")).toBeDefined();
  });
});
