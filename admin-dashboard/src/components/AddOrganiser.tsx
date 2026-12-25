import { ChevronRight, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "../i18n";
import { api, call, convex, NO_ANSWER } from "../lib/api";
import { useLive } from "../lib/live";
import { isStaff, roleOf, type Person } from "../lib/me";
import { ADMIN } from "../lib/places";
import { Avatar } from "./ui/Bits";
import { Button } from "./ui/Button";
import { Dialog } from "./ui/Dialog";
import { Input } from "./ui/Field";
import { Failed, Problem } from "./ui/States";
import { toast } from "./ui/Toaster";

const FEW = 5;
const isAddress = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);

/** Find someone by name or address, look at who it is, and only then make them an organiser. */
export function AddOrganiser({ first, onClose }: { first?: Person; onClose: () => void }) {
  const { t } = useTranslation();
  const u = t.users;
  const [term, setTerm] = useState("");
  const [search, setSearch] = useState("");
  const [person, setPerson] = useState(first);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(term.trim()), 250);
    return () => clearTimeout(timer);
  }, [term]);
  const live = useLive<{ users: Person[] }>(api.users.list, search.length > 1 && !person ? { search, limit: FEW } : "skip");
  const found = term.trim().length > 1 && search === term.trim() && !live.stale ? live.data?.users : undefined;
  const email = term.trim().toLowerCase();
  const stranger = !!found && isAddress(email) && !found.some((p) => p.email === email);

  const add = async () => {
    if (busy || (!person && !stranger)) return;
    setBusy(true);
    setProblem(null);
    const done = await call(convex.action(api.users.addOrganiser, person ? { id: person._id } : { email }));
    setBusy(false);
    if (!done.success) return setProblem(done.message === NO_ANSWER ? t.common.noConnection : u.failed);
    toast(done.waiting ? u.waitsNow(email) : u.made(done.name));
    onClose();
  };

  return (
    <Dialog
      title={u.add}
      onClose={() => !busy && onClose()}
      onSubmit={add}
      foot={
        <>
          <Button kind="quiet" onClick={onClose} disabled={busy}>
            {t.common.cancel}
          </Button>
          {(person || stranger) && (
            <Button type="submit" busy={busy}>
              {person ? u.make : u.addAnyway}
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {person ? (
          <>
            <div className="flex items-center gap-3.5 rounded-control bg-panel p-3.5">
              <Who person={person} />
              {!first && (
                <Button kind="quiet" size="sm" disabled={busy} onClick={() => setPerson(undefined)}>
                  {u.another}
                </Button>
              )}
            </div>
            {!person.email && <p className="font-semibold">{u.noEmail}</p>}
          </>
        ) : (
          <>
            <Input label={u.search} hint={u.addText} icon={Search} type="search" autoComplete="off" value={term} onChange={(e) => (setTerm(e.target.value), setProblem(null))} disabled={busy} autoFocus />
            {live.error || live.silent ? (
              <Failed live={live} />
            ) : (
              <div aria-live="polite">
                {found && found.length > 0 && (
                  <ul className="overflow-hidden rounded-control bg-panel">
                    {found.map((p) => (
                      <li key={p._id} className="border-t border-line first:border-0">
                        {isStaff(p.role) ? (
                          <div className="flex items-center gap-3.5 px-3.5 py-2.5">
                            <Who person={p} />
                            <span className="shrink-0 text-sm font-semibold">{u[roleOf(p.role)]}</span>
                          </div>
                        ) : (
                          <button type="button" onClick={() => setPerson(p)} className="flex w-full items-center gap-3.5 px-3.5 py-2.5 text-left hover:bg-raised">
                            <Who person={p} />
                            <ChevronRight size={19} strokeWidth={2.3} aria-hidden className="shrink-0 text-faint" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {stranger ? <p className={found.length ? "mt-4" : ""}>{u.noAccount(email)}</p> : found && !found.length && <p>{u.nobody}</p>}
              </div>
            )}
          </>
        )}
        {(person || stranger) && (
          <>
            <ul className="list-disc space-y-1 pl-5">
              {u.gives.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <p className="text-sm text-soft">{u.tell(`${window.location.host}${ADMIN}`)}</p>
          </>
        )}
        <Problem>{problem}</Problem>
      </div>
    </Dialog>
  );
}

function Who({ person }: { person: Person }) {
  const { t } = useTranslation();
  return (
    <>
      <Avatar name={person.name} src={person.profile_photo} size={40} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{person.name}</span>
        <span className="block truncate text-sm text-soft">{person.email || t.users.unverified}</span>
      </span>
    </>
  );
}
