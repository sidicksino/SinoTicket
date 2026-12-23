import { useTranslation } from "../i18n";
import { Segments } from "./ui/Segments";

export function LanguageSwitch({ long, className }: { long?: boolean; className?: string }) {
  const { t, locale, setLocale } = useTranslation();
  return (
    <Segments
      label={t.site.language}
      value={locale}
      onChange={setLocale}
      options={[
        { value: "fr", label: long ? "Français" : "FR" },
        { value: "en", label: long ? "English" : "EN" },
      ]}
      className={className}
    />
  );
}
