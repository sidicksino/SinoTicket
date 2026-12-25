import { createContext, useContext } from "react";
import type { Venue } from "./events";

export type Me = { _id: string; name: string; email: string; role?: string; profile_photo?: string | null };

/** Somebody on the page with people. */
export type Person = Me & { phone_number?: string | null; is_verified?: boolean; last_login?: number; createdAt: string };

/** What someone may do. The backend decides; here it only says what is worth showing. */
export const roleOf = (role: unknown) => {
  const said = String(role ?? "").toLowerCase();
  return said === "admin" || said === "organiser" ? said : "member";
};
export const isStaff = (role: unknown) => roleOf(role) !== "member";

/** Whoever is signed in, as the backend knows them: an admin or an organiser. */
export const MeContext = createContext<Me | null>(null);
export function useMe() {
  const me = useContext(MeContext);
  if (!me) throw new Error("useMe is for the pages behind the sign-in");
  return { ...me, isAdmin: roleOf(me.role) === "admin" };
}

/** Everyone may use every venue. Only its own organiser and an admin change it, with its sections and seats. */
export const mayChange = (me: { _id: string; isAdmin: boolean }, venue?: Pick<Venue, "admin_id"> | null) => me.isAdmin || (!!venue && venue.admin_id?._id === me._id);
