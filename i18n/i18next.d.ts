import "i18next";
import type en from "./locales/en";

/** Lets the compiler check every t("…") in the app. */
declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: typeof en;
    returnNull: false;
  }
}
