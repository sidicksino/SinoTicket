import { Sentry, SentryRoutes } from "./lib/sentry"; // first, so that it sees everything that follows
import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, useLocation } from "react-router-dom";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Splash } from "./components/Splash";
import { ThemeProvider } from "./context/ThemeContext";
import { LanguageProvider } from "./i18n";
import "./index.css";
import { ADMIN } from "./lib/places";
import HelpCenter from "./pages/HelpCenter";
import Landing from "./pages/Landing";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import TermsOfService from "./pages/TermsOfService";

/**
 * Two websites in one. The site at the root is for everyone: it needs no account and only a small download.
 * The dashboard lives under /admin, with everything it needs to sign someone in, and comes after.
 *
 * Each has its own router, so inside the dashboard "/events" means /admin/events. A link from one to the
 * other is a plain <a>.
 */
const Dashboard = lazy(() => import("./App"));
const inAdmin = new RegExp(`^${ADMIN}(/|$)`).test(window.location.pathname);

/** Where the dashboard's pages were when it still had the root to itself. */
const MOVED = ["events", "venues", "sections", "seats", "tickets", "users", "settings", "payment-methods"];

function Elsewhere() {
  const { pathname, search } = useLocation();
  if (MOVED.includes(pathname.split("/")[1])) {
    window.location.replace(ADMIN + pathname + search);
    return <Splash />;
  }
  return <Navigate to="/" replace />;
}

createRoot(document.getElementById("root")!, {
  onUncaughtError: Sentry.reactErrorHandler((error) => console.error(error)),
  onCaughtError: Sentry.reactErrorHandler(),
  onRecoverableError: Sentry.reactErrorHandler(),
}).render(
  <StrictMode>
    <ThemeProvider>
      <LanguageProvider>
        <ErrorBoundary>
          {inAdmin ? (
            <BrowserRouter basename={ADMIN}>
              <Suspense fallback={<Splash />}>
                <Dashboard />
              </Suspense>
            </BrowserRouter>
          ) : (
            <BrowserRouter>
              <SentryRoutes>
                <Route index element={<Landing />} />
                <Route path="/help-center" element={<HelpCenter />} />
                <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                <Route path="/terms-of-service" element={<TermsOfService />} />
                <Route path="*" element={<Elsewhere />} />
              </SentryRoutes>
            </BrowserRouter>
          )}
        </ErrorBoundary>
      </LanguageProvider>
    </ThemeProvider>
  </StrictMode>,
);
