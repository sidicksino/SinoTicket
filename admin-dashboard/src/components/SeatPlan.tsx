import { memo, useMemo, useRef } from "react";
import { ratio, seatPicture, stagePicture, stageScreen } from "../brand/pictures";
import { papers, type Paper } from "../brand/tokens";
import { useTranslation } from "../i18n";
import { cn } from "../lib/utils";
import { PosterTitle } from "./ui/Poster";

export type SeatState = "free" | "held" | "taken";
export type Seat = { id: string; number: number; state: SeatState };

const AISLE = 0.55;
/** Rows near the stage are further away, so they are smaller. */
const depth = (row: number) => 0.84 + 0.16 * Math.min(1, row / 7);

/** The stage in 3D, with the title of the event on its screen. */
export function Stage({ title, paper, width, as = "p" }: { title: string; paper: Paper; width: number; as?: "h2" | "p" }) {
  const height = width / ratio.stage;
  const inner = { width: (stageScreen.right - stageScreen.left) * width, height: (stageScreen.bottom - stageScreen.top) * height };
  return (
    <div className="relative mx-auto" style={{ width, height }}>
      <img src={stagePicture(paper)} alt="" className="size-full" />
      <div className="absolute grid place-items-center text-[#16141a]" style={{ left: stageScreen.left * width, top: stageScreen.top * height, ...inner }}>
        <PosterTitle as={as} width={inner.width - 28} maxHeight={inner.height - 26} maxLines={3}>
          {title}
        </PosterTitle>
      </div>
    </div>
  );
}

type Props = { seats: Seat[]; paper: Paper; width: number; chosen: string | null; onChoose: (id: string) => void };

/** Wide enough to see a big section at once, and no wider than a small one needs. A seat is at most 60 across. */
function shapeOf(count: number, room: number) {
  const most = room < 560 ? 8 : room < 820 ? 14 : 20;
  const across = Math.min(most, Math.max(8, 2 * Math.round(Math.sqrt(count * 1.6) / 2)));
  return { across, width: Math.min(room, (across + 1) * 60) };
}

/** The seats as in the app, only wider: more seats to a row, and every one can be chosen. */
export function SeatPlan({ seats, paper, width: room, chosen, onChoose }: Props) {
  const { t } = useTranslation();
  const plan = useRef<HTMLDivElement>(null);
  const { across, width } = shapeOf(seats.length, room);
  const rows = useMemo(() => Array.from({ length: Math.ceil(seats.length / across) }, (_, i) => seats.slice(i * across, (i + 1) * across)), [seats, across]);
  const at = Math.max(0, seats.findIndex((s) => s.id === chosen));

  const go = (to: number) => {
    const seat = seats[Math.max(0, Math.min(seats.length - 1, to))];
    onChoose(seat.id);
    plan.current?.querySelector<HTMLElement>(`[data-seat="${seat.id}"]`)?.focus();
  };
  return (
    <div
      ref={plan}
      role="group"
      aria-label={t.seats.title}
      onKeyDown={(e) => {
        const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: across, ArrowUp: -across }[e.key];
        if (!by) return;
        e.preventDefault();
        go(at + by);
      }}
      style={{ width }}
      className="mx-auto pb-3"
    >
      {rows.map((row, i) => (
        <SeatRow key={row[0].id} row={i} seats={row} across={across} width={width} paper={paper} chosen={row.some((s) => s.id === chosen) ? chosen : null} first={i === 0 && !chosen} onChoose={onChoose} />
      ))}
    </div>
  );
}

const SeatRow = memo(function SeatRow({ row, seats, across, width, paper, chosen, first, onChoose }: { row: number; seats: Seat[]; across: number; width: number; paper: Paper; chosen: string | null; first: boolean; onChoose: (id: string) => void }) {
  const { t } = useTranslation();
  const scale = depth(row);
  const whole = width / (across + AISLE + 0.45);
  const pitch = whole * scale;
  const seat = pitch * 0.94;
  const tall = seat / ratio.seat;
  const furthest = (across - 1 + AISLE) / 2;
  // A last row that is not full sits in the middle.
  const start = Math.floor((across - seats.length) / 2);
  return (
    <div className="relative" style={{ height: whole * 1.08 * scale }}>
      {seats.map(({ id, number, state }, i) => {
        const place = start + i;
        const d = place - (across - 1) / 2 + (place < across / 2 ? -AISLE / 2 : AISLE / 2);
        const side = d / furthest;
        const mine = id === chosen;
        return (
          <button
            key={id}
            type="button"
            data-seat={id}
            aria-pressed={mine}
            aria-label={`${t.seats.seat(number)}, ${t.seats.state[state]}`}
            tabIndex={mine || (first && i === 0) ? 0 : -1}
            onClick={() => onChoose(id)}
            className="group absolute top-0 cursor-pointer rounded-lg outline-offset-0"
            // The rows bend around the stage.
            style={{ left: width / 2 + d * pitch - pitch / 2, width: pitch, height: "100%", transform: `translateY(${-side * side * 9 * scale}px) rotate(${-side * 4}deg)` }}
          >
            <span className="absolute bottom-0 block transition-transform duration-100 group-hover:-translate-y-[2px] group-active:scale-90" style={{ left: (pitch - seat) / 2, width: seat, height: tall }}>
              <img src={seatPicture(state, paper)} alt="" loading="lazy" className="absolute inset-0 size-full" />
              {mine && state === "free" && <img src={seatPicture("mine", paper)} alt="" className="arrive absolute inset-0 size-full" />}
              {/* A seat that is held or taken keeps its look; a ring in the colour of the event shows that it is the one. */}
              {mine && state !== "free" && <span className="absolute inset-x-0 bottom-0 top-[24%] rounded-[30%] border-[2.5px]" style={{ borderColor: papers[paper] }} />}
              {state === "free" && (
                <span aria-hidden className={cn("absolute inset-x-0 grid place-items-center leading-none", mine ? "text-[#16141a]" : "text-text")} style={{ top: 0.47 * tall, height: 0.39 * tall, fontFamily: "Poster-75", fontSize: seat * (number > 999 ? 0.23 : 0.3) }}>
                  {number}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
});
