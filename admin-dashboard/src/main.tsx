import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Splash } from "./components/Splash";
import { ThemeProvider } from "./context/ThemeContext";
import { LanguageProvider } from "./i18n";
import "./index.css";
import HelpCenter from "./pages/HelpCenter";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import TermsOfService from "./pages/TermsOfService";

/**
 * Two websites in one. The help and legal pages are for everyone: they need no account, no backend and
 * only a small download. The dashboard, with everything it needs to sign someone in, comes after.
 */
const Dashboard = lazy(() => import("./App"));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <LanguageProvider>
        <ErrorBoundary>
          <BrowserRouter>
            <Routes>
              <Route path="/help-center" element={<HelpCenter />} />
              <Route path="/privacy-policy" element={<PrivacyPolicy />} />
              <Route path="/terms-of-service" element={<TermsOfService />} />
              <Route
                path="*"
                element={
                  <Suspense fallback={<Splash />}>
                    <Dashboard />
                  </Suspense>
                }
              />
            </Routes>
          </BrowserRouter>
        </ErrorBoundary>
      </LanguageProvider>
    </ThemeProvider>
  </StrictMode>,
);
