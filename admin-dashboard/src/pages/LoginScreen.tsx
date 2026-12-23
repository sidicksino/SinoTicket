import { useSignIn } from "@clerk/clerk-react";
import { ArrowLeft, KeyRound, Lock, Mail } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { LanguageSwitch } from "../components/LanguageSwitch";
import { TurningTicket } from "../components/TurningTicket";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Field";
import { PosterTitle } from "../components/ui/Poster";
import { Problem as ProblemNote } from "../components/ui/States";
import { OnPaper } from "../context/ThemeContext";
import { useTitle, useTranslation } from "../i18n";
import { useMedia } from "../lib/hooks";
import { explain, type Problem } from "../lib/signIn";

/** The ways to prove it is you that this page can handle, best first. */
const PROOFS = ["email_code", "phone_code", "totp"] as const;
type Proof = { strategy: (typeof PROOFS)[number]; to: string };

export default function LoginScreen() {
  const { t } = useTranslation();
  useTitle(t.auth.title);
  const roomy = useMedia("(min-width: 900px)");
  return (
    <OnPaper paper="azur" className="flex min-h-dvh flex-col px-5 py-5 sm:px-8">
      <header className="flex justify-end">
        <LanguageSwitch className="w-[116px]" />
      </header>
      <main className="mx-auto grid w-full max-w-[1080px] flex-1 content-center items-center gap-x-20 gap-y-6 py-5 min-[56.25rem]:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-5 min-[56.25rem]:gap-9">
          <TurningTicket className="h-auto w-[132px] min-[56.25rem]:w-full min-[56.25rem]:max-w-[430px]" />
          <PosterTitle as="h1" maxLines={roomy ? 2 : 1} maxCap={roomy ? 92 : 46}>
            {t.auth.title}
          </PosterTitle>
        </div>
        <Form />
      </main>
      <footer className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-semibold">
        <Link to="/help-center" className="hover:underline">
          {t.site.help}
        </Link>
        <Link to="/privacy-policy" className="hover:underline">
          {t.site.privacy}
        </Link>
        <Link to="/terms-of-service" className="hover:underline">
          {t.site.terms}
        </Link>
      </footer>
    </OnPaper>
  );
}

