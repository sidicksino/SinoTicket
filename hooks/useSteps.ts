import { explain, inTime, type Problem } from "@/lib/clerkError";
import { wrong } from "@/lib/haptics";
import { useState } from "react";
import { useTranslation } from "react-i18next";

/** What the account forms share: one step at a time, never without end, and what went wrong said in the user's words. */
export function useSteps() {
  const { t } = useTranslation();
  const [problems, setProblems] = useState<Problem[]>([]);
  const [busy, setBusy] = useState(false);

  const fail = (...list: Problem[]) => {
    wrong();
    setProblems(list);
  };

  /** Does one step. A problem it returns or throws appears next to its field. Resolves to true when all went well. */
  const run = async (step: () => Promise<Problem | void>) => {
    setProblems([]);
    setBusy(true);
    const work = step();
    let problem: Problem | void;
    try {
      problem = await inTime(work);
    } catch (error) {
      problem = explain(error, t);
      // On a very slow network the answer may still come. Then the next page opens without the old complaint.
      work.then((late) => late || setProblems([])).catch(() => {});
    }
    setBusy(false);
    if (problem) fail(problem);
    return !problem;
  };

  return {
    busy,
    run,
    fail,
    clear: () => setProblems([]),
    /** The text under a field, or, without a name, about the whole form. */
    at: (field?: Problem["field"]) => problems.find((p) => p.field === field)?.text,
    has: (code: string) => problems.some((p) => p.code === code),
  };
}
