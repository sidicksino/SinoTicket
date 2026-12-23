import { inTime } from "@/lib/clerkError";
import { api, convex } from "@/lib/convex";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useConvexAuth, useMutation } from "convex/react";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

/** The address of this phone for push messages, or null when it has none: a simulator, or no permission. */
async function pushToken() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "default",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
    });
  }
  if (!Device.isDevice) return null;

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== "granted") ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== "granted") return null;

  // https://docs.expo.dev/push-notifications/push-notifications-setup/#get-your-expo-project-id
  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) {
    console.warn("Push notifications: 'extra.eas.projectId' is missing in app.json.");
    return null;
  }
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}

/** The token this phone registered last. Signing out needs it at once, and asking Expo for it again takes a good network. */
const SAVED = "sinoticket_push_token";
/** Someone is signing out: a registration that is still under way must not come in after that. */
let leaving = false;

/** Tells the server where to reach this phone, once someone is signed in. */
export function usePushNotifications() {
  const updateUser = useMutation(api.users.update);
  const { isAuthenticated } = useConvexAuth();
  useEffect(() => {
    if (!isAuthenticated) return;
    leaving = false;
    const register = async () => {
      const push_token = await pushToken();
      if (!push_token) return;
      await AsyncStorage.setItem(SAVED, push_token);
      if (!leaving) await updateUser({ push_token });
    };
    register().catch((error) => console.warn("Push notifications:", error));
  }, [isAuthenticated, updateUser]);
}

/** Just before signing out: this phone stops getting the messages of whoever leaves. If it doesn't work, they can leave all the same. */
export async function forgetPhone() {
  leaving = true;
  const tell = async () => {
    const token = await AsyncStorage.getItem(SAVED);
    if (token) await convex.mutation(api.push.unregister, { token });
  };
  await inTime(tell(), 3000).catch((error) => console.warn("Push notifications:", error));
}

/** The page of the ticket a tapped message is about. */
function ticketOf(response: Notifications.NotificationResponse | null) {
  const data = response?.notification.request.content.data;
  if (data?.screen !== "ticket") return null;
  return { pathname: "/ticket", params: { ticket: String(data.ticketId ?? "") } } as const;
}

/** Where to start when the app was opened by tapping "Your ticket is ready". */
export const tappedTicket = () =>
  Platform.OS === "web" ? null : ticketOf(Notifications.getLastNotificationResponse());

/** Tapping it while the app is open, or asleep in the background, opens that ticket too. */
export function useNotificationTaps() {
  useEffect(() => {
    if (Platform.OS === "web") return;
    // The one that started the app has done its work in app/index.tsx.
    Notifications.clearLastNotificationResponse();
    const taps = Notifications.addNotificationResponseReceivedListener((response) => {
      Notifications.clearLastNotificationResponse();
      const ticket = ticketOf(response);
      if (ticket) router.dismissTo(ticket);
    });
    return () => taps.remove();
  }, []);
}
