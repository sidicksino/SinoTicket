import { useEffect, useRef, useState } from "react";
import { heroFacing, heroTurn, ratio } from "../brand/pictures";

const MIDDLE = Math.floor(heroTurn.length / 2);

/**
 * The ticket of the logo, a real 3D object photographed all the way round. It turns towards the pointer.
 * The other pictures (0.8 MB) only come where there is a mouse, motion is welcome and data is not scarce.
 */
export function TurningTicket({ className }: { className?: string }) {
  const image = useRef<HTMLImageElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const thrifty = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (thrifty || !window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    let alive = true;
    const pictures = heroTurn.map((src) => Object.assign(new Image(), { src }));
    Promise.all(pictures.map((p) => p.decode())).then(
      () => alive && setReady(true),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    let at = MIDDLE;
    let goal = MIDDLE;
    let frame = 0;
    const step = () => {
      at += (goal - at) * 0.16;
      if (image.current) image.current.src = heroTurn[Math.round(at)];
      frame = Math.abs(goal - at) > 0.3 ? requestAnimationFrame(step) : 0;
    };
    const follow = (e: PointerEvent) => {
      const from = (e.clientX / window.innerWidth - 0.5) * 2;
      goal = MIDDLE + Math.max(-1, Math.min(1, from)) * (heroTurn.length / 2 - 1) * 0.8;
      if (!frame) frame = requestAnimationFrame(step);
    };
    window.addEventListener("pointermove", follow);
    return () => {
      window.removeEventListener("pointermove", follow);
      cancelAnimationFrame(frame);
    };
  }, [ready]);

  return <img ref={image} src={heroFacing} alt="SinoTicket" width={609} height={Math.round(609 / ratio.hero)} className={className} />;
}
