import type { LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "../../lib/utils";
import { Holes } from "./Holes";

type Kind = "solid" | "quiet" | "plain" | "danger" | "alarm";
type Size = "sm" | "md" | "lg";

const kinds: Record<Kind, string> = {
  solid: "bg-solid text-on-solid border-solid hover:opacity-85",
  quiet: "bg-transparent text-text border-line hover:border-text",
  plain: "bg-transparent text-text border-transparent hover:bg-hollow",
  /** Opens the way to something that cannot be undone. */
  danger: "bg-transparent text-bad border-line hover:border-bad",
  /** Does it. */
  alarm: "bg-bad text-panel border-bad hover:opacity-85",
};
const sizes: Record<Size, string> = {
  sm: "h-9 px-3 text-sm rounded-[11px] gap-1.5",
  md: "h-11 px-4 text-base rounded-control gap-2",
  lg: "h-[52px] px-5 text-lg rounded-[15px] gap-2.5",
};

/** The look of a button, for links that are one. */
export const buttonLook = (kind: Kind = "solid", size: Size = "md", className?: string) =>
  cn("press inline-flex shrink-0 items-center justify-center border-[1.5px] font-semibold whitespace-nowrap select-none disabled:opacity-40", kinds[kind], sizes[size], className);

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { kind?: Kind; size?: Size; icon?: LucideIcon; busy?: boolean; children?: ReactNode };

export function Button({ kind = "solid", size = "md", icon: Icon, busy, className, children, disabled, type = "button", ...rest }: Props) {
  return (
    <button type={type} disabled={disabled || busy} aria-busy={busy || undefined} className={buttonLook(kind, size, className)} data-focus={rest.autoFocus || undefined} {...rest}>
      {busy ? <Holes small /> : Icon && <Icon size={size === "sm" ? 16 : 18} strokeWidth={2.3} aria-hidden />}
      {children}
    </button>
  );
}

/** A button with only an icon. It always has a spoken label, which also shows on hover. */
export function IconButton({ icon: Icon, label, className, size = 38, danger, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string; size?: number; danger?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn("press grid shrink-0 place-items-center rounded-full text-text hover:bg-hollow disabled:opacity-35", danger && "hover:text-bad", className)}
      style={{ width: size, height: size }}
      data-focus={rest.autoFocus || undefined} {...rest}
    >
      <Icon size={Math.round(size * 0.47)} strokeWidth={2.2} aria-hidden />
    </button>
  );
}
