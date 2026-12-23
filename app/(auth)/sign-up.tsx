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
import { api, convex } from "@/lib/convex";
import { useSignUp } from "@clerk/expo";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { View, type TextInput } from "react-native";

const EXISTS = "form_identifier_exists";

export default function SignUp() {
  const { t } = useTranslation();
  const router = useRouter();
  const compact = useCompact();
  const params = useLocalSearchParams<{ email?: string }>();
  const { signUp } = useSignUp();
  const google = useGoogle();

  const [name, setName] = useState("");
  const [email, setEmail] = useState(params.email ?? "");
  const [password, setPassword] = useState("");
  const [askCode, setAskCode] = useState(false);
  const { run, fail, clear, at, has, busy } = useSteps();
  const emailField = useRef<TextInput>(null);
  const passwordField = useRef<TextInput>(null);

  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    clear();
  };
  const address = email.trim().toLowerCase();

  const sendCode = async () => {
    const { error } = await signUp.verifications.sendEmailCode();
    if (error) return explain(error, t);
    setAskCode(true);
  };

  const submit = () => {
    const found: Problem[] = [];
    const wrongEmail = emailProblem(address, t);
    if (!name.trim()) found.push({ field: "name", text: t("auth.error.name") });
    if (wrongEmail) found.push({ field: "email", text: wrongEmail });
    if (password.length < 8) found.push({ field: "password", text: t("auth.error.passwordShort") });
    if (found.length) return fail(...found);

    return run(async () => {
      // Say it before a code is sent. If the check itself fails, Clerk still catches it.
      const known = await convex.query(api.users.checkExists, { email: address }).catch(() => null);
      if (known?.exists) return { field: "email", text: t("auth.error.exists"), code: EXISTS };

      const [firstName, ...rest] = name.trim().split(/\s+/);
      const { error } = await signUp.password({ emailAddress: address, password, firstName, lastName: rest.join(" ") });
      return error ? explain(error, t) : sendCode();
    });
  };

  const verify = (code: string) =>
    run(async () => {
      const { error } = await signUp.verifications.verifyEmailCode({ code });
      if (error) return explain(error, t);
      if (signUp.status !== "complete") return { text: t("auth.error.incomplete") };
      const { error: notOpened } = await signUp.finalize();
      if (notOpened) return explain(notOpened, t);
    });

  const backToForm = () => {
    setAskCode(false);
    clear();
  };

  if (askCode)
    return (
      <FormPage title={t("auth.codeTitle")} text={t("auth.codeText", { email: address })} onBack={backToForm}>
        <CodeStep onSubmit={verify} onResend={() => run(sendCode)} onChange={clear} busy={busy} error={at("code")} problem={at()} />
      </FormPage>
    );

  const problem = at() ?? google.problem;
  const toSignIn = () => router.replace({ pathname: "/(auth)/sign-in", params: address ? { email: address } : {} });
  return (
    <FormPage title={t("auth.signUpTitle")} footer={<Instead question={t("auth.haveAccount")} answer={t("auth.signIn")} onPress={toSignIn} />}>
      <View style={{ gap: compact ? 10 : 14 }}>
        <Field
          label={t("auth.name")}
          icon="user"
          placeholder={t("auth.namePlaceholder")}
          value={name}
          onChangeText={edit(setName)}
          error={at("name")}
          autoCapitalize="words"
          autoCorrect={false}
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => emailField.current?.focus()}
        />
        <Field
          ref={emailField}
          label={t("auth.email")}
          icon="mail"
          placeholder={t("auth.emailPlaceholder")}
          value={email}
          onChangeText={edit(setEmail)}
          error={at("email")}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordField.current?.focus()}
        />
        {has(EXISTS) && <TextLink label={t("auth.signInInstead")} onPress={toSignIn} style={{ alignSelf: "flex-start", marginLeft: 23, marginTop: -4 }} />}
        <Field
          ref={passwordField}
          label={t("auth.password")}
          icon="lock"
          secret
          placeholder={compact ? t("auth.passwordHint") : undefined}
          hint={compact ? undefined : t("auth.passwordHint")}
          value={password}
          onChangeText={edit(setPassword)}
          error={at("password")}
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          passwordRules="minlength: 8;"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
      </View>
      {problem && <Note icon="alert" tone="bad">{problem}</Note>}
      <Button label={t("auth.signUp")} onPress={submit} loading={busy} disabled={google.loading} />
      <Or />
      <GoogleButton onPress={google.start} loading={google.loading} disabled={busy} />
    </FormPage>
  );
}
