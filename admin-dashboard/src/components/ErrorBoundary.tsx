import { RotateCw } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { OnPaper } from "../context/ThemeContext";
import { useTranslation } from "../i18n";
import { Button } from "./ui/Button";
import { PosterTitle } from "./ui/Poster";

/** A page that broke says so, and offers the way back. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }
  render() {
    return this.state.error ? <Broken message={this.state.error.message} /> : this.props.children;
  }
}

export function Broken({ message }: { message?: string }) {
  const { t } = useTranslation();
  return (
    <OnPaper paper="tomate" className="grid min-h-dvh place-items-center p-6">
      <div className="flex w-full max-w-[420px] flex-col items-start gap-4">
        <PosterTitle as="h1" maxLines={2} className="w-full">
          {t.common.broke}
        </PosterTitle>
        <p className="font-medium">{t.common.brokeText}</p>
        {message && <p className="text-sm break-words">{message}</p>}
        <Button size="lg" icon={RotateCw} onClick={() => window.location.reload()}>
          {t.common.reload}
        </Button>
      </div>
    </OnPaper>
  );
}
