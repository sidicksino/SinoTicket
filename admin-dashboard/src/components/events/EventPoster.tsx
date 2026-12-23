import { paperOf } from "../../brand/tokens";
import { OnPaper } from "../../context/ThemeContext";
import { useTranslation } from "../../i18n";
import { shortMoney } from "../../lib/format";
import { cn } from "../../lib/utils";
import { PosterTitle } from "../ui/Poster";
import { Print } from "../ui/Print";

type Props = { title: string; date?: string | null; category?: string | null; venue?: string; price?: number | null; image?: string | null; seed?: string; height: number; className?: string };

/** An event the way it hangs on the first page of the app. */
export function EventPoster({ title, date, category, venue, price, image, seed, height, className }: Props) {
  const { t, f } = useTranslation();
  return (
    <OnPaper paper={paperOf(category)} className={cn("relative flex flex-col overflow-hidden rounded-[22px] transition-colors duration-200", className)} style={{ height }}>
      <Print src={image} category={category} seed={seed} height={Math.round(height * 0.46)} melt={40} className="absolute inset-x-0 bottom-0" />
      <div className="relative flex justify-between gap-3 px-4 pt-4 text-sm font-semibold">
        <span>{date ? `${f.posterDay(date)}, ${f.time(date)}` : "\u00a0"}</span>
        <span className="figures">{price != null && (price > 0 ? shortMoney(price) : t.common.free)}</span>
      </div>
      <PosterTitle as="p" maxLines={3} maxHeight={height * 0.33} maxCap={58} className="relative mx-4 mt-3">
        {title}
      </PosterTitle>
      {venue && <p className="relative mx-4 mt-3 truncate text-sm font-semibold">{venue}</p>}
    </OnPaper>
  );
}
