import { ChevronDown, CircleAlert, Eye, EyeOff, type LucideIcon } from "lucide-react";
import { useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { useTranslation } from "../../i18n";
import { cn } from "../../lib/utils";

const box = "w-full rounded-control border-[1.5px] bg-panel text-base font-medium text-text outline-none placeholder:font-normal placeholder:text-faint transition-colors focus:border-text disabled:bg-transparent disabled:border-line";
const edge = (error?: string) => (error ? "border-bad" : "border-transparent");

type Common = {
  label: string;
  /** The label is only spoken: what the field is for is clear from its place. */
  bare?: boolean;
  hint?: ReactNode;
  /** Replaces the hint and turns the field red. */
  error?: string;
  className?: string;
};

function Frame({ id, label, bare, hint, error, className, children }: Common & { id: string; children: ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className={bare ? "sr-only" : "mx-0.5 text-sm font-semibold"}>
        {label}
      </label>
      {children}
      {(error || hint) && (
        <p id={`${id}-note`} role={error ? "alert" : undefined} className={cn("mx-0.5 flex items-start gap-1.5 text-xs", error ? "font-semibold text-bad" : "text-soft")}>
          {error && <CircleAlert size={14} strokeWidth={2.6} aria-hidden className="mt-0.5 shrink-0" />}
          <span>{error ?? hint}</span>
        </p>
      )}
    </div>
  );
}

const described = (id: string, { hint, error }: Common) => ({ "aria-describedby": hint || error ? `${id}-note` : undefined, "aria-invalid": error ? true : undefined });

/** A number does not change because someone scrolls over it. */
export function Input({ label, bare, hint, error, className, icon: Icon, secret, suffix, type, ...rest }: Common & InputHTMLAttributes<HTMLInputElement> & { icon?: LucideIcon; secret?: boolean; suffix?: string }) {
  const id = useId();
  const { t } = useTranslation();
  const [hidden, setHidden] = useState(true);
  return (
    <Frame {...{ id, label, bare, hint, error, className }}>
      <div className="relative">
        {Icon && <Icon size={18} strokeWidth={2.2} aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-faint" />}
        <input id={id} data-focus={rest.autoFocus || undefined} type={secret ? (hidden ? "password" : "text") : type} className={cn(box, edge(error), "h-11 px-3.5", Icon && "pl-10.5", (secret || suffix) && "pr-14", type === "number" && "figures")} {...described(id, { label, hint, error })} {...rest} {...(type === "number" ? { onWheel: (e) => e.currentTarget.blur() } : {})} />
        {suffix && <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm font-semibold text-soft">{suffix}</span>}
        {secret && (
          <button type="button" onClick={() => setHidden(!hidden)} aria-label={hidden ? t.common.showPassword : t.common.hidePassword} className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-full text-faint hover:text-text">
            {hidden ? <Eye size={18} strokeWidth={2.2} /> : <EyeOff size={18} strokeWidth={2.2} />}
          </button>
        )}
      </div>
    </Frame>
  );
}

export function Select({ label, bare, hint, error, className, icon: Icon, children, ...rest }: Common & SelectHTMLAttributes<HTMLSelectElement> & { icon?: LucideIcon }) {
  const id = useId();
  return (
    <Frame {...{ id, label, bare, hint, error, className }}>
      <div className="relative">
        {Icon && <Icon size={18} strokeWidth={2.2} aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-faint" />}
        <select id={id} className={cn(box, edge(error), "h-11 appearance-none truncate pr-10 pl-3.5", Icon && "pl-10.5")} {...described(id, { label, hint, error })} {...rest}>
          {children}
        </select>
        {!rest.disabled && <ChevronDown size={18} strokeWidth={2.3} aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" />}
      </div>
    </Frame>
  );
}

export function TextArea({ label, bare, hint, error, className, ...rest }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Frame {...{ id, label, bare, hint, error, className }}>
      <textarea id={id} className={cn(box, edge(error), "block resize-none px-3.5 py-2.5 leading-[1.4]")} {...described(id, { label, hint, error })} {...rest} />
    </Frame>
  );
}
