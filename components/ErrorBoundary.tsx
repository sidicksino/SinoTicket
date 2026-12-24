import { Nothing } from "@/components/ui/States";
import { Screen } from "@/components/ui/Screen";
import { Txt } from "@/components/ui/Txt";
import type { ErrorBoundaryProps } from "expo-router";
import { Sentry, report } from "@/lib/sentry";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

function Crashed({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <Screen paper="tomate" style={{ justifyContent: "center" }}>
      <Nothing
        picture="megaphone"
        pictureWidth={180}
        title={t("states.crashTitle")}
        text={t("states.crashText")}
        action={{ label: t("common.retry"), onPress: onRetry, icon: "retry" }}
      >
        {__DEV__ && (
          <Txt size="caption" selectable numberOfLines={8}>
            {error.message}
          </Txt>
        )}
      </Nothing>
    </Screen>
  );
}

/** For Expo Router: catches what goes wrong inside a page. */
export const ErrorBoundary = Sentry.wrapExpoRouterErrorBoundary(function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <Crashed error={error} onRetry={() => void retry()} />;
});

/** Around the whole app: the last net. */
export default class GlobalErrorBoundary extends Component<{ children?: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Uncaught error:", error, info);
    report(error, info);
  }

  render() {
    if (this.state.error) return <Crashed error={this.state.error} onRetry={() => this.setState({ error: null })} />;
    return this.props.children;
  }
}
