import { createContext, useContext } from "react";

export type Me = { _id: string; name: string; email: string; role?: string; profile_photo?: string | null };

/** The organiser who is signed in, as the backend knows them. */
export const MeContext = createContext<Me | null>(null);
export function useMe() {
  const me = useContext(MeContext);
  if (!me) throw new Error("useMe is for the pages behind the sign-in");
  return me;
}
