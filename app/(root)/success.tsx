import { ratio } from "@/assets/3d";
import LoadingScreen from "@/components/LoadingScreen";
import { GRIP, PrintOut } from "@/components/ticket/PrintOut";
import { TicketFront } from "@/components/ticket/TicketFront";
import { Button, TextLink } from "@/components/ui/Button";
import { PosterTitle } from "@/components/ui/PosterTitle";
import { Screen } from "@/components/ui/Screen";
import { Txt } from "@/components/ui/Txt";
import { useEvent } from "@/hooks/useEvent";
import { api, useLiveQuery } from "@/lib/convex";
import { sectionOf } from "@/lib/events";
import { seatsOnStub } from "@/lib/format";
import { layoutPoster } from "@/theme/poster";
import { GUTTER, paperOf } from "@/theme/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Height of the sentence and the buttons under the ticket. */
const FOOT = 150;

export default function Success() {
  const params = useLocalSearchParams<{ event_id: string; ticket_id: string; category_id: string; seat_numbers: string; count: string }>();
  const { event, loading } = useEvent(params.event_id);
  const tickets = useLiveQuery(api.tickets.mine, {}, { authenticated: true, cacheKey: "active_tickets" }).data?.tickets;
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [printed, setPrinted] = useState(false);
  const said = useSharedValue(0);
  const words = useAnimatedStyle(() => ({ opacity: said.value }));

  const count = Number(params.count) || 1;
  const wallet = () => router.dismissTo({ pathname: "/ticket", params: { event: params.event_id } });
  if (!event && loading) return <LoadingScreen />;

  const paper = paperOf(event?.category);
  const block = width - GUTTER * 2;
  const title = { maxHeight: Math.min(132, height * 0.15), maxLines: 2 };
  const top = insets.top + 14;
  const printer = Math.min(width - 16, 440);
  const above = top + layoutPoster(t("success.title"), block, title).height + 20 + (printer / ratio.printer) * 0.85;
  const bottom = FOOT + Math.max(insets.bottom, 14);
  const ticketHeight = Math.min(490, height - above - bottom + GRIP);
  const ticketWidth = Math.min(printer * 0.84, ticketHeight * 0.8);
  // The same words as on the ticket in the wallet.
  const ticket = tickets?.find((one) => one._id === params.ticket_id);
  const kind = event?.ticket_categories.find((k) => k.category_id === params.category_id);

  return (
    // SinoTicket's own blue, so that the ticket stands out on it.
    <Screen paper={paper === "azur" ? "lilas" : "azur"} bar="dark">
      <View style={{ paddingTop: top, alignItems: "center", gap: 20 }}>
        <PosterTitle width={block} {...title}>
          {t("success.title")}
        </PosterTitle>
        {event && (
          <PrintOut
            width={printer}
            ticketWidth={ticketWidth}
            ticketHeight={ticketHeight}
            drop={height}
            onPrinted={() => {
              setPrinted(true);
              said.set(withTiming(1, { duration: 200 }));
            }}
            onTorn={wallet}
          >
            <TicketFront event={event} section={ticket ? sectionOf(ticket, t) : (kind?.name ?? "")} seat={seatsOnStub(params.seat_numbers ?? "", count)} seats={count} width={ticketWidth} height={ticketHeight} lead={GRIP - 4} />
          </PrintOut>
        )}
      </View>
      <View style={[styles.foot, { height: bottom, paddingBottom: Math.max(insets.bottom, 14) }]} pointerEvents="box-none">
        <Animated.View style={words}>
          <Txt weight="semi" align="center" accessibilityLiveRegion="polite">
            {printed ? t("success.text", { count }) : t("success.printing")}
          </Txt>
        </Animated.View>
        <Button label={t("success.see", { count })} onPress={wallet} />
        <TextLink label={t("success.home")} onPress={() => router.dismissTo("/home")} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  foot: { position: "absolute", left: GUTTER, right: GUTTER, bottom: 0, justifyContent: "flex-end", gap: 12 },
});
