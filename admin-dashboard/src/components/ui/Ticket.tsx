import type { ReactNode } from "react";
import { papers, stubOf, type Paper } from "../../brand/tokens";
import { ticketPath } from "../../brand/ticketPath";
import { OnPaper } from "../../context/ThemeContext";
import { useWidth } from "../../lib/hooks";
import { cn } from "../../lib/utils";

type Props = {
  paper: Paper;
  height: number;
  /** Width of the stub on the right. */
  stub: number;
  children: ReactNode;
  foot: ReactNode;
  /** Without its colour: refunded, or not for sale. */
  pale?: boolean;
  corner?: number;
  bite?: number;
  hole?: number;
  className?: string;
};

/** A ticket lying down, with its stub on the right. Only tickets have this shape. */
export function Ticket({ paper, height, stub, children, foot, pale, corner = 16, bite = 9, hole = 4.8, className }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const shape = { width, height, split: width - stub, corner, bite, hole };
  return (
    <div ref={ref} className={cn("relative", className)} style={{ height }}>
      {width > 0 && (
        <svg aria-hidden width={width} height={height} className="absolute inset-0 overflow-visible">
          <path d={ticketPath({ ...shape, part: "main" })} fill={pale ? "var(--ticket-pale)" : papers[paper]} />
          <path d={ticketPath({ ...shape, part: "stub" })} fill={pale ? "var(--ticket-pale)" : papers[stubOf(paper)]} />
        </svg>
      )}
      {pale ? (
        <>
          <div className="absolute inset-y-0 left-0 text-soft" style={{ right: stub }}>
            {children}
          </div>
          <div className="absolute inset-y-0 right-0 text-soft" style={{ width: stub }}>
            {foot}
          </div>
        </>
      ) : (
        <>
          <OnPaper paper={paper} className="absolute inset-y-0 left-0 bg-transparent" style={{ right: stub }}>
            {children}
          </OnPaper>
          <OnPaper paper={stubOf(paper)} className="absolute inset-y-0 right-0 bg-transparent" style={{ width: stub }}>
            {foot}
          </OnPaper>
        </>
      )}
    </div>
  );
}
