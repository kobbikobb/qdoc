import { useEffect, useState } from "react";
import { GoalsSection } from "./components/GoalsSection";
import { HabitsSection } from "./components/HabitsSection";
import { QuarterSwitcher } from "./components/QuarterSwitcher";
import { ReviewSection } from "./components/ReviewSection";
import { ThemeSection } from "./components/ThemeSection";
import { quarterToMarkdown } from "./export";
import { currentQuarterKey, emptyQuarter, type Quarter } from "./quarter";
import { loadState, saveState } from "./storage";

function downloadMarkdown(markdown: string) {
  const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "qdoc.md";
  a.click();
  URL.revokeObjectURL(url);
}

export function App({ today = new Date() }: { today?: Date }) {
  const current = currentQuarterKey(today);
  const [state, setState] = useState(loadState);
  const [key, setKey] = useState(current);

  useEffect(() => saveState(state), [state]);

  const quarter = state.quarters[key] ?? emptyQuarter();
  const update = (fn: (q: Quarter) => Quarter) =>
    setState((s) => ({
      ...s,
      quarters: { ...s.quarters, [key]: fn(s.quarters[key] ?? emptyQuarter()) },
    }));

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-10 px-6 py-10 font-serif text-gray-900">
      <header className="flex items-center justify-between font-sans">
        <h1 className="text-xl font-bold tracking-tight">qdoc</h1>
        <div className="flex items-center gap-4">
          <QuarterSwitcher value={key} current={current} onChange={setKey} />
          <button
            onClick={() => downloadMarkdown(quarterToMarkdown(key, quarter))}
            className="rounded-md bg-gray-900 px-3 py-1.5 text-sm text-white hover:bg-gray-700"
          >
            Download .md
          </button>
        </div>
      </header>
      <ThemeSection quarter={quarter} update={update} />
      <GoalsSection quarter={quarter} update={update} />
      <HabitsSection quarter={quarter} update={update} />
      <ReviewSection quarter={quarter} update={update} />
    </main>
  );
}
