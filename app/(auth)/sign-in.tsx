import { Instead, Or } from "@/components/auth/Choices";
import { FormPage } from "@/components/ui/FormPage";
import { CodeStep } from "@/components/auth/CodeStep";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { Button, TextLink } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Note } from "@/components/ui/States";
import { useCompact } from "@/hooks/useCompact";
import { useGoogle } from "@/hooks/useGoogle";
import { useSteps } from "@/hooks/useSteps";
import { emailProblem, explain, type Problem } from "@/lib/clerkError";
import { useSignIn } from "@clerk/expo";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { View, type TextInput } from "react-native";

export default function SignIn() {
  const { t } = useTranslation();
  const router = useRouter();
  const compact = useCompact();
  const params = useLocalSearchParams<{ email?: string }>();
  const { signIn } = useSignIn();
  const google = useGoogle();

  const [email, setEmail] = useState(params.email ?? "");
  const [password, setPassword] = useState("");
  /** Clerk wants to be sure on a phone it has never seen, and sends a code. */
  const [askCode, setAskCode] = useState(false);
  const { run, fail, clear, at, has, busy } = useSteps();
  const passwordField = useRef<TextInput>(null);
  const address = email.trim().toLowerCase();

  const sendCode = async () => {
    const { error } = await signIn.mfa.sendEmailCode();
    if (error) return explain(error, t);
    setAskCode(true);
  };

  /** Password accepted, or code accepted: open the session, or ask for the next proof. */
  const proceed = async () => {
    const status = signIn.status as string;
    if (status === "needs_client_trust" || status === "needs_second_factor") return sendCode();
    if (status !== "complete") return { text: t("auth.error.incomplete") };
    const { error } = await signIn.finalize();
    if (error) return explain(error, t);
  };

  const submit = () => {
    const found: Problem[] = [];
    const wrongEmail = emailProblem(address, t);
    if (wrongEmail) found.push({ field: "email", text: wrongEmail });
    if (!password) found.push({ field: "password", text: t("auth.error.passwordMissing") });
    if (found.length) return fail(...found);
    return run(async () => {
      const { error } = await signIn.password({ identifier: address, password });
      return error ? explain(error, t) : proceed();
    });
  };

  const verify = (code: string) =>
    run(async () => {
      const { error } = await signIn.mfa.verifyEmailCode({ code });
      return error ? explain(error, t) : proceed();
    });

  const backToForm = () => {
    setAskCode(false);
    clear();
  };

  if (askCode)
    return (
      <FormPage title={t("auth.codeTitle")} text={t("auth.trustText", { email: address })} onBack={backToForm}>
        <CodeStep onSubmit={verify} onResend={() => run(sendCode)} onChange={clear} busy={busy} error={at("code")} problem={at()} />
      </FormPage>
    );

  const unknown = has("form_identifier_not_found");
  const problem = at() ?? google.problem;
  return (
    <FormPage
      title={t("auth.signInTitle")}
      footer={<Instead question={t("auth.noAccount")} answer={t("auth.signUp")} onPress={() => router.replace({ pathname: "/(auth)/sign-up", params: unknown ? { email: address } : {} })} />}
    >
      <View style={{ gap: compact ? 11 : 15 }}>
        <Field
          label={t("auth.email")}
          icon="mail"
          placeholder={t("auth.emailPlaceholder")}
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            clear();
          }}
          error={at("email")}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="username"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordField.current?.focus()}
        />
        <Field
          ref={passwordField}
          label={t("auth.password")}
          icon="lock"
          secret
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            clear();
          }}
          error={at("password")}
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
        <TextLink label={t("auth.forgot")} onPress={() => router.push({ pathname: "/(auth)/forgot-password", params: { email: address } })} style={{ alignSelf: "flex-end" }} />
      </View>
      {problem && <Note icon="alert" tone="bad">{problem}</Note>}
      <Button label={t("auth.signIn")} onPress={submit} loading={busy} disabled={google.loading} />
      <Or />
      <GoogleButton onPress={google.start} loading={google.loading} disabled={busy} />
    </FormPage>
  );
}
