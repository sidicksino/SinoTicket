import { TextLink } from "@/components/ui/Button";
import { Txt } from "@/components/ui/Txt";
import { useTheme } from "@/context/ThemeContext";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

/** Between two ways in. */
export function Or() {
  const { t } = useTranslation();
  const { c } = useTheme();
  const line = <View style={[styles.line, { backgroundColor: c.line }]} />;
  return (
    <View style={styles.or}>
      {line}
      <Txt size="small" weight="medium">{t("common.or")}</Txt>
      {line}
    </View>
  );
}

/** The other door: "Already have an account? Sign in". */
export function Instead({ question, answer, onPress }: { question: string; answer: string; onPress: () => void }) {
  return (
    <View style={styles.instead}>
      <Txt size="small">{question}</Txt>
      <TextLink label={answer} onPress={onPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  or: { flexDirection: "row", alignItems: "center", gap: 14, marginVertical: -2 },
  line: { flex: 1, height: 1 },
  instead: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", columnGap: 7, minHeight: 44 },
});
