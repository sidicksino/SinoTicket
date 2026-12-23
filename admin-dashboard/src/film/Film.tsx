import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AbsoluteFill, Easing, Img, Sequence, continueRender, delayRender, interpolate, useCurrentFrame } from "remotion";
import { layoutPoster, posterLine, type PosterCut, type PosterOptions } from "../brand/poster";
import { ink, plate, standIn } from "../brand/prints";
import { heroTurn } from "./turn";
import { ticketPath } from "../brand/ticketPath";
import { INK, paperOf, papers, stubOf } from "../brand/tokens";
import type { Locale } from "../lib/format";
import { drawCode } from "../brand/code";
import { FILM } from "./size";
import { filmWords, type FilmWords } from "./words";

/**
 * The film of the landing page, fifteen seconds and no sound: an evening is announced, five posters are pasted
 * one over the other, they hang on the wall, and one of them becomes the ticket. It begins and ends on azur, so
 * it can go round. `npm run film` makes a file of it.
 */
export type FilmProps = { locale: Locale };

const OUT = Easing.bezier(0.16, 1, 0.3, 1);
const IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
/** From `a` to `b` while the film goes from one frame to another. */
const go = (frame: number, from: number, to: number, a: number, b: number, easing = OUT) => interpolate(frame, [from, to], [a, b], { easing, extrapolateLeft: "clamp", extrapolateRight: "clamp" });

const BILL = 42;
const WALL = 48 + BILL * 5;
const TICKET = WALL + 66;
const END = 402;

export function Film({ locale }: FilmProps) {
  const words = filmWords[locale];
  return (
    <AbsoluteFill style={{ background: papers.azur, color: INK, fontFamily: '"Instrument Sans"', fontWeight: 600, overflow: "hidden" }}>
      <Sequence durationInFrames={60}>
        <Opening title={words.opening} />
      </Sequence>
      {words.bills.map((bill, i) => (
        <Sequence key={bill.kind} from={48 + i * BILL} durationInFrames={BILL + 14}>
          <Pasted index={i} bill={bill} venue={words.venue} />
        </Sequence>
      ))}
      <Sequence from={WALL} durationInFrames={TICKET - WALL + 14}>
        <Wall words={words} />
      </Sequence>
      <Sequence from={TICKET} durationInFrames={END - TICKET + 14}>
        <TheTicket words={words} />
      </Sequence>
      <Sequence from={END}>
        <Closing title={words.closing} />
      </Sequence>
    </AbsoluteFill>
  );
}

/* ---------- Scenes ---------- */

function Opening({ title }: { title: string }) {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
      <Title width={1720} maxLines={2} maxHeight={780} rise={(line) => go(frame, 2 + line * 5, 20 + line * 5, 1, 0)}>
        {title}
      </Title>
    </AbsoluteFill>
  );
}

type Bill = FilmWords["bills"][number];
/** Where each sheet comes from. */
const FROM = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
  [0, 1],
];

