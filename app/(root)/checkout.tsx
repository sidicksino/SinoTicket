import LoadingScreen from "@/components/LoadingScreen";
import { TicketSheet } from "@/components/ticket/TicketSheet";
import { Button } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";
import { PosterText, PosterTitle } from "@/components/ui/PosterTitle";
import { Press } from "@/components/ui/Press";
import { Screen, TopBar } from "@/components/ui/Screen";
import { Failed, Note } from "@/components/ui/States";
import { TicketButton } from "@/components/ui/TicketButton";
import { Txt } from "@/components/ui/Txt";
import { useTheme } from "@/context/ThemeContext";
import { useEvent } from "@/hooks/useEvent";
import { useOnline } from "@/context/OnlineContext";
import { api, useApiMutation } from "@/lib/convex";
import type { EventItem } from "@/lib/events";
import { clock, longDay, posterDay, shortMoney, time } from "@/lib/format";
import { good, wrong } from "@/lib/haptics";
import { layoutPoster } from "@/theme/poster";
import { GUTTER, INK, paperOf, papers, radius } from "@/theme/tokens";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Method = "MobileMoney" | "Card";
const METHODS: { id: Method; icon: IconName }[] = [
  { id: "MobileMoney", icon: "mobile" },
  { id: "Card", icon: "card" },
];

/** Milliseconds until then, counted down once a second. */
function useCountdown(until: number) {
  const [now, setNow] = useState(() => Date.now());
  const over = now >= until;
  useEffect(() => {
    if (over) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [over]);
  return Math.max(0, until - now);
}

export default function Checkout() {
  const params = useLocalSearchParams<{ event_id: string; category_id: string; reservation_ids: string; seat_numbers: string; expires_at: string }>();
  const { event, loading } = useEvent(params.event_id);
  const kind = event?.ticket_categories.find((k) => k.category_id === params.category_id);

  if (!event || !kind) {
    if (loading) return <LoadingScreen />;
    return (
      <Screen>
        <TopBar />
        <Failed />
      </Screen>
    );
  }
  return (
    <Payment
      event={event}
      kindId={kind.category_id}
      kindName={kind.name}
      price={kind.price}
      reservations={JSON.parse(params.reservation_ids || "[]")}
      seats={params.seat_numbers ?? ""}
      until={new Date(params.expires_at).getTime()}
    />
  );
}

type PaymentProps = { event: EventItem; kindId: string; kindName: string; price: number; reservations: string[]; seats: string; until: number };

function Payment({ event, kindId, kindName, price, reservations, seats, until }: PaymentProps) {
  const { t } = useTranslation();
  const { c } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const online = useOnline();
  const checkout = useApiMutation(api.tickets.checkout);
  const left = useCountdown(until);

  const [method, setMethod] = useState<Method>("MobileMoney");
  const [busy, setBusy] = useState(false);
  /** Each seat is its own payment. Those that went through are not sent again. */
  const [paid, setPaid] = useState<string[]>([]);
  const [problem, setProblem] = useState<"failed" | "expired" | null>(null);

  const count = reservations.length;
  const expired = problem === "expired" || (left === 0 && !busy);
  const paper = paperOf(event.category);

  const pay = async () => {
    setBusy(true);
    setProblem(null);
    try {
      let ticketId = "";
      for (const id of reservations) {
        if (paid.includes(id)) continue;
        const { ticket } = await checkout({ reservation_id: id as any, payment_method: method });
        ticketId = ticket._id;
        setPaid((done) => [...done, id]);
      }
      good();
      router.replace({ pathname: "/success", params: { event_id: event._id, ticket_id: ticketId, category_id: kindId, seat_numbers: seats, count: String(count) } });
    } catch (e) {
      wrong();
      setBusy(false);
      setProblem(/expired/i.test((e as Error).message) ? "expired" : "failed");
    }
  };

  return (
    <Screen>
      <TopBar title={t("checkout.title")} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.page}>
        <Order event={event} kindName={kindName} price={price} count={count} seats={seats} left={expired ? 0 : left} />

        {expired ? (
          <View style={{ gap: 6 }}>
            <Txt size="title" weight="bold" accessibilityRole="header">
              {t("checkout.expiredTitle")}
            </Txt>
            <Txt tone="soft">{paid.length ? t("checkout.expiredPartly", { count: paid.length }) : t("checkout.expiredText", { count })}</Txt>
          </View>
        ) : (
          <>
            {price > 0 && (
              <View style={{ gap: 10 }}>
                <Txt size="title" weight="bold" accessibilityRole="header">
                  {t("checkout.method")}
                </Txt>
                <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
                  {METHODS.map(({ id, icon }) => {
                    const on = id === method;
                    return (
                      <Press
                        key={id}
                        feel="tick"
                        give={0.985}
                        disabled={busy}
                        onPress={() => setMethod(id)}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: on, disabled: busy }}
                        accessibilityLabel={`${t(`checkout.${id}`)}, ${t(`checkout.${id}Text`)}`}
                        style={[styles.method, { backgroundColor: c.panel, borderColor: on ? c.text : c.panel }]}
                      >
                        <Icon name={icon} size={26} />
                        <View style={{ flex: 1 }}>
                          <Txt weight="bold">{t(`checkout.${id}`)}</Txt>
                          <Txt size="small" tone="soft">
                            {t(`checkout.${id}Text`)}
                          </Txt>
                        </View>
                        <View style={[styles.mark, on ? { backgroundColor: c.solid, borderColor: c.solid } : { borderColor: c.faint }]}>
                          {on && <Icon name="check" size={14} weight={3.2} color={c.onSolid} />}
                        </View>
                      </Press>
                    );
                  })}
                </View>
              </View>
            )}
            {problem === "failed" ? (
              <Note icon="alert" tone="bad">
                {`${t("checkout.failedTitle")}. ${paid.length ? t("checkout.partly", { count: paid.length }) : t("checkout.failedText")}`}
              </Note>
            ) : !online ? (
              <Note icon="offline" tone="warn">
                {t("checkout.offline")}
              </Note>
            ) : price > 0 ? (
              <Note icon="shield">{t("checkout.testMode")}</Note>
            ) : null}
          </>
        )}
      </ScrollView>

      <View style={[styles.pay, { paddingBottom: Math.max(insets.bottom, 14), borderTopColor: c.line }]}>
        {expired ? (
          <Button
            label={paid.length ? t("success.see", { count: paid.length }) : t("checkout.expiredAction")}
            onPress={() => (paid.length ? router.dismissTo("/ticket") : router.back())}
          />
        ) : (
          <TicketButton
            label={price > 0 ? t("checkout.pay") : t("checkout.free", { count })}
            // While it works through the seats, the amount you agreed to stays where it is.
            aside={price > 0 ? shortMoney(price * (busy ? count : count - paid.length)) : t("home.free")}
            loading={busy}
            disabled={!online}
            stub={papers[paper]}
            stubFront={INK}
            onPress={pay}
          />
        )}
      </View>
    </Screen>
  );
}

