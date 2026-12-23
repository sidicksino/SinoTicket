import type { Ref } from "react";
import { useTranslation } from "react-i18next";
import type { TextInputInstance, TextInputProps } from "react-native";
import { SlipLine } from "./Slip";

/** Shortest password Clerk takes. */
export const PASSWORD_LENGTH = 8;

type Props = Omit<TextInputProps, "onSubmitEditing"> & {
  value: string;
  error?: string;
  /** Called with what is written there. The last letters may not have reached the page yet. */
  onSubmit?: (text: string) => void;
  ref?: Ref<TextInputInstance>;
};

export function EmailLine({ onSubmit, ...props }: Props) {
  const { t } = useTranslation();
  return (
    <SlipLine
      label={t("auth.email")}
      placeholder={t("auth.emailPlaceholder")}
      keyboardType="email-address"
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="email"
      textContentType="username"
      returnKeyType="next"
      submitBehavior="submit"
      onSubmitEditing={(e) => onSubmit?.(e.nativeEvent.text)}
      {...props}
    />
  );
}

/** `fresh`: a new one is being chosen. Then the line counts along until it is long enough. */
export function PasswordLine({ fresh, onSubmit, ...props }: Props & { fresh?: boolean }) {
  const { t } = useTranslation();
  const more = PASSWORD_LENGTH - props.value.length;
  return (
    <SlipLine
      label={t("auth.password")}
      secret
      placeholder={fresh ? t("auth.passwordHint") : undefined}
      missing={fresh && props.value ? t("auth.passwordMore", { count: more }) : undefined}
      enough={fresh && more <= 0}
      autoCapitalize="none"
      autoComplete={fresh ? "new-password" : "current-password"}
      textContentType={fresh ? "newPassword" : "password"}
      passwordRules={fresh ? `minlength: ${PASSWORD_LENGTH};` : undefined}
      returnKeyType="go"
      // The keyboard stays: the code is typed next, or the password again.
      submitBehavior="submit"
      onSubmitEditing={(e) => onSubmit?.(e.nativeEvent.text)}
      {...props}
    />
  );
}