function Pasted({ bill, index, venue }: { bill: Bill; index: number; venue: string }) {
  const frame = useCurrentFrame();
  const away = go(frame, 0, 13, 1, 0);
  const [x, y] = FROM[index];
  const flip = index % 2 === 1;
  const drift = interpolate(frame, [0, BILL + 14], [1.09, 1]);
  return (
    <AbsoluteFill style={{ background: papers[paperOf(bill.kind)], transform: `translate(${x * away * 100}%, ${y * away * 100}%)`, flexDirection: flip ? "row-reverse" : "row" }}>
      <div style={{ width: 1060, height: "100%", padding: "84px 0 84px", marginLeft: flip ? 0 : 84, marginRight: flip ? 84 : 0, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <Title width={1060} maxLines={2} maxHeight={640} rise={(line) => go(frame, 5 + line * 3, 19 + line * 3, 1, 0)}>
          {bill.title}
        </Title>
        <div>
          <div style={{ fontSize: 34, marginBottom: 22 }}>{venue}</div>
          <div style={{ borderTop: `7px solid ${INK}`, paddingTop: 30, display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <Word cap={74} cut={85}>
              {bill.day}
            </Word>
            <Word cap={74} cut={85}>
              {bill.time}
            </Word>
          </div>
        </div>
      </div>
      <div style={{ position: "absolute", top: 0, bottom: 0, [flip ? "left" : "right"]: 0, width: 760, overflow: "hidden" }}>
        <Photo kind={bill.kind} width={760} height={1080} melt={200} style={{ maskImage: `linear-gradient(to ${flip ? "left" : "right"}, transparent, #000 22%)`, transform: `scale(${drift})`, transformOrigin: "50% 100%" }} />
      </div>
    </AbsoluteFill>
  );
}

/** The five posters side by side, seen by someone walking past. */
function Wall({ words }: { words: FilmWords }) {
  const frame = useCurrentFrame();
  const turn = go(frame, 0, 60, -34, -6, Easing.out(Easing.cubic));
  const slide = go(frame, 0, 60, 460, 0, Easing.out(Easing.cubic));
  const chosen = go(frame, 40, 64, 0, 1, IN_OUT);
  const order = [3, 1, 0, 2, 4];
  return (
    <AbsoluteFill style={{ background: "#16141A", perspective: 2100, justifyContent: "center", alignItems: "center" }}>
      <div style={{ display: "flex", gap: 44, transform: `translateX(${slide}px) rotateY(${turn * (1 - chosen)}deg)`, transformStyle: "preserve-3d" }}>
        {order.map((n, i) => {
          const bill = words.bills[n];
          const mine = n === 0;
          const drop = go(frame, i * 3, 16 + i * 3, 1, 0);
          return (
            <div key={n} style={{ width: CARD.width, height: CARD.height, transform: mine ? `translateZ(${chosen * 220}px)` : `translateY(${(drop * -1.5 + chosen * (i % 2 ? 1.6 : -1.6)) * 760}px)` }}>
              <Card bill={bill} venue={words.venue} />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

const CARD = { width: 420, height: 610, foot: 138 };

/** One poster, printed like a ticket without its stub. */
function Card({ bill, venue }: { bill: Bill; venue: string }) {
  return (
    <div style={{ position: "relative", width: CARD.width, height: CARD.height, background: papers[paperOf(bill.kind)], borderRadius: 28, overflow: "hidden" }}>
      <Face bill={bill} venue={venue} photo={300} />
    </div>
  );
}

function Face({ bill, venue, photo }: { bill: Bill; venue: string; photo: number }) {
  return (
    <>
      <Photo kind={bill.kind} width={CARD.width} height={photo} melt={70} style={{ position: "absolute", left: 0, bottom: 0 }} />
      <div style={{ position: "absolute", left: 28, right: 28, top: 26, fontSize: 21 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 20 }}>
          <span>{bill.day}</span>
          <span>{bill.time}</span>
        </div>
        <Title width={CARD.width - 56} maxLines={2} maxHeight={170} maxCap={84}>
          {bill.title}
        </Title>
        <div style={{ marginTop: 18 }}>{venue}</div>
      </div>
    </>
  );
}

/** The chosen poster gets its stub, turns over to its code, turns back, and is torn. */
function TheTicket({ words }: { words: FilmWords }) {
  const frame = useCurrentFrame();
  const bill = words.bills[0];
  const paper = paperOf(bill.kind);
  const stub = stubOf(paper);
  const angle = go(frame, 6, 26, 0, 180, IN_OUT) + go(frame, 44, 62, 0, 180, IN_OUT);
  const torn = go(frame, 66, 80, 0, 1, Easing.in(Easing.quad));
  const sheet = go(frame, 0, 10, 0, 1);
  const scale = go(frame, 0, 14, 1.12, 1.58);
  const back = Math.cos((angle * Math.PI) / 180) < 0;
  const shape = { width: CARD.width, height: CARD.height, split: CARD.height - CARD.foot, upright: true, corner: 28, bite: 17, hole: 7.4 };
  const read = go(frame, 27, 42, 0, 1, Easing.linear);
  return (
    <AbsoluteFill style={{ background: papers.pelouse, clipPath: `circle(${sheet * 120}% at 50% 50%)`, perspective: 2300, justifyContent: "center", alignItems: "center" }}>
      <div style={{ position: "relative", width: CARD.width, height: CARD.height, transform: `scale(${scale}) rotateY(${angle}deg)`, transformStyle: "preserve-3d", filter: "drop-shadow(0 26px 30px rgba(22,20,26,.28))" }}>
        <div style={{ position: "absolute", inset: 0, transform: back ? "scaleX(-1)" : undefined }}>
          <svg width={CARD.width} height={CARD.height} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
            <defs>
              <clipPath id="film-main">
                <path d={ticketPath({ ...shape, part: "main" })} />
              </clipPath>
            </defs>
            <path d={ticketPath({ ...shape, part: "main" })} fill={papers[paper]} />
          </svg>
          <div style={{ position: "absolute", left: 0, top: 0, width: CARD.width, height: CARD.height - CARD.foot, clipPath: "url(#film-main)" }}>{back ? <Code scan={words.scan} read={read} /> : <Face bill={bill} venue={words.venue} photo={210} />}</div>
          <div style={{ position: "absolute", inset: 0, transform: `translate(${torn * 130}px, ${torn * 560}px) rotate(${torn * 26}deg)`, transformOrigin: "50% 90%" }}>
            <svg width={CARD.width} height={CARD.height} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
              <path d={ticketPath({ ...shape, part: "stub" })} fill={papers[stub]} />
            </svg>
            <div style={{ position: "absolute", left: 28, right: 28, bottom: 30, display: "flex", justifyContent: "space-between", fontSize: 21 }}>
              <span>
                <span style={{ display: "block", marginBottom: 10 }}>{words.section}</span>
                <Word cap={38} cut={128}>
                  VIP
                </Word>
              </span>
              <span style={{ textAlign: "right" }}>
                <span style={{ display: "block", marginBottom: 10 }}>{words.seat}</span>
                <Word cap={38} cut={128}>
                  12
                </Word>
              </span>
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

function Code({ scan, read }: { scan: string; read: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 630, 630);
    ctx.fillStyle = INK;
    drawCode(ctx, 0, 0, 630);
  }, []);
  return (
    <div style={{ textAlign: "center", fontSize: 21 }}>
      <div style={{ position: "relative", margin: "48px auto 22px", width: 320, height: 320, borderRadius: 20, background: "#fff", padding: 28 }}>
        <canvas ref={canvas} width={630} height={630} style={{ width: 264, height: 264 }} />
        {read > 0 && read < 1 && <div style={{ position: "absolute", left: -14, right: -14, top: 20 + read * 280, height: 6, borderRadius: 3, background: "#ff3b30" }} />}
      </div>
      {scan}
    </div>
  );
}

function Closing({ title }: { title: string }) {
  const frame = useCurrentFrame();
  const up = go(frame, 0, 14, 100, 0);
  const middle = (heroTurn.length - 1) / 2;
  const at = Math.round(go(frame, 0, 36, 2, middle, Easing.out(Easing.cubic)));
  // The film starts again on bare azur.
  const leave = go(frame, 41, 48, 0, 1, Easing.in(Easing.quad));
  return (
    <AbsoluteFill style={{ background: papers.azur, transform: `translateY(${up}%)`, justifyContent: "center", alignItems: "center" }}>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", gap: 66, transform: `translateY(${leave * -110}%)` }}>
        {/* All of them are there from the start, so that none is still loading when its turn comes. */}
        <div style={{ position: "relative", width: 760, height: 599 }}>
          {heroTurn.map((src, i) => (
            <Img key={src} src={src} style={{ position: "absolute", inset: 0, width: "100%", opacity: i === at ? 1 : 0 }} />
          ))}
        </div>
        <Title width={1500} maxLines={1} maxHeight={200} rise={() => go(frame, 8, 24, 1, 0)}>
          {title}
        </Title>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

/* ---------- Letters and photographs ---------- */

type TitleProps = PosterOptions & { width: number; children: string; /** How far below its place a line still is: 1 is out of sight. */ rise?: (line: number) => number };

function Title({ width, children, rise, ...options }: TitleProps) {
  const layout = layoutPoster(children, width, options);
  return (
    <svg width={layout.width} height={layout.height} style={{ display: "block", overflow: "visible", flexShrink: 0 }}>
      {layout.lines.map((line, i) => {
        const down = (rise?.(i) ?? 0) * line.cap * 1.35;
        const id = `line-${children.length}-${Math.round(width)}-${i}`;
        const room = line.cap * 0.3;
        const text = (
          <text fontFamily={line.fontFamily} fontSize={line.fontSize} fill={INK} transform={`translate(${line.left * line.scaleX} ${line.top + line.cap + down}) scale(${line.scaleX} 1)`}>
            {line.text}
          </text>
        );
        if (down < 0.5) return <g key={i}>{text}</g>;
        return (
          <g key={i} clipPath={`url(#${id})`}>
            <clipPath id={id}>
              <rect x={-20} y={line.top - room} width={width + 40} height={line.cap + room} />
            </clipPath>
            {text}
          </g>
        );
      })}
    </svg>
  );
}

function Word({ children, cap, cut }: { children: string; cap: number; cut: PosterCut }) {
  const line = posterLine(children, cap, cut);
  return (
    <svg width={line.width} height={cap} style={{ display: "inline-block", overflow: "visible" }}>
      <text fontFamily={line.fontFamily} fontSize={line.fontSize} x={line.left} y={cap} fill={INK}>
        {children.toLocaleUpperCase("fr").replace(/'/g, "’")}
      </text>
    </svg>
  );
}

function Photo({ kind, width, height, melt, style }: { kind: string; width: number; height: number; melt: number; style?: CSSProperties }): ReactNode {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [handle] = useState(() => delayRender(`Printing ${kind}`));
  useEffect(() => {
    const spare = standIn(kind, "b");
    let alive = true;
    plate(spare.file)
      .then((made) => alive && canvas.current && ink(canvas.current, made, spare, { width, height, melt }))
      .finally(() => continueRender(handle));
    return () => {
      alive = false;
    };
  }, [kind, width, height, melt, handle]);
  return <canvas ref={canvas} style={{ width, height, display: "block", ...style }} />;
}

export default Film;
export { FILM };
