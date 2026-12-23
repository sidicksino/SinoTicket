import * as WebBrowser from "expo-web-browser";
import { useEffect } from "react";
import { Platform } from "react-native";

/** Android opens the Google page noticeably faster when the browser was started beforehand. */
export const useWarmUpBrowser = () => {
  useEffect(() => {
    if (Platform.OS !== "android") return;
    void WebBrowser.warmUpAsync().catch(() => {});
    return () => void WebBrowser.coolDownAsync().catch(() => {});
  }, []);
};
