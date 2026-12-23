import { CircleAlert, Eye, EyeOff } from "lucide-react";
import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { useTranslation } from "../../i18n";
import { cn } from "../../lib/utils";

/** The form of the app: one card with a line for every answer. */
export const Slip = ({ children }: { children: ReactNode }) => <div className="rounded-panel bg-panel">{children}</div>;

type Props = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; secret?: boolean };

/** The label lies on the line and moves up when you write. A mistake takes its place, so that nothing jumps. */
export function SlipLine({ label, error, secret, type, className, ...rest }: Props) {
  const id = useId();
  const { t } = useTranslation();
  const [hidden, setHidden] = useState(true);
  const up = "top-2.5 text-xs";
  return (
    <div className="relative not-first:before:absolute not-first:before:inset-x-5 not-first:before:top-0 not-first:before:h-px not-first:before:bg-line focus-within:before:opacity-0 [&:focus-within+div]:before:opacity-0">
      <input
        id={id}
        type={secret ? (hidden ? "password" : "text") : type}
        placeholder=" "
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        // The browser paints over what it fills in; this keeps its colour away.
        className={cn("peer h-[66px] w-full rounded-panel bg-transparent px-5 pt-5 text-[17px] font-medium text-text outline-none [transition:background-color_99999s] focus:shadow-[inset_0_0_0_2px_var(--text)]", secret && "pr-16", error && "shadow-[inset_0_0_0_2px_var(--bad)] focus:shadow-[inset_0_0_0_2px_var(--bad)]", className)}
        {...rest}
      />
      <label
        htmlFor={id}
        className={cn(
          "pointer-events-none absolute left-5 truncate font-medium transition-[top,font-size] duration-150 ease-out",
          up,
          error ? "sr-only" : "text-soft peer-placeholder-shown:top-[21px] peer-placeholder-shown:text-[17px] peer-placeholder-shown:leading-6 peer-focus:top-2.5 peer-focus:text-xs peer-autofill:top-2.5 peer-autofill:text-xs",
        )}
      >
        {label}
      </label>
      {error && (
        <p id={`${id}-error`} role="alert" className={cn("pointer-events-none absolute right-16 left-5 flex items-center gap-1.5 font-semibold text-bad", up)}>
          <CircleAlert size={14} strokeWidth={2.6} aria-hidden className="shrink-0" />
          <span className="truncate">{error}</span>
        </p>
      )}
      {secret && (
        <button type="button" onClick={() => setHidden(!hidden)} aria-label={hidden ? t.common.showPassword : t.common.hidePassword} className="absolute top-1/2 right-2.5 grid size-11 -translate-y-1/2 place-items-center rounded-full text-soft hover:text-text">
          {hidden ? <Eye size={21} strokeWidth={2.1} /> : <EyeOff size={21} strokeWidth={2.1} />}
        </button>
      )}
    </div>
  );
}
