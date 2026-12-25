import { X } from "lucide-react";
import { useId, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { useTranslation } from "../../i18n";
import { cn } from "../../lib/utils";
import { Button, IconButton } from "./Button";
import { Problem } from "./States";

/** Opens a <dialog> over the page while it is mounted, and gives the focus back afterwards. */
export function useModal() {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    // autoFocus comes too early for a window that is still closed, and opening it focuses the first button.
    dialog.querySelector<HTMLElement>("[data-focus]")?.focus();
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = before;
      dialog.close();
    };
  }, []);
  return ref;
}

type ShellProps = {
  label: string;
  onClose: () => void;
  /** A form does not close because someone clicks beside it. */
  firm?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
};

export function Shell({ label, onClose, firm, className, style, children }: ShellProps) {
  const ref = useModal();
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => {
        if (!firm && e.target === ref.current) onClose();
      }}
      className={cn("overflow-hidden bg-ground outline-none", className)}
      style={style}
    >
      {children}
    </dialog>
  );
}

const boxed = "box mx-0 mt-auto mb-0 max-h-[94dvh] w-full max-w-none flex-col rounded-t-[26px] open:flex sm:m-auto sm:rounded-[26px]";

/** A small question or form in the middle of the page; on a phone it comes up from the bottom. */
export function Dialog({ title, width = 460, foot, onSubmit, children, ...shell }: Omit<ShellProps, "label" | "className" | "style"> & { title: string; width?: number; foot?: ReactNode; onSubmit?: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  const body = (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-1 pb-5 sm:px-6">{children}</div>
      {foot && <div className="flex justify-end gap-2 border-t border-line px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">{foot}</div>}
    </>
  );
  return (
    <Shell label={title} className={boxed} style={{ maxWidth: `min(100vw, ${width}px)` }} {...shell}>
      <div className="flex items-center justify-between gap-4 pt-4 pr-3.5 pb-3 pl-5 sm:pl-6">
        <h2 id={id} className="text-xl font-bold">
          {title}
        </h2>
        <IconButton icon={X} label={t.common.close} onClick={shell.onClose} />
      </div>
      {onSubmit ? (
        <form
          noValidate
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          {body}
        </form>
      ) : (
        body
      )}
    </Shell>
  );
}

/** Before something that cannot be undone: what exactly will be gone. Or, when it has to stay, why. */
export function Confirm({ title, children, action, stays, busy, problem, onConfirm, onClose }: { title: string; children: ReactNode; action: string; stays?: string | false; busy?: boolean; problem?: string | null; onConfirm: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  if (stays)
    return (
      <Dialog
        title={t.sold.title}
        onClose={onClose}
        foot={
          <Button onClick={onClose} autoFocus>
            {t.common.close}
          </Button>
        }
      >
        <p>{stays}</p>
      </Dialog>
    );
  return (
    <Dialog
      title={title}
      onClose={onClose}
      foot={
        <>
          <Button kind="quiet" onClick={onClose} autoFocus>
            {t.common.keep}
          </Button>
          <Button kind="alarm" busy={busy} onClick={onConfirm}>
            {action}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {children}
        <Problem>{problem}</Problem>
      </div>
    </Dialog>
  );
}
