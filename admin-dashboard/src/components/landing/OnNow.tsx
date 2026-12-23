import { RotateCw } from "lucide-react";
import { useTranslation } from "../../i18n";
import { cn } from "../../lib/utils";
import { useWhatsOn } from "../../lib/whatsOn";
import type { LandingTexts } from "../../pages/landingTexts";
import { EventPoster } from "../events/EventPoster";
import { Button } from "../ui/Button";
import { PosterTitle } from "../ui/Poster";
import { Bone } from "../ui/States";

const MOST = 8;
const HEIGHT = 430;

/** The next events, as they hang in the app. On a phone the posters are leafed through sideways. */
export function OnNow({ text }: { text: LandingTexts["events"] }) {
  const { t } = useTranslation();
  const { events, failed, again } = useWhatsOn(MOST);
  const row = "no-scrollbar -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 sm:mx-0 sm:grid sm:gap-5 sm:overflow-visible sm:px-0";
  // Three posters fill the row as well as eight do; one or two keep their size.
  const columns = events && events.length < 3 ? "sm:grid-cols-[repeat(auto-fill,minmax(300px,1fr))]" : "sm:grid-cols-[repeat(auto-fit,minmax(268px,1fr))]";
  const poster = "w-[78vw] max-w-[320px] shrink-0 snap-center sm:w-auto sm:max-w-none";
  return (
    <section id="on" className="scroll-mt-4 px-5 py-16 sm:px-8 sm:py-24">
      <div className="mx-auto max-w-[1336px]">
        <div className="mb-9 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-10">
          <PosterTitle maxLines={1} maxCap={92} className="w-full max-w-[640px]">
            {text.title}
          </PosterTitle>
          <p className="max-w-[320px] text-lg font-medium">{text.text}</p>
        </div>
        {failed || events?.length === 0 ? (
          <div role={failed ? "alert" : undefined} className="flex min-h-[260px] flex-col items-start justify-center gap-3 rounded-panel bg-panel px-6 py-10 sm:px-12">
            <h3 className="text-xl font-bold">{failed ? text.failed : text.empty}</h3>
            <p className="max-w-[460px] text-lg text-soft">{failed ? text.failedText : text.emptyText}</p>
            {failed && (
              <Button icon={RotateCw} className="mt-2" onClick={again}>
                {t.common.reload}
              </Button>
            )}
          </div>
        ) : (
          <ul className={cn(row, columns)} aria-busy={!events}>
            {events
              ? events.map((event) => {
                  const prices = event.ticket_categories.map((c) => c.price);
                  return (
                    <li key={event._id} className={poster}>
                      <EventPoster title={event.title} date={event.date} category={event.category} venue={event.venue_id?.name} price={prices.length ? Math.min(...prices) : null} image={event.imageUrl} seed={event._id} height={HEIGHT} />
                    </li>
                  );
                })
              : [0, 1, 2, 3].map((i) => (
                  <li key={i} className={cn(poster, "h-[430px]")}>
                    <Bone className="size-full rounded-[22px]" />
                  </li>
                ))}
          </ul>
        )}
      </div>
    </section>
  );
}
