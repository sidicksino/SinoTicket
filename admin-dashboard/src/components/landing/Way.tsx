import { ArrowDown } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { heroFacing, stagePicture } from "../../brand/pictures";
import type { Paper } from "../../brand/tokens";
import { OnPaper } from "../../context/ThemeContext";
import { useMedia } from "../../lib/hooks";
import { cn } from "../../lib/utils";
import type { LandingTexts } from "../../pages/landingTexts";
import type { Journey, SlotName, Slots } from "../../three/journey";
import { UprightTicket } from "../UprightTicket";
import { buttonLook } from "../ui/Button";
import { PosterTitle } from "../ui/Poster";

const SEAT = 12;

/**
 * The first five screens. One 3D canvas stays in place while the coloured sheets scroll by underneath it, and
 * the ticket travels from one free place (`Slot`) to the next. The words lie on top. Without WebGL the same
 * places hold still pictures.
 */
export function Way({ text, header }: { text: LandingTexts; header: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const slots = useRef<Partial<Slots>>({});
  const journey = useRef<Journey | null>(null);
  const [seat, setSeat] = useState(SEAT);
  const [state, setState] = useState<"waiting" | "alive" | "still">("waiting");
  const wide = useMedia("(min-width: 900px)");
  const words = useRef(text.ticket);

  useEffect(() => {
    let alive = true;
    let made: Journey | null = null;
    const start = async () => {
      const [{ supports3D }, { Journey }] = await Promise.all([import("../../three/kit"), import("../../three/journey")]);
      if (!alive) return;
      if (!supports3D()) return setState("still");
      made = await Journey.open(canvas.current!, slots.current as Slots, words.current, setSeat);
      if (!alive) return made.dispose();
      journey.current = made;
      setState("alive");
    };
    start().catch((error: unknown) => {
      console.error("No 3D on this page", error);
      if (alive) setState("still");
    });
    return () => {
      alive = false;
      made?.dispose();
      journey.current = null;
    };
  }, []);

  useEffect(() => {
    words.current = text.ticket;
    journey.current?.setWords(text.ticket);
  }, [text.ticket, state]);
  useEffect(() => journey.current?.setSeat(seat), [seat, state]);

  const slot = useCallback((name: SlotName) => (element: HTMLDivElement | null) => {
    if (element) slots.current[name] = element;
  }, []);

  const { ticket, steps } = text;
  const still = state === "still";
  const paperTicket = (used?: boolean) => (
    <div className="scale-[0.8] sm:scale-100">
      <UprightTicket title={ticket.title} venue={ticket.venue} category="Music" seed="a" section={ticket.sectionName} seat={seat} state={used ? "Used" : "Active"} />
    </div>
  );

  return (
    <div className="relative isolate">
      <div aria-hidden className="pointer-events-none sticky top-0 z-0 -mb-[100lvh] h-lvh overflow-hidden">
        <canvas ref={canvas} className={cn("block size-full transition-opacity duration-300", state === "alive" ? "opacity-100" : "opacity-0")} />
      </div>

      <Sheet look="azur" className="flex min-h-svh flex-col">
        <div className="relative z-10">{header}</div>
        <Slot ref={slot("hero")} label={text.hero.picture} className="min-h-[230px] flex-1 cursor-grab touch-pan-y active:cursor-grabbing">
          {state !== "alive" && <img src={heroFacing} alt="" width={609} height={480} className="absolute inset-0 m-auto h-[82%] w-[84%] object-contain" />}
        </Slot>
        <div className="relative z-10 mx-auto w-full max-w-[1640px] px-5 pb-7 sm:px-8 sm:pb-9">
          <PosterTitle as="h1" maxLines={wide ? 1 : 3} maxHeight={wide ? 230 : 250}>
            {text.hero.title}
          </PosterTitle>
          <div className="mt-6 flex flex-col gap-5 min-[56.25rem]:flex-row min-[56.25rem]:items-center min-[56.25rem]:justify-between">
            <p className="max-w-[580px] text-lg font-medium sm:text-xl">{text.hero.text}</p>
            <a href="#on" className={buttonLook("solid", "lg", "sm:self-start min-[56.25rem]:self-auto")}>
              {text.hero.see}
              <ArrowDown size={19} strokeWidth={2.4} aria-hidden />
            </a>
          </div>
        </div>
      </Sheet>

      <Step look="house" words={steps.seats} slot={slot("seats")} shape="wide" extra={<p aria-live="polite" className="mt-6 inline-flex h-11 items-center rounded-full bg-[#FF77B7] px-5 font-semibold text-[#16141A]">{steps.seats.chosen(seat)}</p>}>
        {still && <img src={stagePicture("rose")} alt="" className="w-full" />}
      </Step>
      <Step look="azur" words={steps.print} slot={slot("print")}>
        {still && paperTicket()}
      </Step>
      <Step look="house" words={steps.code} slot={slot("code")}>
        {still && paperTicket()}
      </Step>
      <Step look="pelouse" words={steps.door} slot={slot("door")}>
        {still && paperTicket(true)}
      </Step>
    </div>
  );
}

type Look = Paper | "house";

/** A coloured sheet: its colour lies under the canvas, its content over it. */
function Sheet({ look, className, children }: { look: Look; className?: string; children: ReactNode }) {
  const inside = (
    <>
      <div aria-hidden className="absolute inset-0 -z-10 bg-ground" />
      {children}
    </>
  );
  const box = cn("relative bg-transparent", className);
  if (look === "house") return <section className={cn("in-house", box)}>{inside}</section>;
  return (
    <OnPaper paper={look} role="region" className={box}>
      {inside}
    </OnPaper>
  );
}

function Slot({ ref, label, className, children }: { ref: Ref<HTMLDivElement>; label: string; className?: string; children?: ReactNode }) {
  return (
    <div ref={ref} role="img" aria-label={label} className={cn("relative z-10 grid place-items-center overflow-hidden select-none", className)}>
      {children}
    </div>
  );
}

type StepProps = { look: Look; words: { title: string; text: string; picture: string }; slot: Ref<HTMLDivElement>; shape?: "wide"; extra?: ReactNode; children?: ReactNode };

function Step({ look, words, slot, shape, extra, children }: StepProps) {
  const wide = useMedia("(min-width: 900px)");
  return (
    <Sheet look={look}>
      <div className={cn("mx-auto grid w-full max-w-[1400px] items-center gap-x-16 px-5 py-14 sm:px-8 min-[56.25rem]:min-h-[108svh]", shape === "wide" ? "min-[56.25rem]:grid-cols-[5fr_8fr]" : "min-[56.25rem]:grid-cols-2")}>
        <div className="relative z-10 order-2 min-[56.25rem]:order-1">
          <PosterTitle maxLines={2} maxHeight={wide ? 250 : 176} maxCap={116}>
            {words.title}
          </PosterTitle>
          <p className="mt-6 max-w-[460px] text-lg font-medium sm:text-xl">{words.text}</p>
          {extra}
        </div>
        <Slot ref={slot} label={words.picture} className={cn("order-1 mb-8 min-[56.25rem]:order-2 min-[56.25rem]:mb-0 min-[56.25rem]:h-[80svh]", shape === "wide" ? "h-[98vw] max-h-[56svh] min-[56.25rem]:max-h-none" : "h-[60svh]")}>
          {children}
        </Slot>
      </div>
    </Sheet>
  );
}
