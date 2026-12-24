import { api, clearCache } from "@/lib/convex";
import { rememberSession, useKnownSession } from "@/lib/session";
import { useUser } from "@clerk/expo";
import { useConvexAuth, useMutation } from "convex/react";
import { useEffect, useRef } from "react";

/**
 * Keeps the Convex `users` table in step with Clerk: as soon as a signed-in
 * session reaches Convex, create/refresh this user's row.
 */
export default function UserSync() {
  const { isAuthenticated } = useConvexAuth();
  const { user } = useUser();
  const { known, signedIn } = useKnownSession();
  const store = useMutation(api.users.store);
  const syncedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!known) return;
    rememberSession(signedIn);
    if (!signedIn) clearCache().catch(() => {});
  }, [known, signedIn]);

  useEffect(() => {
    if (!isAuthenticated || !user || syncedFor.current === user.id) return;
    syncedFor.current = user.id;
    store({
      // Who signs up with an address only has no name yet. The address itself is not sent: Clerk tells the server.
      name: user.fullName || user.primaryEmailAddress?.emailAddress.split("@")[0],
      profile_photo: user.imageUrl,
    }).catch((err) => {
      syncedFor.current = null;
      console.error("User sync failed:", err);
    });
  }, [isAuthenticated, user, store]);

  return null;
}
