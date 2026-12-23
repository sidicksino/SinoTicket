import type { CSSProperties } from "react";
import { layoutPoster, posterLine, type PosterCut, type PosterOptions } from "../../brand/poster";
import { useWidth } from "../../lib/hooks";
import { cn } from "../../lib/utils";

type TitleProps = PosterOptions & {
  children: string;
  /** Pass it when you know it. Otherwise the title fills whatever it stands in. */
  width?: number;
  as?: "h1" | "h2" | "h3" | "p";
  className?: string;
};

/** A title set like a wood-type poster: every line fills the width. See brand/poster.ts. */
export function PosterTitle({ children, width, as: Tag = "h2", className, ...options }: TitleProps) {
  const [ref, measured] = useWidth<HTMLHeadingElement>();
  const layout = layoutPoster(children, width ?? measured, options);
  return (
    <Tag ref={ref} className={cn("block", className)} style={{ width }}>
      <span className="sr-only">{children}</span>
      <svg aria-hidden width={layout.width} height={layout.height} className="block overflow-visible fill-current">
        {layout.lines.map((line, i) => (
          <text key={i} fontFamily={line.fontFamily} fontSize={line.fontSize} transform={`translate(${line.left * line.scaleX} ${line.top + line.cap}) scale(${line.scaleX} 1)`}>
            {line.text}
          </text>
        ))}
      </svg>
    </Tag>
  );
}

type TextProps = { children: string; cap: number; cut?: PosterCut; label?: string; className?: string; style?: CSSProperties };

/** One word or number in poster letters of a given height, not stretched. */
export function PosterText({ children, cap, cut = 85, label, className, style }: TextProps) {
  const text = children.toLocaleUpperCase("fr").replace(/'/g, "’").replace(/\u00a0/g, " ");
  const line = posterLine(children, cap, cut);
  return (
    <span className={cn("inline-block shrink-0 align-baseline", className)} style={style}>
      <span className="sr-only">{label ?? children}</span>
      <svg aria-hidden width={line.width} height={cap} className="block overflow-visible fill-current">
        <text fontFamily={line.fontFamily} fontSize={line.fontSize} x={line.left} y={cap} xmlSpace="preserve">
          {text}
        </text>
      </svg>
    </span>
  );
}
