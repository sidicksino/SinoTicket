import { Download } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { STORES } from "../../lib/places";
import { cn } from "../../lib/utils";
import type { LandingTexts } from "../../pages/landingTexts";
import { buttonLook } from "../ui/Button";

type Words = LandingTexts["app"];
type Store = keyof typeof STORES;

const SHOWN_MS = 3000;

/** The app can't be downloaded yet: a click says so for a moment. */
function useSoon() {
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    if (!asked) return;
    const timer = setTimeout(() => setAsked(0), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [asked]);
  return [asked > 0, () => setAsked((n) => n + 1)] as const;
}

/** What a button says, and what it says after a click. Both share one place, so it keeps its size. */
function Swap({ now, then, turned, className }: { now: ReactNode; then: ReactNode; turned: boolean; className?: string }) {
  return (
    <span aria-hidden className={cn("grid items-center", className)}>
      <span className={cn("col-start-1 row-start-1", turned && "invisible")}>{now}</span>
      <span className={cn("col-start-1 row-start-1", !turned && "invisible")}>{then}</span>
    </span>
  );
}

const Spoken = ({ children }: { children: ReactNode }) => (
  <span role="status" className="sr-only">
    {children}
  </span>
);

/** The small one in the menu. */
export function GetApp({ text }: { text: Words }) {
  const [soon, ask] = useSoon();
  return (
    <>
      <button type="button" aria-label={text.get} onClick={ask} className={buttonLook("solid", "md", "mr-2")}>
        <Swap
          turned={soon}
          className="justify-items-center"
          now={
            <span className="inline-flex items-center gap-2">
              <Download size={18} strokeWidth={2.4} />
              {text.get}
            </span>
          }
          then={text.soon}
        />
      </button>
      <Spoken>{soon && text.soon}</Spoken>
    </>
  );
}

const marks: Record<Store, ReactNode> = {
  ios: (
    <path
      fill="#fff"
      d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"
    />
  ),
  android: (
    <>
      <path fill="#00C8FF" d="M1.337.924a1.486 1.486 0 0 0-.112.568v21.017c0 .217.045.419.124.6l11.155-11.087L1.337.924z" />
      <path fill="#00E07A" d="M13.544 10.989l3.258-3.238L3.45.195a1.466 1.466 0 0 0-.946-.179l11.04 10.973z" />
      <path fill="#FFCB05" d="M22.018 13.298l-3.919 2.218-3.515-3.493 3.543-3.521 3.891 2.202a1.49 1.49 0 0 1 0 2.594z" />
      <path fill="#FF3D47" d="M13.544 13.056l-11 10.933c.298.036.612-.016.906-.183l13.324-7.54-3.23-3.21z" />
    </>
  ),
};

/** The badge everybody knows from other apps. It becomes a link once the store's address is in `STORES`. */
export function StoreBadge({ store, text, className }: { store: Store; text: Words; className?: string }) {
  const [soon, ask] = useSoon();
  const { lead, name } = text[store];
  const look = cn(
    "press inline-flex h-[56px] items-center gap-2 rounded-[11px] border border-[#A6A6A6] bg-black px-2.5 text-left whitespace-nowrap text-white select-none hover:bg-[#1F1F1F] sm:gap-2.5 sm:px-3.5",
    className,
  );
  const lines = (small: string, big: string) => (
    <span className="block">
      <span className="block text-[10px] leading-[13px] font-medium sm:text-[11px]">{small}</span>
      <span className="block text-[18px] leading-[22px] font-semibold tracking-[-0.01em] sm:text-[21px] sm:leading-[24px]">{big}</span>
    </span>
  );
  const inside = (
    <>
      <svg viewBox="0 0 24 24" aria-hidden className="size-[25px] shrink-0 sm:size-[29px]">
        {marks[store]}
      </svg>
      <Swap turned={soon} now={lines(lead, name)} then={lines(name, text.soon)} />
    </>
  );
  const label = `${lead} ${name}`.replace("’ ", "’");
  if (STORES[store]) {
    return (
      <a href={STORES[store]} aria-label={label} className={look}>
        {inside}
      </a>
    );
  }
  return (
    <>
      <button type="button" aria-label={label} onClick={ask} className={look}>
        {inside}
      </button>
      <Spoken>{soon && `${name}: ${text.soon}`}</Spoken>
    </>
  );
}
