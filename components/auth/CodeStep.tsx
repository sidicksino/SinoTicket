import { Button, TextLink } from "@/components/ui/Button";
import { CodeField } from "@/components/ui/CodeField";
import { Note } from "@/components/ui/States";
import { Txt } from "@/components/ui/Txt";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

const WAIT = 30;

type Props = {
  /** Sends the code to Clerk. */
  onSubmit: (code: string) => void;
  /** Asks for another email. Resolves to true when it was sent. */
  onResend: () => Promise<boolean>;
  onChange?: () => void;
  busy: boolean;
  /** About the digits. */
  error?: string;
  /** About the whole step. */
  problem?: string;
};

/** The six digits from the email. The last digit sends them, the button is there to try again. */
export function CodeStep({ onSubmit, onResend, onChange, busy, error, problem }: Props) {
  const { t } = useTranslation();
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(WAIT);
  const [resent, setResent] = useState(false);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const justSent = resent && wait > WAIT - 5;

  const resend = async () => {
    setCode("");
    onChange?.();
    if (await onResend()) {
      setResent(true);
      setWait(WAIT);
    }
  };

  return (
    <View style={{ gap: 14 }}>
      <CodeField
        label={t("auth.code")}
        value={code}
        error={error}
        onChange={(value) => {
          setCode(value);
          onChange?.();
        }}
        onFilled={(value) => !busy && onSubmit(value)}
      />
      {/* Above the button, because the keyboard covers what is below it. One line for both, so nothing moves. */}
      <View style={styles.below}>
        {error && (
          <Txt size="small" weight="semi" tone="bad" accessibilityLiveRegion="polite">
            {error}
          </Txt>
        )}
        <View style={styles.right}>
          {wait > 0 ? (
            <Txt size="small" tone="soft" accessibilityLiveRegion={justSent ? "polite" : "none"}>
              {justSent ? t("auth.resent") : t("auth.resendIn", { seconds: wait })}
            </Txt>
          ) : (
            <TextLink label={t("auth.resend")} onPress={resend} disabled={busy} />
          )}
        </View>
      </View>
      {problem && <Note icon="alert" tone="bad">{problem}</Note>}
      <Button label={t("auth.verify")} onPress={() => onSubmit(code)} loading={busy} disabled={code.length < 6} />
    </View>
  );
}

const styles = StyleSheet.create({
  below: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12, minHeight: 24, marginHorizontal: 2 },
  right: { marginLeft: "auto" },
});
