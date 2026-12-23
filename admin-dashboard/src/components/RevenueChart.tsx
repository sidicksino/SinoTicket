import { ChartNoAxesColumn, Table2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "../i18n";
import { money } from "../lib/format";
import { cn } from "../lib/utils";
import { IconButton } from "./ui/Button";

export type MonthSales = { name: string; sales: number; visitors: number };

/** The next round number above the highest bar. */
function roundUp(value: number) {
  if (value <= 0) return 1;
  const step = 10 ** Math.floor(Math.log10(value));
  return ([1, 1.5, 2, 3, 4, 5, 6, 8, 10].find((m) => m * step >= value) ?? 10) * step;
}

const HEIGHT = 156;

/** What came in during the last six months. The month that is still running stands out. */
export function RevenueChart({ months }: { months: MonthSales[] }) {
  const { t, f } = useTranslation();
  const [table, setTable] = useState(false);
  const [at, setAt] = useState<number | null>(null);
  const top = roundUp(Math.max(...months.map((m) => m.sales)));
  const none = months.every((m) => m.sales === 0);
  return (
    <figure aria-label={t.home.chart}>
      <figcaption className="mb-3 flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-soft">{t.home.chart}</span>
        <IconButton icon={table ? ChartNoAxesColumn : Table2} label={table ? t.home.asChart : t.home.asTable} onClick={() => setTable(!table)} size={34} />
      </figcaption>
      {table ? (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-soft">
              <th className="py-1.5 text-left font-semibold">{t.home.month}</th>
              <th className="py-1.5 text-right font-semibold">{t.home.payments}</th>
              <th className="py-1.5 text-right font-semibold">{t.home.revenue}</th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.name} className="border-t border-line">
                <td className="py-1.5">{f.chartMonth(m.name, "long")}</td>
                <td className="py-1.5 text-right">{m.visitors}</td>
                <td className="py-1.5 text-right font-semibold">{money(m.sales)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div>
          <div className="relative ml-11" style={{ height: HEIGHT }}>
            {[1, 0.5, 0].map((part) => (
              <div key={part} aria-hidden className="absolute inset-x-0 border-t border-line" style={{ bottom: part * HEIGHT }}>
                {!none && <span className="figures absolute right-full -translate-y-1/2 pr-2 text-xs whitespace-nowrap text-soft">{f.compact(part * top)}</span>}
              </div>
            ))}
            {none && <p className="absolute inset-0 grid place-items-center pr-11 text-center text-soft">{t.home.noSales}</p>}
            <ul className="absolute inset-0 flex">
              {months.map((m, i) => {
                const tall = (m.sales / top) * HEIGHT;
                const words = `${f.chartMonth(m.name, "long")}: ${money(m.sales)}, ${t.home.paymentsOf(m.visitors)}`;
                return (
                  <li
                    key={m.name}
                    tabIndex={none ? undefined : 0}
                    aria-label={words}
                    onPointerEnter={() => setAt(i)}
                    onPointerLeave={() => setAt(null)}
                    onFocus={() => setAt(i)}
                    onBlur={() => setAt(null)}
                    className="relative flex flex-1 items-end justify-center rounded-lg"
                  >
                    <span aria-hidden className={cn("w-6 rounded-t-[4px] transition-colors", i === months.length - 1 || at === i ? "bg-text" : "bg-faint")} style={{ height: m.sales ? Math.max(3, tall) : 0 }} />
                    {at === i && !none && (
                      <span aria-hidden className={cn("pointer-events-none absolute z-10 rounded-[10px] bg-solid px-3 py-2 text-left text-sm whitespace-nowrap text-on-solid", i < 2 ? "left-0" : i > months.length - 3 ? "right-0" : "left-1/2 -translate-x-1/2")} style={{ bottom: Math.min(tall + 8, HEIGHT - 34) }}>
                        <span className="block font-bold">{money(m.sales)}</span>
                        <span className="block">
                          {f.chartMonth(m.name, "long")} · {t.home.paymentsOf(m.visitors)}
                        </span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
          <div aria-hidden className="mt-2 ml-11 flex">
            {months.map((m, i) => (
              <span key={m.name} className={cn("flex-1 text-center text-xs", i === months.length - 1 ? "font-bold" : "text-soft")}>
                {f.chartMonth(m.name)}
              </span>
            ))}
          </div>
        </div>
      )}
    </figure>
  );
}
