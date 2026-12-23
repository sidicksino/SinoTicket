import { useEffect, useState } from "react";
import { Composition, continueRender, delayRender } from "remotion";
import { lettersReady } from "../brand/letters";
import { Film } from "./Film";
import { FILM } from "./size";

export function Root() {
  const [handle] = useState(() => delayRender("Loading the letters"));
  useEffect(() => {
    lettersReady().then(() => continueRender(handle));
  }, [handle]);
  const size = { width: FILM.width, height: FILM.height, fps: FILM.fps, durationInFrames: FILM.frames };
  return (
    <>
      <Composition id="film-fr" component={Film} defaultProps={{ locale: "fr" as const }} {...size} />
      <Composition id="film-en" component={Film} defaultProps={{ locale: "en" as const }} {...size} />
    </>
  );
}
