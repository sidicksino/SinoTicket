import { ArrowRight, Armchair, Check, ChevronRight, LayoutGrid, MapPin, Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { paperOf, type Paper } from "../brand/tokens";
import { Page } from "../components/AdminLayout";
import { RevenueChart, type MonthSales } from "../components/RevenueChart";
import { Stage } from "../components/SeatPlan";
import { DateLeaf, Meter, Sold } from "../components/ui/Bits";
import { buttonLook } from "../components/ui/Button";
import { PosterText } from "../components/ui/Poster";
import { Print } from "../components/ui/Print";
import { Bone, Failed } from "../components/ui/States";
import { OnPaper } from "../context/ThemeContext";
import { useTitle, useTranslation } from "../i18n";
import { api } from "../lib/api";
import { isOver, matters, places, rounded, share, sold, worth, type EventRow, type Matter, type Section as Part, type Venue } from "../lib/events";
import { money, number } from "../lib/format";
import { useWidth } from "../lib/hooks";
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
      {!coming ? <Bone className="h-[500px] rounded-none" /> : coming[0] ? <Next event={coming[0]} /> : <NothingOn />}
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

const CROWD = { tile: 560, roomy: 200, narrow: 130 };

/** One concert across the whole page: the stage with a title on its screen, the crowd before it, and in the dark at their feet what there is to know and do. */
function Concert({ paper, title, over, children }: { paper: Paper; title: string; over?: ReactNode; children: ReactNode }) {
  const [box, width] = useWidth<HTMLDivElement>();
  const roomy = width >= 640;
  const stage = Math.min(width - (roomy ? 64 : 20), 700);
  const crowd = roomy ? CROWD.roomy : CROWD.narrow;
  const tiles = Math.ceil(width / (CROWD.tile - 80) / 2) * 2 + 1;
  return (
    <section className="overflow-hidden">
      <OnPaper paper={paper}>
        <div ref={box} className="relative" style={{ paddingBottom: crowd * 0.5, minHeight: 330 }}>
          <div className="flex min-h-14 flex-wrap items-center justify-center gap-x-5 px-5 pt-5 pb-3 text-center text-lg font-semibold">{over}</div>
          {width > 0 && (
            <>
              <Stage as="h2" title={title} paper={paper} width={stage} />
              {/* The pieces overlap and fade into each other, so that no edge shows: one is there in full before the other goes. */}
              <div aria-hidden className="absolute inset-x-0 -bottom-px flex justify-center overflow-hidden">
                {Array.from({ length: tiles }, (_, i) => (
                  <div key={i} className="-mx-10 shrink-0 mask-l-from-[calc(100%-50px)] mask-l-to-100% mask-r-from-[calc(100%-30px)] mask-r-to-100%" style={{ width: CROWD.tile }}>
                    <Print height={crowd} />
                  </div>
                ))}
                <div className="absolute inset-x-0 bottom-0 h-1/4 bg-linear-to-t from-(--ink) to-transparent" />
              </div>
            </>
          )}
        </div>
      </OnPaper>
      <div className="in-house bg-(--ink)">
        <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-x-12 gap-y-6 px-5 pt-3 pb-8 sm:px-8 room:flex-row room:items-center room:justify-between">{children}</div>
      </div>
    </section>
  );
}

/** The next event on its own stage: what is sold is the biggest thing after its name. */
function Next({ event }: { event: EventRow }) {
  const { t, f } = useTranslation();
  const when = useWhen();
  const total = places(event);
  const gone = sold(event);
  const section = event.ticket_categories.find((k) => k.section_id)?.section_id;
  return (
    <Concert
      paper={paperOf(event.category)}
      title={event.title}
      over={
        <>
          <span>{when(event)}</span>
          <span>
            {f.posterDay(event.date)}, {f.time(event.date)}
          </span>
          <span>{event.venue_id?.name ?? t.events.noVenue}</span>
        </>
      }
    >
      <div className="min-w-0 flex-1 room:max-w-[640px]">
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
          <p className="text-lg font-semibold">{t.events.noTickets}</p>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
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
    </Concert>
  );
}

function NothingOn() {
  const { t } = useTranslation();
  return (
    <Concert paper="azur" title={t.home.noNext}>
      <p className="max-w-lg text-lg font-medium">{t.home.noNextText}</p>
      <Link to="/events/new" className={buttonLook("solid", "lg", "shrink-0 max-room:self-start")}>
        <Plus size={19} strokeWidth={2.5} aria-hidden />
        {t.events.create}
      </Link>
    </Concert>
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
