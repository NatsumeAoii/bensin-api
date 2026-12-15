import { useEffect, useState } from "react";
import { RouterProvider } from "react-router";
import { useThemeStore } from "@/stores/theme-store";
import { useLocaleStore } from "@/stores/locale-store";
import { router } from "@/router";
import { AppErrorBoundary } from "@/components/AppErrorBoundary";

/**
 * App root — initializes theme and locale, then renders the router inside
 * a route-aware error boundary: when the pathname changes, a tripped
 * boundary resets so leaving a broken page recovers the shell (CMPX-01).
 * The outer boundary in main.tsx remains the last-resort catcher.
 */
export default function App() {
  const [pathname, setPathname] = useState(router.state.location.pathname);

  useEffect(() => {
    useThemeStore.getState().initTheme();
    useLocaleStore.getState().initLocale();
  }, []);

  useEffect(() => {
    return router.subscribe((state) => {
      setPathname(state.location.pathname);
    });
  }, []);

  return (
    <AppErrorBoundary resetKey={pathname}>
      <RouterProvider router={router} />
    </AppErrorBoundary>
  );
}
