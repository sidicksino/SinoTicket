import { Armchair, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ratio, seatPicture } from "../brand/pictures";
import { paperOf, type Paper } from "../brand/tokens";
import { Page } from "../components/AdminLayout";
import { SeatPlan, Stage, type Seat, type SeatState } from "../components/SeatPlan";
import { PageHead } from "../components/ui/Bits";
import { Button, buttonLook } from "../components/ui/Button";
import { Confirm, Dialog } from "../components/ui/Dialog";
import { Input, Select } from "../components/ui/Field";
import { Holes } from "../components/ui/Holes";
import { PosterText } from "../components/ui/Poster";
import { Segments } from "../components/ui/Segments";
import { Failed, Nothing, Problem } from "../components/ui/States";
import { toast } from "../components/ui/Toaster";
import { useTitle, useTranslation } from "../i18n";
import { api, call, convex } from "../lib/api";
import { isOver, needed, type EventRow, type Section } from "../lib/events";
import { number } from "../lib/format";
import { useWidth } from "../lib/hooks";
import { useEvents, useLive, useSections, useVenues } from "../lib/live";
import { mayChange, useMe } from "../lib/me";
import { reason } from "../lib/when";

type Stored = "available" | "reserved" | "booked";
const look: Record<Stored, SeatState> = { available: "free", reserved: "held", booked: "taken" };
type Answer = { total: number; seats: { _id: string; number: number; status: Stored }[] };

/** How many seats are on screen at once. Larger sections come in groups. */
const GROUP = 400;
const MOST = 5000;

/** The seats of one section, drawn the way buyers see them. */
export default function SeatsManager() {
  const { t } = useTranslation();
  const s = t.seats;
  useTitle(s.title);
  const me = useMe();
  const [params, setParams] = useSearchParams();
  const venues = useVenues();
  const sections = useSections();
  const events = useEvents();

  const all = sections.data?.sections ?? [];
  const section = all.find((x) => x._id === params.get("section"));
  const venueId = section?.venue_id?._id ?? params.get("venue") ?? "";
  const venue = venues.data?.venues.find((v) => v._id === venueId);
  const mine = !!venue && mayChange(me, venue);
  const here = all.filter((x) => !venueId || x.venue_id?._id === venueId);
  // Only events that sell this section have anything to show for it.
  const selling = (events.data?.events ?? []).filter((e) => !isOver(e) && section && e.ticket_categories.some((k) => k.section_id === section._id));
  const event = selling.find((e) => e._id === params.get("event"));
  const [dialog, setDialog] = useState<"add" | "clear" | null>(null);

  const go = (next: { venue?: string; section?: string; event?: string }) => setParams(Object.fromEntries(Object.entries(next).filter(([, value]) => value)) as Record<string, string>, { replace: true });
  const failed = [venues, sections].find((live) => live.error || live.silent);
  const ready = !!venues.data && !!sections.data;

  return (
    <Page>
      <PageHead title={s.title}>
        {section && mine && (
          <>
            <Button kind="danger" icon={Trash2} onClick={() => setDialog("clear")} disabled={section.seat_count === 0}>
              {s.clear}
            </Button>
            <Button icon={Plus} onClick={() => setDialog("add")}>
              {s.add}
            </Button>
          </>
        )}
      </PageHead>

      {failed ? (
        <Failed live={failed} className="rounded-panel bg-panel" />
      ) : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <Select label={s.venue} value={venueId} onChange={(e) => go({ venue: e.target.value })} disabled={!ready}>
              <option value="">{s.allVenues}</option>
              {(venues.data?.venues ?? []).map((v) => (
                <option key={v._id} value={v._id}>
                  {v.name}
                </option>
              ))}
            </Select>
            <Select label={s.section} value={section?._id ?? ""} onChange={(e) => go({ section: e.target.value, event: event?._id })} disabled={!here.length}>
              <option value="" disabled>
                {ready && !here.length ? t.sections.none : s.choose}
              </option>
              {here.map((x) => (
                <option key={x._id} value={x._id}>
                  {venueId || !x.venue_id ? x.name : `${x.name}, ${x.venue_id.name}`}
                </option>
              ))}
            </Select>
            <Select label={s.event} value={event?._id ?? ""} onChange={(e) => go({ section: section?._id, event: e.target.value })} disabled={!selling.length}>
              <option value="">{s.noEvent}</option>
              {selling.map((e) => (
                <option key={e._id} value={e._id}>
                  {e.title}
                </option>
              ))}
            </Select>
          </div>

          <div className="in-house overflow-hidden rounded-panel bg-ground">
            {section ? (
              <Plan key={`${section._id}|${event?._id}`} section={section} event={event} mine={mine} owner={venue?.admin_id?.name} onAdd={() => setDialog("add")} />
            ) : (
              <div className="grid min-h-[420px] place-items-center">
                {!ready ? (
                  <Holes label={t.common.loading} />
                ) : (
                  <Nothing title={here.length ? s.choose : t.sections.none} text={here.length ? s.chooseText : t.sections.noneText} picture={seatPicture("mine", "azur")}>
                    {!here.length && (
                      <Link to={`/sections${venueId ? `?venue=${venueId}` : ""}`} className={buttonLook()}>
                        {t.sections.title}
                      </Link>
                    )}
                  </Nothing>
                )}
              </div>
            )}
          </div>
        </>
      )}
      {section && dialog === "add" && <AddSeats section={section} onClose={() => setDialog(null)} />}
      {section && dialog === "clear" && <ClearSeats section={section} sold={(events.data?.events ?? []).some((e) => needed(e, [section._id]))} onClose={() => setDialog(null)} />}
    </Page>
  );
}

