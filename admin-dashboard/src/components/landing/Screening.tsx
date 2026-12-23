import { Player, type PlayerRef } from "@remotion/player";
import { Pause, Play } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FILM } from "../../film/size";
import { useTranslation } from "../../i18n";
import type { LandingTexts } from "../../pages/landingTexts";

/** The Remotion film itself, played live in the language of the page. It rests while nobody can see it. */
export default function Screening({ text }: { text: LandingTexts["film"] }) {
  const { locale } = useTranslation();
  const player = useRef<PlayerRef>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  /** Someone who stopped the film does not want it to start again by itself. */
  const stopped = useRef(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const film = useCallback(() => import("../../film/Film"), []);
  const props = useMemo(() => ({ locale }), [locale]);

  useEffect(() => {
    const p = player.current;
    if (!p || !frame.current) return;
    const on = () => setPlaying(true);
    const off = () => setPlaying(false);
    p.addEventListener("play", on);
    p.addEventListener("pause", off);
    const watch = new IntersectionObserver(([entry]) => (entry.isIntersecting ? !stopped.current && p.play() : p.pause()), { threshold: 0.35 });
    watch.observe(frame.current);
    return () => {
      watch.disconnect();
      p.removeEventListener("play", on);
      p.removeEventListener("pause", off);
    };
  }, []);

  const toggle = () => {
    stopped.current = playing;
    if (playing) player.current?.pause();
    else player.current?.play();
  };

  return (
    <div ref={frame} className="relative size-full">
      <div role="img" aria-label={text.about} className="size-full">
        <Player
          ref={player}
          lazyComponent={film}
          inputProps={props}
          durationInFrames={FILM.frames}
          compositionWidth={FILM.width}
          compositionHeight={FILM.height}
          fps={FILM.fps}
          initialFrame={30}
          loop
          initiallyMuted
          acknowledgeRemotionLicense
          style={{ width: "100%", height: "100%" }}
        />
      </div>
      <button type="button" onClick={toggle} aria-label={playing ? text.pause : text.play} className="press absolute right-3 bottom-3 grid size-11 place-items-center rounded-full bg-[#16141A] text-white sm:right-5 sm:bottom-5 sm:size-13">
        {playing ? <Pause size={20} strokeWidth={2.4} aria-hidden className="fill-current" /> : <Play size={20} strokeWidth={2.4} aria-hidden className="fill-current" />}
      </button>
    </div>
  );
}
