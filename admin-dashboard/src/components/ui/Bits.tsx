import { ChevronLeft, ChevronRight, CircleCheck, CircleDot, CircleSlash } from "lucide-react";
import { useState, type ReactNode } from "react";
import { kindObject } from "../../brand/pictures";
import { KINDS, paperOf, type Kind } from "../../brand/tokens";
import { OnPaper } from "../../context/ThemeContext";
import { useTranslation } from "../../i18n";
import { rounded, share } from "../../lib/events";
import { number } from "../../lib/format";
import { useMedia } from "../../lib/hooks";
import { cn } from "../../lib/utils";
import { IconButton } from "./Button";
import { PosterText, PosterTitle } from "./Poster";

/** The top of a page: its name in poster letters, what it holds, and the one thing you most often do here. */
export function PageHead({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  const roomy = useMedia("(min-width: 640px)");
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 sm:mb-7">
      <div className="min-w-0 max-sm:w-full">
        {roomy ? (
          <h1>
            <PosterText cap={36} cut={85}>
              {title}
            </PosterText>
          </h1>
        ) : (
          <PosterTitle as="h1" maxLines={1} maxCap={54}>
            {title}
          </PosterTitle>
        )}
        {note && <p className="figures mt-3 text-soft">{note}</p>}
      </div>
      {children && <div className="flex gap-2 max-sm:w-full max-sm:[&>*]:flex-1">{children}</div>}
    </header>
  );
}

/** The day of an event as a leaf of a calendar, on the paper of its kind. */
export function DateLeaf({ date, category, size = 50, faded }: { date: string; category?: string; size?: number; faded?: boolean }) {
  const { f } = useTranslation();
  return (
    <OnPaper paper={paperOf(category)} className={cn("flex shrink-0 flex-col items-center justify-center gap-[5px] rounded-[13px]", faded && "opacity-55")} style={{ width: size, height: size }}>
      <PosterText cap={size * 0.32} cut={85}>
        {f.day(date)}
      </PosterText>
      <span className="text-[12px] leading-none font-bold">{f.month(date)}</span>
    </OnPaper>
  );
}

/** How much of something is gone, as a bar. The number always stands beside it. */
export function Meter({ part, whole, thick, className }: { part: number; whole: number; thick?: boolean; className?: string }) {
  const full = share(part, whole);
  return (
    <div aria-hidden className={cn("overflow-hidden rounded-full bg-hollow", thick ? "h-3" : "h-[7px]", className)}>
      <div className="h-full rounded-full bg-text" style={{ width: part > 0 ? `max(${full}%, ${thick ? 12 : 7}px)` : 0 }} />
    </div>
  );
}

/** "86 %", with what it is made of. */
export function Sold({ part, whole, className }: { part: number; whole: number; className?: string }) {
  const { t, f } = useTranslation();
  return (
    <div className={cn("min-w-0", className)}>
      <div className="figures mb-1.5 flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold">{t.events.soldOf(number(part), number(whole))}</span>
        <span className="text-soft">{f.percent(rounded(share(part, whole)))}</span>
      </div>
      <Meter part={part} whole={whole} />
    </div>
  );
}

type ChipsProps<T extends string> = { label: string; value: T | null; onChange: (value: T) => void; kinds: readonly T[]; className?: string; invalid?: boolean };

/** Kinds of event. The object that stands for each one stands on its plate. */
export function KindChips<T extends Kind | "All">({ label, value, onChange, kinds, className, invalid }: ChipsProps<T>) {
  const { t } = useTranslation();
  return (
    <div role="radiogroup" aria-label={label} aria-invalid={invalid || undefined} className={cn("flex gap-2 pt-3", className)}>
      {kinds.map((kind, i) => {
        const on = kind === value;
        const object = kindObject[kind];
        return (
          <button
            key={kind}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (!value && i === 0) ? 0 : -1}
            onClick={() => onChange(kind)}
            onKeyDown={(e) => {
              const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
              if (!by) return;
              e.preventDefault();
              const next = (i + by + kinds.length) % kinds.length;
              onChange(kinds[next]);
              (e.currentTarget.parentElement?.children[next] as HTMLElement)?.focus();
            }}
            className={cn("press flex h-10 shrink-0 items-center gap-2 rounded-control pr-3.5 pl-2.5 text-sm font-semibold", on ? "bg-solid text-on-solid" : "bg-panel text-text hover:bg-raised")}
          >
            <span aria-hidden className="relative h-10" style={{ width: object.height * object.ratio }}>
              <img src={object.src} alt="" className="absolute bottom-[3px] left-0 max-w-none" style={{ height: object.height, width: object.height * object.ratio }} />
            </span>
            {t.kinds[kind]}
          </button>
        );
      })}
    </div>
  );
}
export const ALL_KINDS = ["All", ...KINDS] as const;

const states = {
  Active: { icon: CircleDot, look: "text-ok" },
  Used: { icon: CircleCheck, look: "text-text" },
  Refunded: { icon: CircleSlash, look: "text-soft" },
};
export type TicketState = keyof typeof states;

/** The state of a ticket: always a sign and a word, never colour alone. */
export function TicketStatus({ state }: { state: string }) {
  const { t } = useTranslation();
  const { icon: Icon, look } = states[state as TicketState] ?? states.Refunded;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap", look)}>
      <Icon size={16} strokeWidth={2.4} aria-hidden />
      {t.tickets.state[state as TicketState] ?? state}
    </span>
  );
}

export function Pager({ page, size, total, onPage, busy }: { page: number; size: number; total: number; onPage: (page: number) => void; busy?: boolean }) {
  const { t } = useTranslation();
  const last = Math.max(1, Math.ceil(total / size));
  if (last < 2) return null;
  return (
    <nav aria-label={t.common.pages} className="flex items-center justify-between gap-4 px-4 py-2.5">
      <span className={cn("figures text-sm text-soft transition-opacity", busy && "opacity-50")}>{t.common.range(number((page - 1) * size + 1), number(Math.min(total, page * size)), number(total))}</span>
      <div className="flex gap-1">
        <IconButton icon={ChevronLeft} label={t.common.previous} disabled={page <= 1} onClick={() => onPage(page - 1)} />
        <IconButton icon={ChevronRight} label={t.common.next} disabled={page >= last} onClick={() => onPage(page + 1)} />
      </div>
    </nav>
  );
}

/** Two letters until there is a photograph, or when it does not load. */
export function Avatar({ name, src, size = 38, className }: { name?: string; src?: string | null; size?: number; className?: string }) {
  const [lost, setLost] = useState<string | null>(null);
  const letters = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const initials = ((letters[0]?.[0] ?? "") + (letters.length > 1 ? letters[letters.length - 1][0] : "")).toUpperCase() || "?";
  return (
    <span aria-hidden className={cn("grid shrink-0 place-items-center overflow-hidden rounded-[30%] bg-hollow font-bold", className)} style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {src && lost !== src ? <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setLost(src)} className="size-full object-cover" /> : initials}
    </span>
  );
}
