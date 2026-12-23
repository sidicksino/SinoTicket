import { AccountPage, type Stage } from "@/components/auth/AccountPage";
import { CodeStep } from "@/components/auth/CodeStep";
import { EmailLine, PASSWORD_LENGTH, PasswordLine } from "@/components/auth/Lines";
import { Slip } from "@/components/auth/Slip";
import { Tickets } from "@/components/auth/Tickets";
import { Button } from "@/components/ui/Button";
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
  const [done, setDone] = useState(false);
  const { run, fail, clear, at, busy } = useSteps();
  const [address, setAddress] = useState("");

  const sendTrustCode = async () => {
    const { error } = await signIn.mfa.sendEmailCode();
    if (error) return explain(error, t);
    setStep("trust");
  };

  const proceed = async () => {
    const status = signIn.status as string;
    if (status === "needs_client_trust" || status === "needs_second_factor") return sendTrustCode();
    if (status !== "complete") return { text: t("auth.error.incomplete") };
    setDone(true);
    const { error } = await signIn.finalize();
    if (error) return explain(error, t);
  };

  const sendResetCode = async () => {
    const { error } = await signIn.resetPasswordEmailCode.sendCode();
    if (error) return explain(error, t);
    setStep("code");
  };

  const sendCode = (typed = email) => {
    const to = typed.trim().toLowerCase();
    const wrongEmail = emailProblem(to, t);
    if (wrongEmail) return fail({ field: "email", text: wrongEmail });
    setAddress(to);
    return run(async () => {
      const { error } = await signIn.create({ identifier: to });
      return error ? explain(error, t) : sendResetCode();
    });
  };

  const verify = (code: string) =>
    run(async () => {
      const { error } = await signIn.resetPasswordEmailCode.verifyCode({ code });
      if (error) return explain(error, t);
      setStep("password");
    });

  const savePassword = (secret = password) => {
    if (secret.length < PASSWORD_LENGTH) return fail({ field: "password", text: t("auth.error.passwordShort") });
    return run(async () => {
      const { error } = await signIn.resetPasswordEmailCode.submitPassword({ password: secret });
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

  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    clear();
  };
  const scene = (stage: Stage) => <Tickets stage={stage} done={done} />;

  if (step === "code" || step === "trust")
    return (
      <AccountPage title={t("auth.codeTitle")} text={t(step === "trust" ? "auth.trustText" : "auth.codeText", { email: address })} keepTitle scene={scene} onBack={restart}>
        <CodeStep key={step} onSubmit={step === "trust" ? trust : verify} onResend={() => run(step === "trust" ? sendTrustCode : sendResetCode)} onChange={clear} busy={busy} error={at("code")} problem={at()} />
      </AccountPage>
    );

  if (step === "password")
    return (
      <AccountPage title={t("auth.newPasswordTitle")} keepTitle scene={scene} onBack={restart}>
        <Slip>
          <PasswordLine fresh autoFocus value={password} onChangeText={edit(setPassword)} error={at("password")} onSubmit={savePassword} />
        </Slip>
        {at() && <Note icon="alert" tone="bad">{at()!}</Note>}
        <Button label={t("auth.setPassword")} onPress={() => savePassword()} loading={busy} />
      </AccountPage>
    );

  return (
    <AccountPage title={t("auth.forgotTitle")} text={t("auth.forgotText")} keepTitle scene={scene}>
      <Slip>
        <EmailLine value={email} onChangeText={edit(setEmail)} error={at("email")} autoFocus={!params.email} returnKeyType="send" onSubmit={sendCode} />
      </Slip>
      {at() && <Note icon="alert" tone="bad">{at()!}</Note>}
      <Button label={t("auth.sendCode")} onPress={() => sendCode()} loading={busy} />
    </AccountPage>
  );
}
