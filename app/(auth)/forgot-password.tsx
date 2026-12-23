import { FormPage } from "@/components/ui/FormPage";
import { CodeStep } from "@/components/auth/CodeStep";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Note } from "@/components/ui/States";
import { useSteps } from "@/hooks/useSteps";
import { emailProblem, explain } from "@/lib/clerkError";
import { useSignIn } from "@clerk/expo";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";

/** trust: on a phone Clerk has never seen, it may want a second code after the new password. */
type Step = "email" | "code" | "password" | "trust";

export default function ForgotPassword() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ email?: string }>();
  const { signIn } = useSignIn();

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState(params.email ?? "");
  const [password, setPassword] = useState("");
  const { run, fail, clear, at, busy } = useSteps();
  const address = email.trim().toLowerCase();

  const sendTrustCode = async () => {
    const { error } = await signIn.mfa.sendEmailCode();
    if (error) return explain(error, t);
    setStep("trust");
  };

  const proceed = async () => {
    const status = signIn.status as string;
    if (status === "needs_client_trust" || status === "needs_second_factor") return sendTrustCode();
    if (status !== "complete") return { text: t("auth.error.incomplete") };
    const { error } = await signIn.finalize();
    if (error) return explain(error, t);
  };

  const sendResetCode = async () => {
    const { error } = await signIn.resetPasswordEmailCode.sendCode();
    if (error) return explain(error, t);
    setStep("code");
  };

  const sendCode = () => {
    const wrongEmail = emailProblem(address, t);
    if (wrongEmail) return fail({ field: "email", text: wrongEmail });
    return run(async () => {
      const { error } = await signIn.create({ identifier: address });
      return error ? explain(error, t) : sendResetCode();
    });
  };

  const verify = (code: string) =>
    run(async () => {
      const { error } = await signIn.resetPasswordEmailCode.verifyCode({ code });
      if (error) return explain(error, t);
      setStep("password");
    });

  const savePassword = () => {
    if (password.length < 8) return fail({ field: "password", text: t("auth.error.passwordShort") });
    return run(async () => {
      const { error } = await signIn.resetPasswordEmailCode.submitPassword({ password });
      return error ? explain(error, t) : proceed();
    });
  };

  const trust = (code: string) =>
    run(async () => {
      const { error } = await signIn.mfa.verifyEmailCode({ code });
      return error ? explain(error, t) : proceed();
    });

  const restart = () => {
    clear();
    setStep("email");
  };

  if (step === "code" || step === "trust")
    return (
      <FormPage title={t("auth.codeTitle")} text={t(step === "trust" ? "auth.trustText" : "auth.codeText", { email: address })} onBack={restart}>
        <CodeStep key={step} onSubmit={step === "trust" ? trust : verify} onResend={() => run(step === "trust" ? sendTrustCode : sendResetCode)} onChange={clear} busy={busy} error={at("code")} problem={at()} />
      </FormPage>
    );

  if (step === "password")
    return (
      <FormPage title={t("auth.newPasswordTitle")} text={t("auth.newPasswordText")} onBack={restart}>
        <Field
          label={t("auth.newPassword")}
          icon="lock"
          secret
          autoFocus
          hint={t("auth.passwordHint")}
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            clear();
          }}
          error={at("password")}
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          passwordRules="minlength: 8;"
          returnKeyType="go"
          onSubmitEditing={savePassword}
        />
        {at() && <Note icon="alert" tone="bad">{at()!}</Note>}
        <Button label={t("auth.setPassword")} onPress={savePassword} loading={busy} />
      </FormPage>
    );

  return (
    <FormPage title={t("auth.forgotTitle")} text={t("auth.forgotText")}>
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
        autoFocus={!params.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="username"
        returnKeyType="send"
        onSubmitEditing={sendCode}
      />
      {at() && <Note icon="alert" tone="bad">{at()!}</Note>}
      <Button label={t("auth.sendCode")} onPress={sendCode} loading={busy} />
    </FormPage>
  );
}
