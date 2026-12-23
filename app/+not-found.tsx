import { Nothing } from "@/components/ui/States";
import { Screen } from "@/components/ui/Screen";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";

export default function NotFound() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Screen paper="soleil" style={{ justifyContent: "center" }}>
      <Nothing
        picture="roll"
        pictureWidth={150}
        title={t("states.lostTitle")}
        text={t("states.lostText")}
        action={{ label: t("states.lostAction"), onPress: () => router.replace("/") }}
      />
    </Screen>
  );
}
