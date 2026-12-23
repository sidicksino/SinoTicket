import { useEffect, useRef, useState } from "react";
import stillPass from "../assets/3d/pass.webp";
import { cn } from "../lib/utils";
import type { Pass, Printed } from "../three/pass";

/** The organiser's pass in 3D. `mistakes` goes up with every wrong answer, and the pass shakes its head. */
export function HangingPass({ role, email, blank, mistakes, className }: Printed & { mistakes: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pass = useRef<Pass | null>(null);
  const [state, setState] = useState<"waiting" | "alive" | "still">("waiting");
  const printed = useRef<Printed>({ role, email, blank });

  useEffect(() => {
    let alive = true;
    let made: Pass | null = null;
    const start = async () => {
      const [{ supports3D }, { Pass }] = await Promise.all([import("../three/kit"), import("../three/pass")]);
      if (!alive) return;
      if (!supports3D()) return setState("still");
      made = await Pass.open(canvas.current!, printed.current);
      if (!alive) return made.dispose();
      pass.current = made;
      setState("alive");
    };
    start().catch((error: unknown) => {
      console.error("No 3D on this page", error);
      if (alive) setState("still");
    });
    return () => {
      alive = false;
      made?.dispose();
      pass.current = null;
    };
  }, []);

  useEffect(() => {
    printed.current = { role, email, blank };
    pass.current?.print(printed.current);
  }, [role, email, blank, state]);

  useEffect(() => {
    if (mistakes) pass.current?.nudge(1.1);
  }, [mistakes]);

  return (
    <div aria-hidden className={cn("overflow-hidden", className)}>
      <canvas ref={canvas} className={cn("block size-full cursor-grab touch-pan-y active:cursor-grabbing", state !== "alive" && "opacity-0")} />
      {state === "still" && <img src={stillPass} alt="" className="absolute top-0 left-1/2 h-[84%] w-auto max-w-none -translate-x-1/2" />}
    </div>
  );
}
