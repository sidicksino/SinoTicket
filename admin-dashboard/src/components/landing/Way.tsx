import { ArrowDown } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import heroStill from "../../assets/3d/hero/strip.webp";
import { stagePicture } from "../../brand/pictures";
import type { Paper } from "../../brand/tokens";
import { OnPaper } from "../../context/ThemeContext";
import { useMedia } from "../../lib/hooks";
import { cn } from "../../lib/utils";
import type { LandingTexts } from "../../pages/landingTexts";
import type { Journey, SlotName, Slots } from "../../three/journey";
import { UprightTicket } from "../UprightTicket";
import { buttonLook } from "../ui/Button";
import { PosterTitle } from "../ui/Poster";
import { StoreBadge } from "./GetApp";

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
  const high = useMedia("(min-height: 840px)");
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

      <Sheet look="azur" className="flex min-h-svh flex-col overflow-hidden">
        {still && <img src={heroStill} alt="" className="absolute inset-x-0 bottom-0 h-[350px] w-full object-cover object-right-bottom min-[56.25rem]:h-full" />}
        <div className="relative z-20">{header}</div>
        {/* The strip crosses the whole sheet, so its place lies under the words and not beside them. */}
        <div className="relative mx-auto flex w-full max-w-[1640px] flex-1 flex-col px-5 sm:px-8 min-[56.25rem]:justify-center min-[56.25rem]:pb-[27svh]">
          <div className="pointer-events-none relative z-20 pt-8 min-[56.25rem]:w-[47%]">
            <PosterTitle as="h1" maxLines={3} maxHeight={wide ? (high ? 330 : 204) : 196}>
              {text.hero.title}
            </PosterTitle>
            <p className="mt-6 max-w-[500px] text-lg font-medium sm:text-xl">{text.hero.text}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <div className="pointer-events-auto grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2.5 max-sm:w-full sm:flex sm:gap-3">
                <StoreBadge store="ios" text={text.app} />
                <StoreBadge store="android" text={text.app} />
              </div>
              <a href="#on" className={buttonLook("quiet", "lg", "pointer-events-auto h-[56px]")}>
                {text.hero.see}
                <ArrowDown size={19} strokeWidth={2.4} aria-hidden />
              </a>
            </div>
          </div>
          <Slot
            ref={slot("hero")}
            label={text.hero.picture}
            className="-mx-5 min-h-[350px] flex-1 cursor-grab touch-pan-y active:cursor-grabbing sm:-mx-8 min-[56.25rem]:absolute min-[56.25rem]:inset-y-0 min-[56.25rem]:right-0 min-[56.25rem]:mx-0 min-[56.25rem]:w-[50%]"
          />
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
      <div
        className={cn(
          "mx-auto grid w-full max-w-[1400px] items-center gap-x-16 px-5 py-14 sm:px-8 min-[56.25rem]:min-h-[108svh]",
          // The hall stands well clear of the strip of tickets above it.
          shape === "wide" ? "pt-28 min-[56.25rem]:grid-cols-[5fr_8fr] min-[56.25rem]:pt-[24svh]" : "min-[56.25rem]:grid-cols-2",
        )}
      >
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
