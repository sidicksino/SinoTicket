import { ArrowRight, Armchair, Check, ChevronRight, LayoutGrid, MapPin, Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { paperOf } from "../brand/tokens";
import { Page } from "../components/AdminLayout";
import { RevenueChart, type MonthSales } from "../components/RevenueChart";
import { DateLeaf, Meter, Sold } from "../components/ui/Bits";
import { buttonLook } from "../components/ui/Button";
import { PosterText, PosterTitle } from "../components/ui/Poster";
import { Print } from "../components/ui/Print";
import { Bone, Failed } from "../components/ui/States";
import { OnPaper } from "../context/ThemeContext";
import { useTitle, useTranslation } from "../i18n";
import { api } from "../lib/api";
import { isOver, matters, places, rounded, share, sold, worth, type EventRow, type Matter, type Section as Part, type Venue } from "../lib/events";
import { money, number } from "../lib/format";
import { useMedia } from "../lib/hooks";
import { useEvents, useLive, useSections, useVenues } from "../lib/live";
import { mayChange, useMe } from "../lib/me";
import { distance, useWhen } from "../lib/when";

/** Only what this person can put right themselves counts as something to do. */
function ownHalls(me: ReturnType<typeof useMe>, venues: Venue[], sections: Part[]): [Venue[], Part[], Part[]] {
  const own = venues.filter((venue) => mayChange(me, venue));
  return [own, sections, me.isAdmin ? sections : sections.filter((s) => own.some((venue) => venue._id === s.venue_id?._id))];
}

type Stats = { totalRevenue: number; totalTickets: number; totalUsers: number; totalEvents: number; chartData: MonthSales[] };

/** What an organiser wants to know first: how the next event is doing, what stands in the way, and the money. */
export default function DashboardHome() {
  const { t } = useTranslation();
  useTitle(t.home.title);
  const events = useEvents();
  const venues = useVenues();
  const sections = useSections();
  const stats = useLive<{ stats: Stats }>(api.dashboard.stats, {});
  const me = useMe();
  const coming = events.data?.events.filter((event) => !isOver(event));

  if (events.error || events.silent)
    return (
      <Page>
        <h1 className="sr-only">{t.home.title}</h1>
        <Failed live={events} className="py-28" />
      </Page>
    );

  return (
    <>
      <h1 className="sr-only">{t.home.title}</h1>
      {!coming ? <Bone className="h-[430px] rounded-none md:h-[388px]" /> : coming[0] ? <Next event={coming[0]} /> : <NothingOn />}
      <Page className="grid gap-x-10 gap-y-10 room:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-9">
          <Section title={t.home.matters}>
            {!events.data || !venues.data || !sections.data ? venues.error || sections.error ? <Failed live={venues.error ? venues : sections} /> : <Bones /> : <Matters found={matters(events.data.events, ...ownHalls(me, venues.data.venues, sections.data.sections))} />}
          </Section>
          {(!coming || coming.length > 0) && (
            <Section title={t.home.then} action={<Link to="/events" className="flex items-center gap-1.5 text-sm font-semibold hover:underline">{t.home.allEvents}<ArrowRight size={16} strokeWidth={2.4} aria-hidden /></Link>}>
              {!coming ? <Bones /> : coming.length > 1 ? <Coming events={coming.slice(1, 6)} /> : <p className="px-5 py-5 text-soft">{t.home.thenNone}</p>}
            </Section>
          )}
        </div>
        <Money live={stats} />
      </Page>
    </>
  );
}

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 className="text-xl font-bold">{title}</h2>
        {action}
      </div>
      <div className="overflow-hidden rounded-panel bg-panel">{children}</div>
    </section>
  );
}

const Bones = () => (
  <div className="flex flex-col gap-3 p-5">
    <Bone className="h-10" />
    <Bone className="h-10 w-4/5" />
    <Bone className="h-10 w-3/5" />
  </div>
);

