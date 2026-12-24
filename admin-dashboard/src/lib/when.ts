import { useTranslation, type Texts } from "../i18n";
import { isOn } from "./events";
import { daysUntil } from "./format";
import { NO_ANSWER } from "./api";
import { SOLD } from "./refusals";

/** How far away a day is: "Tomorrow", "In 4 days". */
export function distance(days: number, t: Texts) {
  if (days === 0) return t.common.today;
  if (days === 1) return t.common.tomorrow;
  if (days === -1) return t.common.yesterday;
  return days > 0 ? t.common.inDays(days) : t.common.daysAgo(-days);
}

export function useWhen() {
  const { t } = useTranslation();
  return (event: { date: string }) => (isOn(event) ? t.common.onNow : distance(daysUntil(event.date), t));
}

/** What to show when saving did not work. */
export function reason(message: string | undefined, t: Texts) {
  if (!message || message === NO_ANSWER) return t.common.noConnection;
  const why = (Object.keys(SOLD) as (keyof typeof SOLD)[]).find((key) => SOLD[key] === message);
  return why ? t.sold[why] : message;
}
