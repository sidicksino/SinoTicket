import { Check, Globe } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { languageNames, useTranslation, type Locale } from "../i18n";
import { cn } from "../lib/utils";

/** One small button, and under it the list of languages, as on the welcome page of the app. */
export function LanguageMenu({ className }: { className?: string }) {
  const { t, locale, setLocale } = useTranslation();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const beside = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", beside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", beside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={box} className={cn("relative z-30", className)} onBlur={(e) => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <button ref={button} type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`${t.site.language}: ${languageNames[locale]}`} className="press flex h-11 items-center gap-2 rounded-full bg-panel px-4 text-sm font-semibold">
        <Globe size={18} strokeWidth={2.2} aria-hidden />
        {locale.toUpperCase()}
      </button>
      {open && (
        <ul className="arrive absolute top-[calc(100%+8px)] right-0 min-w-[176px] overflow-hidden rounded-[18px] bg-panel p-1.5 shadow-[0_10px_34px_rgba(17,16,20,0.24)]">
          {(Object.keys(languageNames) as Locale[]).map((language) => (
            <li key={language}>
              <button
                type="button"
                lang={language}
                aria-pressed={language === locale}
                onClick={() => {
                  setLocale(language);
                  setOpen(false);
                  button.current?.focus();
                }}
                className="flex h-11 w-full items-center justify-between gap-4 rounded-[13px] px-3.5 text-base font-semibold hover:bg-hollow"
              >
                {languageNames[language]}
                {language === locale && <Check size={18} strokeWidth={2.6} aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
