import { ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Page } from "../components/AdminLayout";
import { DateLeaf, Meter, PageHead } from "../components/ui/Bits";
import { Button, IconButton } from "../components/ui/Button";
import { Confirm, Dialog } from "../components/ui/Dialog";
import { Input } from "../components/ui/Field";
import { Failed, Nothing, Problem } from "../components/ui/States";
import { BoneRows, Cards, Row, Table, Td, Th } from "../components/ui/Table";
import { toast } from "../components/ui/Toaster";
import { useTitle, useTranslation } from "../i18n";
import { api, call, convex } from "../lib/api";
import { isOver, needed, type EventRow, type Venue } from "../lib/events";
import { number } from "../lib/format";
import { useWide } from "../lib/hooks";
import { useEvents, useSections, useVenues } from "../lib/live";
import { mayChange, useMe } from "../lib/me";
import { reason, useWhen } from "../lib/when";

type Rich = Venue & { sections: number; seats: number; coming: EventRow[]; sold: boolean; mine: boolean; theirs: string | null };

/** Where things happen. A venue is ready once it has sections, and its sections have seats. */
export default function VenuesManager() {
  const { t } = useTranslation();
  const v = t.venues;
  useTitle(v.title);
  const navigate = useNavigate();
  const me = useMe();
  const wide = useWide();
  const venues = useVenues();
  const sections = useSections();
  const events = useEvents();
  const [form, setForm] = useState<Rich | "new" | null>(null);
  const [doomed, setDoomed] = useState<Rich | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const rows = useMemo<Rich[] | undefined>(
    () =>
      venues.data?.venues
        .map((venue) => {
          const own = (sections.data?.sections ?? []).filter((s) => s.venue_id?._id === venue._id);
          const here = (events.data?.events ?? []).filter((e) => e.venue_id?._id === venue._id);
          return {
            ...venue,
            sections: own.length,
            seats: own.reduce((n, s) => n + (s.seat_count ?? 0), 0),
            coming: here.filter((e) => !isOver(e)),
            sold: here.some((e) => needed(e)),
            mine: mayChange(me, venue),
            theirs: venue.admin_id && venue.admin_id._id !== me._id ? venue.admin_id.name : null,
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name)),
    [venues.data, sections.data, events.data, me],
  );
  const ready = !!sections.data && !!events.data;

  const remove = async () => {
    if (!doomed) return;
    setBusy(true);
    const done = await call(convex.mutation(api.venues.remove, { id: doomed._id }));
    setBusy(false);
    if (!done.success) return setProblem(reason(done.message, t));
    setDoomed(null);
    toast(v.deleted);
  };
  const doom = (venue: Rich) => {
    setProblem(null);
    setDoomed(venue);
  };
  const open = (venue: Rich) => navigate(`/sections?venue=${venue._id}`);

  return (
    <Page>
      <PageHead title={v.title}>
        <Button icon={Plus} onClick={() => setForm("new")}>
          {v.create}
        </Button>
      </PageHead>

      {venues.error || venues.silent ? (
        <Failed live={venues} className="rounded-panel bg-panel" />
      ) : !rows ? (
        <BoneRows rows={4} />
      ) : !rows.length ? (
        <div className="rounded-panel bg-panel">
          <Nothing title={v.none} text={v.noneText}>
            <Button onClick={() => setForm("new")}>{v.create}</Button>
          </Nothing>
        </div>
      ) : wide ? (
        <Table
          label={v.title}
          head={
            <>
              <Th>{v.venue}</Th>
              <Th className="w-[220px]">{v.seats}</Th>
              <Th className="max-lg:hidden">{v.next}</Th>
              <Th>
                <span className="sr-only">{t.common.actions}</span>
              </Th>
            </>
          }
        >
          {rows.map((venue) => (
            <Row key={venue._id} onOpen={() => open(venue)}>
              <Td className="py-3.5">
                <Link to={`/sections?venue=${venue._id}`} className="font-semibold hover:underline">
                  {venue.name}
                </Link>
                <p className="mt-0.5 text-sm text-soft">{venue.location}</p>
                {venue.theirs && <p className="mt-0.5 text-sm text-soft">{t.sections.locked(venue.theirs)}</p>}
              </Td>
              <Td>{ready && <Seats venue={venue} />}</Td>
              <Td className="max-lg:hidden">{ready && <Next event={venue.coming[0]} />}</Td>
              <Td right className="w-px whitespace-nowrap">
                {venue.mine && (
                  <>
                    <IconButton icon={Pencil} label={`${t.common.edit}: ${venue.name}`} title={t.common.edit} onClick={() => setForm(venue)} className="inline-grid align-middle" />
                    <IconButton icon={Trash2} label={`${t.common.delete}: ${venue.name}`} title={t.common.delete} danger onClick={() => doom(venue)} className="inline-grid align-middle" />
                  </>
                )}
              </Td>
            </Row>
          ))}
        </Table>
      ) : (
        <Cards label={v.title}>
          {rows.map((venue) => (
            <li key={venue._id} className="px-4 py-4">
              <Link to={`/sections?venue=${venue._id}`} className="flex items-center gap-3">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{venue.name}</span>
                  <span className="mt-0.5 block text-sm text-soft">{venue.location}</span>
                </span>
                <ChevronRight size={19} strokeWidth={2.3} aria-hidden className="shrink-0 text-faint" />
              </Link>
              {ready && <Seats venue={venue} className="mt-3" />}
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="min-w-0 truncate text-sm text-soft">{venue.theirs ? t.sections.locked(venue.theirs) : ready ? <NextLine event={venue.coming[0]} /> : null}</span>
                {venue.mine && (
                  <span className="flex shrink-0">
                    <IconButton icon={Pencil} label={`${t.common.edit}: ${venue.name}`} onClick={() => setForm(venue)} />
                    <IconButton icon={Trash2} label={`${t.common.delete}: ${venue.name}`} danger onClick={() => doom(venue)} />
                  </span>
                )}
              </div>
            </li>
          ))}
        </Cards>
      )}

      {form && <VenueForm venue={form === "new" ? undefined : form} onClose={() => setForm(null)} />}
      {doomed && (
        <Confirm title={v.deleteTitle} action={v.deleteAction} stays={doomed.sold && t.sold.venue} busy={busy} problem={problem} onConfirm={remove} onClose={() => !busy && setDoomed(null)}>
          <p>{v.deleteText(doomed.name)}</p>
          {doomed.coming.length > 0 && <p className="font-semibold">{v.deleteEvents(doomed.coming.length)}</p>}
          {doomed.sections > 0 && <p className="font-semibold">{v.deleteSections(doomed.sections)}</p>}
        </Confirm>
      )}
    </Page>
  );
}

function Seats({ venue, className }: { venue: Rich; className?: string }) {
  const { t } = useTranslation();
  return (
    <div className={className}>
      <div className="figures mb-1.5 flex justify-between gap-3 text-sm">
        <span className="font-semibold">{t.venues.ofCapacity(number(venue.seats), number(venue.capacity))}</span>
        <span className="text-soft">{t.venues.sectionsOf(venue.sections)}</span>
      </div>
      <Meter part={venue.seats} whole={venue.capacity} />
    </div>
  );
}

function Next({ event }: { event?: EventRow }) {
  const { t } = useTranslation();
  const when = useWhen();
  if (!event) return <span className="text-sm text-soft">{t.venues.noNext}</span>;
  return (
    <Link to={`/events/${event._id}`} className="group flex items-center gap-3">
      <DateLeaf date={event.date} category={event.category} size={42} />
      <span className="min-w-0">
        <span className="line-clamp-1 font-medium group-hover:underline">{event.title}</span>
        <span className="text-sm text-soft">{when(event)}</span>
      </span>
    </Link>
  );
}

function NextLine({ event }: { event?: EventRow }) {
  const { t } = useTranslation();
  const when = useWhen();
  return <>{event ? `${when(event)}: ${event.title}` : t.venues.noNext}</>;
}

function VenueForm({ venue, onClose }: { venue?: Venue; onClose: () => void }) {
  const { t } = useTranslation();
  const v = t.venues;
  const [name, setName] = useState(venue?.name ?? "");
  const [location, setLocation] = useState(venue?.location ?? "");
  const [capacity, setCapacity] = useState(venue ? String(venue.capacity) : "");
  const [wrong, setWrong] = useState<{ name?: string; location?: string; capacity?: string }>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const seats = Number(capacity);
    const found = {
      ...(name.trim().length < 2 ? { name: v.error.name } : {}),
      ...(location.trim().length < 5 ? { location: v.error.location } : {}),
      ...(!Number.isInteger(seats) || seats < 1 ? { capacity: v.error.capacity } : {}),
    };
    setWrong(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setProblem(null);
    const data = { name: name.trim(), location: location.trim(), capacity: seats };
    const done = await call(venue ? convex.mutation(api.venues.update, { id: venue._id, ...data }) : convex.mutation(api.venues.add, data));
    setBusy(false);
    if (!done.success) return setProblem(reason(done.message, t));
    toast(venue ? v.saved : v.created);
    onClose();
  };

  return (
    <Dialog
      firm
      title={venue ? v.editTitle : v.create}
      onClose={() => !busy && onClose()}
      onSubmit={save}
      foot={
        <>
          <Button kind="quiet" onClick={onClose} disabled={busy}>
            {t.common.cancel}
          </Button>
          <Button type="submit" busy={busy}>
            {t.common.save}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Input label={v.name} value={name} onChange={(e) => (setName(e.target.value), setWrong({ ...wrong, name: undefined }))} error={wrong.name} autoFocus />
        <Input label={v.location} hint={v.locationHint} value={location} onChange={(e) => (setLocation(e.target.value), setWrong({ ...wrong, location: undefined }))} error={wrong.location} />
        <Input label={v.capacity} type="number" min={1} inputMode="numeric" suffix={v.capacityUnit} value={capacity} onChange={(e) => (setCapacity(e.target.value), setWrong({ ...wrong, capacity: undefined }))} error={wrong.capacity} className="[&_input]:pr-20" />
        <Problem>{problem}</Problem>
      </div>
    </Dialog>
  );
}
