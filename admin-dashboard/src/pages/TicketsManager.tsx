import { ArrowRight, Copy, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { kindObject } from "../brand/pictures";
import { Page } from "../components/AdminLayout";
import { UprightTicket } from "../components/UprightTicket";
import { Avatar, DateLeaf, PageHead, Pager, TicketStatus } from "../components/ui/Bits";
import { Button, IconButton } from "../components/ui/Button";
import { Shell } from "../components/ui/Dialog";
import { Segments } from "../components/ui/Segments";
import { Failed, Nothing } from "../components/ui/States";
import { BoneRows, Cards, Row, Table, Td, Th } from "../components/ui/Table";
import { toast } from "../components/ui/Toaster";
import { useTitle, useTranslation } from "../i18n";
import { api } from "../lib/api";
import type { EventRow } from "../lib/events";
import { money } from "../lib/format";
import { useWide } from "../lib/hooks";
import { useEvents, useLive } from "../lib/live";

type TicketRow = {
  _id: string;
  qr_code: string;
  status: string;
  category_id?: string;
  createdAt: string;
  event_id: { _id: string; title: string; date: string; imageUrl: string | null } | null;
  attendee_id: { _id: string; name: string; email: string; profile_photo: string | null } | null;
  seat_id: { number: number; section_id: { name: string } | null } | null;
};

const SIZE = 15;
type Filter = "All" | "Active" | "Used" | "Refunded";
const FILTERS: Filter[] = ["All", "Active", "Used", "Refunded"];

/** Every ticket that was sold, newest first. One of them opens as the real thing. */
export default function TicketsManager() {
  const { t, f } = useTranslation();
  const k = t.tickets;
  useTitle(k.title);
  const wide = useWide();
  const [filter, setFilter] = useState<Filter>("All");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<TicketRow | null>(null);
  const live = useLive<{ total: number; tickets: TicketRow[] }>(api.tickets.listAll, { page, limit: SIZE, ...(filter === "All" ? {} : { status: filter }) });
  const events = useEvents();
  const kindOf = (ticket: TicketRow) => events.data?.events.find((e) => e._id === ticket.event_id?._id);
  const rows = live.data?.tickets;
  const total = live.data?.total ?? 0;
  // The ticket on screen stays up to date: it may be used while you look at it.
  const shown = open && (rows?.find((r) => r._id === open._id) ?? open);
  const seatOf = (r: TicketRow) => (r.seat_id ? k.seatOf(r.seat_id.section_id?.name ?? k.section, r.seat_id.number) : k.noSeat);
  const pager = <Pager page={page} size={SIZE} total={total} onPage={setPage} busy={live.stale} />;

  return (
    <Page>
      <PageHead title={k.title} note={live.data && filter === "All" && total > 0 ? k.count(total) : undefined} />
      <Segments
        label={k.status}
        value={filter}
        onChange={(next) => {
          setFilter(next);
          setPage(1);
        }}
        options={FILTERS.map((value) => ({ value, label: k.states[value] }))}
        className="mb-4 max-sm:[&>button]:px-1.5 sm:w-[440px]"
      />

      {live.error || live.silent ? (
        <Failed live={live} className="rounded-panel bg-panel" />
      ) : !rows ? (
        <BoneRows rows={8} />
      ) : !rows.length ? (
        <div className="rounded-panel bg-panel">
          {filter === "All" ? (
            <Nothing title={k.none} text={k.noneText} picture={kindObject.All.src} />
          ) : (
            <Nothing title={k.noneState} text={k.noneStateText}>
              <Button kind="quiet" onClick={() => setFilter("All")}>
                {k.showAll}
              </Button>
            </Nothing>
          )}
        </div>
      ) : wide ? (
        <Table
          label={k.title}
          busy={live.stale}
          foot={pager}
          head={
            <>
              <Th>{k.buyer}</Th>
              <Th>{k.event}</Th>
              <Th className="max-lg:hidden">{k.seat}</Th>
              <Th className="max-desk:hidden">{k.bought}</Th>
              <Th>{k.status}</Th>
            </>
          }
        >
          {rows.map((r) => (
            <Row key={r._id} onOpen={() => setOpen(r)} chosen={r._id === open?._id}>
              <Td className="max-w-[230px]">
                <button type="button" onClick={() => setOpen(r)} className="flex w-full items-center gap-3 text-left">
                  <Avatar name={r.attendee_id?.name} src={r.attendee_id?.profile_photo} size={36} />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{r.attendee_id?.name ?? k.noBuyer}</span>
                    <span className="block truncate text-sm text-soft">{r.attendee_id?.email}</span>
                  </span>
                </button>
              </Td>
              <Td className="max-w-[260px]">
                <span className="flex items-center gap-3">
                  {r.event_id && <DateLeaf date={r.event_id.date} category={kindOf(r)?.category} size={40} />}
                  <span className="min-w-0">
                    <span className="line-clamp-1">{r.event_id?.title ?? k.noEvent}</span>
                    <span className="block truncate text-sm text-soft lg:hidden">{seatOf(r)}</span>
                  </span>
                </span>
              </Td>
              <Td className="max-lg:hidden">{seatOf(r)}</Td>
              <Td className="whitespace-nowrap text-soft max-desk:hidden">{f.date(r.createdAt)}</Td>
              <Td>
                <TicketStatus state={r.status} />
              </Td>
            </Row>
          ))}
        </Table>
      ) : (
        <Cards label={k.title} foot={pager} busy={live.stale}>
          {rows.map((r) => (
            <li key={r._id}>
              <button type="button" onClick={() => setOpen(r)} className="flex w-full items-center gap-3.5 px-4 py-3 text-left">
                {r.event_id ? <DateLeaf date={r.event_id.date} category={kindOf(r)?.category} size={46} /> : <span className="size-[46px] shrink-0 rounded-[13px] bg-hollow" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{r.attendee_id?.name ?? k.noBuyer}</span>
                  <span className="block truncate text-sm text-soft">{r.event_id?.title ?? k.noEvent}</span>
                  <span className="block truncate text-sm text-soft">{seatOf(r)}</span>
                </span>
                <TicketStatus state={r.status} />
              </button>
            </li>
          ))}
        </Cards>
      )}
      {shown && <TicketSheet ticket={shown} event={kindOf(shown)} onClose={() => setOpen(null)} />}
    </Page>
  );
}

function TicketSheet({ ticket, event, onClose }: { ticket: TicketRow; event?: EventRow; onClose: () => void }) {
  const { t, f } = useTranslation();
  const k = t.tickets;
  const kind = event?.ticket_categories.find((c) => c.category_id === ticket.category_id);
  const facts = [
    [k.buyer, ticket.attendee_id?.name ?? k.noBuyer],
    ...(ticket.attendee_id ? [[t.settings.email, ticket.attendee_id.email]] : []),
    [k.bought, `${f.date(ticket.createdAt)}, ${f.time(ticket.createdAt)}`],
    ...(kind ? [[k.kind, kind.name], [k.price, kind.price > 0 ? money(kind.price) : t.common.free]] : []),
  ];
  return (
    <Shell label={k.chosen} onClose={onClose} className="sheet mr-0 ml-auto h-dvh max-h-none w-full max-w-[420px] sm:rounded-l-[26px]">
      <div className="flex h-full flex-col overflow-y-auto">
        <div className="flex items-center justify-between py-3 pr-3 pl-6">
          <TicketStatus state={ticket.status} />
          <IconButton icon={X} label={t.common.close} onClick={onClose} autoFocus />
        </div>
        <div className="px-6 pt-2 pb-8">
          <UprightTicket
            title={ticket.event_id?.title ?? k.noEvent}
            date={ticket.event_id?.date}
            venue={event?.venue_id?.name}
            category={event?.category}
            image={ticket.event_id?.imageUrl}
            seed={ticket.event_id?._id ?? ticket._id}
            section={ticket.seat_id?.section_id?.name ?? "–"}
            seat={ticket.seat_id?.number}
            state={ticket.status}
          />
          <dl className="mt-7 overflow-hidden rounded-panel bg-panel px-5 py-1.5">
            {facts.map(([name, value]) => (
              <div key={name} className="flex justify-between gap-5 border-t border-line py-2.5 first:border-0">
                <dt className="shrink-0 text-soft">{name}</dt>
                <dd className="min-w-0 text-right font-semibold break-words">{value}</dd>
              </div>
            ))}
            <div className="flex items-center justify-between gap-5 border-t border-line py-1.5">
              <dt className="shrink-0 text-soft">{k.code}</dt>
              <dd className="flex min-w-0 items-center gap-1">
                {/* The end of the code tells tickets apart; the whole of it opens the door, so it is not on show. */}
                <span className="figures truncate font-semibold">…{ticket.qr_code.slice(-8)}</span>
                <IconButton icon={Copy} label={k.copy} onClick={() => navigator.clipboard.writeText(ticket.qr_code).then(() => toast(k.copied))} size={36} />
              </dd>
            </div>
          </dl>
          <p className="mt-3 px-1 text-sm text-soft">{k.checked}</p>
          {event && (
            <Link to={`/events/${event._id}`} className="mt-5 flex items-center gap-1.5 px-1 font-semibold hover:underline">
              {k.openEvent}
              <ArrowRight size={17} strokeWidth={2.4} aria-hidden />
            </Link>
          )}
        </div>
      </div>
    </Shell>
  );
}
