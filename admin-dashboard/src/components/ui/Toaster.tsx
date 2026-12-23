import { Check } from "lucide-react";
import { useEffect, useState } from "react";

let show: ((text: string) => void) | null = null;
/** Says that something was done, for a moment. */
export const toast = (text: string) => show?.(text);

export function Toaster() {
  const [news, setNews] = useState<{ text: string; id: number } | null>(null);
  useEffect(() => {
    show = (text) => setNews({ text, id: Date.now() });
    return () => {
      show = null;
    };
  }, []);
  useEffect(() => {
    if (!news) return;
    const timer = setTimeout(() => setNews(null), 3200);
    return () => clearTimeout(timer);
  }, [news]);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 md:bottom-7">
      {news && (
        <div key={news.id} className="arrive flex items-center gap-2.5 rounded-control bg-solid px-4 py-3 font-semibold text-on-solid shadow-lg">
          <Check size={18} strokeWidth={2.8} aria-hidden />
          {news.text}
        </div>
      )}
    </div>
  );
}
