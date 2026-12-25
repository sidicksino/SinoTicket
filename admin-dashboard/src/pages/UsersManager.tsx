import { BadgeCheck, Search, UserPlus, UserMinus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Page } from "../components/AdminLayout";
import { Avatar, PageHead, Pager } from "../components/ui/Bits";
import { AddOrganiser } from "../components/AddOrganiser";
import { Button, IconButton } from "../components/ui/Button";
import { Confirm } from "../components/ui/Dialog";
import { Input } from "../components/ui/Field";
import { Failed, Nothing } from "../components/ui/States";
import { BoneRows, Cards, Row, Table, Td, Th } from "../components/ui/Table";
import { toast } from "../components/ui/Toaster";
import { useTitle, useTranslation } from "../i18n";
import { api, call, convex, NO_ANSWER } from "../lib/api";
import { daysUntil } from "../lib/format";
import { useWide } from "../lib/hooks";
import { useLive } from "../lib/live";
import { roleOf, useMe, type Person } from "../lib/me";
import { distance } from "../lib/when";

type Invite = { _id: string; email: string; createdAt: number };
const SIZE = 12;

/** Everyone who has signed in to the app. */
export default function UsersManager() {
  const { t, f } = useTranslation();
  const u = t.users;
  useTitle(u.title);
  const me = useMe();
  const wide = useWide();
  const [term, setTerm] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [adding, setAdding] = useState<Person | "new" | null>(null);
  const [leaving, setLeaving] = useState<Person | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const invites = useLive<{ invites: Invite[] }>(api.users.invites, {}).data?.invites ?? [];

  const remove = async () => {
    if (!leaving) return;
    setBusy(true);
    const done = await call(convex.action(api.users.removeOrganiser, { id: leaving._id }));
    setBusy(false);
    if (!done.success) return setProblem(done.message === NO_ANSWER ? t.common.noConnection : u.failed);
    toast(u.unmade(leaving.name));
    setLeaving(null);
  };
  const cancel = async (invite: Invite) => {
    const done = await call(convex.mutation(api.users.cancelInvite, { id: invite._id }));
    toast(done.success ? u.cancelled : done.message === NO_ANSWER ? t.common.noConnection : u.failed);
  };

  // The search runs by itself once you stop typing.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(term.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [term]);

  const live = useLive<{ total: number; users: Person[] }>(api.users.list, { page, limit: SIZE, ...(search ? { search } : {}) });
  const rows = live.data?.users;
  const total = live.data?.total ?? 0;
  const pager = <Pager page={page} size={SIZE} total={total} onPage={setPage} busy={live.stale} />;
  const seen = (p: Person) => (p.last_login ? distance(daysUntil(p.last_login), t) : u.never);

  const name = (p: Person) => (
    <span className="flex min-w-0 items-center gap-3.5">
      <Avatar name={p.name} src={p.profile_photo} size={40} />
      <span className="min-w-0">
        <span className="flex items-center gap-1.5">
          <span className="truncate font-semibold">{p.name}</span>
          {p.is_verified && <BadgeCheck size={16} strokeWidth={2.4} role="img" aria-label={u.verified} className="shrink-0 text-accent" />}
          {p._id === me._id && <span className="shrink-0 text-sm text-soft">({u.you})</span>}
        </span>
        <span className="block truncate text-sm text-soft">{p.email}</span>
      </span>
    </span>
  );
  const role = (p: Person) => <span className={roleOf(p.role) === "member" ? "text-soft" : "font-semibold"}>{u[roleOf(p.role)]}</span>;
  const change = (p: Person) => {
    const now = roleOf(p.role);
    if (now === "admin") return null;
    return now === "member" ? (
      <Button kind="quiet" size="sm" icon={UserPlus} aria-label={`${u.make}: ${p.name}`} onClick={() => setAdding(p)}>
        {u.make}
      </Button>
    ) : (
      <Button
        kind="quiet"
        size="sm"
        icon={UserMinus}
        aria-label={`${u.unmake}: ${p.name}`}
        onClick={() => {
          setProblem(null);
          setLeaving(p);
        }}
      >
        {u.unmake}
      </Button>
    );
  };

  return (
    <Page>
      <PageHead title={u.title} note={live.data && total > 0 ? (search ? u.found(total, search) : u.count(total)) : undefined}>
        <Button icon={UserPlus} onClick={() => setAdding("new")}>
          {u.add}
        </Button>
      </PageHead>
      {invites.length > 0 && (
        <section className="mb-7">
          <h2 className="mb-2 ml-1 font-semibold text-soft">{u.waiting}</h2>
          <ul className="overflow-hidden rounded-panel bg-panel">
            {invites.map((invite) => (
              <li key={invite._id} className="flex min-h-[56px] items-center gap-4 border-t border-line py-2 pr-3 pl-5 first:border-0">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{invite.email}</span>
                  <span className="block text-sm text-soft">{u.since(f.date(new Date(invite.createdAt).toISOString()))}</span>
                </span>
                <IconButton icon={X} label={`${u.cancel}: ${invite.email}`} title={u.cancel} danger onClick={() => cancel(invite)} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <Input bare label={u.search} placeholder={u.search} icon={Search} type="search" value={term} onChange={(e) => setTerm(e.target.value)} className="mb-4 sm:w-[340px]" />

      {live.error || live.silent ? (
        <Failed live={live} className="rounded-panel bg-panel" />
      ) : !rows ? (
        <BoneRows rows={8} />
      ) : !rows.length ? (
        <div className="rounded-panel bg-panel">
          {search ? (
            <Nothing title={u.noMatch} text={u.noMatchText(search)}>
              <Button kind="quiet" onClick={() => setTerm("")}>
                {u.clear}
              </Button>
            </Nothing>
          ) : (
            <Nothing title={u.none} text={u.noneText} />
          )}
        </div>
      ) : wide ? (
        <Table
          label={u.title}
          busy={live.stale}
          foot={pager}
          head={
            <>
              <Th>{u.person}</Th>
              <Th>{u.role}</Th>
              <Th className="max-lg:hidden">{u.phone}</Th>
              <Th>{u.seen}</Th>
              <Th right className="max-desk:hidden">
                {u.joined}
              </Th>
              <Th>
                <span className="sr-only">{t.common.actions}</span>
              </Th>
            </>
          }
        >
          {rows.map((p) => (
            <Row key={p._id}>
              <Td className="max-w-[320px]">{name(p)}</Td>
              <Td className="whitespace-nowrap">{role(p)}</Td>
              <Td className="whitespace-nowrap max-lg:hidden">{p.phone_number || <span className="text-faint">–</span>}</Td>
              <Td className="whitespace-nowrap text-soft">{seen(p)}</Td>
              <Td right className="whitespace-nowrap text-soft max-desk:hidden">
                {f.date(p.createdAt)}
              </Td>
              <Td right className="w-px whitespace-nowrap">
                {change(p)}
              </Td>
            </Row>
          ))}
        </Table>
      ) : (
        <Cards label={u.title} foot={pager} busy={live.stale}>
          {rows.map((p) => (
            <li key={p._id} className="px-4 py-3">
              {name(p)}
              <p className="mt-1.5 flex flex-wrap gap-x-2 pl-[54px] text-sm text-soft">
                {role(p)}
                <span>·</span>
                <span>
                  {u.seen}: {seen(p).toLowerCase()}
                </span>
                {p.phone_number && (
                  <>
                    <span>·</span>
                    <span>{p.phone_number}</span>
                  </>
                )}
              </p>
              {roleOf(p.role) !== "admin" && <div className="mt-2.5 pl-[54px]">{change(p)}</div>}
            </li>
          ))}
        </Cards>
      )}
      {adding && <AddOrganiser first={adding === "new" ? undefined : adding} onClose={() => setAdding(null)} />}
      {leaving && (
        <Confirm title={u.unmakeTitle} action={u.unmake} busy={busy} problem={problem} onConfirm={remove} onClose={() => !busy && setLeaving(null)}>
          <p>{u.unmakeText(leaving.name)}</p>
          <p>{u.unmakeStays}</p>
        </Confirm>
      )}
    </Page>
  );
}
