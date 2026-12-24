import { Sentry } from "@/lib/sentry"; // first, so that it sees everything that follows
import { initializeI18n } from "@/i18n";
import { ClerkProvider, useAuth, useClerk } from "@clerk/expo";
import { resourceCache } from "@clerk/expo/resource-cache";
import { InstrumentSans_400Regular } from "@expo-google-fonts/instrument-sans/400Regular";
import { InstrumentSans_500Medium } from "@expo-google-fonts/instrument-sans/500Medium";
import { InstrumentSans_600SemiBold } from "@expo-google-fonts/instrument-sans/600SemiBold";
import { InstrumentSans_700Bold } from "@expo-google-fonts/instrument-sans/700Bold";
import { useFonts } from "expo-font";
import * as NavigationBar from "expo-navigation-bar";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { Stack, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { Bar, useBarStyle } from "@/components/ui/Bar";
import * as WebBrowser from "expo-web-browser";
import { t } from "i18next";
import { useCallback, useEffect, useState } from "react";
import { LogBox, Platform, StyleSheet, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import GlobalErrorBoundary, {
  ErrorBoundary,
} from "../components/ErrorBoundary";
import { OnlineProvider } from "@/context/OnlineContext";
import { ThemeProvider, useTheme } from "../context/ThemeContext";
import { usePushNotifications } from "../hooks/usePushNotifications";
import Intro from "../components/Intro";
import UserSync from "../components/UserSync";
import { tokenCache } from "../lib/auth";
import { hideNativeSplash, setIntroRunning } from "../lib/splash";
import { convex } from "../lib/convex";
import { posterFonts } from "../theme/fonts";
import { INK, font, papers } from "../theme/tokens";

export { ErrorBoundary };

WebBrowser.maybeCompleteAuthSession();

// The launch screen stays until something has been painted, see lib/splash.ts.
SplashScreen.preventAutoHideAsync().catch(() => {});

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";

LogBox.ignoreLogs(["Clerk:"]);

/** Hides the launch screen when a link opened the app on some page, where no intro does it. See lib/splash.ts. */
function useLaunchScreen(intro: boolean) {
  const { loaded } = useClerk();
  useEffect(() => {
    if (loaded && !intro) hideNativeSplash();
  }, [loaded, intro]);

  // Safety net: never keep the launch screen up for more than 6 seconds.
  useEffect(() => {
    const timeout = setTimeout(hideNativeSplash, 6000);
    return () => clearTimeout(timeout);
  }, []);
}

function AppShell() {
  const { isDark, c } = useTheme();
  const segments = useSegments() as string[];
  const [intro, setIntro] = useState(() => {
    const first = segments.length === 0;
    setIntroRunning(first);
    return first;
  });
  useLaunchScreen(intro);
  const endIntro = useCallback(() => {
    setIntro(false);
    setIntroRunning(false);
  }, []);

  useEffect(() => {
    if (Platform.OS === "android") {
      // Android is edge-to-edge by default as of this SDK: the nav bar is
      // always transparent, so only the button/icon style is configurable.
      NavigationBar.setStyle(isDark ? "light" : "dark");
    }
  }, [isDark]);

  usePushNotifications();
  const bar = useBarStyle();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* First, so that every page can overrule it. */}
      <Bar style={isDark ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.ground }, statusBarStyle: Platform.OS === "ios" ? bar : undefined }}>
        <Stack.Screen name="index" options={{ animation: "none", contentStyle: { backgroundColor: papers.azur } }} />
        {/* The first page is mounted under the intro. Afterwards, signing in or out cross-fades. */}
        <Stack.Screen name="(auth)" options={{ animation: intro ? "none" : "fade", contentStyle: { backgroundColor: papers.azur } }} />
        <Stack.Screen name="(root)" options={{ animation: intro ? "none" : "fade" }} />
        <Stack.Screen name="oauth-native-callback" options={{ presentation: "transparentModal" }} />
        <Stack.Screen name="+not-found" />
      </Stack>
      {intro && <Intro ready={segments.length > 0} seamless={segments.includes("welcome")} onFinish={endIntro} />}
    </GestureHandlerRootView>
  );
}

function RootLayout() {
  const [fontsLoaded, fontsFailed] = useFonts({
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
    InstrumentSans_700Bold,
    ...posterFonts,
  });
  const [i18nReady, setI18nReady] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const setupLocalization = async () => {
      try {
        await initializeI18n();
      } catch (error) {
        console.error("i18n initialization failed:", error);
      } finally {
        if (isMounted) {
          setI18nReady(true);
        }
      }
    };

    setupLocalization();

    return () => {
      isMounted = false;
    };
  }, []);

  if ((!fontsLoaded && !fontsFailed) || !i18nReady) {
    return null;
  }

  // Only the person who builds the app ever sees this.
  if (!publishableKey) {
    return (
      <View style={styles.config} onLayout={() => hideNativeSplash()}>
        <Text style={[styles.words, { fontFamily: font.bold, fontSize: 18 }]}>{t("config.title")}</Text>
        <Text selectable style={[styles.words, { fontFamily: font.regular }]}>
          {t("config.text")}
        </Text>
      </View>
    );
  }

  return (
    <ThemeProvider>
      {/* With the resource cache Clerk starts without a network: tickets must open at the door, reception or not. */}
      <ClerkProvider tokenCache={tokenCache} publishableKey={publishableKey} __experimental_resourceCache={resourceCache}>
        <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
          <OnlineProvider>
            <UserSync />
            <GlobalErrorBoundary>
              <AppShell />
            </GlobalErrorBoundary>
          </OnlineProvider>
        </ConvexProviderWithClerk>
      </ClerkProvider>
    </ThemeProvider>
  );
}

export default Sentry.wrap(RootLayout);

const styles = StyleSheet.create({
  config: { flex: 1, justifyContent: "center", gap: 8, paddingHorizontal: 24, backgroundColor: papers.azur },
  words: { color: INK, fontSize: 16, lineHeight: 23, textAlign: "center" },
});
