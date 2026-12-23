import { BadgeCheck, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Page } from "../components/AdminLayout";
import { Avatar, PageHead, Pager } from "../components/ui/Bits";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Field";
import { Failed, Nothing } from "../components/ui/States";
import { BoneRows, Cards, Row, Table, Td, Th } from "../components/ui/Table";
import { useTitle, useTranslation } from "../i18n";
import { api } from "../lib/api";
import { daysUntil } from "../lib/format";
import { useWide } from "../lib/hooks";
import { useLive } from "../lib/live";
import { useMe } from "../lib/me";
import { distance } from "../lib/when";

type Person = { _id: string; name: string; email: string; profile_photo?: string | null; phone_number?: string | null; role?: string; is_verified?: boolean; last_login?: number; createdAt: string };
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
  const role = (p: Person) => (String(p.role).toLowerCase() === "admin" ? <span className="font-semibold">{u.admin}</span> : <span className="text-soft">{u.member}</span>);

  return (
    <Page>
      <PageHead title={u.title} note={live.data && total > 0 ? (search ? u.found(total, search) : u.count(total)) : undefined} />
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
            </li>
          ))}
        </Cards>
      )}
    </Page>
  );
}
