import { Holes } from "@/components/ui/Holes";
import { Screen } from "@/components/ui/Screen";
import { Failed } from "@/components/ui/States";
import { useTheme } from "@/context/ThemeContext";
import { useOnline } from "@/context/OnlineContext";
import { useTranslation } from "react-i18next";

export default function LoadingScreen() {
  const { c } = useTheme();
  const { t } = useTranslation();
  const online = useOnline();
  return (
    <Screen style={{ alignItems: "center", justifyContent: "center" }}>
      {online ? <Holes color={c.text} size={12} label={t("common.loading")} /> : <Failed />}
    </Screen>
  );
}
