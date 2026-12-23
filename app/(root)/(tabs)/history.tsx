import { KeptTicket } from "@/components/ticket/KeptTicket";
import { PosterTitle } from "@/components/ui/PosterTitle";
import { Screen } from "@/components/ui/Screen";
import { Spin3D } from "@/components/ui/Spin3D";
import { Bone, Failed, Note, Nothing } from "@/components/ui/States";
import { useTheme } from "@/context/ThemeContext";
import { useTabArea } from "@/hooks/useTabArea";
import { api, useLiveQuery } from "@/lib/convex";
import { memoriesOf } from "@/lib/events";
import { GUTTER } from "@/theme/tokens";
import { useIsFocused } from "expo-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, StyleSheet, View } from "react-native";
import { Easing, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

/** What happens to a ticket at the door, shown once. */
function Tear() {
  const still = useReducedMotion();
  const focused = useIsFocused();
  const progress = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (focused) progress.set(withDelay(280, withTiming(1, { duration: 620, easing: Easing.bezier(0.77, 0, 0.175, 1) })));
  }, [focused, progress]);
  return <Spin3D name="tear" width={236} progress={progress} />;
}

/** The evenings behind you, as the tickets that are left of them. */
export default function History() {
  const { t } = useTranslation();
  const { c } = useTheme();
  const area = useTabArea();
  const { data, loading, error, isOffline } = useLiveQuery(api.tickets.mine, {}, { authenticated: true, cacheKey: "active_tickets" });
  const memories = memoriesOf(data?.tickets ?? []);
  const block = area.width - GUTTER * 2;

  if (!memories.length && !loading)
    return (
      <Screen style={{ paddingTop: area.top, paddingBottom: area.bottom, justifyContent: "center" }}>
        {error ? <Failed /> : <Nothing art={<Tear />} title={t("history.emptyTitle")} text={t("history.emptyText")} />}
      </Screen>
    );

  return (
    <Screen>
      <FlatList
        data={memories}
        keyExtractor={(memory) => memory.key}
        renderItem={({ item, index }) => <KeptTicket memory={item} width={block} index={index} />}
        ListHeaderComponent={
          <View style={{ gap: 14 }}>
            <PosterTitle width={block} maxLines={1} maxHeight={60}>
              {t("history.title")}
            </PosterTitle>
            {isOffline && <Note icon="offline">{t("states.offline")}</Note>}
            {loading && (
              <View style={{ gap: 14 }} accessibilityLabel={t("common.loading")}>
                {[0, 1, 2].map((i) => (
                  <Bone key={i} style={{ height: 144 }} />
                ))}
              </View>
            )}
          </View>
        }
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ gap: 14, paddingHorizontal: GUTTER, paddingTop: area.top + 10, paddingBottom: area.bottom + 24 }}
      />
      {/* The clock keeps its own ground when the tickets scroll past. */}
      <View pointerEvents="none" style={[styles.clock, { height: area.top, backgroundColor: c.ground }]} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  clock: { position: "absolute", top: 0, left: 0, right: 0 },
});