function Plan({ section, event, mine, owner, onAdd }: { section: Section; event?: EventRow; mine: boolean; owner?: string; onAdd: () => void }) {
  const { t } = useTranslation();
  const s = t.seats;
  const [group, setGroup] = useState(1);
  const [chosen, setChosen] = useState<string | null>(null);
  /** What was set here. The backend keeps it, but does not send it back with the list. */
  const [set, setSet] = useState<Record<string, Stored>>({});
  const [box, width] = useWidth<HTMLDivElement>();
  const live = useLive<Answer>(api.seats.list, { section_id: section._id, page: group, limit: GROUP, ...(event ? { event_id: event._id } : {}) });
  const total = live.data?.total ?? 0;
  const paper: Paper = event ? paperOf(event.category) : "azur";
  const seats: Seat[] = (live.data?.seats ?? []).map((x) => ({ id: x._id, number: x.number, state: look[x.status !== "available" ? x.status : (set[x._id] ?? "available")] }));
  const seat = seats.find((x) => x.id === chosen);
  const counts = { free: 0, held: 0, taken: 0 };
  for (const x of seats) counts[x.state]++;

  if (live.error || live.silent) return <Failed live={live} className="py-24" />;
  if (live.data && total === 0)
    return (
      <Nothing title={s.none} text={mine ? s.noneText : undefined} picture={seatPicture("free")} className="py-20">
        {mine && (
          <Button icon={Plus} onClick={onAdd}>
            {s.add}
          </Button>
        )}
      </Nothing>
    );

  const inner = Math.min(width - 24, 1000);
  return (
    <div className="grid room:grid-cols-[minmax(0,1fr)_300px]">
      <div ref={box} className="min-w-0 pt-5">
        {width > 0 && (
          <>
            <Stage title={event?.title ?? section.venue_id?.name ?? section.name} paper={paper} width={Math.min(inner, 520)} />
            <div className="mt-6">
              {live.data ? (
                <div className={live.stale ? "opacity-50 transition-opacity" : "transition-opacity"}>
                  <SeatPlan seats={seats} paper={paper} width={inner} chosen={chosen} onChoose={setChosen} />
                </div>
              ) : (
                <div className="grid h-64 place-items-center">
                  <Holes label={t.common.loading} />
                </div>
              )}
            </div>
          </>
        )}
        {total > GROUP && (
          <nav aria-label={s.blocks} className="flex flex-wrap justify-center gap-1.5 px-4 pt-3 pb-1">
            {Array.from({ length: Math.ceil(total / GROUP) }, (_, i) => (
              <button
                key={i}
                type="button"
                aria-current={group === i + 1 || undefined}
                onClick={() => (setGroup(i + 1), setChosen(null))}
                className={`press figures h-9 rounded-[10px] px-3 text-sm font-semibold ${group === i + 1 ? "bg-solid text-on-solid" : "bg-hollow"}`}
              >
                {number(i * GROUP + 1)}–{number(Math.min(total, (i + 1) * GROUP))}
              </button>
            ))}
          </nav>
        )}
        <ul className="flex flex-wrap justify-center gap-x-7 gap-y-2 px-5 pt-3 pb-6 text-sm">
          {(["free", "held", "taken"] as const).map((state) => (
            <li key={state} className="flex items-center gap-2">
              <img src={seatPicture(state)} alt="" style={{ height: 30, width: 30 * ratio.seat }} />
              <span>{s.state[state]}</span>
              {event && total <= GROUP && live.data && <span className="figures font-semibold">{number(counts[state])}</span>}
            </li>
          ))}
        </ul>
      </div>

      <aside className="m-3 rounded-[14px] bg-panel p-5">
        <div className="room:sticky room:top-6">
          <h2 className="text-lg font-bold">{section.name}</h2>
          <p className="figures text-soft">{s.of(total)}</p>
          {event && <p className="mt-0.5 text-sm text-soft">{s.liveNote(event.title)}</p>}
          <div className="mt-5 border-t border-line pt-5">
            {!mine ? (
              <p className="text-soft">{s.locked(owner ?? "?")}</p>
            ) : !seat ? (
              <p className="text-soft">{s.pick}</p>
            ) : (
              <Inspector key={seat.id} seat={seat} paper={paper} byEvent={!!event && live.data?.seats.find((x) => x._id === seat.id)?.status !== "available"} onSet={(status) => setSet((old) => ({ ...old, [seat.id]: status }))} />
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}

function Inspector({ seat, paper, byEvent, onSet }: { seat: Seat; paper: Paper; byEvent: boolean; onSet: (status: Stored) => void }) {
  const { t } = useTranslation();
  const s = t.seats;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const change = async (state: SeatState) => {
    if (busy || state === seat.state) return;
    const status = (Object.keys(look) as Stored[]).find((k) => look[k] === state)!;
    setBusy(true);
    setProblem(null);
    const done = await call(convex.mutation(api.seats.update, { id: seat.id, status }));
    setBusy(false);
    if (done.success) onSet(status);
    else setProblem(reason(done.message, t));
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end gap-4">
        <img src={seatPicture(seat.state === "free" ? "mine" : seat.state, paper)} alt="" style={{ height: 76, width: 76 * ratio.seat }} />
        <div className="pb-1">
          <PosterText cap={30} cut={85} label={s.seat(seat.number)}>
            {String(seat.number)}
          </PosterText>
          <p className="mt-2 font-semibold">{s.state[seat.state]}</p>
        </div>
      </div>
      {/* Sold or held for this event: that is decided by a purchase, not here. */}
      {!byEvent && (
        <>
          <Segments
            label={s.setState}
            value={seat.state}
            onChange={change}
            options={[
              { value: "free", label: s.state.free },
              { value: "held", label: s.state.held },
              { value: "taken", label: s.state.taken },
            ]}
            className={busy ? "opacity-60" : undefined}
          />
          <p className="text-sm text-soft">{s.stateNote}</p>
        </>
      )}
      <Problem>{problem}</Problem>
    </div>
  );
}

function AddSeats({ section, onClose }: { section: Section; onClose: () => void }) {
  const { t } = useTranslation();
  const s = t.seats;
  const [first, setFirst] = useState(String((section.seat_count ?? 0) + 1));
  const [many, setMany] = useState("");
  const [wrong, setWrong] = useState<{ first?: string; many?: string }>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const from = Number(first);
  const count = Number(many);
  const fine = Number.isInteger(from) && from >= 1 && Number.isInteger(count) && count >= 1 && count <= MOST;

  const save = async () => {
    const found = {
      ...(!Number.isInteger(from) || from < 1 ? { first: s.error.first } : {}),
      ...(!Number.isInteger(count) || count < 1 || count > MOST ? { many: s.error.count } : {}),
    };
    setWrong(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setProblem(null);
    // Five thousand seats take a while: this one waits as long as it needs.
    const done = await call(convex.action(api.seats.generate, { section_id: section._id, start_number: from, count }), 0);
    setBusy(false);
    if (!done.success) return setProblem(reason(done.message, t));
    toast(done.generated_count ? s.created(done.generated_count) : s.createdNone);
    onClose();
  };

  return (
    <Dialog
      firm
      width={420}
      title={s.addTitle}
      onClose={() => !busy && onClose()}
      onSubmit={save}
      foot={
        <>
          <Button kind="quiet" onClick={onClose} disabled={busy}>
            {t.common.cancel}
          </Button>
          <Button type="submit" busy={busy} icon={Armchair}>
            {busy ? s.creating : s.create}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-soft">{section.name}</p>
        <div className="grid grid-cols-2 gap-3">
          <Input label={s.first} type="number" min={1} inputMode="numeric" value={first} onChange={(e) => (setFirst(e.target.value), setWrong({ ...wrong, first: undefined }))} error={wrong.first} />
          <Input label={s.howMany} type="number" min={1} max={MOST} inputMode="numeric" value={many} onChange={(e) => (setMany(e.target.value), setWrong({ ...wrong, many: undefined }))} error={wrong.many} autoFocus />
        </div>
        {fine && <p className="text-sm">{s.preview(number(from), number(from + count - 1))}</p>}
        <Problem>{problem}</Problem>
      </div>
    </Dialog>
  );
}

function ClearSeats({ section, sold, onClose }: { section: Section; sold: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const s = t.seats;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const remove = async () => {
    setBusy(true);
    setProblem(null);
    const done = await call(convex.action(api.seats.clearSection, { section_id: section._id }), 0);
    setBusy(false);
    if (!done.success) return setProblem(reason(done.message, t));
    toast(s.cleared);
    onClose();
  };
  return (
    <Confirm title={s.clearTitle} action={section.seat_count ? s.clearAction(section.seat_count) : s.clear} stays={sold && t.sold.seats} busy={busy} problem={problem} onConfirm={remove} onClose={() => !busy && onClose()}>
      <p>{s.clearText(section.seat_count ?? 0, section.name)}</p>
    </Confirm>
  );
}
