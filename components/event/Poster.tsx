import { PosterTitle } from "@/components/ui/PosterTitle";
import { Print } from "@/components/ui/Print";
import { Txt } from "@/components/ui/Txt";
import { OnPaper } from "@/context/ThemeContext";
import { priceLabel, whenLabel, type EventItem } from "@/lib/events";
import { daysUntil, posterDay, time } from "@/lib/format";
import { layoutPoster } from "@/theme/poster";
import { paperOf, papers, radius } from "@/theme/tokens";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

const PAD = 18;
const LINE = 20;

/** The bill for an event, as it would hang on a wall in town: one ink on the paper of its kind. */
export function Poster({ event, width, height }: { event: EventItem; width: number; height: number }) {
  const { t } = useTranslation();
  const paper = paperOf(event.category);
  const block = width - PAD * 2;
  const room = height * 0.4;
  const title = layoutPoster(event.title, block, { maxHeight: room, maxLines: 4 });
  const days = daysUntil(event.date);
  const soon = days < 2 && whenLabel(event.date, t, event.status);
  const day = !soon ? posterDay(event.date) : days >= 0 ? `${soon}, ${time(event.date)}` : soon;
  const top = PAD + LINE + 14 + title.height + 14;

  return (
    <OnPaper paper={paper}>
      <View style={[styles.sheet, { width, height, backgroundColor: papers[paper] }]}>
        <Print uri={event.imageUrl} category={event.category} seed={event._id} width={width} height={height - top} melt={64} style={styles.print} />
        <View style={styles.line}>
          <Txt size="small" weight="bold" maxFontSizeMultiplier={1.15}>
            {day}
          </Txt>
          <Txt size="small" weight="bold" maxFontSizeMultiplier={1.15}>
            {priceLabel(event, t)}
          </Txt>
        </View>
        <PosterTitle width={block} maxHeight={room} maxLines={4} header={false} style={styles.title}>
          {event.title}
        </PosterTitle>
      </View>
    </OnPaper>
  );
}

const styles = StyleSheet.create({
  sheet: { borderRadius: radius.panel, borderCurve: "continuous", overflow: "hidden" },
  line: { position: "absolute", top: PAD, left: PAD, right: PAD, height: LINE, flexDirection: "row", justifyContent: "space-between" },
  title: { position: "absolute", top: PAD + LINE + 14, left: PAD },
  print: { position: "absolute", left: 0, bottom: 0 },
});
