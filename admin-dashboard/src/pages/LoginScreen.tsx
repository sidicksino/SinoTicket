import { useSignIn } from "@clerk/clerk-react";
import { ArrowLeft } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { HangingPass } from "../components/HangingPass";
import { LanguageMenu } from "../components/LanguageMenu";
import { Button } from "../components/ui/Button";
import { PosterText, PosterTitle } from "../components/ui/Poster";
import { Slip, SlipLine } from "../components/ui/Slip";
import { Problem as ProblemNote } from "../components/ui/States";
import { OnPaper, useTheme } from "../context/ThemeContext";
import { useTitle, useTranslation } from "../i18n";
import { ADMIN } from "../lib/places";
import { explain, type Problem } from "../lib/signIn";
import { cn } from "../lib/utils";

/** The ways to prove it is you that this page can handle, best first. */
const PROOFS = ["email_code", "phone_code", "totp"] as const;
type Proof = { strategy: (typeof PROOFS)[number]; to: string };

/**
 * The way in for organisers, built like the account pages of the app: a real object on azur, and a plain sheet
 * with the form. Here the object is the organiser's pass, and the address you type is printed on it.
 */
export default function LoginScreen() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [mistakes, setMistakes] = useState(0);
  useTitle(t.auth.title);
  return (
    <OnPaper paper="azur" className="flex min-h-dvh flex-col min-[56.25rem]:grid min-[56.25rem]:grid-cols-[1fr_minmax(480px,44%)]">
      <div className="relative min-h-[188px] flex-1">
        <HangingPass role={t.auth.role} email={email} blank={t.auth.blank} mistakes={mistakes} className="absolute inset-0" />
        <a href="/" aria-label="SinoTicket" className="absolute top-6 left-5 sm:left-8">
          <PosterText cap={17} cut={75}>
            SinoTicket
          </PosterText>
        </a>
        <LanguageMenu className="absolute top-3.5 right-4 min-[56.25rem]:hidden" />
      </div>
      <Sheet>
        <LanguageMenu className="absolute top-6 right-8 max-[56.24rem]:hidden" />
        <main className="mx-auto my-auto flex w-full max-w-[420px] flex-col">
          <PosterTitle as="h1" maxLines={1} maxCap={64}>
            {t.auth.title}
          </PosterTitle>
          <Form email={email} setEmail={setEmail} onMistake={() => setMistakes((n) => n + 1)} />
        </main>
        <footer className="mx-auto mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-medium text-soft">
          <a href="/help-center" className="hover:underline">
            {t.site.help}
          </a>
          <a href="/privacy-policy" className="hover:underline">
            {t.site.privacy}
          </a>
          <a href="/terms-of-service" className="hover:underline">
            {t.site.terms}
          </a>
        </footer>
      </Sheet>
    </OnPaper>
  );
}

/** Off the paper again: the neutral colours of the theme, by day and by night. */
function Sheet({ children }: { children: ReactNode }) {
  const { isDark } = useTheme();
  return (
    <div className={cn("relative z-10 flex flex-col rounded-t-[30px] bg-ground px-5 pt-7 pb-5 text-text sm:px-8 min-[56.25rem]:rounded-tr-none min-[56.25rem]:rounded-l-[40px] min-[56.25rem]:px-10 min-[56.25rem]:py-8", isDark ? "in-house" : "in-day")}>
      {children}
    </div>
  );
}

type FormProps = { email: string; setEmail: (email: string) => void; onMistake: () => void };

function Form({ email, setEmail, onMistake }: FormProps) {
  const { t } = useTranslation();
  const { isLoaded, signIn, setActive } = useSignIn();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [proof, setProof] = useState<Proof | null>(null);
  const [busy, setBusy] = useState<"form" | "google" | "code" | null>(null);
  const [problem, noteProblem] = useState<Problem | null>(null);
  const setProblem = (next: Problem | null) => {
    noteProblem(next);
    if (next) onMistake();
  };
  /** What was wrong is being put right, so the complaint goes. */
  const write = (set: (value: string) => void, value: string) => {
    set(value);
    noteProblem(null);
  };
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
      await signIn.authenticateWithRedirect({ strategy: "oauth_google", redirectUrl: `${ADMIN}/sso-callback`, redirectUrlComplete: ADMIN });
    });

  if (proof)
    return (
      <form noValidate onSubmit={verify} className="arrive mt-6 flex flex-col gap-3.5">
        <div>
          <h2 className="text-xl font-bold">{t.auth.codeTitle}</h2>
          <p className="mt-1.5 text-soft">{proof.strategy === "totp" ? t.auth.codeApp : proof.strategy === "email_code" ? t.auth.codeMail(proof.to) : t.auth.codePhone(proof.to)}</p>
        </div>
        <Slip>
          <SlipLine label={t.auth.code} value={code} onChange={(e) => write(setCode, e.target.value)} error={at("code")} inputMode="numeric" autoComplete="one-time-code" autoFocus />
        </Slip>
        <ProblemNote>{shown && !shown.field ? shown.text : null}</ProblemNote>
        <Button type="submit" size="lg" busy={busy === "code"} className={BIG}>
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
    <form noValidate onSubmit={submit} className="mt-4 flex flex-col gap-3">
      <p className="mb-1.5 text-soft">{t.auth.intro}</p>
      <Slip>
        <SlipLine label={t.auth.email} type="email" value={email} onChange={(e) => write(setEmail, e.target.value)} error={at("email")} autoComplete="username" autoCapitalize="none" spellCheck={false} />
        <SlipLine label={t.auth.password} secret value={password} onChange={(e) => write(setPassword, e.target.value)} error={at("password")} autoComplete="current-password" />
      </Slip>
      <p className="mx-1 text-sm text-soft">{t.auth.forgot}</p>
      <ProblemNote>{shown && !shown.field ? shown.text : null}</ProblemNote>
      <Button type="submit" size="lg" busy={busy === "form"} disabled={!isLoaded || busy === "google"} className={cn(BIG, "mt-1")}>
        {t.auth.signIn}
      </Button>
      <Button kind="quiet" size="lg" onClick={google} busy={busy === "google"} disabled={!isLoaded || busy === "form"} className={cn(BIG, "bg-panel")}>
        {busy !== "google" && <GoogleMark />}
        {t.auth.google}
      </Button>
    </form>
  );
}

/** As tall as in the app. */
const BIG = "h-[60px] rounded-[20px]";

const GoogleMark = () => (
  <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden>
    <path fill="#4285F4" d="M23 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.18a5.28 5.28 0 0 1-2.29 3.47v2.88h3.7C21.77 18.87 23 15.87 23 12.27z" />
    <path fill="#34A853" d="M12 23.5c3.1 0 5.7-1.03 7.6-2.78l-3.71-2.88c-1.03.69-2.34 1.1-3.89 1.1-2.99 0-5.52-2.02-6.43-4.74H1.75v2.98A11.5 11.5 0 0 0 12 23.5z" />
    <path fill="#FBBC05" d="M5.57 14.2a6.9 6.9 0 0 1 0-4.4V6.82H1.75a11.5 11.5 0 0 0 0 10.36l3.82-2.98z" />
    <path fill="#EA4335" d="M12 5.06c1.69 0 3.2.58 4.39 1.72l3.28-3.28C17.69 1.65 15.1.5 12 .5A11.5 11.5 0 0 0 1.75 6.82L5.57 9.8C6.48 7.08 9.01 5.06 12 5.06z" />
  </svg>
);
