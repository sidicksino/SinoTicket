import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "../../lib/utils";
import { buttonLook } from "../ui/Button";

const SHOWN_MS = 3000;

/** The app can't be downloaded yet: a click says so for a moment. Both words share one place, so the button keeps its width. */
export function GetApp({ text, className }: { text: { get: string; soon: string }; className?: string }) {
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    if (!asked) return;
    const timer = setTimeout(() => setAsked(0), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [asked]);

  return (
    <>
      <button type="button" aria-label={text.get} onClick={() => setAsked((n) => n + 1)} className={buttonLook("solid", "lg", className)}>
        <span aria-hidden className="grid place-items-center">
          <span className={cn("col-start-1 row-start-1 inline-flex items-center gap-2.5", asked && "invisible")}>
            <Download size={19} strokeWidth={2.4} />
            {text.get}
          </span>
          <span className={cn("col-start-1 row-start-1", !asked && "invisible")}>{text.soon}</span>
        </span>
      </button>
      <span role="status" className="sr-only">
        {asked ? text.soon : ""}
      </span>
    </>
  );
}
