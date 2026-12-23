import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { seatPicture } from "../../brand/pictures";
import type { LandingTexts } from "../../pages/landingTexts";

const Screening = lazy(() => import("./Screening"));

/** A dark hall with the film on the screen, and the first row of the audience in front of it. */
export function Cinema({ text }: { text: LandingTexts["film"] }) {
  const hall = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: "900px" });
    watch.observe(hall.current!);
    return () => watch.disconnect();
  }, []);
  return (
    <section ref={hall} aria-label={text.title} className="in-house relative overflow-hidden bg-ground pt-14 sm:pt-20">
      <div className="relative mx-auto w-[min(94vw,1280px,calc(78svh*16/9))]">
        <div className="aspect-video overflow-hidden rounded-[10px] bg-[#4B8BFF] shadow-[0_0_140px_rgba(75,139,255,0.28)] sm:rounded-[16px]">
          {near && (
            <Suspense fallback={null}>
              <Screening text={text} />
            </Suspense>
          )}
        </div>
      </div>
      <Row />
    </section>
  );
}

const TAKEN = [0, 1, 3, 4, 5, 7, 8, 10, 11];

function Row() {
  return (
    <div aria-hidden className="pointer-events-none mt-6 brightness-[0.42] flex justify-center gap-[0.8vw] sm:mt-8">
      {Array.from({ length: 13 }, (_, i) => (
        <img key={i} src={seatPicture(TAKEN.includes(i) ? "taken" : "free")} alt="" loading="lazy" className="-mb-[3vw] w-[13vw] shrink-0 sm:w-[8.4vw]" />
      ))}
    </div>
  );
}
