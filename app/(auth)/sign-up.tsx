import { AccountPage, type Stage } from "@/components/auth/AccountPage";
import { Choices } from "@/components/auth/Choices";
import { CodeStep } from "@/components/auth/CodeStep";
import { HangingPass } from "@/components/auth/HangingPass";
import { EmailLine, PASSWORD_LENGTH, PasswordLine } from "@/components/auth/Lines";
import { Slip, SlipLine } from "@/components/auth/Slip";
import { Button, TextLink } from "@/components/ui/Button";
import { Note } from "@/components/ui/States";
import { useGoogle } from "@/hooks/useGoogle";
import { useSteps } from "@/hooks/useSteps";
import { emailProblem, explain, type Problem } from "@/lib/clerkError";
import { api, convex } from "@/lib/convex";
import { useSignUp } from "@clerk/expo";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TextInputInstance } from "react-native";

const EXISTS = "form_identifier_exists";

export default function SignUp() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const { signUp } = useSignUp();
  const google = useGoogle();

  const [name, setName] = useState("");
  const [email, setEmail] = useState(params.email ?? "");
  const [password, setPassword] = useState("");
  const [askCode, setAskCode] = useState(false);
  const [done, setDone] = useState(false);
  const { run, fail, clear, at, has, busy } = useSteps();
  const emailField = useRef<TextInputInstance>(null);
  const passwordField = useRef<TextInputInstance>(null);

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

  const submit = (secret = password) => {
    const found: Problem[] = [];
    const wrongEmail = emailProblem(address, t);
    if (!name.trim()) found.push({ field: "name", text: t("auth.error.name") });
    if (wrongEmail) found.push({ field: "email", text: wrongEmail });
    if (secret.length < PASSWORD_LENGTH) found.push({ field: "password", text: t("auth.error.passwordShort") });
    if (found.length) return fail(...found);

    return run(async () => {
      // Say it before a code is sent. If the check itself fails, Clerk still catches it.
      const known = await convex.query(api.users.checkExists, { email: address }).catch(() => null);
      if (known?.exists) return { field: "email", text: t("auth.error.exists"), code: EXISTS };

      const [firstName, ...rest] = name.trim().split(/\s+/);
      const { error } = await signUp.password({ emailAddress: address, password: secret, firstName, lastName: rest.join(" ") });
      return error ? explain(error, t) : sendCode();
    });
  };

  const verify = (code: string) =>
    run(async () => {
      const { error } = await signUp.verifications.verifyEmailCode({ code });
      if (error) return explain(error, t);
      if (signUp.status !== "complete") return { text: t("auth.error.incomplete") };
      setDone(true);
      const { error: notOpened } = await signUp.finalize();
      if (notOpened) return explain(notOpened, t);
    });

  const backToForm = () => {
    setAskCode(false);
    clear();
  };

  const scene = (stage: Stage) => <HangingPass stage={stage} name={name} email={email.trim()} done={done} />;

  if (askCode)
    return (
      <AccountPage title={t("auth.codeTitle")} text={t("auth.codeText", { email: address })} keepTitle scene={scene} onBack={backToForm}>
        <CodeStep onSubmit={verify} onResend={() => run(sendCode)} onChange={clear} busy={busy} error={at("code")} problem={at()} />
      </AccountPage>
    );

  const problem = at() ?? google.problem;
  const toSignIn = () => router.replace({ pathname: "/(auth)/sign-in", params: address ? { email: address, swap: "1" } : { swap: "1" } });
  return (
    <AccountPage
      title={t("auth.signUpTitle")}
      scene={scene}
      footer={<Choices google={google} busy={busy} question={t("auth.haveAccount")} answer={t("auth.signIn")} onPress={toSignIn} />}
    >
      <Slip>
        <SlipLine
          label={t("auth.name")}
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
        <EmailLine ref={emailField} value={email} onChangeText={edit(setEmail)} error={at("email")} textContentType="emailAddress" onSubmit={() => passwordField.current?.focus()} />
        <PasswordLine fresh ref={passwordField} value={password} onChangeText={edit(setPassword)} error={at("password")} onSubmit={submit} />
      </Slip>
      {has(EXISTS) && <TextLink label={t("auth.signInInstead")} onPress={toSignIn} style={{ alignSelf: "flex-end" }} />}
      {problem && <Note icon="alert" tone="bad">{problem}</Note>}
      <Button label={t("auth.signUp")} onPress={() => submit()} loading={busy} disabled={google.loading} />
    </AccountPage>
  );
}
