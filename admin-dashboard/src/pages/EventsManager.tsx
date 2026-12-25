import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { Kind } from "../brand/tokens";
import { kindObject } from "../brand/pictures";
import { Page } from "../components/AdminLayout";
import { EventForm } from "../components/events/EventForm";
import { EventSheet } from "../components/events/EventSheet";
import type { Part } from "../components/events/draft";
import { ALL_KINDS, DateLeaf, KindChips, PageHead, Sold } from "../components/ui/Bits";
import { Button, buttonLook, IconButton } from "../components/ui/Button";
import { Confirm, Shell } from "../components/ui/Dialog";
import { Input } from "../components/ui/Field";
import { Holes } from "../components/ui/Holes";
import { Segments } from "../components/ui/Segments";
import { Failed, Nothing } from "../components/ui/States";
import { BoneRows, Cards, Row, Table, Td, Th } from "../components/ui/Table";
import { toast } from "../components/ui/Toaster";
import { useTitle, useTranslation } from "../i18n";
import { api, call, convex } from "../lib/api";
import { isOver, places, sold, worth, type EventRow } from "../lib/events";
import { money } from "../lib/format";
import { useWide } from "../lib/hooks";
import { useEvents, useSections, useVenues } from "../lib/live";
import { useMe } from "../lib/me";
import { reason, useWhen } from "../lib/when";

