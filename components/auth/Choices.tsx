import { TextLink } from "@/components/ui/Button";
import { Txt } from "@/components/ui/Txt";
import { StyleSheet, View } from "react-native";
import { GoogleButton } from "./GoogleButton";

type Google = { start: () => void; loading: boolean };

/** Under the main button: Google, and the other door ("Already have an account? Sign in"). */
export function Choices({ google, busy, question, answer, onPress }: { google: Google; busy: boolean; question: string; answer: string; onPress: () => void }) {
  return (
    <View style={styles.choices}>
      <GoogleButton onPress={google.start} loading={google.loading} disabled={busy} />
      <View style={styles.door}>
        <Txt size="small">{question}</Txt>
        <TextLink label={answer} onPress={onPress} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  choices: { marginTop: 10, gap: 4 },
  door: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", columnGap: 7, minHeight: 44 },
});
