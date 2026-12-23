import { cn } from "../../lib/utils";

type Props<T extends string> = {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; count?: number; bad?: boolean }[];
  className?: string;
};

/** One of a few. The inked plate slides to what you chose. */
export function Segments<T extends string>({ label, value, onChange, options, className }: Props<T>) {
  const at = Math.max(0, options.findIndex((o) => o.value === value));
  const move = (by: number) => onChange(options[(at + by + options.length) % options.length].value);
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("relative grid auto-cols-fr grid-flow-col rounded-control bg-hollow p-1", className)}
      onKeyDown={(e) => {
        const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!by) return;
        e.preventDefault();
        move(by);
        (e.currentTarget.querySelectorAll<HTMLElement>("[role=radio]")[(at + by + options.length) % options.length])?.focus();
      }}
    >
      <span aria-hidden className="absolute inset-y-1 left-1 rounded-[10px] bg-solid transition-transform duration-200 ease-out" style={{ width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${at * 100}%)` }} />
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button key={o.value} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} onClick={() => onChange(o.value)} className={cn("relative flex h-9 items-center justify-center gap-1.5 rounded-[10px] px-3.5 text-sm font-semibold whitespace-nowrap transition-colors", on ? "text-on-solid" : "text-text")}>
            {o.label}
            {o.count !== undefined && <span className={cn("figures font-medium", on ? "opacity-70" : "text-soft")}>{o.count}</span>}
            {o.bad && <span aria-hidden className="size-1.5 rounded-full bg-bad" />}
          </button>
        );
      })}
    </div>
  );
}
