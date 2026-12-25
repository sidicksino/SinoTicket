import { useClerk, useUser } from "@clerk/clerk-react";
import { ArrowUpRight, ChevronRight, LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Page } from "../components/AdminLayout";
import { LanguageSwitch } from "../components/LanguageSwitch";
import { Avatar, PageHead } from "../components/ui/Bits";
import { Button } from "../components/ui/Button";
import { Segments } from "../components/ui/Segments";
import { useTheme } from "../context/ThemeContext";
import { useTitle, useTranslation } from "../i18n";
import { roleOf, useMe } from "../lib/me";

function Rows({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 ml-1 font-semibold text-soft">{title}</h2>
      <div className="overflow-hidden rounded-panel bg-panel [&>*+*]:border-t [&>*+*]:border-line">{children}</div>
      {note && <p className="mt-2 ml-1 text-sm text-soft">{note}</p>}
    </section>
  );
}

const row = "flex min-h-[60px] w-full items-center justify-between gap-4 px-5 py-2.5";

export default function SettingsManager() {
  const { t } = useTranslation();
  const s = t.settings;
  const { choice, setTheme } = useTheme();
  const { signOut } = useClerk();
  const { user } = useUser();
  const me = useMe();
  useTitle(s.title);
  const open = [
    { to: "/help-center", label: s.help },
    { to: "/privacy-policy", label: s.privacy },
    { to: "/terms-of-service", label: s.terms },
  ];
  return (
    <Page className="max-w-[680px]">
      <PageHead title={s.title} />
      <div className="flex flex-col gap-7">
        <Rows title={s.look}>
          <div className={row}>
            <span className="font-semibold">{s.appearance}</span>
            <Segments
              label={s.appearance}
              value={choice}
              onChange={setTheme}
              options={[
                { value: "light", label: s.light },
                { value: "dark", label: s.dark },
                { value: "system", label: s.system },
              ]}
              className="w-[212px]"
            />
          </div>
          <div className={row}>
            <span className="font-semibold">{s.language}</span>
            <LanguageSwitch long className="w-[212px]" />
          </div>
        </Rows>

        <Rows title={s.account}>
          <div className={row}>
            <div className="flex min-w-0 items-center gap-3.5">
              <Avatar name={me.name} src={user?.hasImage ? user.imageUrl : null} size={42} />
              <div className="min-w-0">
                <p className="truncate font-semibold">{me.name}</p>
                <p className="truncate text-sm text-soft">{me.email}</p>
              </div>
            </div>
            <span className="shrink-0 text-soft">{t.users[roleOf(me.role)]}</span>
          </div>
        </Rows>

        <Rows title={s.public} note={s.publicNote}>
          {open.map(({ to, label }) => (
            <a key={to} href={to} target="_blank" rel="noreferrer" className={`${row} font-semibold hover:bg-raised`}>
              {label}
              <ArrowUpRight size={19} strokeWidth={2.3} aria-hidden className="text-faint" />
            </a>
          ))}
        </Rows>

        {me.isAdmin && (
          <Rows title={s.inside}>
            <Link to="/payment-methods" className={`${row} font-semibold hover:bg-raised`}>
              {s.payments}
              <ChevronRight size={19} strokeWidth={2.3} aria-hidden className="text-faint" />
            </Link>
          </Rows>
        )}

        <Button kind="danger" size="lg" icon={LogOut} onClick={() => signOut()}>
          {s.signOut}
        </Button>
      </div>
    </Page>
  );
}