type When = "coming" | "past" | "all";
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** All events. One of them opens beside the list, and its form over it. */
export default function EventsManager({ editing }: { editing?: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const [params] = useSearchParams();
  const events = useEvents();
  const venues = useVenues();
  const sections = useSections();
  const wide = useWide();
  const [when, setWhen] = useState<When>("coming");
  const [kind, setKind] = useState<Kind | "All">("All");
  const [term, setTerm] = useState("");
  const [doomed, setDoomed] = useState<EventRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const rows = events.data?.events;
  const event = rows?.find((e) => e._id === id);
  useTitle(event && !editing ? event.title : t.events.title);

  const { coming, past } = useMemo(() => {
    const all = rows ?? [];
    return { coming: all.filter((e) => !isOver(e)), past: all.filter((e) => isOver(e)).reverse() };
  }, [rows]);
  const words = plain(term.trim());
  const shown = (when === "coming" ? coming : when === "past" ? past : [...coming, ...past]).filter(
    (e) => (kind === "All" || e.category === kind) && (!words || plain(`${e.title} ${e.venue_id?.name ?? ""} ${e.venue_id?.location ?? ""}`).includes(words)),
  );
  const filtered = kind !== "All" || !!words;
  const close = () => navigate("/events");

  const remove = async () => {
    if (!doomed) return;
    setBusy(true);
    const done = await call(convex.mutation(api.events.remove, { id: doomed._id }));
    setBusy(false);
    if (!done.success) return setProblem(reason(done.message, t));
    setDoomed(null);
    toast(t.events.deleted);
    if (id) close();
  };
  const doom = (e: EventRow) => {
    setProblem(null);
    setDoomed(e);
  };

  const empty = !rows?.length ? (
      <Nothing title={t.events.none} text={t.events.noneText} picture={kindObject.All.src}>
        <Link to="/events/new" className={buttonLook()}>
          {t.events.create}
        </Link>
      </Nothing>
    ) : filtered ? (
      <Nothing title={t.events.noMatch} text={t.events.noMatchText}>
        <Button
          kind="quiet"
          onClick={() => {
            setKind("All");
            setTerm("");
            setWhen("all");
          }}
        >
          {t.events.clear}
        </Button>
      </Nothing>
    ) : (
      <Nothing title={t.events.noComing} text={t.events.noComingText}>
        <Link to="/events/new" className={buttonLook()}>
          {t.events.create}
        </Link>
      </Nothing>
    );

  return (
    <>
      <Page>
        <PageHead title={t.events.title}>
          <Link to="/events/new" className={buttonLook()}>
            <Plus size={18} strokeWidth={2.5} aria-hidden />
            {t.events.create}
          </Link>
        </PageHead>

        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Segments
            label={t.events.when}
            value={when}
            onChange={setWhen}
            options={[
              { value: "coming", label: t.events.coming, count: rows && coming.length },
              { value: "past", label: t.events.past, count: rows && past.length },
              { value: "all", label: t.common.all },
            ]}
            className="max-sm:w-full"
          />
          <Input bare label={t.events.search} placeholder={t.events.search} icon={Search} type="search" value={term} onChange={(e) => setTerm(e.target.value)} className="min-w-[220px] flex-1 sm:max-w-[420px]" />
          <div className="no-scrollbar -mx-5 min-w-full overflow-x-auto px-5 sm:mx-0 sm:px-0">
            <KindChips label={t.events.kind} kinds={ALL_KINDS} value={kind} onChange={setKind} className="w-max" />
          </div>
        </div>

        {events.error || events.silent ? (
          <Failed live={events} className="rounded-panel bg-panel" />
        ) : !rows ? (
          <BoneRows />
        ) : !shown.length ? (
          <div className="rounded-panel bg-panel">{empty}</div>
        ) : wide ? (
          <Table
            label={t.events.title}
            head={
              <>
                <Th>{t.events.event}</Th>
                <Th className="w-[210px]">{t.events.sales}</Th>
                <Th right title={t.events.revenueNote} className="max-lg:hidden">
                  {t.events.revenue}
                </Th>
                <Th>
                  <span className="sr-only">{t.common.actions}</span>
                </Th>
              </>
            }
          >
            {shown.map((e) => (
              <Row key={e._id} onOpen={() => navigate(`/events/${e._id}`)} chosen={e._id === id}>
                <Td>
                  <Title event={e} wide />
                </Td>
                <Td>{places(e) > 0 ? <Sold part={sold(e)} whole={places(e)} /> : <span className="text-sm text-soft">{t.events.noTickets}</span>}</Td>
                <Td right className="font-semibold whitespace-nowrap max-lg:hidden">
                  {money(worth(e))}
                </Td>
                <Td right className="w-px whitespace-nowrap">
                  <Link to={`/events/${e._id}/edit`} aria-label={`${t.common.edit}: ${e.title}`} title={t.common.edit} className="press inline-grid size-[38px] place-items-center rounded-full align-middle hover:bg-hollow">
                    <Pencil size={18} strokeWidth={2.2} aria-hidden />
                  </Link>
                  <IconButton icon={Trash2} label={`${t.common.delete}: ${e.title}`} title={t.common.delete} danger onClick={() => doom(e)} className="inline-grid align-middle" />
                </Td>
              </Row>
            ))}
          </Table>
        ) : (
          <Cards label={t.events.title}>
            {shown.map((e) => (
              <li key={e._id}>
                <Link to={`/events/${e._id}`} className="block px-4 py-3.5">
                  <Title event={e} />
                  {places(e) > 0 && <Sold part={sold(e)} whole={places(e)} className="mt-3" />}
                </Link>
              </li>
            ))}
          </Cards>
        )}
        {filtered && shown.length > 0 && (
          <p role="status" className="mt-3 ml-1 text-sm text-soft">
            {t.events.count(shown.length)}
          </p>
        )}
      </Page>

      {id && !editing && id !== "new" && <EventSheet key={id} event={event} live={events} sections={sections.data?.sections ?? []} onClose={close} onDelete={() => event && doom(event)} />}
      {(editing || id === "new") &&
        (!rows || !venues.data || !sections.data || (editing && !event) ? (
          editing && rows && !event ? (
            <EventSheet live={events} sections={[]} onClose={close} onDelete={() => {}} />
          ) : (
            <Shell label={t.common.loading} onClose={close} className="box m-auto rounded-[26px] p-16">
              {events.error || venues.error || sections.error ? <Failed live={events.error ? events : venues.error ? venues : sections} /> : <Holes label={t.common.loading} />}
            </Shell>
          )
        ) : (
          <EventForm
            key={id}
            event={event}
            venues={venues.data.venues}
            sections={sections.data.sections}
            part={(params.get("part") as Part | null) ?? undefined}
            onClose={() => navigate(event ? `/events/${event._id}` : "/events")}
            onSaved={(saved) => {
              toast(event ? t.events.saved : t.events.created);
              navigate(`/events/${saved}`, { replace: true });
            }}
          />
        ))}
      {doomed && (
        <Confirm title={t.events.deleteTitle} action={t.events.deleteAction} stays={sold(doomed) > 0 && t.sold.event} busy={busy} problem={problem} onConfirm={remove} onClose={() => !busy && setDoomed(null)}>
          <p>{t.events.deleteText(doomed.title)}</p>
        </Confirm>
      )}
    </>
  );
}

function Title({ event: e, wide }: { event: EventRow; wide?: boolean }) {
  const { t, f } = useTranslation();
  const when = useWhen();
  const me = useMe();
  return (
    <div className="flex min-w-0 items-center gap-3.5">
      <DateLeaf date={e.date} category={e.category} size={50} faded={isOver(e)} />
      <div className="min-w-0">
        {wide ? (
          <Link to={`/events/${e._id}`} className="line-clamp-2 font-semibold hover:underline">
            {e.title}
          </Link>
        ) : (
          <p className="line-clamp-2 font-semibold">{e.title}</p>
        )}
        <p className="mt-0.5 line-clamp-1 text-sm text-soft">
          {isOver(e) ? f.date(e.date) : `${when(e)}, ${f.time(e.date)}`} · {e.venue_id?.name ?? t.events.noVenue}
        </p>
        {e.owner && e.owner._id !== me._id && <p className="line-clamp-1 text-sm text-soft">{t.events.by(e.owner.name)}</p>}
      </div>
    </div>
  );
}
