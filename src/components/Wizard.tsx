import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { formatQuarterKey, type Quarter, type QuarterKey } from "../quarter";
import { applyDraft, draftOf, TEMPLATES, type Draft, type Template } from "../templates";
import { smallButton } from "./Section";

type Props = {
  quarterKey: QuarterKey;
  prevKey: QuarterKey;
  // Present only when the previous quarter has something to copy and this one is blank.
  carry: { goals: number; habits: number } | null;
  replacing: boolean;
  onCarry: () => void;
  onApply: (fn: (q: Quarter) => Quarter) => void;
  onClose: () => void;
};

const primary =
  "rounded bg-gray-900 px-3 py-1.5 font-sans text-sm text-white hover:bg-gray-700 coarse:min-h-11 outline-none focus-visible:ring-2 focus-visible:ring-blue-600";
const option =
  "flex w-full items-baseline gap-3 rounded border border-gray-200 px-3 py-2 text-left font-sans hover:bg-gray-100 coarse:min-h-11 outline-none focus-visible:ring-2 focus-visible:ring-blue-600";

export function Wizard({
  quarterKey,
  prevKey,
  carry,
  replacing,
  onCarry,
  onApply,
  onClose,
}: Props) {
  const [picked, setPicked] = useState<Template | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [skipGoals, setSkipGoals] = useState<Set<number>>(new Set());
  const [skipHabits, setSkipHabits] = useState<Set<number>>(new Set());
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    root.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
  }, [draft]);

  // On window so Esc works even when focus is not inside the dialog (e.g. right after page load).
  useEffect(() => {
    const onEsc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (draft) setDraft(null);
      else onClose();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [draft, onClose]);

  const choices: { label: string; detail: string; run: () => void }[] = [];
  if (carry) {
    choices.push({
      label: `Copy from ${formatQuarterKey(prevKey)}`,
      detail: `${carry.goals} open goals, ${carry.habits} habits`,
      run: onCarry,
    });
  }
  for (const t of TEMPLATES) {
    choices.push({
      label: t.mission,
      detail: `${t.goals.length} goals, ${t.habits.length} habits`,
      run: () => {
        setPicked(t);
        setDraft(draftOf(t));
        setSkipGoals(new Set());
        setSkipHabits(new Set());
      },
    });
  }
  choices.push({ label: "Start blank", detail: "I will write my own", run: onClose });

  const apply = () => {
    if (!draft) return;
    const keep = <T,>(items: T[], skip: Set<number>) => items.filter((_, i) => !skip.has(i));
    onApply((q) =>
      applyDraft(
        q,
        {
          theme: draft.theme,
          goals: keep(draft.goals, skipGoals),
          habits: keep(draft.habits, skipHabits),
        },
        () => crypto.randomUUID(),
      ),
    );
    onClose();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (draft || e.ctrlKey || e.metaKey || e.altKey) return;
    const buttons = [...(root.current?.querySelectorAll<HTMLElement>("[data-choice]") ?? [])];
    const i = buttons.indexOf(document.activeElement as HTMLElement);
    const move = (to: number) => {
      e.preventDefault();
      buttons[(to + buttons.length) % buttons.length]?.focus();
    };
    if (e.key === "ArrowDown" || e.key === "j") move(i + 1);
    else if (e.key === "ArrowUp" || e.key === "k") move(i - 1);
    else if (/^[1-9]$/.test(e.key) && choices[Number(e.key) - 1]) {
      e.preventDefault();
      choices[Number(e.key) - 1].run();
    }
  };

  const toggle = (set: Set<number>, i: number) => {
    const next = new Set(set);
    if (!next.delete(i)) next.add(i);
    return next;
  };

  return (
    <div className="fixed inset-0 z-20 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:p-10">
      <div
        ref={root}
        role="dialog"
        aria-modal="true"
        aria-label="Quarter setup wizard"
        onKeyDown={onKeyDown}
        className="flex w-full max-w-xl flex-col gap-4 rounded-lg bg-white p-6 shadow-xl"
      >
        {!draft && (
          <>
            <h2 className="text-2xl font-bold tracking-tight">
              {formatQuarterKey(quarterKey)}: what is your primary mission?
            </h2>
            <p className="font-sans text-sm text-gray-600">
              Pick a starting point; you can edit everything afterwards. ↑↓ or 1–9 to choose, Enter
              to select, Esc to skip.
            </p>
            {replacing && (
              <p className="font-sans text-sm text-amber-900">
                Choosing a template replaces this quarter&apos;s theme, goals and habits.
              </p>
            )}
            <ul className="flex flex-col gap-2">
              {choices.map((c, i) => (
                <li key={c.label}>
                  <button
                    data-choice
                    data-autofocus={i === 0 ? "" : undefined}
                    onClick={c.run}
                    className={option}
                  >
                    <span className="text-xs text-gray-600">{i + 1}</span>
                    <span className="font-semibold">{c.label}</span>
                    <span className="ml-auto text-xs text-gray-600">{c.detail}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {draft && picked && (
          <form
            className="flex flex-col gap-4 font-sans"
            onSubmit={(e) => {
              e.preventDefault();
              apply();
            }}
          >
            <h2 className="font-serif text-2xl font-bold tracking-tight">{picked.mission}</h2>
            <label className="flex flex-col gap-1 text-sm text-gray-600">
              Theme
              <input
                data-autofocus
                value={draft.theme}
                onChange={(e) => setDraft({ ...draft, theme: e.target.value })}
                className="rounded border border-gray-300 px-2 py-1 font-serif text-lg italic text-gray-900"
              />
            </label>
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1 text-sm text-gray-600">Goals (untick to drop)</legend>
              {draft.goals.map((g, i) => (
                <label key={i} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={!skipGoals.has(i)}
                    onChange={() => setSkipGoals(toggle(skipGoals, i))}
                  />
                  <input
                    aria-label={`Goal ${i + 1}`}
                    value={g}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        goals: draft.goals.map((x, j) => (j === i ? e.target.value : x)),
                      })
                    }
                    className="min-w-0 flex-1 rounded border border-gray-200 px-2 py-1"
                  />
                </label>
              ))}
            </fieldset>
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1 text-sm text-gray-600">Habits (untick to drop)</legend>
              {draft.habits.map(([name, target], i) => (
                <label key={i} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={!skipHabits.has(i)}
                    onChange={() => setSkipHabits(toggle(skipHabits, i))}
                  />
                  <input
                    aria-label={`Habit ${i + 1}`}
                    value={name}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        habits: draft.habits.map((h, j) => (j === i ? [e.target.value, h[1]] : h)),
                      })
                    }
                    className="min-w-0 flex-1 rounded border border-gray-200 px-2 py-1"
                  />
                  <span className="text-sm text-gray-600">{target}×/week</span>
                </label>
              ))}
            </fieldset>
            {replacing && (
              <p className="text-sm text-amber-900">
                This replaces this quarter&apos;s theme, goals and habits.
              </p>
            )}
            <div className="flex gap-2">
              <button type="submit" className={primary}>
                Use this plan
              </button>
              <button type="button" onClick={() => setDraft(null)} className={smallButton}>
                Back
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
