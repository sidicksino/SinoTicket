import { CircleAlert, Info, RotateCw, WifiOff, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "../../i18n";
import type { Live } from "../../lib/live";
import { cn } from "../../lib/utils";
import { Button } from "./Button";
import { PosterTitle } from "./Poster";

/** A place where something will appear. */
export const Bone = ({ className }: { className?: string }) => <div aria-hidden className={cn("animate-breathe rounded-[10px] bg-hollow", className)} />;

/** Nothing here yet: what will be here, and the way to fill it. */
export function Nothing({ title, text, picture, children, className }: { title: string; text?: string; picture?: string; children?: ReactNode; className?: string }) {
  return (
    <div className={cn("arrive mx-auto flex max-w-[380px] flex-col items-center gap-3 px-6 py-12 text-center", className)}>
      {picture && <img src={picture} alt="" className="mb-1 h-24 w-auto" />}
      <PosterTitle as="h2" width={250} maxLines={2} maxCap={30} maxHeight={72}>
        {title}
      </PosterTitle>
      {text && <p className="text-soft">{text}</p>}
      {children && <div className="mt-2 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

/** It did not come. Either nobody answered, or the server said no; those are different things. */
export function Failed({ live, className }: { live: Pick<Live<unknown>, "error" | "silent">; className?: string }) {
  const { t } = useTranslation();
  const refused = !!live.error;
  return (
    <div role="alert" className={cn("arrive mx-auto flex max-w-[400px] flex-col items-center gap-3 px-6 py-12 text-center", className)}>
      <PosterTitle as="h2" width={250} maxLines={2} maxCap={30} maxHeight={72}>
        {refused ? t.common.refused : t.common.noAnswer}
      </PosterTitle>
      <p className="text-soft">{refused ? t.common.refusedText : t.common.noAnswerText}</p>
      {live.error && <p className="text-sm text-faint">{live.error}</p>}
      <Button kind="quiet" icon={RotateCw} className="mt-2" onClick={() => window.location.reload()}>
        {t.common.reload}
      </Button>
    </div>
  );
}

/** One line of news, next to what it is about. */
export function Note({ icon: Icon = Info, tone = "text", children, className }: { icon?: LucideIcon; tone?: "text" | "warn" | "bad" | "ok"; children: ReactNode; className?: string }) {
  const front = { text: "text-text", warn: "text-warn", bad: "text-bad", ok: "text-ok" }[tone];
  return (
    <div role={tone === "bad" ? "alert" : undefined} className={cn("flex items-start gap-2.5 rounded-control bg-panel px-3.5 py-3 text-sm", className)}>
      <Icon size={18} strokeWidth={2.3} aria-hidden className={cn("mt-px shrink-0", front)} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export const Problem = ({ children, className }: { children?: string | null; className?: string }) =>
  children ? (
    <Note icon={CircleAlert} tone="bad" className={cn("arrive font-medium", className)}>
      {children}
    </Note>
  ) : null;

export function OfflineNote() {
  const { t } = useTranslation();
  return (
    <div role="status" className="arrive flex items-center gap-2.5 bg-solid px-5 py-2.5 text-sm font-medium text-on-solid">
      <WifiOff size={17} strokeWidth={2.3} aria-hidden />
      {t.common.offline}
    </div>
  );
}
