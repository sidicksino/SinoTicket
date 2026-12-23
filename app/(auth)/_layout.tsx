import { papers } from "@/theme/tokens";
import { useKnownSession } from "@/lib/session";
import { Redirect, Stack } from "expo-router";

const swapping = ({ route }: { route: { params?: object } }) => (route.params && "swap" in route.params ? { animation: "fade" as const } : {});

export default function AuthLayout() {
  const { signedIn } = useKnownSession();

  // Not through "/", which would play the intro again.
  if (signedIn) return <Redirect href="/(root)/(tabs)/home" />;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: papers.azur } }}>
      <Stack.Screen name="onboarding" options={{ animation: "fade" }} />
      <Stack.Screen name="welcome" options={{ animation: "fade" }} />
      {/* From one to the other only the object and the form change, the page itself stays where it is. */}
      <Stack.Screen name="sign-in" options={swapping} />
      <Stack.Screen name="sign-up" options={swapping} />
    </Stack>
  );
}