/** The next event, on its own paper: what is sold is the biggest thing after its name. */
function Next({ event }: { event: EventRow }) {
  const { t, f } = useTranslation();
  const when = useWhen();
  const roomy = useMedia("(min-width: 768px)");
  const total = places(event);
  const gone = sold(event);
  const section = event.ticket_categories.find((k) => k.section_id)?.section_id;
  return (
    <OnPaper paper={paperOf(event.category)} className="relative overflow-hidden">
      {roomy && (
        <div className="absolute right-0 bottom-0 w-[38%] max-w-[470px]">
          <Print src={event.imageUrl} category={event.category} seed={event._id} height={404} melt={90} />
          {/* The picture comes out of the paper, next to the words. */}
          <div aria-hidden className="absolute inset-y-0 left-0 w-20 bg-linear-to-r from-ground to-transparent" />
        </div>
      )}
      <div className="relative mx-auto flex w-full max-w-[1240px] flex-col px-5 pt-7 pb-8 sm:px-8 md:min-h-[388px] md:justify-between md:pr-[40%]">
        <div>
          <p className="flex flex-wrap gap-x-5 gap-y-1 text-lg font-semibold">
            <span>{when(event)}</span>
            <span>
              {f.posterDay(event.date)}, {f.time(event.date)}
            </span>
          </p>
          <PosterTitle as="h2" maxLines={2} maxCap={roomy ? 76 : 60} className="mt-4">
            {event.title}
          </PosterTitle>
          <p className="mt-4 text-lg font-semibold">{event.venue_id?.name ?? t.events.noVenue}</p>
        </div>
        {!roomy && <Print src={event.imageUrl} category={event.category} seed={event._id} height={150} melt={46} className="mt-1" />}
        <div className="mt-6 max-w-[560px]">
          {total > 0 ? (
            <>
              <div className="mb-3 flex items-end justify-between gap-x-5 gap-y-2">
                <div className="flex items-end gap-3.5">
                  <PosterText cap={42} cut={85}>
                    {f.percent(rounded(share(gone, total)))}
                  </PosterText>
                  <span className="figures pb-px leading-tight font-semibold">{t.home.ofSeats(number(total))}</span>
                </div>
                <span className="figures pb-px text-right leading-tight font-semibold max-sm:hidden">{t.home.soldFor(money(worth(event)))}</span>
              </div>
              <Meter part={gone} whole={total} thick />
            </>
          ) : (
            <p className="font-semibold">{t.events.noTickets}</p>
          )}
          <div className="mt-6 flex flex-wrap gap-2">
            <Link to={`/events/${event._id}`} className={buttonLook()}>
              {t.home.open}
            </Link>
            {section && (
              <Link to={`/seats?section=${section}&event=${event._id}`} className={buttonLook("quiet")}>
                <Armchair size={18} strokeWidth={2.3} aria-hidden />
                {t.home.seats}
              </Link>
            )}
          </div>
        </div>
      </div>
    </OnPaper>
  );
}

function NothingOn() {
  const { t } = useTranslation();
  return (
    <OnPaper paper="azur" className="relative overflow-hidden">
      <Print height={300} melt={80} className="absolute right-0 bottom-0 w-[42%] max-w-[520px] max-md:hidden" />
      <div className="relative mx-auto w-full max-w-[1240px] px-5 py-10 sm:px-8 md:py-16 md:pr-[45%]">
        <PosterTitle as="h2" maxLines={2} maxCap={76}>
          {t.home.noNext}
        </PosterTitle>
        <p className="mt-5 max-w-md text-lg font-medium">{t.home.noNextText}</p>
        <Link to="/events/new" className={buttonLook("solid", "lg", "mt-6")}>
          <Plus size={19} strokeWidth={2.5} aria-hidden />
          {t.events.create}
        </Link>
      </div>
    </OnPaper>
  );
}

const FIRST = 4;

