import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./app/App";
import { AppErrorBoundary } from "@/app/AppErrorBoundary";
import { I18nProvider } from "@/i18n";
import { useLocaleStore } from "@/app/stores/locale-store";
import { useThemeStore } from "@/app/stores/theme-store";
import { registerServiceWorker } from "@/utils/service-worker";
import { initWebVitals } from "@/utils/web-vitals";

// R-03: resolve theme + locale synchronously before first render. The
// inline script in index.html already applied the same choices to the
// DOM pre-paint; initializing the stores here keeps React state in
// agreement from the first frame (no flash, no post-mount correction).
useThemeStore.getState().initTheme();
useLocaleStore.getState().initLocale();

// R-12: flagged web-vitals self-report (no-ops unless DEV/opt-in).
initWebVitals();

// R-01: start installing the service worker early; the update prompt
// (SwUpdatePrompt) observes the same registration.
void registerServiceWorker();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppErrorBoundary>
      <I18nProvider>
        <App />
      </I18nProvider>
    </AppErrorBoundary>
  </StrictMode>
);
