import { heroFacing } from "../brand/pictures";
import { OnPaper } from "../context/ThemeContext";
import { useTranslation } from "../i18n";
import type { ReactNode } from "react";
import { Holes } from "./ui/Holes";

/** Before the first page: the ticket on azur, as in the app. */
export function Splash({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <OnPaper paper="azur" className="flex min-h-dvh flex-col items-center justify-center gap-7 p-6 text-center">
      <img src={heroFacing} alt="SinoTicket" width={228} height={180} />
      <Holes label={t.common.loading} />
      {children}
    </OnPaper>
  );
}
