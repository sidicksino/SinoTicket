import { useCompact } from "@/hooks/useCompact";
import { GUTTER } from "@/theme/tokens";
import { Stack } from "expo-router";
import { useEffect, type ReactNode } from "react";
import { BackHandler, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PosterTitle } from "./PosterTitle";
import { Screen, TopBar } from "./Screen";
import { Txt } from "./Txt";

type Props = {
  title: string;
  text?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Given on the later steps of a form: back then means the step before, not the page before. */
  onBack?: () => void;
};

/** Every form in the app: a sheet of blue paper with a poster title and white fields. */
export function FormPage({ title, text, children, footer, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compact = useCompact();

  useEffect(() => {
    if (!onBack) return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      onBack();
      return true;
    });
    return () => listener.remove();
  }, [onBack]);

  return (
    <Screen paper="azur">
      <Stack.Screen options={{ gestureEnabled: !onBack }} />
      <TopBar onBack={onBack} />
      <KeyboardAvoidingView enabled={Platform.OS === "android"} behavior="padding" style={styles.fill}>
        <ScrollView
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical={false}
          contentContainerStyle={[styles.page, { paddingTop: compact ? 2 : 10, paddingBottom: insets.bottom + 10, gap: compact ? 14 : 22 }]}
        >
          <View style={{ gap: compact ? 10 : 14 }}>
            <PosterTitle key={title} width={width - 2 * GUTTER} maxHeight={compact ? 62 : 112} maxLines={2}>
              {title}
            </PosterTitle>
            {text && <Txt>{text}</Txt>}
          </View>
          {children}
          {footer && <View style={styles.footer}>{footer}</View>}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1, paddingHorizontal: GUTTER },
  footer: { marginTop: "auto" },
});
