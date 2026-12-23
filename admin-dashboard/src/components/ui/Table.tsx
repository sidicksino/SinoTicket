import type { ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

/** Rows of the same kind. `foot` holds the pages. */
export function Table({ label, head, foot, children, busy }: { label: string; head: ReactNode; foot?: ReactNode; children: ReactNode; busy?: boolean }) {
  return (
    <div className="overflow-hidden rounded-panel bg-panel">
      <table aria-label={label} aria-busy={busy || undefined} className={cn("w-full border-collapse text-left transition-opacity", busy && "opacity-55")}>
        <thead>
          <tr className="text-sm text-soft">{head}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
      {foot && <div className="border-t border-line empty:hidden">{foot}</div>}
    </div>
  );
}

export const Th = ({ right, className, ...rest }: ThHTMLAttributes<HTMLTableCellElement> & { right?: boolean }) => (
  <th scope="col" className={cn("px-3 pt-3.5 pb-2.5 font-semibold whitespace-nowrap first:pl-5 last:pr-5", right && "text-right", className)} {...rest} />
);
export const Td = ({ right, className, ...rest }: TdHTMLAttributes<HTMLTableCellElement> & { right?: boolean }) => (
  <td className={cn("px-3 py-2.5 align-middle first:pl-5 last:pr-5", right && "text-right", className)} {...rest} />
);

/** A row that opens something. The link inside it does the same for the keyboard. */
export function Row({ onOpen, chosen, children }: { onOpen?: () => void; chosen?: boolean; children: ReactNode }) {
  return (
    <tr
      aria-selected={chosen}
      onClick={(e) => {
        // Buttons and links inside the row do their own work.
        if (onOpen && !(e.target as HTMLElement).closest("a,button")) onOpen();
      }}
      className={cn("border-t border-line", onOpen && "cursor-pointer hover:bg-raised", chosen && "bg-raised")}
    >
      {children}
    </tr>
  );
}

/** The same rows on a phone. */
export const Cards = ({ label, foot, busy, children }: { label: string; foot?: ReactNode; busy?: boolean; children: ReactNode }) => (
  <div className="overflow-hidden rounded-panel bg-panel">
    <ul aria-label={label} className={cn("transition-opacity [&>li+li]:border-t [&>li+li]:border-line", busy && "opacity-55")}>
      {children}
    </ul>
    {foot && <div className="border-t border-line empty:hidden">{foot}</div>}
  </div>
);

export const BoneRows = ({ rows = 6 }: { rows?: number }) => (
  <div aria-hidden className="overflow-hidden rounded-panel bg-panel">
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="flex animate-breathe items-center gap-4 border-b border-line px-5 py-3.5 last:border-0">
        <span className="size-[46px] shrink-0 rounded-[13px] bg-hollow" />
        <span className="flex flex-1 flex-col gap-2">
          <span className="h-3.5 w-2/5 rounded bg-hollow" />
          <span className="h-3 w-1/4 rounded bg-hollow" />
        </span>
        <span className="h-2.5 w-1/5 rounded-full bg-hollow max-sm:hidden" />
      </div>
    ))}
  </div>
);
