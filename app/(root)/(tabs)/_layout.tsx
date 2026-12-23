import { useTheme } from "@/context/ThemeContext";
import { useNotificationTaps } from "@/hooks/usePushNotifications";
import { font } from "@/theme/tokens";
import { MaterialIcons } from "@expo/vector-icons";
import { NativeTabs } from "expo-router/unstable-native-tabs";
import { useTranslation } from "react-i18next";

const TABS = [
  { name: "home", label: "tabs.home", sf: { default: "megaphone", selected: "megaphone.fill" }, icon: "campaign" },
  { name: "ticket", label: "tabs.tickets", sf: { default: "ticket", selected: "ticket.fill" }, icon: "confirmation-number" },
  { name: "history", label: "tabs.history", sf: { default: "clock", selected: "clock.fill" }, icon: "history" },
  { name: "profile", label: "tabs.profile", sf: { default: "person", selected: "person.fill" }, icon: "person" },
] as const;

/** The tab bar of the phone itself, in the colours of the app. */
export default function TabsLayout() {
  const { c } = useTheme();
  const { t } = useTranslation();
  useNotificationTaps();
  return (
    <NativeTabs
      backgroundColor={c.panel}
      tintColor={c.accent}
      iconColor={{ default: c.soft, selected: c.accent }}
      labelStyle={{
        default: { color: c.soft, fontFamily: font.semi },
        selected: { color: c.accent, fontFamily: font.semi },
      }}
      rippleColor={c.line}
      indicatorColor={c.hollow}
    >
      {TABS.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon sf={tab.sf} src={<NativeTabs.Trigger.VectorIcon family={MaterialIcons} name={tab.icon} />} />
          <NativeTabs.Trigger.Label>{t(tab.label)}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
