import { useClerk, useUser } from "@clerk/clerk-react";
import { Armchair, Ellipsis, House, LayoutGrid, LogOut, MapPin, Megaphone, Moon, Settings, Sun, Ticket, Users, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { heroFacing } from "../brand/pictures";
import { OnPaper, useTheme } from "../context/ThemeContext";
import { useTranslation, type Texts } from "../i18n";
import { useOffline } from "../lib/live";
import { useMe } from "../lib/me";
import { cn } from "../lib/utils";
import { ErrorBoundary } from "./ErrorBoundary";
import { Avatar } from "./ui/Bits";
import { IconButton } from "./ui/Button";
import { Shell } from "./ui/Dialog";
import { OfflineNote } from "./ui/States";
import { Toaster } from "./ui/Toaster";

type Place = { admin?: boolean; to: string; icon: LucideIcon; name: Exclude<keyof Texts["nav"], "main" | "more" | "day" | "night" | "signOut"> };

const work: Place[] = [
  { to: "/", icon: House, name: "home" },
  { to: "/events", icon: Megaphone, name: "events" },
  { to: "/tickets", icon: Ticket, name: "tickets" },
  { to: "/users", icon: Users, name: "users", admin: true },
];
const hall: Place[] = [
  { to: "/venues", icon: MapPin, name: "venues" },
  { to: "/sections", icon: LayoutGrid, name: "sections" },
  { to: "/seats", icon: Armchair, name: "seats" },
];
const shown = (places: Place[], isAdmin: boolean) => places.filter((place) => isAdmin || !place.admin);
const settings: Place = { to: "/settings", icon: Settings, name: "settings" };

/** In the azur sheet beside the page: a row with a word on wide screens, an icon over a word on smaller ones. */
function SideLink({ to, icon: Icon, name }: Omit<Place, "admin">) {
  const { t } = useTranslation();
  return (
    <NavLink
      to={to}
      end={to === "/"}
      className={({ isActive }) =>
        cn(
          "press flex flex-col items-center justify-center gap-1 rounded-control py-2 text-[12px] font-semibold desk:h-11 desk:flex-row desk:justify-start desk:gap-3 desk:px-3.5 desk:py-0 desk:text-base",
          isActive ? "bg-solid text-on-solid" : "hover:bg-hollow",
        )
      }
    >
      <Icon size={20} strokeWidth={2.3} aria-hidden />
      {t.nav[name]}
    </NavLink>
  );
}

function Side() {
  const { signOut } = useClerk();
  const { user } = useUser();
  const me = useMe();
  const { t } = useTranslation();
  const { isDark, setTheme } = useTheme();
  return (
    <OnPaper paper="azur" className="fixed inset-y-0 left-0 z-20 hidden w-24 flex-col overflow-y-auto px-2 py-4 md:flex desk:w-[232px] desk:px-4 desk:py-6">
      <img src={heroFacing} alt="SinoTicket" width={609} height={480} className="mx-auto mb-4 h-auto w-[72px] desk:mb-6 desk:w-[148px]" />
      <nav aria-label={t.nav.main} className="flex flex-1 flex-col gap-1">
        {shown(work, me.isAdmin).map(({ to, icon, name }) => (
          <SideLink key={to} to={to} icon={icon} name={name} />
        ))}
        <div aria-hidden className="mx-3 my-2 h-[1.5px] shrink-0 bg-line" />
        {hall.map((place) => (
          <SideLink key={place.to} {...place} />
        ))}
        <div className="flex-1" />
        <SideLink {...settings} />
      </nav>
      <div className="mt-2 flex flex-col items-center gap-1 desk:flex-row desk:gap-1 desk:pl-2">
        <NavLink to="/settings" title={me.email} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-control max-desk:hidden">
          <Avatar name={me.name} src={user?.hasImage ? user.imageUrl : null} size={34} />
          <span className="truncate text-sm font-semibold">{user?.firstName || me.name}</span>
        </NavLink>
        <IconButton icon={isDark ? Sun : Moon} label={isDark ? t.nav.day : t.nav.night} onClick={() => setTheme(isDark ? "light" : "dark")} />
        <IconButton icon={LogOut} label={t.nav.signOut} onClick={() => signOut()} />
      </div>
    </OnPaper>
  );
}

const tabs = [work[0], work[1], work[2], hall[0]];
const more = [hall[1], hall[2], work[3], settings];

/** On a phone: the same floating bar as in the app, under the thumb. */
function TabBar() {
  const { t } = useTranslation();
  const { signOut } = useClerk();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const others = shown(more, useMe().isAdmin);
  const elsewhere = others.some((place) => pathname.startsWith(place.to)) || open;
  const look = (on: boolean) => cn("press flex flex-1 flex-col items-center gap-0.5 rounded-full py-2 text-[11.5px] font-semibold", on ? "bg-hollow text-accent" : "text-text");
  return (
    <>
      <nav aria-label={t.nav.main} className="fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-20 flex rounded-full border border-line bg-panel p-1 shadow-[0_8px_28px_rgba(17,16,20,0.18)] md:hidden">
        {tabs.map(({ to, icon: Icon, name }) => (
          <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => look(isActive && !open)}>
            <Icon size={21} strokeWidth={2.2} aria-hidden />
            {t.nav[name]}
          </NavLink>
        ))}
        <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} className={look(elsewhere)}>
          <Ellipsis size={21} strokeWidth={2.4} aria-hidden />
          {t.nav.more}
        </button>
      </nav>
      {open && (
        <Shell label={t.nav.more} onClose={() => setOpen(false)} className="box mx-0 mt-auto mb-0 w-full max-w-none rounded-t-[26px] p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <div className="overflow-hidden rounded-panel bg-panel">
            {others.map(({ to, icon: Icon, name }, i) => (
              <NavLink key={to} to={to} onClick={() => setOpen(false)} className={({ isActive }) => cn("flex h-14 items-center gap-3.5 px-5 text-lg font-semibold", i > 0 && "border-t border-line", isActive && "text-accent")}>
                <Icon size={21} strokeWidth={2.2} aria-hidden />
                {t.nav[name]}
              </NavLink>
            ))}
          </div>
          <button type="button" onClick={() => signOut()} className="mt-2.5 flex h-14 w-full items-center gap-3.5 rounded-panel bg-panel px-5 text-lg font-semibold text-bad">
            <LogOut size={21} strokeWidth={2.2} aria-hidden />
            {t.nav.signOut}
          </button>
        </Shell>
      )}
    </>
  );
}

export default function AdminLayout() {
  const { t } = useTranslation();
  const offline = useOffline();
  const { pathname } = useLocation();
  return (
    <div className="min-h-dvh pb-28 md:pb-0 md:pl-24 desk:pl-[232px]">
      <a href="#page" className="sr-only z-50 rounded-control bg-solid px-4 py-3 font-semibold text-on-solid focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        {t.common.skip}
      </a>
      <Side />
      <main id="page" tabIndex={-1} className="outline-none">
        {offline && <OfflineNote />}
        {/* A page that breaks leaves the menu standing; going elsewhere starts afresh. */}
        <ErrorBoundary key={pathname.split("/")[1]}>
          <Outlet />
        </ErrorBoundary>
      </main>
      <TabBar />
      <Toaster />
    </div>
  );
}

/** The usual width and margins. Pages that begin with a poster do without. */
export const Page = ({ children, className }: { children: React.ReactNode; className?: string }) => <div className={cn("mx-auto w-full max-w-[1240px] px-5 pt-7 pb-10 sm:px-8 sm:pt-10", className)}>{children}</div>;
