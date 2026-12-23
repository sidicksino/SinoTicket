import { Pass } from "@/components/profile/Pass";
import { Button } from "@/components/ui/Button";
import { Row, Rows } from "@/components/ui/Rows";
import { Screen } from "@/components/ui/Screen";
import { Segments } from "@/components/ui/Segments";
import { Txt } from "@/components/ui/Txt";
import { useOnline } from "@/context/OnlineContext";
import { useTheme } from "@/context/ThemeContext";
import { forgetPhone } from "@/hooks/usePushNotifications";
import { useTabArea } from "@/hooks/useTabArea";
import { getCurrentLanguage, setAppLanguage } from "@/i18n";
import type { AppLanguage } from "@/i18n/resources";
import { explain, inTime } from "@/lib/clerkError";
import { api, useApiMutation, useLiveQuery } from "@/lib/convex";
import { isAtHand } from "@/lib/events";
import { GUTTER } from "@/theme/tokens";
import { useClerk, useUser } from "@clerk/expo";
import Constants from "expo-constants";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Alert, StyleSheet } from "react-native";
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";

/** The help and legal pages live on the website. Without its address there is nothing to open. */
const SITE = (process.env.EXPO_PUBLIC_ADMIN_DASHBOARD_URL ?? "").replace(/\/+$/, "");
/** How much of the strap shows above your pass: enough for its clip to hang below the island of the phone. */
const STRAP = 64;

export default function Profile() {
  const { t } = useTranslation();
  const { c, themePreference, setThemePreference } = useTheme();
  const router = useRouter();
  const area = useTabArea();
  const { user } = useUser();
  const { signOut } = useClerk();
  const online = useOnline();
  const saveUser = useApiMutation(api.users.update);
  const me = useLiveQuery(api.users.me, {}, { authenticated: true }).data?.user;
  const tickets = useLiveQuery(api.tickets.mine, {}, { authenticated: true, cacheKey: "active_tickets" }).data?.tickets ?? [];
  const unread = useLiveQuery(api.notifications.unreadCount, {}, { authenticated: true }).data?.count ?? 0;

  const nights = (list: typeof tickets) => new Set(list.map((ticket) => ticket.event_id?._id)).size;
  const upcoming = nights(tickets.filter(isAtHand));
  const attended = nights(tickets.filter((ticket) => ticket.status === "Used"));
  const facts = tickets.length
    ? [
        { count: upcoming, label: t("profile.upcoming", { count: upcoming }) },
        { count: attended, label: t("profile.attended", { count: attended }) },
      ]
    : [];
  const atTheDoor = [me?.role, user?.publicMetadata?.role].some((role) => String(role).toLowerCase() === "admin");

  const speak = async (language: AppLanguage) => {
    await setAppLanguage(language);
    saveUser({ preferences: { language } }).catch(() => Alert.alert(t("profile.language"), t("profile.languageFailed")));
  };
  const open = (path: string) => Linking.openURL(`${SITE}/${path}`).catch(() => Alert.alert(t("profile.linkFailedTitle"), t("profile.linkFailedText")));
  const goodbye = async () => {
    try {
      if (!online) throw new Error("offline");
      await forgetPhone(); // while the server still knows who is asking
      await inTime(signOut());
    } catch (error) {
      Alert.alert(t("profile.signOut"), explain(error, t).text);
    }
  };
  const leave = () =>
    Alert.alert(t("profile.signOutTitle"), t("profile.signOutText"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("profile.signOut"), style: "destructive", onPress: goodbye },
    ]);

  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => y.set(e.contentOffset.y));
  const cover = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, (y.value - 6) / 30)) }));

  return (
    <Screen>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ gap: 22, paddingHorizontal: GUTTER, paddingTop: area.top + STRAP, paddingBottom: area.bottom + 24 }}
      >
        <Pass
          name={me?.name || user?.fullName || t("profile.guest")}
          email={user?.primaryEmailAddress?.emailAddress ?? me?.email}
          photo={user?.hasImage ? user.imageUrl : null}
          facts={facts}
          width={area.width - GUTTER * 2}
          onPress={() => router.push("/personal-info")}
        />

        {atTheDoor && <Button label={t("profile.scanner")} icon="scan" onPress={() => router.push("/scanner")} />}

        <Rows title={t("profile.account")}>
          <Row label={t("profile.details")} onPress={() => router.push("/personal-info")} />
          <Row
            label={t("profile.notifications")}
            value={unread ? String(unread) : undefined}
            accessibilityLabel={unread ? t("home.unread", { count: unread }) : undefined}
            onPress={() => router.push("/notifications")}
          />
        </Rows>

        <Rows title={t("profile.settings")}>
          <Row label={t("profile.appearance")}>
            <Segments
              label={t("profile.appearance")}
              value={themePreference}
              onChange={setThemePreference}
              options={[
                { value: "light", label: t("profile.light") },
                { value: "dark", label: t("profile.dark") },
                { value: "system", label: t("profile.auto") },
              ]}
              style={styles.segments}
            />
          </Row>
          <Row label={t("profile.language")}>
            <Segments
              label={t("profile.language")}
              value={getCurrentLanguage()}
              onChange={speak}
              options={[
                { value: "fr", label: "Français" },
                { value: "en", label: "English" },
              ]}
              style={styles.segments}
            />
          </Row>
        </Rows>

        {SITE ? (
          <Rows title={t("profile.about")}>
            <Row label={t("profile.help")} out onPress={() => open("help-center")} />
            <Row label={t("profile.privacy")} out onPress={() => open("privacy-policy")} />
            <Row label={t("profile.terms")} out onPress={() => open("terms-of-service")} />
          </Rows>
        ) : null}

        <Button label={t("profile.signOut")} icon="signOut" kind="quiet" danger onPress={leave} />
        <Txt size="caption" tone="soft" align="center">
          {t("profile.version", { version: Constants.expoConfig?.version ?? "" })}
        </Txt>
      </Animated.ScrollView>
      {/* At rest the strap comes down past the clock. Once the page moves, the clock gets its own ground. */}
      <Animated.View pointerEvents="none" style={[styles.clock, { height: area.top, backgroundColor: c.ground }, cover]} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  segments: { width: 212 },
  clock: { position: "absolute", top: 0, left: 0, right: 0 },
});
