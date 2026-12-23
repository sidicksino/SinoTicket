import { papers } from "@/theme/tokens";
import { useKnownSession } from "@/lib/session";
import { Redirect, Stack } from "expo-router";

export default function AuthLayout() {
  const { signedIn } = useKnownSession();

  // Not through "/", which would play the intro again.
  if (signedIn) return <Redirect href="/(root)/(tabs)/home" />;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: papers.azur } }}>
      <Stack.Screen name="onboarding" options={{ animation: "fade" }} />
      <Stack.Screen name="welcome" options={{ animation: "fade" }} />
    </Stack>
  );
}
