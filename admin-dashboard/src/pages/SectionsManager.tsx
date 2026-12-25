import { Armchair, CornerDownRight, Lock, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Page } from "../components/AdminLayout";
import { PageHead } from "../components/ui/Bits";
import { Button, buttonLook, IconButton } from "../components/ui/Button";
import { Confirm, Dialog } from "../components/ui/Dialog";
import { Input, Select, TextArea } from "../components/ui/Field";
import { Failed, Nothing, Problem } from "../components/ui/States";
import { BoneRows } from "../components/ui/Table";
import { toast } from "../components/ui/Toaster";
import { useTitle, useTranslation } from "../i18n";
import { api, call, convex } from "../lib/api";
import { isOver, needed, type Section, type Venue } from "../lib/events";
import { useEvents, useSections, useVenues } from "../lib/live";
import { mayChange, useMe } from "../lib/me";
import { reason } from "../lib/when";

type Group = { id: string; venue?: Venue; sections: { section: Section; depth: number }[]; mine: boolean };

/** Sections in the order of the hall: each one followed by those that are part of it. */
function inOrder(sections: Section[]) {
  const names = [...sections].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const ids = new Set(names.map((s) => s._id));
  const out: { section: Section; depth: number }[] = [];
  const add = (list: Section[], depth: number) => {
    for (const section of list) {
      out.push({ section, depth });
      add(names.filter((s) => s.parent_section_id === section._id), depth + 1);
    }
  };
  add(names.filter((s) => !s.parent_section_id || !ids.has(s.parent_section_id)), 0);
  return out;
}

