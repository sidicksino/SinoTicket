import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { formats, type Formats, type Locale } from "../lib/format";
import en from "./locales/en";
import fr from "./locales/fr";

export type { Locale };
export type Texts = typeof en;
/** The type makes sure that both languages have the same texts. */
const resources: Record<Locale, Texts> = { en, fr };

/** Every language by its own name, in the order they are offered. */
export const languageNames: Record<Locale, string> = { fr: "Français", en: "English" };

const KEY = "sino-lang";

/** ?lang=fr in the address, then what was chosen here before, then the language of the browser. */
function firstLocale(): Locale {
  const asked = new URLSearchParams(window.location.search).get("lang");
  if (asked === "en" || asked === "fr") return asked;
  const saved = localStorage.getItem(KEY);
  if (saved === "en" || saved === "fr") return saved;
  return navigator.language.toLowerCase().startsWith("fr") ? "fr" : "en";
}

type Value = { t: Texts; f: Formats; locale: Locale; setLocale: (locale: Locale) => void };
const LanguageContext = createContext<Value | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState(firstLocale);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  const value = useMemo<Value>(
    () => ({
      t: resources[locale],
      f: formats[locale],
      locale,
      setLocale: (next) => {
        localStorage.setItem(KEY, next);
        setLocale(next);
      },
    }),
    [locale],
  );
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/** `t` holds the texts, `f` writes dates and numbers. */
export function useTranslation() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useTranslation needs a LanguageProvider");
  return value;
}

/** The name of the page in the tab of the browser. */
export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · SinoTicket`;
  }, [title]);
}
