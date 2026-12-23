import LoadingScreen from "@/components/LoadingScreen";
import { useTheme } from "@/context/ThemeContext";
import { useSession } from "@/lib/session";
import { Redirect, Stack } from "expo-router";

/** A shared link opens its page on top of the tabs, so there is always a way back into the app. */
export const unstable_settings = { anchor: "(tabs)" };

export default function RootGroup() {
  const session = useSession();
  const { c } = useTheme();

  if (session === "wait") return <LoadingScreen />;
  if (session === "out") return <Redirect href="/(auth)/welcome" />;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.ground } }}>
      <Stack.Screen name="(tabs)" />
      {/* The ticket is bought: there is no way back to the payment. */}
      <Stack.Screen name="success" options={{ animation: "fade", gestureEnabled: false }} />
    </Stack>
  );
}
