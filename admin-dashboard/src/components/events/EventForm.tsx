import { ImagePlus, Plus, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { KINDS } from "../../brand/tokens";
import { useTranslation } from "../../i18n";
import { api, call, convex } from "../../lib/api";
import type { EventRow, Section, Venue } from "../../lib/events";
import { mayChange, useMe } from "../../lib/me";
import { fromFields, number } from "../../lib/format";
import { reason } from "../../lib/when";
import { KindChips } from "../ui/Bits";
import { Button, IconButton } from "../ui/Button";
import { Dialog, Shell } from "../ui/Dialog";
import { Input, Select, TextArea } from "../ui/Field";
import { Segments } from "../ui/Segments";
import { Note, Problem } from "../ui/States";
import { cn } from "../../lib/utils";
import { badParts, check, draftOf, newAct, newTicket, noProblems, payload, type Draft, type DraftAct, type DraftTicket, type Part, type Problems } from "./draft";
import { EventPoster } from "./EventPoster";

const MAX = 10 * 1024 * 1024;

type Props = { event?: EventRow; venues: Venue[]; sections: Section[]; part?: Part; onClose: () => void; onSaved: (id: string) => void };

/** Writes or changes an event. Three short parts instead of one long page, with the poster beside them. */
export function EventForm({ event, venues, sections, part: first = "event", onClose, onSaved }: Props) {
  const { t } = useTranslation();
  const start = useMemo(() => draftOf(event), [event]);
  const [draft, setDraft] = useState<Draft>(start);
  const [file, setFile] = useState<File | null>(null);
  const [part, setPart] = useState<Part>(first);
  const [problems, setProblems] = useState<Problems>(noProblems);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState<"picture" | "event" | null>(null);
  const [leaving, setLeaving] = useState(false);
  const changed = file !== null || JSON.stringify(draft) !== JSON.stringify(start);

  const picture = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (picture && URL.revokeObjectURL(picture)), [picture]);

  // Closing the tab asks too.
  useEffect(() => {
    if (!changed) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [changed]);

  const set = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    // What was changed is no longer wrong.
    setProblems((p) => ({ ...p, event: Object.fromEntries(Object.entries(p.event).filter(([field]) => !(field in patch))) }));
    setFailure(null);
  };
  const close = () => (busy ? undefined : changed ? setLeaving(true) : onClose());

  const own = sections.filter((s) => s.venue_id?._id === draft.venue);
  // People have bought seats: where those are cannot change any more, unless that place no longer exists.
  const venueStays = !!event?.venue_id && event.ticket_categories.some((k) => k.sold > 0);
  const stays = venueStays ? event.ticket_categories.filter((k) => k.sold > 0 && sections.some((s) => s._id === k.section_id)).map((k) => k.category_id) : [];
  const prices = draft.tickets.filter((k) => k.price.trim() !== "" && Number(k.price) >= 0).map((k) => Number(k.price));

  const save = async () => {
    const found = check(draft, sections, t);
    const bad = badParts(found);
    setProblems(found);
    if (bad.length) {
      if (!bad.includes(part)) setPart(bad[0]);
      return;
    }
    setFailure(null);
    let imageUrl = draft.image;
    if (file) {
      setBusy("picture");
      const sent = await upload(file);
      if (!sent) {
        setBusy(null);
        setPart("event");
        return setFailure(t.form.error.upload);
      }
      imageUrl = sent;
    }
    setBusy("event");
    const data = payload(draft, imageUrl);
    const done = await call(event ? convex.mutation(api.events.update, { id: event._id, ...data }) : convex.mutation(api.events.add, data));
    setBusy(null);
    if (done.success) onSaved((done.event as EventRow)._id);
    else setFailure(reason(done.message, t));
  };

  const bad = badParts(problems);
  return (
    <>
      <Shell label={event ? t.form.editTitle : t.form.newTitle} onClose={close} firm className="box m-0 h-dvh max-h-none w-full max-w-none sm:m-auto sm:h-[min(680px,94dvh)] sm:w-[calc(100vw-40px)] sm:max-w-[1060px] sm:rounded-[26px]">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="flex h-full flex-col"
        >
          <header className="flex flex-wrap items-center gap-x-6 gap-y-3 py-3.5 pr-3.5 pl-5 sm:pl-7">
            <h2 className="flex-1 text-xl font-bold">{event ? t.form.editTitle : t.form.newTitle}</h2>
            <Segments
              label={t.form.steps}
              value={part}
              onChange={setPart}
              options={[
                { value: "event", label: t.form.event, bad: bad.includes("event") },
                { value: "tickets", label: t.form.tickets, bad: bad.includes("tickets") },
                { value: "lineup", label: t.form.lineup, bad: bad.includes("lineup") },
              ]}
              className="max-sm:order-last max-sm:w-full max-sm:pr-0 sm:w-[340px]"
            />
            <IconButton icon={X} label={t.common.close} onClick={close} />
          </header>

          <div className="flex min-h-0 flex-1">
            <div className="min-w-0 flex-1 overflow-y-auto px-5 pt-1 pb-6 sm:px-7">
              {part === "event" && <EventPart draft={draft} set={set} problems={problems.event} venues={venues} sections={sections} stays={venueStays} picture={picture ?? draft.image} setFile={setFile} />}
              {part === "tickets" && <TicketsPart draft={draft} problems={problems} sections={own} venue={venues.find((v) => v._id === draft.venue)} stays={stays} set={(tickets) => (set({ tickets }), setProblems((p) => ({ ...p, noTickets: undefined })))} clear={(key) => setProblems((p) => ({ ...p, tickets: Object.fromEntries(Object.entries(p.tickets).filter(([k]) => k !== key)) }))} />}
              {part === "lineup" && <LineupPart acts={draft.acts} problems={problems.acts} set={(acts) => (set({ acts }), setProblems((p) => ({ ...p, acts: {} })))} />}
            </div>
            <aside className="hidden w-[300px] shrink-0 pr-7 pb-6 min-[60rem]:block">
              <p className="mb-1.5 text-sm font-semibold text-soft">{t.form.preview}</p>
              <EventPoster
                title={draft.title.trim() || t.form.title}
                date={draft.day && draft.time ? fromFields(draft.day, draft.time) : null}
                category={draft.category}
                venue={venues.find((v) => v._id === draft.venue)?.name}
                price={prices.length ? Math.min(...prices) : null}
                image={picture ?? draft.image}
                seed={event?._id}
                height={420}
              />
            </aside>
          </div>

          <footer className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2.5 border-t border-line px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-7">
            <div className="min-w-0 flex-1 basis-60 empty:hidden">{failure && <Problem>{failure}</Problem>}</div>
            <Button kind="quiet" onClick={close} disabled={!!busy} className="max-sm:flex-1">
              {t.common.cancel}
            </Button>
            <Button type="submit" busy={!!busy} className="max-sm:flex-1">
              {busy === "picture" ? t.form.uploading : event ? t.common.save : t.form.create}
            </Button>
          </footer>
        </form>
      </Shell>
      {leaving && (
        <Dialog
          title={t.common.leaveTitle}
          onClose={() => setLeaving(false)}
          foot={
            <>
              <Button kind="quiet" onClick={onClose}>
                {t.common.leave}
              </Button>
              <Button onClick={() => setLeaving(false)} autoFocus>
                {t.common.stay}
              </Button>
            </>
          }
        >
          <p>{t.common.leaveText}</p>
        </Dialog>
      )}
    </>
  );
}

