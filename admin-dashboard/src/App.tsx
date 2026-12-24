import { AuthenticateWithRedirectCallback, ClerkProvider, useAuth, useUser } from "@clerk/clerk-react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { useConvexAuth, useMutation } from "convex/react";
import { LogOut } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Route } from "react-router-dom";
import AdminLayout from "./components/AdminLayout";
import { Splash } from "./components/Splash";
import { Button } from "./components/ui/Button";
import { PosterTitle } from "./components/ui/Poster";
import { OnPaper } from "./context/ThemeContext";
import { useTitle, useTranslation } from "./i18n";
import { api, convex } from "./lib/api";
import { useLate, useLive } from "./lib/live";
import { MeContext, type Me } from "./lib/me";
import { ADMIN } from "./lib/places";
import { SentryRoutes, report } from "./lib/sentry";
import DashboardHome from "./pages/DashboardHome";
import EventsManager from "./pages/EventsManager";
import LoginScreen from "./pages/LoginScreen";
import Lost from "./pages/Lost";
import PaymentMethods from "./pages/PaymentMethods";
import SeatsManager from "./pages/SeatsManager";
import SectionsManager from "./pages/SectionsManager";
import SettingsManager from "./pages/SettingsManager";
import TicketsManager from "./pages/TicketsManager";
import UsersManager from "./pages/UsersManager";
import VenuesManager from "./pages/VenuesManager";

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
if (!PUBLISHABLE_KEY) throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY in environment variables");

const isAdmin = (role: unknown) => String(role ?? "").toLowerCase() === "admin";

/** The dashboard: everything behind the sign-in. Loaded only when one of its pages is opened. */
export default function App() {
  return (
    <ClerkProvider publishableKey={PUBLISHABLE_KEY} afterSignOutUrl={ADMIN} signInUrl={ADMIN} signUpUrl={ADMIN}>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        <Gate>
          <SentryRoutes>
            <Route element={<AdminLayout />}>
              <Route index element={<DashboardHome />} />
              <Route path="events" element={<EventsManager />} />
              <Route path="events/:id" element={<EventsManager />} />
              <Route path="events/:id/edit" element={<EventsManager editing />} />
              <Route path="venues" element={<VenuesManager />} />
              <Route path="sections" element={<SectionsManager />} />
              <Route path="seats" element={<SeatsManager />} />
              <Route path="tickets" element={<TicketsManager />} />
              <Route path="users" element={<UsersManager />} />
              <Route path="settings" element={<SettingsManager />} />
              <Route path="payment-methods" element={<PaymentMethods />} />
              <Route path="*" element={<Lost />} />
            </Route>
          </SentryRoutes>
        </Gate>
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}

function Gate({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const { t } = useTranslation();
  const slow = useLate(!isLoaded);

  if (!isLoaded)
    return (
      <Splash>
        {slow && (
          <div className="arrive flex max-w-sm flex-col items-center gap-4">
            <p className="font-medium">{t.auth.slowSignIn}</p>
            <Button onClick={() => window.location.reload()}>{t.common.reload}</Button>
          </div>
        )}
      </Splash>
    );

  if (!isSignedIn)
    return (
      <SentryRoutes>
        {/* Google sends people back to this address; it finishes the sign-in and goes on to the start. */}
        <Route
          path="/sso-callback"
          element={
            <>
              <Splash />
              <AuthenticateWithRedirectCallback signInUrl={ADMIN} signUpUrl={ADMIN} signInFallbackRedirectUrl={ADMIN} signUpFallbackRedirectUrl={ADMIN} transferable={false} />
            </>
          }
        />
        <Route path="*" element={<LoginScreen />} />
      </SentryRoutes>
    );

  if (!user) return <Splash />;
  if (!isAdmin(user.publicMetadata?.role)) return <WrongDoor email={user.primaryEmailAddress?.emailAddress ?? ""} />;
  return <Confirmed>{children}</Confirmed>;
}

/**
 * The backend keeps its own copy of the user and their role. It is brought up to date first, and the pages
 * only open once the backend agrees: so none of them ever asks for something it would be refused.
 */
function Confirmed({ children }: { children: ReactNode }) {
  const { user } = useUser();
  const { t } = useTranslation();
  const { isAuthenticated } = useConvexAuth();
  const store = useMutation(api.users.store);
  const me = useLive<{ user: Me | null }>(api.users.me, isAuthenticated ? {} : "skip").data?.user;
  const [synced, setSynced] = useState(false);
  const ready = synced && isAdmin(me?.role);
  const slow = useLate(!ready, 10000);
  const id = user?.id;

  useEffect(() => {
    if (!isAuthenticated || !id) return;
    store({ name: user?.fullName || user?.primaryEmailAddress?.emailAddress.split("@")[0], profile_photo: user?.imageUrl })
      .then(() => setSynced(true))
      .catch((error: unknown) => {
        console.error("User sync failed", error);
        report(error);
      });
    // Once per person: the rest of the profile does not decide who may come in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, id]);

  if (!ready || !me)
    return (
      <Splash>
        <p className="font-semibold">{t.auth.checking}</p>
        {slow && <p className="arrive max-w-md text-sm">{t.auth.slow}</p>}
      </Splash>
    );
  return <MeContext.Provider value={me}>{children}</MeContext.Provider>;
}

const SECONDS = 10;

function WrongDoor({ email }: { email: string }) {
  const { signOut } = useAuth();
  const { t } = useTranslation();
  const [left, setLeft] = useState(SECONDS);
  useTitle(t.auth.denied);

  useEffect(() => {
    if (left <= 0) {
      signOut();
      return;
    }
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left, signOut]);

  return (
    <OnPaper paper="tomate" className="grid min-h-dvh place-items-center p-6">
      <div role="alert" className="flex w-full max-w-[440px] flex-col items-start gap-5">
        <PosterTitle as="h1" maxLines={2} className="w-full">
          {t.auth.denied}
        </PosterTitle>
        <p className="font-medium break-words">{t.auth.deniedText(email)}</p>
        <Button size="lg" icon={LogOut} onClick={() => signOut()}>
          {t.auth.signOutNow}
        </Button>
        <p className="figures text-sm">{t.auth.deniedCount(Math.max(0, left))}</p>
      </div>
    </OnPaper>
  );
}