function Matters({ found }: { found: Matter[] }) {
  const { t, f } = useTranslation();
  const [all, setAll] = useState(false);
  const m = t.home.matter;
  if (!found.length)
    return (
      <div className="flex items-center gap-4 px-5 py-5">
        <Check size={24} strokeWidth={2.8} aria-hidden className="shrink-0 text-ok" />
        <div>
          <p className="font-semibold">{t.home.fine}</p>
          <p className="text-soft">{t.home.fineText}</p>
        </div>
      </div>
    );

  const tell = (x: Matter): { to: string; text: string } => {
    switch (x.kind) {
      case "noVenue":
        return { to: `/events/${x.event._id}/edit`, text: m.noVenue(x.event.title) };
      case "noTickets":
        return { to: `/events/${x.event._id}/edit?part=tickets`, text: m.noTickets(x.event.title) };
      case "noSection":
      case "gone":
        return { to: `/events/${x.event._id}/edit?part=tickets`, text: m[x.kind](x.ticket.name, x.event.title) };
      case "mismatch":
        return { to: `/events/${x.event._id}/edit?part=tickets`, text: m.mismatch(x.ticket.name, x.event.title, number(x.ticket.quantity), number(x.seats ?? 0)) };
      case "slow":
        return { to: `/events/${x.event._id}`, text: m.slow(x.event.title, f.percent(rounded(share(sold(x.event), places(x.event)))), distance(x.days, t)) };
      case "noSections":
        return { to: `/sections?venue=${x.venue._id}`, text: m.noSections(x.venue.name) };
      case "noSeats":
        return { to: `/seats?section=${x.section._id}`, text: m.noSeats(x.section.name, x.section.venue_id?.name ?? t.sections.orphan) };
    }
  };

  const shown = all ? found : found.slice(0, FIRST);
  return (
    <>
      <ul>
        {shown.map((x, i) => {
          const { to, text } = tell(x);
          const Icon = x.kind === "noSections" ? MapPin : LayoutGrid;
          return (
            <li key={i} className="border-t border-line first:border-0">
              <Link to={to} className="flex min-h-[62px] items-center gap-4 px-5 py-2.5 hover:bg-raised">
                {"event" in x ? <DateLeaf date={x.event.date} category={x.event.category} size={42} /> : <Icon size={21} strokeWidth={2.2} aria-hidden className="mx-[10.5px] shrink-0" />}
                <span className="min-w-0 flex-1 font-medium">{text}</span>
                <ChevronRight size={19} strokeWidth={2.3} aria-hidden className="shrink-0 text-faint" />
              </Link>
            </li>
          );
        })}
      </ul>
      {found.length > FIRST && (
        <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="h-12 w-full border-t border-line font-semibold hover:bg-raised">
          {all ? t.home.fewer : t.home.others(found.length - FIRST)}
        </button>
      )}
    </>
  );
}

function Coming({ events }: { events: EventRow[] }) {
  const { t, f } = useTranslation();
  return (
    <ul>
      {events.map((event) => (
        <li key={event._id} className="border-t border-line first:border-0">
          <Link to={`/events/${event._id}`} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-3 hover:bg-raised">
            <DateLeaf date={event.date} category={event.category} size={48} />
            <div className="min-w-0 flex-1 basis-40">
              <p className="truncate font-semibold">{event.title}</p>
              <p className="truncate text-sm text-soft">
                {f.time(event.date)} · {event.venue_id?.name ?? t.events.noVenue}
              </p>
            </div>
            {places(event) > 0 ? <Sold part={sold(event)} whole={places(event)} className="w-full sm:w-[200px]" /> : <span className="text-sm text-soft sm:w-[200px]">{t.events.noTickets}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Money({ live }: { live: ReturnType<typeof useLive<{ stats: Stats }>> }) {
  const { t, f } = useTranslation();
  const { isAdmin } = useMe();
  const s = live.data?.stats;
  const months = s?.chartData ?? [];
  const now = months[months.length - 1];
  const before = months[months.length - 2];
  const facts = s && [
    [t.home.total, money(s.totalRevenue)],
    [t.home.valid, number(s.totalTickets)],
    [isAdmin ? t.home.people : t.home.buyers, number(s.totalUsers)],
    [t.home.events, number(s.totalEvents)],
  ];
  return (
    <section aria-label={t.home.money}>
      <h2 className="mb-3 text-xl font-bold">{t.home.money}</h2>
      <div className="rounded-panel bg-panel p-5">
        {live.error || live.silent ? (
          <Failed live={live} />
        ) : !s || !facts ? (
          <div className="flex flex-col gap-4">
            <Bone className="h-9 w-3/5" />
            <Bone className="h-52" />
            <Bone className="h-24" />
          </div>
        ) : (
          <>
            <p className="whitespace-nowrap">
              <PosterText cap={27} cut={75}>
                {money(now?.sales ?? 0)}
              </PosterText>
            </p>
            {before && <p className="figures mt-2.5 text-soft">{t.home.before(money(before.sales), f.inMonth(before.name))}</p>}
            <div className="mt-6">
              <RevenueChart months={months} />
            </div>
            <dl className="figures mt-5 border-t border-line pt-2">
              {facts.map(([name, value]) => (
                <div key={name} className="flex items-baseline justify-between gap-4 py-1.5">
                  <dt className="text-soft">{name}</dt>
                  <dd className="font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </div>
    </section>
  );
}