function Form() {
  const { t } = useTranslation();
  const { isLoaded, signIn, setActive } = useSignIn();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [proof, setProof] = useState<Proof | null>(null);
  const [busy, setBusy] = useState<"form" | "google" | "code" | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [sent, setSent] = useState(false);
  // Google sent someone back whose address nobody here knows.
  const refused = signIn?.firstFactorVerification?.error;
  const shown = problem ?? (refused ? explain({ errors: [refused] }, t) : null);
  const at = (field: Problem["field"]) => (shown?.field === field ? shown?.text : undefined);

  /** Runs one step and says what went wrong with it. */
  const run = async (what: "form" | "google" | "code", step: () => Promise<Problem | void>) => {
    setBusy(what);
    setProblem(null);
    try {
      setProblem((await step()) ?? null);
    } catch (error) {
      setProblem(explain(error, t));
    } finally {
      setBusy(null);
    }
  };

  type Attempt = NonNullable<Awaited<ReturnType<NonNullable<typeof signIn>["create"]>>>;
  const proceed = async (attempt: Attempt): Promise<Problem | void> => {
    const status = attempt.status as string;
    if (status === "complete") {
      await setActive!({ session: attempt.createdSessionId });
      return;
    }
    if (status === "needs_second_factor" || status === "needs_client_trust") {
      const offered = (attempt.supportedSecondFactors ?? []) as { strategy: string; safeIdentifier?: string }[];
      const strategy = PROOFS.find((p) => offered.some((o) => o.strategy === p));
      if (strategy) {
        if (strategy !== "totp") await attempt.prepareSecondFactor({ strategy });
        setCode("");
        setProof({ strategy, to: offered.find((o) => o.strategy === strategy)?.safeIdentifier ?? email });
        return;
      }
    }
    return { text: t.auth.error.other };
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!isLoaded) return;
    const address = email.trim().toLowerCase();
    if (!address) return setProblem({ field: "email", text: t.auth.error.emailMissing });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(address)) return setProblem({ field: "email", text: t.auth.error.email });
    if (!password) return setProblem({ field: "password", text: t.auth.error.passwordMissing });
    run("form", async () => proceed(await signIn.create({ identifier: address, password })));
  };

  const verify = (e: FormEvent) => {
    e.preventDefault();
    if (!isLoaded || !proof) return;
    if (!code.trim()) return setProblem({ field: "code", text: t.auth.error.codeMissing });
    run("code", async () => proceed(await signIn.attemptSecondFactor({ strategy: proof.strategy, code: code.trim() })));
  };

  const google = () =>
    isLoaded &&
    run("google", async () => {
      await signIn.authenticateWithRedirect({ strategy: "oauth_google", redirectUrl: "/sso-callback", redirectUrlComplete: "/" });
    });

  if (proof)
    return (
      <form noValidate onSubmit={verify} className="arrive flex flex-col gap-4">
        <h2 className="text-xl font-bold">{t.auth.codeTitle}</h2>
        <p className="font-medium">{proof.strategy === "totp" ? t.auth.codeApp : proof.strategy === "email_code" ? t.auth.codeMail(proof.to) : t.auth.codePhone(proof.to)}</p>
        <Input label={t.auth.code} icon={KeyRound} value={code} onChange={(e) => setCode(e.target.value)} error={at("code")} inputMode="numeric" autoComplete="one-time-code" autoFocus />
        <ProblemNote>{shown && !shown.field ? shown.text : null}</ProblemNote>
        <Button type="submit" size="lg" busy={busy === "code"}>
          {t.auth.confirm}
        </Button>
        <div className="flex justify-between">
          <Button kind="plain" size="sm" icon={ArrowLeft} onClick={() => setProof(null)}>
            {t.auth.startOver}
          </Button>
          {proof.strategy !== "totp" && (
            <Button
              kind="plain"
              size="sm"
              disabled={!!busy || sent}
              onClick={() =>
                run("google", async () => {
                  await signIn?.prepareSecondFactor({ strategy: proof.strategy as "email_code" });
                  setSent(true);
                  setTimeout(() => setSent(false), 20000);
                })
              }
            >
              {sent ? t.auth.codeSent : t.auth.newCode}
            </Button>
          )}
        </div>
      </form>
    );

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3.5">
      <p className="font-medium">{t.auth.intro}</p>
      <Input label={t.auth.email} icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={at("email")} autoComplete="username" autoCapitalize="none" spellCheck={false} />
      <Input label={t.auth.password} icon={Lock} secret value={password} onChange={(e) => setPassword(e.target.value)} error={at("password")} autoComplete="current-password" hint={t.auth.forgot} />
      <ProblemNote>{shown && !shown.field ? shown.text : null}</ProblemNote>
      <Button type="submit" size="lg" busy={busy === "form"} disabled={!isLoaded || busy === "google"} className="mt-1">
        {t.auth.signIn}
      </Button>
      <div className="flex items-center gap-3 text-sm font-medium before:h-[1.5px] before:flex-1 before:bg-line after:h-[1.5px] after:flex-1 after:bg-line">{t.auth.or}</div>
      <Button kind="quiet" size="lg" onClick={google} busy={busy === "google"} disabled={!isLoaded || busy === "form"} className="bg-panel">
        <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden className="fill-current">
          <path d="M12.24 10.29v3.75h5.32c-.23 1.37-1.6 4.02-5.32 4.02a5.94 5.94 0 0 1 0-11.87c1.84 0 3.07.78 3.77 1.46l2.57-2.48A9.06 9.06 0 0 0 12.24 2.7a9.3 9.3 0 1 0 0 18.6c5.37 0 8.93-3.77 8.93-9.09 0-.61-.07-1.08-.15-1.54z" />
        </svg>
        {t.auth.google}
      </Button>
    </form>
  );
}
