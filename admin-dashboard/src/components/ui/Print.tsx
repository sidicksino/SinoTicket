import { useEffect, useRef, useState } from "react";
import { ink, plate, standIn, type Plate } from "../../brand/prints";
import { useWidth } from "../../lib/hooks";
import { cn } from "../../lib/utils";

type Props = {
  /** Address of the photograph. When it is missing or does not load, a print of the same kind takes its place. */
  src?: string | null;
  category?: string | null;
  /** Picks among several stand-ins: the id of the event. */
  seed?: string;
  height: number;
  /** Height of the upper edge that dissolves into dots. */
  melt?: number;
  className?: string;
  label?: string;
};

/** A photograph printed in black ink on whatever lies underneath. */
export function Print({ src, category, seed, height, melt = 0, className, label }: Props) {
  const [box, width] = useWidth<HTMLDivElement>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const spare = standIn(category, seed);
  const [shown, setShown] = useState<{ key: string; plate: Plate | null; own: boolean; plain?: boolean } | null>(null);
  const key = `${src}|${spare.file}`;

  useEffect(() => {
    let alive = true;
    const show = (made: Plate | null, own: boolean, plain = false) => alive && setShown({ key, plate: made, own, plain });
    const fallBack = () => plate(spare.file).then((made) => show(made, false)).catch(() => {});
    if (!src) fallBack();
    else
      plate(src)
        .then((made) => show(made, true))
        .catch(() => {
          // It may exist but not let its pixels be read. Then the browser itself prints it, a little less well.
          const image = new Image();
          image.onload = () => show(null, true, true);
          image.onerror = fallBack;
          image.src = src;
        });
    return () => {
      alive = false;
    };
  }, [key, src, spare.file]);

  const current = shown?.key === key ? shown : null;
  useEffect(() => {
    if (!canvas.current || !current?.plate || !width) return;
    ink(canvas.current, current.plate, current.own ? null : spare, { width, height, melt });
  }, [current, width, height, melt, spare]);

  return (
    <div ref={box} role={label ? "img" : undefined} aria-label={label} aria-hidden={!label} className={cn("pointer-events-none overflow-hidden", className)} style={{ height }}>
      {current?.plain ? (
        <img src={src!} alt="" className="size-full object-cover mix-blend-multiply contrast-110 grayscale" style={{ objectPosition: "50% 38%" }} />
      ) : (
        <canvas ref={canvas} className={cn("size-full transition-opacity duration-200", current ? "opacity-100" : "opacity-0")} />
      )}
    </div>
  );
}
