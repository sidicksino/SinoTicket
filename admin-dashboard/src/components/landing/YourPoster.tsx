import { ArrowRight, Megaphone } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { KINDS, type Kind } from "../../brand/tokens";
import { useTranslation } from "../../i18n";
import { useMedia } from "../../lib/hooks";
import { ADMIN } from "../../lib/places";
import type { LandingTexts } from "../../pages/landingTexts";
import { SUPPORT } from "../../pages/publicTexts";
import { EventPoster } from "../events/EventPoster";
import { OnPaper } from "../../context/ThemeContext";
import { UprightTicket } from "../UprightTicket";
import { KindChips } from "../ui/Bits";
import { buttonLook } from "../ui/Button";
import { Input } from "../ui/Field";
import { PosterTitle } from "../ui/Poster";

/** Next month on a Saturday, at eight in the evening. */
const day = (() => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + 28 + ((6 - date.getUTCDay() + 7) % 7));
  date.setUTCHours(19, 0, 0, 0);
  return date.toISOString();
})();

/** For organisers: what the dashboard does with a title, to try out on the spot. */
export function YourPoster({ text }: { text: LandingTexts["organise"] }) {
  const { t } = useTranslation();
  const [typed, setTyped] = useState("");
  const [kind, setKind] = useState<Kind>("Music");
  const title = useDeferredValue(typed.trim()) || text.example;
  const roomy = useMedia("(min-width: 640px)");
  return (
    <OnPaper paper="azur" role="region" aria-label={text.title} id="organisers" className="scroll-mt-4 overflow-hidden px-5 py-16 sm:px-8 sm:py-28">
      <div className="mx-auto grid max-w-[1336px] items-center gap-x-16 gap-y-12 min-[56.25rem]:grid-cols-2">
        <div className="min-w-0">
          <PosterTitle maxLines={2} maxHeight={230} maxCap={104}>
            {text.title}
          </PosterTitle>
          <p className="mt-6 max-w-[480px] text-lg font-medium sm:text-xl">{text.text}</p>
          <div className="mt-8 flex max-w-[520px] flex-col gap-5">
            <Input label={text.label} icon={Megaphone} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={text.example} maxLength={60} autoComplete="off" />
            <KindChips label={text.kind} value={kind} onChange={setKind} kinds={KINDS} className="gap-y-4 max-[56.24rem]:flex-wrap" />
          </div>
          <a href={ADMIN} className={buttonLook("solid", "lg", "mt-9")}>
            {text.open}
            <ArrowRight size={19} strokeWidth={2.4} aria-hidden />
          </a>
          <p className="mt-3 text-sm font-medium">
            {text.note}{" "}
            <a href={`mailto:${SUPPORT}`} className="font-semibold underline">
              {t.site.contact}
            </a>
          </p>
        </div>
        <div aria-live="off" className="relative mx-auto flex h-[430px] w-full max-w-[600px] items-center justify-center sm:h-[560px]">
          <EventPoster title={title} date={day} category={kind} venue="N’Djamena" price={5000} seed="b" height={roomy ? 500 : 380} className="absolute left-0 w-[62%] -rotate-3 sm:w-[340px]" />
          <div className="absolute right-0 origin-right scale-[0.72] rotate-[5deg] drop-shadow-[0_18px_30px_rgba(17,16,20,0.28)] sm:scale-100">
            <UprightTicket title={title} date={day} venue="N’Djamena" category={kind} seed="b" section={text.section} seat={12} state="Active" />
          </div>
        </div>
      </div>
    </OnPaper>
  );
}
