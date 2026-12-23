import { Icon, type IconName } from "@/components/ui/Icon";
import { Press } from "@/components/ui/Press";
import { Screen, TopBar } from "@/components/ui/Screen";
import { Bone, Failed, Note, Nothing } from "@/components/ui/States";
import { Txt } from "@/components/ui/Txt";
import { useTheme } from "@/context/ThemeContext";
import { api, useApiMutation, useLiveQuery } from "@/lib/convex";
import { daysUntil, recentDate, time } from "@/lib/format";
import { openLink } from "@/lib/links";
import { GUTTER, papers, radius } from "@/theme/tokens";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Notice = FunctionReturnType<typeof api.notifications.list>["notifications"][number];

const ICONS: Record<Notice["type"], IconName> = { BOOKING: "ticket", PROMO: "megaphone", SYSTEM: "info" };

export default function Notifications() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { data, loading, error, isOffline } = useLiveQuery(api.notifications.list, {}, { authenticated: true });
  const readAll = useApiMutation(api.notifications.markAllRead);
  const all = data?.notifications ?? [];

  // Seeing the page is reading it. What was new when you came keeps its dot until you leave.
  const unread = all.filter((n) => !n.is_read).map((n) => n._id as string);
  const [fresh, setFresh] = useState<string[]>([]);
  if (unread.some((id) => !fresh.includes(id))) setFresh([...new Set([...fresh, ...unread])]);
  const waiting = unread.length > 0 && !isOffline;
  useEffect(() => {
    if (!waiting) return;
    const seen = setTimeout(() => void readAll({}).catch(() => {}), 1200);
    return () => clearTimeout(seen);
  }, [waiting, readAll]);

  const today = all.filter((n) => daysUntil(n.createdAt) === 0);
  const earlier = all.filter((n) => daysUntil(n.createdAt) !== 0);

  return (
    <Screen>
      <TopBar title={t("notifications.title")} />
      {!all.length && !loading ? (
        <View style={styles.centre}>{error ? <Failed /> : <Nothing picture="megaphone" title={t("notifications.emptyTitle")} text={t("notifications.emptyText")} />}</View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 22, paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: insets.bottom + 24 }}>
          {isOffline && <Note icon="offline">{t("states.offline")}</Note>}
          {loading && (
            <View style={{ gap: 10 }} accessibilityLabel={t("common.loading")}>
              {[0, 1, 2].map((i) => (
                <Bone key={i} style={{ height: 92, borderRadius: radius.panel }} />
              ))}
            </View>
          )}
          <Day title={t("notifications.today")} notices={today} fresh={fresh} />
          <Day title={t("notifications.earlier")} notices={earlier} fresh={fresh} />
        </ScrollView>
      )}
    </Screen>
  );
}

function Day({ title, notices, fresh }: { title: string; notices: Notice[]; fresh: string[] }) {
  const { c } = useTheme();
  if (!notices.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Txt size="small" weight="semi" tone="soft" accessibilityRole="header" style={{ marginLeft: 4 }}>
        {title}
      </Txt>
      <View style={[styles.sheet, { backgroundColor: c.panel }]}>
        {notices.map((notice, i) => (
          <View key={notice._id}>
            {i > 0 && <View style={[styles.line, { backgroundColor: c.line }]} />}
            <Line notice={notice} fresh={fresh.includes(notice._id)} />
          </View>
        ))}
      </View>
    </View>
  );
}

function Line({ notice, fresh }: { notice: Notice; fresh: boolean }) {
  const { t } = useTranslation();
  // The server writes about bookings in English; the app knows how to say it in both languages.
  const event = notice.type === "BOOKING" ? /[“"«](.+)[”"»]/.exec(notice.message)?.[1] : undefined;
  const title = event ? t("notifications.bookedTitle") : notice.title;
  const text = event ? t("notifications.bookedText", { title: event }) : notice.message;
  const when = daysUntil(notice.createdAt) === 0 ? time(notice.createdAt) : recentDate(notice.createdAt);
  const { link } = notice;

  const inside = (
    <>
      <View>
        <Icon name={ICONS[notice.type] ?? "info"} size={22} />
        {fresh && <View style={styles.dot} />}
      </View>
      <View style={styles.words}>
        <View style={styles.head}>
          <Txt weight={fresh ? "bold" : "semi"} style={{ flex: 1 }}>
            {title}
          </Txt>
          <Txt size="caption" tone="soft">
            {when}
          </Txt>
        </View>
        <Txt size="small" tone="soft">
          {text}
        </Txt>
      </View>
    </>
  );
  const said = [fresh && t("notifications.unread"), title, text, when].filter(Boolean).join(", ");
  if (!link)
    return (
      <View accessible accessibilityLabel={said} style={styles.row}>
        {inside}
      </View>
    );
  return (
    <Press give={0.985} accessibilityLabel={said} onPress={() => openLink(link)} style={styles.row}>
      {inside}
    </Press>
  );
}

const styles = StyleSheet.create({
  centre: { flex: 1, justifyContent: "center", paddingBottom: 60 },
  sheet: { borderRadius: radius.panel, borderCurve: "continuous" },
  line: { height: StyleSheet.hairlineWidth * 2, marginLeft: 54 },
  row: { flexDirection: "row", gap: 14, paddingHorizontal: 18, paddingVertical: 15 },
  words: { flex: 1, gap: 2 },
  head: { flexDirection: "row", alignItems: "baseline", gap: 10 },
  dot: { position: "absolute", top: -3, right: -4, width: 10, height: 10, borderRadius: 5, backgroundColor: papers.tomate },
});
