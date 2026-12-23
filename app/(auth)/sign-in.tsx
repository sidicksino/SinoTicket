import { AccountPage, type Stage } from "@/components/auth/AccountPage";
import { Choices } from "@/components/auth/Choices";
import { CodeStep } from "@/components/auth/CodeStep";
import { EmailLine, PasswordLine } from "@/components/auth/Lines";
import { Slip } from "@/components/auth/Slip";
import { Tickets } from "@/components/auth/Tickets";
import { Button, TextLink } from "@/components/ui/Button";
import { Note } from "@/components/ui/States";
import { useGoogle } from "@/hooks/useGoogle";
import { useSteps } from "@/hooks/useSteps";
import { emailProblem, explain, type Problem } from "@/lib/clerkError";
import { useSignIn } from "@clerk/expo";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TextInputInstance } from "react-native";

export default function SignIn() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const { signIn } = useSignIn();
  const google = useGoogle();

  const [email, setEmail] = useState(params.email ?? "");
  const [password, setPassword] = useState("");
  /** Clerk wants to be sure on a phone it has never seen, and sends a code. */
  const [askCode, setAskCode] = useState(false);
  const [done, setDone] = useState(false);
  const { run, fail, clear, at, has, busy } = useSteps();
  const passwordField = useRef<TextInputInstance>(null);
  const address = email.trim().toLowerCase();

  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    clear();
  };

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
    setDone(true);
    const { error } = await signIn.finalize();
    if (error) return explain(error, t);
  };

  const submit = (secret = password) => {
    const found: Problem[] = [];
    const wrongEmail = emailProblem(address, t);
    if (wrongEmail) found.push({ field: "email", text: wrongEmail });
    if (!secret) found.push({ field: "password", text: t("auth.error.passwordMissing") });
    if (found.length) return fail(...found);
    return run(async () => {
      const { error } = await signIn.password({ identifier: address, password: secret });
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

  const scene = (stage: Stage) => <Tickets stage={stage} done={done} />;

  if (askCode)
    return (
      <AccountPage title={t("auth.codeTitle")} text={t("auth.trustText", { email: address })} keepTitle scene={scene} onBack={backToForm}>
        <CodeStep onSubmit={verify} onResend={() => run(sendCode)} onChange={clear} busy={busy} error={at("code")} problem={at()} />
      </AccountPage>
    );

  const unknown = has("form_identifier_not_found");
  const toSignUp = () => router.replace({ pathname: "/(auth)/sign-up", params: unknown ? { email: address, swap: "1" } : { swap: "1" } });
  const problem = at() ?? google.problem;
  return (
    <AccountPage
      title={t("auth.signInTitle")}
      scene={scene}
      footer={<Choices google={google} busy={busy} question={t("auth.noAccount")} answer={t("auth.signUp")} onPress={toSignUp} />}
    >
      <Slip>
        <EmailLine value={email} onChangeText={edit(setEmail)} error={at("email")} onSubmit={() => passwordField.current?.focus()} />
        <PasswordLine ref={passwordField} value={password} onChangeText={edit(setPassword)} error={at("password")} onSubmit={submit} />
      </Slip>
      {/* The way out, whatever went wrong. */}
      {unknown ? (
        <TextLink label={t("auth.signUp")} onPress={toSignUp} style={{ alignSelf: "flex-end" }} />
      ) : has("strategy_for_user_invalid") ? (
        <TextLink label={t("auth.google")} onPress={google.start} disabled={google.loading} style={{ alignSelf: "flex-end" }} />
      ) : (
        <TextLink label={t("auth.forgot")} onPress={() => router.push({ pathname: "/(auth)/forgot-password", params: { email: address } })} style={{ alignSelf: "flex-end" }} />
      )}
      {problem && <Note icon="alert" tone="bad">{problem}</Note>}
      <Button label={t("auth.signIn")} onPress={() => submit()} loading={busy} disabled={google.loading} />
    </AccountPage>
  );
}
