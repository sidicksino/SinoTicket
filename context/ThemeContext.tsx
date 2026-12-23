import { house, onPaper, schemes, type Colors, type Paper } from "@/theme/tokens";
import * as SecureStore from "expo-secure-store";
import * as SystemUI from "expo-system-ui";
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Appearance, useColorScheme } from "react-native";

export type ThemePreference = "light" | "dark" | "system";

type ThemeContextType = {
  c: Colors;
  isDark: boolean;
  themePreference: ThemePreference;
  setThemePreference: (mode: ThemePreference) => void;
};

const THEME_STORAGE_KEY = "sinoticket_theme";

const ThemeContext = createContext<ThemeContextType>({
  c: schemes.light,
  isDark: false,
  themePreference: "system",
  setThemePreference: () => {},
});

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const deviceIsDark = useColorScheme() === "dark";
  const [themePreference, setPreference] = useState<ThemePreference>("system");

  useEffect(() => {
    SecureStore.getItemAsync(THEME_STORAGE_KEY)
      .then((saved) => {
        if (saved === "light" || saved === "dark" || saved === "system") setPreference(saved);
      })
      .catch((e) => console.error("Error loading theme:", e));
  }, []);

  // The tab bar, alerts and the keyboard are drawn by the phone. They have to follow the choice made in the app.
  useEffect(() => {
    Appearance.setColorScheme(themePreference === "system" ? "unspecified" : themePreference);
  }, [themePreference]);

  const isDark = themePreference === "system" ? deviceIsDark : themePreference === "dark";
  const c = isDark ? schemes.dark : schemes.light;

  // The colour behind every screen, seen for a moment during native transitions.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.ground).catch(() => {});
  }, [c.ground]);

  const value = useMemo(
    () => ({
      c,
      isDark,
      themePreference,
      setThemePreference: (mode: ThemePreference) => {
        setPreference(mode);
        SecureStore.setItemAsync(THEME_STORAGE_KEY, mode).catch(() => {});
      },
    }),
    [c, isDark, themePreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);

/** Everything inside lies on this paper: components pick ink instead of the colours of the theme. */
export function OnPaper({ paper, children }: { paper: Paper; children: React.ReactNode }) {
  const theme = useTheme();
  const value = useMemo(() => ({ ...theme, c: onPaper(paper), isDark: false }), [theme, paper]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Everything inside is in the dark auditorium, whatever the theme. */
export function InTheHouse({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const value = useMemo(() => ({ ...theme, c: house, isDark: true }), [theme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
