import { useTheme } from "@/context/ThemeContext";
import { font, radius } from "@/theme/tokens";
import { useState, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { Platform, StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { Icon, type IconName } from "./Icon";
import { Press } from "./Press";
import { Txt } from "./Txt";

type Props = TextInputProps & {
  label: string;
  icon?: IconName;
  /** Shown under the field. */
  hint?: string;
  /** Replaces the hint and turns the field red. */
  error?: string;
  secret?: boolean;
  /** Fixed text in front of what is typed, such as +235. */
  prefix?: string;
  ref?: Ref<TextInput>;
};

export function Field({ label, icon, hint, error, secret, prefix, style, onFocus, onBlur, ref, ...rest }: Props) {
  const { c, isDark } = useTheme();
  const { t } = useTranslation();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(!!secret);
  const locked = rest.editable === false;
  const edge = error ? c.bad : focused ? c.text : locked ? c.line : "transparent";

  return (
    <View style={styles.group}>
      <Txt size="small" weight="semi" style={styles.label}>
        {label}
      </Txt>
      <View style={[styles.box, { backgroundColor: locked ? "transparent" : c.panel, borderColor: edge }]}>
        {icon && <Icon name={icon} size={20} color={focused || locked ? c.text : c.faint} />}
        {prefix && <Txt weight="semi">{prefix}</Txt>}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          placeholderTextColor={c.faint}
          selectionColor={c.accent}
          keyboardAppearance={isDark ? "dark" : "light"}
          secureTextEntry={hidden}
          maxFontSizeMultiplier={1.3}
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, { color: c.text }, style]}
        />
        {secret && (
          <Press
            onPress={() => setHidden((v) => !v)}
            feel="none"
            hitSlop={12}
            accessibilityLabel={hidden ? t("common.showPassword") : t("common.hidePassword")}
          >
            <Icon name={hidden ? "eye" : "eyeOff"} size={20} color={c.faint} />
          </Press>
        )}
      </View>
      {(error || hint) && (
        <View style={[styles.label, styles.note]}>
          {error && <Icon name="alert" size={15} color={c.alarm} weight={2.6} />}
          <Txt size="caption" weight={error ? "semi" : "regular"} tone={error ? "alarm" : "soft"} accessibilityLiveRegion="polite" style={styles.grow}>
            {error ?? hint}
          </Txt>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 6 },
  label: { marginHorizontal: 2 },
  note: { flexDirection: "row", alignItems: "center", gap: 6 },
  grow: { flex: 1 },
  box: { height: 54, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, borderWidth: 1.5, borderRadius: radius.control, borderCurve: "continuous" },
  input: { flex: 1, height: "100%", fontFamily: font.medium, fontSize: 16, padding: 0, ...Platform.select({ android: { textAlignVertical: "center" } }) },
});