/** Convex keeps files itself: ask for a one-time address, send the file there, get its public address. */
async function upload(file: File): Promise<string | null> {
  try {
    const address = await convex.mutation(api.files.generateUploadUrl, {});
    const sent = await fetch(address, { method: "POST", headers: { "Content-Type": file.type }, body: file });
    if (!sent.ok) return null;
    const { storageId } = await sent.json();
    const { imageUrl } = await convex.mutation(api.files.getUrl, { storageId });
    return imageUrl ?? null;
  } catch (error) {
    console.error("Upload failed", error);
    return null;
  }
}

function EventPart({ draft, set, problems, venues, sections, stays, picture, setFile }: { draft: Draft; set: (patch: Partial<Draft>) => void; problems: Problems["event"]; venues: Venue[]; sections: Section[]; stays: boolean; picture: string | null; setFile: (file: File | null) => void }) {
  const { t } = useTranslation();
  const chooser = useRef<HTMLInputElement>(null);
  const [wrong, setWrong] = useState<string | null>(null);

  const choose = async (file?: File) => {
    if (!file) return;
    if (file.size > MAX) return setWrong(t.form.error.pictureBig);
    try {
      const bitmap = await createImageBitmap(file);
      bitmap.close();
      setWrong(null);
      setFile(file);
    } catch {
      setWrong(t.form.error.picture);
    }
  };

  /** Sections belong to a venue: elsewhere they do not exist. */
  const move = (venue: string) => {
    const there = new Set(sections.filter((s) => s.venue_id?._id === venue).map((s) => s._id));
    set({ venue, tickets: draft.tickets.map((k) => (k.section && !there.has(k.section) ? { ...k, section: "" } : k)) });
  };

  return (
    <div className="flex flex-col gap-4">
      <Input label={t.form.title} value={draft.title} onChange={(e) => set({ title: e.target.value })} error={problems.title} placeholder={t.form.titleHint} autoFocus={!draft.title} maxLength={120} />
      <div>
        <p className="mx-0.5 text-sm font-semibold">{t.form.kind}</p>
        <div className="no-scrollbar -mx-5 overflow-x-auto px-5 sm:-mx-7 sm:px-7">
          <KindChips label={t.form.kind} kinds={KINDS} value={draft.category} onChange={(category) => set({ category })} invalid={!!problems.category} className="w-max" />
        </div>
        {problems.category && (
          <p role="alert" className="mx-0.5 mt-1.5 text-xs font-semibold text-bad">
            {problems.category}
          </p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-[1fr_0.8fr_1.6fr]">
        <Input label={t.form.day} type="date" value={draft.day} onChange={(e) => set({ day: e.target.value })} error={problems.day} />
        <Input label={t.form.time} type="time" value={draft.time} onChange={(e) => set({ time: e.target.value })} error={problems.time} hint={t.form.timeHint} />
        <Select label={t.form.venue} value={draft.venue} onChange={(e) => move(e.target.value)} disabled={stays} hint={stays ? t.form.venueStays : undefined} error={problems.venue} className="max-sm:col-span-2">
          <option value="" disabled>
            {t.form.chooseVenue}
          </option>
          {venues.map((v) => (
            <option key={v._id} value={v._id}>
              {v.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="grid gap-3.5 sm:grid-cols-[210px_minmax(0,1fr)]">
        <div className="flex flex-col gap-1.5">
          <p className="mx-0.5 text-sm font-semibold">{t.form.picture}</p>
          <input ref={chooser} type="file" accept="image/jpeg,image/png,image/webp,image/avif" tabIndex={-1} aria-hidden className="sr-only" onChange={(e) => (choose(e.target.files?.[0]), (e.target.value = ""))} />
          {picture ? (
            <div className="relative h-[118px] overflow-hidden rounded-control bg-hollow">
              <img src={picture} alt="" className="size-full object-cover" />
              <div className="absolute inset-x-2 bottom-2 flex gap-1.5">
                <button type="button" onClick={() => chooser.current?.click()} className="press h-9 flex-1 rounded-[10px] bg-panel text-sm font-semibold">
                  {t.form.changePicture}
                </button>
                <button type="button" aria-label={t.form.removePicture} title={t.form.removePicture} onClick={() => (setFile(null), set({ image: null }))} className="press grid size-9 place-items-center rounded-[10px] bg-panel">
                  <Trash2 size={16} strokeWidth={2.3} aria-hidden />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => chooser.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => (e.preventDefault(), choose(e.dataTransfer.files[0]))}
              className="press flex h-[118px] flex-col items-center justify-center gap-2 rounded-control border-[1.5px] border-dashed border-faint text-sm font-semibold hover:border-text"
            >
              <ImagePlus size={22} strokeWidth={2.1} aria-hidden />
              {t.form.choosePicture}
            </button>
          )}
          {wrong && (
            <p role="alert" className="mx-0.5 text-xs font-semibold text-bad">
              {wrong}
            </p>
          )}
        </div>
        <TextArea label={t.form.description} value={draft.description} onChange={(e) => set({ description: e.target.value })} error={problems.description} className="[&_textarea]:h-[118px]" />
      </div>
      <p className="-mt-1.5 text-xs text-soft">{t.form.pictureHint}</p>
    </div>
  );
}

const line = "grid items-start gap-2 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1.25fr)_132px_84px_38px]";

function TicketsPart({ draft, problems, sections, venue, stays, set, clear }: { draft: Draft; problems: Problems; sections: Section[]; venue?: Venue; stays: string[]; set: (tickets: DraftTicket[]) => void; clear: (key: string) => void }) {
  const me = useMe();
  const { t } = useTranslation();
  const change = (key: string, patch: Partial<DraftTicket>) => {
    clear(key);
    set(draft.tickets.map((k) => (k.key === key ? { ...k, ...patch } : k)));
  };
  const total = draft.tickets.reduce((n, k) => n + (Number(k.quantity) || 0), 0);

  /** What you sell are the seats of a section, so it says how many tickets there are. */
  const choose = async (ticket: DraftTicket, id: string) => {
    const section = sections.find((s) => s._id === id);
    if (!section) return change(ticket.key, { section: "" });
    const name = ticket.name.trim() ? {} : { name: section.name };
    // Sections from the first version do not know how many seats they have.
    const seats = section.seat_count ?? ((await call(convex.query(api.seats.list, { section_id: id, limit: 1000 }))).total as number | undefined) ?? 0;
    change(ticket.key, { section: id, quantity: String(seats), ...name });
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-soft">
        {t.form.ticketsHint} {draft.tickets.some((k) => k.sold > 0) && t.form.kindStays}
      </p>
      {!draft.venue ? (
        <Note tone="warn">{t.form.chooseVenueFirst}</Note>
      ) : (
        !sections.length && (
          <Note tone="warn">
            {t.form.noSections}{" "}
            {mayChange(me, venue) ? (
              <Link to={`/sections?venue=${draft.venue}`} target="_blank" className="font-semibold underline">
                {t.form.toSections}
              </Link>
            ) : (
              t.form.notYours
            )}
          </Note>
        )
      )}
      <div>
        <div aria-hidden className={cn(line, "mb-1.5 text-sm font-semibold max-sm:hidden")}>
          <span className="ml-0.5">{t.form.section}</span>
          <span className="ml-0.5">{t.form.name}</span>
          <span className="ml-0.5">{t.form.price}</span>
          <span className="ml-0.5">{t.form.count}</span>
        </div>
        <ul className="flex flex-col gap-2.5">
          {draft.tickets.map((ticket) => {
            const wrong = problems.tickets[ticket.key] ?? {};
            const fixed = stays.includes(ticket.key);
            return (
              <li key={ticket.key} className={cn(line, "max-sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_38px] max-sm:border-t max-sm:border-line max-sm:pt-3 max-sm:first:border-0 max-sm:first:pt-0")}>
                <Select bare label={t.form.section} value={ticket.section} onChange={(e) => choose(ticket, e.target.value)} disabled={!sections.length || fixed} error={wrong.section} hint={ticket.sold ? t.form.soldOf(ticket.sold) : !ticket.section && sections.length ? t.events.noSection : undefined} className="max-sm:col-span-2">
                  <option value="">{t.form.chooseSection}</option>
                  {sections.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name}
                      {s.seat_count !== undefined && ` (${s.seat_count})`}
                    </option>
                  ))}
                </Select>
                <Input bare label={t.form.name} placeholder={t.form.name} value={ticket.name} onChange={(e) => change(ticket.key, { name: e.target.value })} error={wrong.name} className="max-sm:col-span-3 max-sm:row-start-2" />
                <Input bare label={t.form.price} placeholder="0" type="number" min={0} inputMode="numeric" suffix="FCFA" value={ticket.price} onChange={(e) => change(ticket.key, { price: e.target.value })} error={wrong.price} className="max-sm:row-start-3" />
                <Input bare label={t.form.count} placeholder={t.form.count} type="number" min={1} inputMode="numeric" value={ticket.quantity} readOnly={!!ticket.section} onChange={(e) => change(ticket.key, { quantity: e.target.value })} error={wrong.quantity} className={cn("max-sm:col-span-2 max-sm:row-start-3", ticket.section && "[&_input]:bg-transparent [&_input]:border-line")} />
                <IconButton icon={Trash2} label={t.form.removeTicket} disabled={draft.tickets.length === 1 || ticket.sold > 0} onClick={() => set(draft.tickets.filter((k) => k.key !== ticket.key))} className="mt-[3px] max-sm:col-start-3 max-sm:row-start-1" />
              </li>
            );
          })}
        </ul>
      </div>
      {problems.noTickets && <Problem>{problems.noTickets}</Problem>}
      <div className="flex items-center justify-between gap-4">
        <Button kind="quiet" size="sm" icon={Plus} onClick={() => set([...draft.tickets, newTicket()])}>
          {t.form.addTicket}
        </Button>
        <span className="figures font-semibold">{t.form.total(total)}</span>
      </div>
    </div>
  );
}

function LineupPart({ acts, problems, set }: { acts: DraftAct[]; problems: Problems["acts"]; set: (acts: DraftAct[]) => void }) {
  const { t } = useTranslation();
  const change = (key: string, patch: Partial<DraftAct>) => set(acts.map((a) => (a.key === key ? { ...a, ...patch } : a)));
  return (
    <div className="flex flex-col gap-4">
      <p className="text-soft">{t.form.noActs}</p>
      {acts.length > 0 && (
        <ul className="flex flex-col gap-2.5">
          {acts.map((act, i) => (
            <li key={act.key} className="grid grid-cols-[112px_minmax(0,1fr)_38px] items-start gap-2">
              <Input bare label={t.form.time} type="time" value={act.time} onChange={(e) => change(act.key, { time: e.target.value })} error={problems[act.key] && !act.time ? t.form.error.time : undefined} />
              <Input bare label={t.form.act} placeholder={t.form.act} value={act.name} onChange={(e) => change(act.key, { name: e.target.value })} error={problems[act.key] && !act.name.trim() ? problems[act.key] : undefined} autoFocus={i === acts.length - 1 && !act.name} />
              <IconButton icon={Trash2} label={t.form.removeAct} onClick={() => set(acts.filter((a) => a.key !== act.key))} className="mt-[3px]" />
            </li>
          ))}
        </ul>
      )}
      <Button kind="quiet" size="sm" icon={Plus} onClick={() => set([...acts, newAct()])} className="self-start">
        {t.form.addAct}
      </Button>
      <p className="sr-only" aria-live="polite">
        {number(acts.length)}
      </p>
    </div>
  );
}