export default function SectionsManager() {
  const { t } = useTranslation();
  const s = t.sections;
  useTitle(s.title);
  const me = useMe();
  const [params, setParams] = useSearchParams();
  const chosen = params.get("venue") ?? "";
  const venues = useVenues();
  const sections = useSections();
  const events = useEvents();
  const [form, setForm] = useState<{ section?: Section; venue?: string } | null>(null);
  const [doomed, setDoomed] = useState<Section | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const all = sections.data?.sections;
  const groups = useMemo<Group[] | undefined>(() => {
    if (!venues.data || !all) return undefined;
    const known = [...venues.data.venues].sort((a, b) => a.name.localeCompare(b.name));
    const list: Group[] = known.map((venue) => ({ id: venue._id, venue, sections: inOrder(all.filter((x) => x.venue_id?._id === venue._id)), mine: mayChange(me, venue) }));
    const lost = all.filter((x) => !x.venue_id || !known.some((v) => v._id === x.venue_id!._id));
    if (lost.length) list.push({ id: "lost", sections: inOrder(lost), mine: false });
    return chosen ? list.filter((g) => g.id === chosen) : list;
  }, [venues.data, all, chosen, me]);

  const below = (section: Section): Section[] => (all ?? []).filter((x) => x.parent_section_id === section._id).flatMap((x) => [x, ...below(x)]);
  const gone = doomed ? [doomed, ...below(doomed)] : [];
  const seats = gone.reduce((n, x) => n + (x.seat_count ?? 0), 0);
  const selling = (events.data?.events ?? []).filter((e) => !isOver(e) && e.ticket_categories.some((k) => gone.some((x) => x._id === k.section_id)));
  const sold = (events.data?.events ?? []).some((e) => needed(e, gone.map((x) => x._id)));

  const remove = async () => {
    if (!doomed) return;
    setBusy(true);
    const done = await call(convex.mutation(api.sections.remove, { id: doomed._id }));
    setBusy(false);
    if (!done.success) return setProblem(reason(done.message, t));
    setDoomed(null);
    toast(s.deleted);
  };

  const mine = (venues.data?.venues ?? []).filter((v) => mayChange(me, v));
  const failed = [venues, sections].find((live) => live.error || live.silent);

  return (
    <Page>
      <PageHead title={s.title}>
        <Button icon={Plus} onClick={() => setForm({ venue: chosen })} disabled={!mine.length}>
          {s.create}
        </Button>
      </PageHead>
      {!!venues.data?.venues.length && (
        <Select bare label={s.venue} value={chosen} onChange={(e) => setParams(e.target.value ? { venue: e.target.value } : {}, { replace: true })} className="mb-6 sm:w-[320px]">
          <option value="">{s.allVenues}</option>
          {[...venues.data.venues]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((v) => (
              <option key={v._id} value={v._id}>
                {v.name}
              </option>
            ))}
        </Select>
      )}

      {failed ? (
        <Failed live={failed} className="rounded-panel bg-panel" />
      ) : !groups ? (
        <BoneRows />
      ) : !groups.length ? (
        <div className="rounded-panel bg-panel">
          <Nothing title={s.none} text={s.noVenueYet}>
            <Link to="/venues" className={buttonLook()}>
              {t.venues.title}
            </Link>
          </Nothing>
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {groups.map((group) => (
            <section key={group.id}>
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 className="text-xl font-bold">{group.venue?.name ?? s.orphan}</h2>
                {group.venue?.admin_id && group.venue.admin_id._id !== me._id && (
                  <span className="flex items-center gap-1.5 text-sm text-soft">
                    {!group.mine && <Lock size={14} strokeWidth={2.4} aria-hidden />}
                    {s.locked(group.venue.admin_id.name)}
                  </span>
                )}
              </div>
              <div className="overflow-hidden rounded-panel bg-panel">
                {!group.sections.length ? (
                  groups.length === 1 ? (
                    <Nothing title={s.none} text={s.noneText}>
                      {group.mine && <Button onClick={() => setForm({ venue: group.id })}>{s.create}</Button>}
                    </Nothing>
                  ) : (
                    <div className="flex min-h-[60px] items-center justify-between gap-4 px-5 py-2.5">
                      <span className="text-soft">{s.none}</span>
                      {group.mine && (
                        <Button kind="quiet" size="sm" icon={Plus} onClick={() => setForm({ venue: group.id })}>
                          {s.create}
                        </Button>
                      )}
                    </div>
                  )
                ) : (
                  <ul>
                    {group.sections.map(({ section, depth }) => (
                      <li key={section._id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line py-2.5 pr-3 pl-5 first:border-0" style={{ paddingLeft: 20 + depth * 28 }}>
                        {depth > 0 && <CornerDownRight size={17} strokeWidth={2.2} aria-hidden className="shrink-0 text-faint" />}
                        <div className="min-w-0 flex-1 basis-36">
                          <p className="font-semibold">{section.name}</p>
                          {section.description && <p className="text-sm text-soft">{section.description}</p>}
                        </div>
                        <Link to={`/seats?section=${section._id}`} className={buttonLook("quiet", "sm", "figures")}>
                          <Armchair size={16} strokeWidth={2.3} aria-hidden />
                          {section.seat_count === undefined ? s.openSeats : section.seat_count ? s.seatsOf(section.seat_count) : s.noSeats}
                        </Link>
                        {group.mine && (
                          <span className="flex">
                            <IconButton icon={Pencil} label={`${t.common.edit}: ${section.name}`} title={t.common.edit} onClick={() => setForm({ section })} />
                            <IconButton
                              icon={Trash2}
                              label={`${t.common.delete}: ${section.name}`}
                              title={t.common.delete}
                              danger
                              onClick={() => {
                                setProblem(null);
                                setDoomed(section);
                              }}
                            />
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ))}
        </div>
      )}

      {form && <SectionForm section={form.section} venue={form.venue} venues={mine} sections={all ?? []} onClose={() => setForm(null)} />}
      {doomed && (
        <Confirm title={s.deleteTitle} action={s.deleteAction} stays={sold && t.sold.seats} busy={busy} problem={problem} onConfirm={remove} onClose={() => !busy && setDoomed(null)}>
          <p>{s.deleteText(doomed.name)}</p>
          {gone.length > 1 && <p className="font-semibold">{s.deleteChildren(gone.slice(1).map((x) => x.name).join(", "))}</p>}
          {seats > 0 && <p className="font-semibold">{s.deleteSeats(seats)}</p>}
          {selling.length > 0 && <p className="font-semibold">{s.deleteSelling(selling.map((e) => e.title).join(", "))}</p>}
        </Confirm>
      )}
    </Page>
  );
}

function SectionForm({ section, venue: first, venues, sections, onClose }: { section?: Section; venue?: string; venues: Venue[]; sections: Section[]; onClose: () => void }) {
  const { t } = useTranslation();
  const s = t.sections;
  const [venue, setVenue] = useState(section?.venue_id?._id ?? (venues.some((v) => v._id === first) ? first! : venues.length === 1 ? venues[0]._id : ""));
  const [parent, setParent] = useState(section?.parent_section_id ?? "");
  const [name, setName] = useState(section?.name ?? "");
  const [description, setDescription] = useState(section?.description ?? "");
  const [wrong, setWrong] = useState<{ name?: string; venue?: string }>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const others = sections.filter((x) => x.venue_id?._id === venue && x._id !== section?._id);

  const save = async () => {
    const clean = name.trim();
    const found = {
      ...(!clean ? { name: s.error.name } : clean.length > 100 ? { name: s.error.long } : others.some((x) => x.name.toLowerCase() === clean.toLowerCase()) ? { name: s.error.same } : {}),
      ...(!venue ? { venue: s.error.venue } : {}),
    };
    setWrong(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setProblem(null);
    const done = await call(
      section
        ? convex.mutation(api.sections.update, { id: section._id, name: clean, description: description.trim() })
        : convex.mutation(api.sections.add, { name: clean, description: description.trim(), venue_id: venue, parent_section_id: parent || null }),
    );
    setBusy(false);
    if (!done.success) return setProblem(reason(done.message, t));
    toast(section ? s.saved : s.created);
    onClose();
  };

  return (
    <Dialog
      firm
      title={section ? s.editTitle : s.create}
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
        {/* Where a section belongs is decided once: the backend cannot move it. */}
        {!section && (
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
            <Select
              label={s.venue}
              value={venue}
              onChange={(e) => {
                setVenue(e.target.value);
                setParent("");
                setWrong({ ...wrong, venue: undefined });
              }}
              error={wrong.venue}
            >
              <option value="" disabled>
                {s.chooseVenue}
              </option>
              {venues.map((v) => (
                <option key={v._id} value={v._id}>
                  {v.name}
                </option>
              ))}
            </Select>
            <Select label={s.parent} value={parent} onChange={(e) => setParent(e.target.value)} disabled={!others.length}>
              <option value="">{s.parentNone}</option>
              {others.map((x) => (
                <option key={x._id} value={x._id}>
                  {x.name}
                </option>
              ))}
            </Select>
          </div>
        )}
        <Input label={s.name} value={name} onChange={(e) => (setName(e.target.value), setWrong({ ...wrong, name: undefined }))} error={wrong.name} autoFocus />
        <TextArea label={s.description} hint={s.descriptionHint} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        <Problem>{problem}</Problem>
      </div>
    </Dialog>
  );
}
