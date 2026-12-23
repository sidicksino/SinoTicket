import en from "./locales/en";
import fr from "./locales/fr";

export const resources = {
  en,
  fr,
} as const;

export type AppLanguage = keyof typeof resources;

/** Each language in its own words, so that everyone finds theirs. */
export const languageNames: Record<AppLanguage, string> = {
  en: "English",
  fr: "Français",
};
