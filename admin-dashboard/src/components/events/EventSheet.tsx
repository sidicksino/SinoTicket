import { Armchair, MapPin, Pencil, Ticket as TicketIcon, Trash2, TriangleAlert, X } from "lucide-react";
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { paperOf, papers } from "../../brand/tokens";
import { useTranslation } from "../../i18n";
import { places, rounded, share, sold, worth, type EventRow, type Section, type TicketKind } from "../../lib/events";
import { money, number, shortMoney } from "../../lib/format";
import { useMe } from "../../lib/me";
import { useWhen } from "../../lib/when";
import { Meter } from "../ui/Bits";
import { Button, buttonLook, IconButton } from "../ui/Button";
import { Shell } from "../ui/Dialog";
import { PosterText, PosterTitle } from "../ui/Poster";
import { Print } from "../ui/Print";
import { Failed, Nothing } from "../ui/States";
import { Holes } from "../ui/Holes";
import { Ticket } from "../ui/Ticket";
import type { Live } from "../../lib/live";

const beside = "sheet mr-0 ml-auto h-dvh max-h-none w-full max-w-[560px] sm:rounded-l-[26px]";

type Props = { event?: EventRow; live: Live<unknown>; sections: Section[]; onClose: () => void; onDelete: () => void };

/** One event, on its own paper, beside the list. */
export function EventSheet({ event, live, sections, onClose, onDelete }: Props) {
  const { t, f } = useTranslation();
  const when = useWhen();
  const me = useMe();

  if (!event)
    return (
      <Shell label={t.events.one} onClose={onClose} className={beside}>
        <div className="flex justify-end p-3">
          <IconButton icon={X} label={t.common.close} onClick={onClose} />
        </div>
        <div className="grid min-h-[60dvh] place-items-center">
          {live.error || live.silent ? (
            <Failed live={live} />
          ) : live.loading ? (
            <Holes label={t.common.loading} />
          ) : (
            <Nothing title={t.events.gone} text={t.events.goneText}>
              <Button onClick={onClose}>{t.events.back}</Button>
            </Nothing>
          )}
        </div>
      </Shell>
    );

  const total = places(event);
  const gone = sold(event);
  const first = event.ticket_categories.find((k) => k.section_id)?.section_id;
  return (
    <Shell label={event.title} onClose={onClose} className={`${beside} on-paper`} style={{ "--paper": papers[paperOf(event.category)] } as CSSProperties}>
      <div className="flex h-full flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="sticky top-0 z-10 flex items-center justify-between gap-4 bg-ground py-3 pr-3 pl-5 sm:pl-6">
            <span className="font-semibold">
              {when(event)} · {t.kinds[event.category as "Music"] ?? event.category}
            </span>
            <IconButton icon={X} label={t.common.close} onClick={onClose} className="bg-panel hover:bg-panel" autoFocus />
          </div>
          <div className="px-5 sm:px-6">
            <PosterTitle as="h2" maxLines={3} maxCap={72}>
              {event.title}
            </PosterTitle>
            <div className="mt-5 flex items-stretch border-y-[2.5px] border-text">
              <div className="flex-1 py-3">
                <PosterText cap={21} cut={85} label={f.longDay(event.date)}>
                  {f.posterDay(event.date)}
                </PosterText>
              </div>
              <div className="border-l-[2.5px] border-text py-3 pl-4">
                <PosterText cap={21} cut={85}>
                  {f.time(event.date)}
                </PosterText>
              </div>
            </div>
            <p className="mt-3 flex items-start gap-2 font-semibold">
              <MapPin size={18} strokeWidth={2.4} aria-hidden className="mt-0.5 shrink-0" />
              {event.venue_id ? `${event.venue_id.name}, ${event.venue_id.location}` : t.events.noVenue}
            </p>
            {event.owner && event.owner._id !== me._id && <p className="mt-1 text-sm font-medium">{t.events.by(event.owner.name)}</p>}
          </div>
          <Print src={event.imageUrl} category={event.category} seed={event._id} height={220} melt={50} label={t.events.picture(event.title)} />

          <div className="relative bg-panel px-5 pt-6 pb-7 sm:px-6">
            {total > 0 && (
              <>
                <div className="mb-3 flex items-end justify-between gap-4">
                  <div className="flex items-end gap-3">
                    <PosterText cap={34} cut={85}>
                      {f.percent(rounded(share(gone, total)))}
                    </PosterText>
                    <span className="figures leading-tight font-semibold">{t.home.ofSeats(number(total))}</span>
                  </div>
                  <span className="figures text-right text-sm leading-tight font-medium">{t.events.soldFor(money(worth(event)))}</span>
                </div>
                <Meter part={gone} whole={total} thick />
              </>
            )}

            <h3 className="mt-7 mb-3 text-lg font-bold">{t.events.tickets}</h3>
            {event.ticket_categories.length ? (
              <ul className="flex flex-col gap-2.5">
                {event.ticket_categories.map((kind) => (
                  <li key={kind.category_id}>
                    <Kind kind={kind} event={event} section={sections.find((s) => s._id === kind.section_id)} />
                  </li>
                ))}
              </ul>
            ) : (
              <p>{t.events.noTickets}</p>
            )}

            {event.artist_lineup.length > 0 && (
              <>
                <h3 className="mt-7 mb-1.5 text-lg font-bold">{t.events.lineup}</h3>
                <ul>
                  {event.artist_lineup.map((act, i) => (
                    <li key={i} className="flex gap-5 border-b border-line py-2 last:border-0">
                      <span className="figures w-12 shrink-0 font-semibold">{act.time}</span>
                      <span className="min-w-0">{act.name}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}

            <h3 className="mt-7 mb-1.5 text-lg font-bold">{t.events.about}</h3>
            <p className="whitespace-pre-line">{event.description}</p>
          </div>
        </div>

        <div className="flex gap-2 border-t border-line bg-panel px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6">
          <Link to={`/events/${event._id}/edit`} className={buttonLook("solid", "md", "flex-1")}>
            <Pencil size={17} strokeWidth={2.3} aria-hidden />
            {t.common.edit}
          </Link>
          {first && (
            <Link to={`/seats?section=${first}&event=${event._id}`} className={buttonLook("quiet", "md", "flex-1")}>
              <Armchair size={18} strokeWidth={2.3} aria-hidden />
              {t.events.seePlan}
            </Link>
          )}
          <IconButton icon={Trash2} label={t.events.deleteAction} onClick={onDelete} size={44} />
        </div>
      </div>
    </Shell>
  );
}

function Kind({ kind, event, section }: { kind: TicketKind; event: EventRow; section?: Section }) {
  const { t } = useTranslation();
  const left = Math.max(0, kind.quantity - kind.sold);
  return (
    <Ticket
      paper={paperOf(event.category)}
      height={84}
      stub={112}
      pale={!section}
      foot={
        <div className="grid h-full place-items-center pr-2">
          <span className="figures text-lg font-bold">{kind.price > 0 ? shortMoney(kind.price) : t.common.free}</span>
        </div>
      }
    >
      <div className="flex h-full flex-col justify-center pr-5 pl-6">
        <div className="flex items-baseline justify-between gap-3">
          <span className="truncate font-bold">{kind.name}</span>
          <span className="figures shrink-0 text-sm font-semibold">{left ? t.events.left(left) : t.events.soldOut}</span>
        </div>
        <span className="mt-0.5 mb-2 flex items-center gap-1.5 truncate text-sm font-medium">
          {section ? <TicketIcon size={14} strokeWidth={2.4} aria-hidden /> : <TriangleAlert size={14} strokeWidth={2.5} aria-hidden />}
          <span className="truncate">{section ? `${section.name} · ${t.events.soldOf(number(kind.sold), number(kind.quantity))}` : t.events.noSection}</span>
        </span>
        <Meter part={kind.sold} whole={kind.quantity} />
      </div>
    </Ticket>
  );
}
