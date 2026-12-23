import { papers, paperOf, stubOf } from "../brand/tokens";
import { ticketPath } from "../brand/ticketPath";
import { OnPaper } from "../context/ThemeContext";
import { useTranslation } from "../i18n";
import { fitLine } from "../brand/poster";
import { PosterText, PosterTitle } from "./ui/Poster";
import { Print } from "./ui/Print";

type Props = { title: string; date?: string; venue?: string; category?: string; image?: string | null; seed: string; section: string; seat?: number; state: string; width?: number };

const HEIGHT = 424;
const STUB = 96;
/** How far the stub has come away from a ticket that was used. */
const APART = 12;

/** A ticket the way its owner sees it. Used: the stub is torn off. Refunded: the colour is gone. */
export function UprightTicket({ title, date, venue, category, image, seed, section, seat, state, width = 292 }: Props) {
  const { t, f } = useTranslation();
  const paper = paperOf(category);
  const stub = stubOf(paper);
  const pale = state === "Refunded";
  const torn = state === "Used";
  const shape = { width, height: HEIGHT, split: HEIGHT - STUB, upright: true, corner: 20, bite: 11, hole: 4.8, torn };
  const name = fitLine(section, 24, width - 130);
  const clip = `ticket-${seed}`;
  const words = pale ? "text-soft" : "";

  return (
    <div className="relative mx-auto" style={{ width, height: HEIGHT + (torn ? APART : 0) }}>
      <svg aria-hidden width={width} height={HEIGHT} className="absolute inset-0 overflow-visible">
        <defs>
          <clipPath id={clip}>
            <path d={ticketPath({ ...shape, part: "main" })} />
          </clipPath>
        </defs>
        <path d={ticketPath({ ...shape, part: "main" })} fill={pale ? "var(--ticket-pale)" : papers[paper]} />
        <path d={ticketPath({ ...shape, part: "stub" })} fill={pale ? "var(--ticket-pale)" : papers[stub]} transform={torn ? `translate(3 ${APART}) rotate(1.4 ${width / 2} ${HEIGHT})` : undefined} />
      </svg>
      <OnPaper paper={paper} className={`absolute inset-x-0 top-0 bg-transparent ${pale ? "opacity-60" : ""}`} style={{ height: HEIGHT - STUB, clipPath: `url(#${clip})` }}>
        <Print src={image} category={category} seed={seed} height={132} melt={34} className="absolute inset-x-0 bottom-0" />
        <div className="relative px-5 pt-5">
          <div className="flex justify-between text-sm font-semibold">
            <span>{date ? f.posterDay(date) : "\u00a0"}</span>
            <span>{date && f.time(date)}</span>
          </div>
          <PosterTitle as="p" maxLines={3} maxHeight={98} maxCap={46} className="mt-3">
            {title}
          </PosterTitle>
          {venue && <p className="mt-2.5 truncate text-sm font-semibold">{venue}</p>}
        </div>
      </OnPaper>
      <OnPaper paper={stub} className={`absolute inset-x-0 flex items-end justify-between bg-transparent px-5 pb-5 ${words}`} style={{ top: HEIGHT - STUB, height: STUB, transform: torn ? `translate(3px, ${APART}px) rotate(1.4deg)` : undefined, transformOrigin: "50% 100%", opacity: pale ? 0.6 : 1 }}>
        <span>
          <span className="mb-1.5 block text-sm font-semibold">{t.tickets.section}</span>
          <PosterText cap={name.cap} cut={name.cut}>
            {section}
          </PosterText>
        </span>
        <span className="text-right">
          <span className="mb-1.5 block text-sm font-semibold">{t.tickets.number}</span>
          <PosterText cap={24} cut={85}>
            {seat != null ? String(seat) : "–"}
          </PosterText>
        </span>
      </OnPaper>
    </div>
  );
}
