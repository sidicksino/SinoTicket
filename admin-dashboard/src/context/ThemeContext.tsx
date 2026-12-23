import { createContext, useContext, useEffect, useMemo, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { papers, type Paper } from "../brand/tokens";
import { cn } from "../lib/utils";

export type ThemeChoice = "light" | "dark" | "system";

const KEY = "sino-admin-theme";
const night = () => window.matchMedia("(prefers-color-scheme: dark)");

const ThemeContext = createContext<{ choice: ThemeChoice; isDark: boolean; setTheme: (choice: ThemeChoice) => void }>({
  choice: "system",
  isDark: false,
  setTheme: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [choice, setChoice] = useState<ThemeChoice>(() => {
    const saved = localStorage.getItem(KEY);
    return saved === "light" || saved === "dark" ? saved : "system";
  });
  const [system, setSystem] = useState(() => night().matches);
  const isDark = choice === "system" ? system : choice === "dark";

  useEffect(() => {
    const media = night();
    const change = () => setSystem(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  const value = useMemo(
    () => ({
      choice,
      isDark,
      setTheme: (next: ThemeChoice) => {
        localStorage.setItem(KEY, next);
        setChoice(next);
      },
    }),
    [choice, isDark],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

/** Everything inside is printed in ink on this paper. */
export function OnPaper({ paper, className, style, ...rest }: HTMLAttributes<HTMLDivElement> & { paper: Paper }) {
  return <div className={cn("on-paper bg-ground", className)} style={{ "--paper": papers[paper], ...style } as CSSProperties} {...rest} />;
}
