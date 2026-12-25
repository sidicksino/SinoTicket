import { Mail } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { LanguageMenu } from "../components/LanguageMenu";
import { Cinema } from "../components/landing/Cinema";
import { GetApp } from "../components/landing/GetApp";
import { OnNow } from "../components/landing/OnNow";
import { Way } from "../components/landing/Way";
import { YourPoster } from "../components/landing/YourPoster";
import { buttonLook } from "../components/ui/Button";
import { PosterText, PosterTitle } from "../components/ui/Poster";
import { OnPaper } from "../context/ThemeContext";
import { useTitle, useTranslation } from "../i18n";
import { useMedia } from "../lib/hooks";
import { ADMIN, STORES } from "../lib/places";
import { landingTexts } from "./landingTexts";
import { SUPPORT } from "./publicTexts";

/** The front door of the website: what SinoTicket is, what is on, and the way in for organisers. */
export default function Landing() {
  const { t, locale } = useTranslation();
  const text = landingTexts[locale];
  const wide = useMedia("(min-width: 900px)");
  useTitle(text.title);
  useEffect(() => {
    document.querySelector('meta[name="description"]')?.setAttribute("content", text.description);
  }, [text]);

  const stores = (["ios", "android"] as const).filter((store) => STORES[store]);

  return (
    <>
      <main>
        <Way
          text={text}
          header={
            <header className="mx-auto flex w-full max-w-[1640px] items-center justify-between gap-3 px-5 pt-5 sm:px-8 sm:pt-6">
              <Link to="/" aria-label="SinoTicket">
                <PosterText cap={wide ? 24 : 18} cut={75}>
                  SinoTicket
                </PosterText>
              </Link>
              <nav aria-label={text.menu} className="flex items-center gap-1 sm:gap-2">
                {wide && (
                  <a href="#on" className={buttonLook("plain")}>
                    {text.on}
                  </a>
                )}
                <a href={ADMIN} className={buttonLook("plain", "md", "px-2 text-sm sm:px-4 sm:text-base")}>
                  {text.organisers}
                </a>
                {wide && <GetApp text={text.app} />}
                <LanguageMenu />
              </nav>
            </header>
          }
        />
        <OnNow text={text.events} />
        <Cinema text={text.film} />
        <YourPoster text={text.organise} />
      </main>
      <OnPaper paper="soleil">
        <div className="mx-auto w-full max-w-[1640px] px-5 pt-16 pb-7 sm:px-8 sm:pt-24">
          <PosterTitle maxLines={wide ? 1 : 2} maxHeight={280}>
            {text.end.title}
          </PosterTitle>
          <div className="mt-8 flex flex-col gap-7 min-[56.25rem]:flex-row min-[56.25rem]:items-center min-[56.25rem]:justify-between">
            <p className="max-w-[580px] text-lg font-medium sm:text-xl">{text.end.text}</p>
            <div className="flex flex-wrap gap-3">
              {stores.map((store) => (
                <a key={store} href={STORES[store]} className={buttonLook("solid", "lg")}>
                  {text.end[store]}
                </a>
              ))}
              <a href={`mailto:${SUPPORT}`} className={buttonLook(stores.length ? "quiet" : "solid", "lg")}>
                <Mail size={19} strokeWidth={2.3} aria-hidden />
                {t.site.contact}
              </a>
            </div>
          </div>
          <footer className="mt-16 flex flex-wrap items-center gap-x-7 gap-y-3 border-t-[1.5px] border-line pt-6 font-semibold sm:mt-24">
            <span className="mr-auto max-sm:w-full">
              <PosterText cap={22} cut={75}>
                SinoTicket
              </PosterText>
            </span>
            <Link to="/help-center" className="hover:underline">
              {t.site.help}
            </Link>
            <Link to="/privacy-policy" className="hover:underline">
              {t.site.privacy}
            </Link>
            <Link to="/terms-of-service" className="hover:underline">
              {t.site.terms}
            </Link>
            <a href={ADMIN} className="hover:underline">
              {t.site.organisers}
            </a>
          </footer>
        </div>
      </OnPaper>
    </>
  );
}