const PAD = 20;
const STUB = 74;
const DATES = 52;

/** What is being bought, on the paper of the event. The clock runs on the stub. */
function Order({ event, kindName, price, count, seats, left }: { event: EventItem; kindName: string; price: number; count: number; seats: string; left: number }) {
  const { t } = useTranslation();
  const width = useWindowDimensions().width - GUTTER * 2;
  const block = width - PAD * 2;
  const title = { maxHeight: 112, maxLines: 3 };
  const height = PAD + 4 + layoutPoster(event.title, block, title).height + 16 + DATES + 14 + 23 * 2 + 18 + STUB;
  const hurry = left > 0 && left < 120_000;

  return (
    <TicketSheet
      width={width}
      height={height}
      stub={STUB}
      paper={paperOf(event.category)}
      foot={
        <View accessible accessibilityLabel={left ? `${t("checkout.held", { count })} ${clock(left)}` : t("checkout.expiredTitle")} style={styles.stub}>
          <Txt weight={hurry ? "bold" : "semi"} maxFontSizeMultiplier={1.1} style={{ flex: 1 }}>
            {left ? t("checkout.held", { count }) : t("checkout.expiredTitle")}
          </Txt>
          <PosterText cap={27} cut={95}>
            {clock(left)}
          </PosterText>
        </View>
      }
    >
      <View style={{ paddingHorizontal: PAD, paddingTop: PAD + 4 }}>
        <PosterTitle width={block} {...title}>
          {event.title}
        </PosterTitle>
        <View accessible accessibilityLabel={`${longDay(event.date)}, ${time(event.date)}`} style={styles.dates}>
          <PosterTitle width={block * 0.64 - 14} maxHeight={30} maxCap={22} maxLines={1} header={false}>
            {posterDay(event.date)}
          </PosterTitle>
          <View style={styles.bar} />
          <PosterTitle width={block * 0.36 - 14} maxHeight={30} maxCap={22} maxLines={1} header={false}>
            {time(event.date)}
          </PosterTitle>
        </View>
        <View style={styles.line}>
          <Txt weight="bold" numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ flex: 1 }}>
            {kindName}
          </Txt>
          <Txt weight="bold" maxFontSizeMultiplier={1.1}>
            {price > 0 ? `${count} × ${shortMoney(price)}` : t("home.free")}
          </Txt>
        </View>
        <Txt weight="medium" numberOfLines={1} maxFontSizeMultiplier={1.1}>
          {t("seats.chosen", { count, numbers: seats })}
        </Txt>
      </View>
    </TicketSheet>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: 24, gap: 24 },
  method: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 66, paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.control, borderCurve: "continuous", borderWidth: 2 },
  mark: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  pay: { paddingTop: 12, paddingHorizontal: GUTTER, borderTopWidth: 1 },
  stub: { flex: 1, flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: PAD },
  dates: { height: DATES, marginTop: 16, marginBottom: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: 2.5, borderBottomWidth: 2.5, borderColor: INK },
  line: { flexDirection: "row", gap: 14 },
  bar: { width: 2.5, height: DATES - 5, backgroundColor: INK },
});
