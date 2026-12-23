import { Mail } from "lucide-react";
import { useEffect } from "react";
import { Link, NavLink } from "react-router-dom";
import { heroFacing } from "../brand/pictures";
import { OnPaper } from "../context/ThemeContext";
import { useTitle, useTranslation } from "../i18n";
import { useMedia } from "../lib/hooks";
import { ADMIN } from "../lib/places";
import { cn } from "../lib/utils";
import { publicTexts, SUPPORT, type PublicPageName } from "../pages/publicTexts";
import { LanguageSwitch } from "./LanguageSwitch";
import { buttonLook } from "./ui/Button";
import { PosterTitle } from "./ui/Poster";

const pages: { name: PublicPageName; to: string }[] = [
  { name: "help", to: "/help-center" },
  { name: "privacy", to: "/privacy-policy" },
  { name: "terms", to: "/terms-of-service" },
];

/** A page for everyone: the app links here, and it opens without an account. */
export function PublicPage({ name }: { name: PublicPageName }) {
  const { t, locale } = useTranslation();
  const text = publicTexts[locale][name];
  const roomy = useMedia("(min-width: 700px)");
  useTitle(text.title);
  useEffect(() => {
    // In braces: newer browsers return a promise here, which React would take for a clean-up function.
    window.scrollTo(0, 0);
  }, [name]);

  return (
    <div className="flex min-h-dvh flex-col">
      <OnPaper paper="azur">
        <header className="mx-auto w-full max-w-[720px] px-5 pt-4 pb-7">
          <div className="flex items-center justify-between gap-4">
            <Link to="/">
              <img src={heroFacing} alt="SinoTicket" width={609} height={480} className="h-auto w-[76px]" />
            </Link>
            <LanguageSwitch className="w-[116px]" />
          </div>
          <PosterTitle as="h1" maxLines={1} maxCap={roomy ? 84 : 60} className="mt-6">
            {text.title}
          </PosterTitle>
          <p className="mt-5 text-lg font-medium">{text.intro}</p>
        </header>
      </OnPaper>

      <main className="mx-auto w-full max-w-[720px] flex-1 px-5 pt-8 pb-12">
        <nav aria-label={t.site.pages} className="mb-9 grid auto-cols-fr grid-flow-col rounded-control bg-hollow p-1">
          {pages.map((page) => (
            <NavLink key={page.name} to={page.to} className={({ isActive }) => cn("grid h-10 place-items-center rounded-[10px] px-2 text-sm font-semibold", isActive && "bg-solid text-on-solid")}>
              {t.site[page.name]}
            </NavLink>
          ))}
        </nav>
        <div className="flex flex-col gap-8">
          {text.sections.map((section) => (
            <section key={section.title}>
              <h2 className="mb-2 text-xl font-bold">{section.title}</h2>
              {section.body.map((paragraph) => (
                <p key={paragraph} className="text-[17px] leading-[1.6]">
                  {paragraph}
                </p>
              ))}
              {section.list && (
                <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-[17px] leading-[1.6]">
                  {section.list.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-panel bg-panel p-5">
          <div>
            <p className="font-semibold">{t.site.contact}</p>
            <p className="text-soft">{SUPPORT}</p>
          </div>
          <a href={`mailto:${SUPPORT}`} className={buttonLook("solid", "md")}>
            <Mail size={18} strokeWidth={2.3} aria-hidden />
            {t.site.contact}
          </a>
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-[720px] flex-wrap justify-between gap-x-6 gap-y-1 px-5 pb-8 text-sm text-soft">
        <span>{t.site.updated}</span>
        <a href={ADMIN} className="hover:underline">
          {t.site.organisers}
        </a>
      </footer>
    </div>
  );
}
